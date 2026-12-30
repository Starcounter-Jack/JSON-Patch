import { addBatchedTask, createBench, runSuite } from '../lib/benchmark_helper.mjs';

// `jsonpatch` is a global: `test/index.html` loads it, and so does
// `benchmark_runner.mjs`, with the build it measures. Run alone in Node, this
// file does.
// In Node, `observe` only needs `window.addEventListener` and `removeEventListener`
globalThis.window ??= new EventTarget();
globalThis.jsonpatch ??= (await import('../../index.js')).default;

const bench = createBench('duplex');

// The two states the `generate` benchmarks switch between: four changes apart
const ALBERT = { firstName: 'Albert', lastName: 'Einstein', numbers: ['12345', '45353'] };
const JOACHIM = { firstName: 'Joachim', lastName: 'Wester', numbers: ['123', '456'] };

// A new person in `state`
function person(state) {
  return {
    firstName: state.firstName,
    lastName: state.lastName,
    phoneNumbers: [{ number: state.numbers[0] }, { number: state.numbers[1] }]
  };
}

// Changes `obj` to `state`, in place
function changeTo(obj, state) {
  obj.firstName = state.firstName;
  obj.lastName = state.lastName;
  obj.phoneNumbers[0].number = state.numbers[0];
  obj.phoneNumbers[1].number = state.numbers[1];
}

/**
 * Adds a benchmark of `generate` on an observed person, made once. Every call
 * changes the person to the other state, so `generate` has the same four
 * changes to find each time; a call that finds none throws, so the benchmark
 * fails instead of timing nothing.
 *
 * @param {import('tinybench').Bench} bench The suite to add the benchmark to
 * @param {string} name The benchmark's name
 * @param {object} [options]
 * @param {boolean} [options.invertible=false] Passed to `generate`: each change also gets a `test` of the old value
 * @param {boolean} [options.reapply=false] Also applies the patch to a new person in the state it starts from
 */
function addGenerateBenchmark(bench, name, { invertible = false, reapply = false } = {}) {
  const obj = person(ALBERT);
  const observer = jsonpatch.observe(obj);
  // `obj` is in state `from` when each call starts
  let from = ALBERT;
  let to = JOACHIM;
  addBatchedTask(bench, name, () => {
    changeTo(obj, to);
    const patches = jsonpatch.generate(observer, invertible);
    if (patches.length === 0) {
      throw new Error(`${name}: generate found no change`);
    }
    if (reapply) {
      jsonpatch.applyPatch(person(from), patches);
    }
    [from, to] = [to, from];
  });
}

addGenerateBenchmark(bench, 'generate operation');
addGenerateBenchmark(bench, 'generate operation and re-apply', { reapply: true });

// Two persons, made once: they differ in their names, and in the key of
// their numbers
const albert = {
  firstName: 'Albert',
  lastName: 'Einstein',
  phoneNumbers: [
    {
      number: '12345'
    },
    {
      number: '45353'
    }
  ]
};
const joachim = {
  firstName: 'Joachim',
  lastName: 'Wester',
  mobileNumbers: [
    {
      number: '12345'
    },
    {
      number: '45353'
    }
  ]
};

// An object with 10 levels of `nested`, made once
function deepObject() {
  let depth = 10;

  function shallowObj() {
    return {
      shallow: {
        firstName: 'Tomek',
        lastName: 'Wytrebowicz',
        mobileNumbers: [
          {
            number: '12345'
          },
          {
            number: '45353'
          }
        ]
      }
    };
  }
  const obj = shallowObj();
  let node = obj;
  while (depth-- > 0) {
    node.nested = shallowObj();
    node = node.nested;
  }
  return obj;
}
const deep = deepObject();
// Equal to `deep`, but not the same object
const deepCopy = JSON.parse(JSON.stringify(deep));

addBatchedTask(bench, 'compare operation', () => jsonpatch.compare(albert, joachim));
// The same object, on purpose: this measures the quick exit for an object
// compared with itself (#149). The next benchmark compares an equal copy, so
// `compare` walks all of it
addBatchedTask(bench, 'compare operation same but deep objects', () => jsonpatch.compare(deep, deep));
addBatchedTask(bench, 'compare operation, equal deep objects', () => jsonpatch.compare(deep, deepCopy));

// Benchmark generating test operations
addGenerateBenchmark(bench, 'generate operation, invertible = true', { invertible: true });
addGenerateBenchmark(bench, 'generate operation and re-apply, invertible = true', { invertible: true, reapply: true });

addBatchedTask(bench, 'compare operation, invertible = true', () => jsonpatch.compare(albert, joachim, true));
addBatchedTask(bench, 'compare operation same but deep objects, invertible = true', () => jsonpatch.compare(deep, deep, true));

await runSuite(bench);
