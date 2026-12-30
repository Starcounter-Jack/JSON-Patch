// `jsonpatch` and `Benchmark` are globals: `test/index.html` loads them, and
// run alone in Node, this file does. They must be globals for the benchmarks with a `setup`:
// Benchmark.js compiles those from their source, outside this module.
// In Node, `observe` only needs `window.addEventListener` and `removeEventListener`
globalThis.window ??= new EventTarget();
globalThis.jsonpatch ??= (await import('../../index.js')).default;
globalThis.Benchmark ??= (await import('benchmark')).default;

const duplexSuite = new Benchmark.Suite('duplex');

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
 * fails instead of timing nothing. Without a `setup`, Benchmark.js calls the
 * function as it is, so it can use what this module defines.
 *
 * @param {Benchmark.Suite} suite The suite to add the benchmark to
 * @param {string} name The benchmark's name
 * @param {object} [options]
 * @param {boolean} [options.invertible=false] Passed to `generate`: each change also gets a `test` of the old value
 * @param {boolean} [options.reapply=false] Also applies the patch to a new person in the state it starts from
 */
function addGenerateBenchmark(suite, name, { invertible = false, reapply = false } = {}) {
  const obj = person(ALBERT);
  const observer = jsonpatch.observe(obj);
  // `obj` is in state `from` when each call starts
  let from = ALBERT;
  let to = JOACHIM;
  suite.add(name, function() {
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

addGenerateBenchmark(duplexSuite, 'generate operation');
addGenerateBenchmark(duplexSuite, 'generate operation and re-apply', { reapply: true });

duplexSuite.add('compare operation', {
  setup: function() {
    const obj = {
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
    const obj2 = {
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
  },
  fn: function() {
    const patches = jsonpatch.compare(obj, obj2);
  }
});

duplexSuite.add('compare operation same but deep objects', {
  setup: function() {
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
    const obj2 = obj;
  },
  fn: function() {
    const patches = jsonpatch.compare(obj, obj2);
  }
});

// Benchmark generating test operations
addGenerateBenchmark(duplexSuite, 'generate operation, invertible = true', { invertible: true });
addGenerateBenchmark(duplexSuite, 'generate operation and re-apply, invertible = true', { invertible: true, reapply: true });

duplexSuite.add('compare operation, invertible = true', {
  setup: function() {
    const obj = {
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
    const obj2 = {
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
  },
  fn: function() {
    const patches = jsonpatch.compare(obj, obj2, true);
  }
});

duplexSuite.add('compare operation same but deep objects, invertible = true', {
  setup: function() {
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
    const obj2 = obj;
  },
  fn: function() {
    const patches = jsonpatch.compare(obj, obj2, true);
  }
});

// if we are in the browser with benchmark < 2.1.2
if (typeof benchmarkReporter !== 'undefined') {
  benchmarkReporter(duplexSuite);
} else {
  // Imported here only: the console reporter is CommonJS, so the browser can't load it
  const benchmarkResultsToConsole = globalThis.benchmarkResultsToConsole
    ?? (await import('../lib/benchmark_console_reporter.js')).default.benchmarkResultsToConsole;
  duplexSuite.on('complete', function() {
    // The console reporter takes the records of `taskResult`, in
    // `benchmark_helper.mjs`, until this suite moves to tinybench too
    benchmarkResultsToConsole(duplexSuite.map(bench => ({
      name: bench.name,
      hz: bench.hz,
      rme: bench.stats.rme,
      samples: bench.stats.sample.length,
      callsPerSample: bench.count,
      error: bench.error && String(bench.error)
    })));
  });
  duplexSuite.run();
}
