// What the benchmark suites in `test/spec` share: a tinybench `Bench` per
// suite, a task per case, timed in batches of calls, and the run, in Node or
// in `test/index.html`.
//
// Set MAX_TIME in the environment to time each task for that many seconds
// (default: tinybench's, 1 s), as `npm run bench-compare` does.
import { Bench } from 'tinybench';
import { benchmarkReporter } from './benchmark_reporter.mjs';

// Many calls take less than a microsecond, too short to time one by one: in
// Node, reading the timer costs tens of nanoseconds, and browsers coarsen
// `performance.now()` (to 0.1 ms in Chromium and 1 ms in Firefox and WebKit,
// on 2026-12-30). So each sample times a batch of calls, and reports the time
// per call. A batch lasts at least:
// - in Node, 1 ms, thousands of times what reading the timer costs;
// - in a page, 10 ms, 10 steps of the coarsest timer, Firefox's and WebKit's.
const MIN_NODE_BATCH_MS = 1;
const MIN_PAGE_BATCH_MS = 10;
const MIN_BATCH_MS = globalThis.document ? MIN_PAGE_BATCH_MS : MIN_NODE_BATCH_MS;
const CALIBRATION_BATCHES = 3;

// Keeps each call's result observable, so the engine can't leave the call out
let lastResult;
// Each task's calls per sample, in its last phase
const batchSizes = new WeakMap();

// Lets a page repaint: tinybench doesn't yield between tasks
function nextMacrotask() {
  return new Promise(resolve => setTimeout(resolve));
}

/**
 * Creates the `Bench` for a suite: the most precise timer of the platform,
 * and MAX_TIME if it's set.
 *
 * @param {string} name The suite's name
 * @returns {Bench}
 */
export function createBench(name) {
  const maxTime = Number(globalThis.process?.env.MAX_TIME);
  return new Bench({ name, timestampProvider: 'auto', ...(maxTime > 0 && { time: maxTime * 1000 }) });
}

/**
 * Adds a task that times `run` in batches of calls, and records the time per
 * call. The batch size is the smallest power of 2 whose batch lasts long
 * enough for the timer, set again at the start of the warmup and of the run.
 *
 * @param {Bench} bench The suite's `Bench`, from `createBench`
 * @param {string} name The task's name
 * @param {(input: any) => unknown} run One call of the work to time
 * @param {() => any} [prepare] Makes the input of one call, such as a new
 *   document to patch. It runs before each batch, outside the timed part.
 */
export function addBatchedTask(bench, name, run, prepare = () => undefined) {
  let inputs = [];

  function prepareBatch(size) {
    inputs = Array.from({ length: size }, () => prepare());
  }

  // Times one call for each input, in ms
  function timeBatch() {
    const start = bench.now();
    for (let i = 0; i < inputs.length; i++) {
      lastResult = run(inputs[i]);
    }
    return bench.now() - start;
  }

  // The fastest of a few batches, so that one slow batch doesn't pick the size
  function fastestBatch(size) {
    let fastest = Infinity;
    for (let i = 0; i < CALIBRATION_BATCHES; i++) {
      prepareBatch(size);
      fastest = Math.min(fastest, timeBatch());
    }
    return fastest;
  }

  function calibrateBatchSize() {
    let size = 1;
    while (fastestBatch(size) < MIN_BATCH_MS) {
      size *= 2;
    }
    return size;
  }

  let batchSize;
  bench.add(name, () => {
    const elapsed = timeBatch();
    return { overriddenDuration: elapsed / batchSize, overriddenIterationCost: elapsed };
  }, {
    // so that tinybench doesn't call `run` to find out
    async: false,
    // at the start of the warmup and of the run, outside the timed part
    async beforeAll() {
      await nextMacrotask();
      batchSize = calibrateBatchSize();
      batchSizes.set(this, batchSize);
    },
    beforeEach() {
      prepareBatch(batchSize);
    },
    afterAll() {
      inputs = [];
    }
  });
}

/**
 * A task's result, as the reporters print it: the calls per second (the
 * inverse of the mean time per call), the relative margin of error of the
 * mean in percent, the samples and the calls each one timed; or why it has
 * none.
 *
 * @param {import('tinybench').Task} task
 * @returns {{ name: string, hz: number, rme: number, samples: number, callsPerSample: number } | { name: string, error: string }}
 */
export function taskResult(task) {
  const result = task.result;
  if (result.state !== 'completed') {
    // String() keeps the error type, and works for thrown values that aren't Errors
    return { name: task.name, error: result.state === 'errored' ? String(result.error) : result.state };
  }
  return {
    name: task.name,
    hz: 1000 / result.latency.mean,
    rme: result.latency.rme,
    samples: result.latency.samplesCount,
    callsPerSample: batchSizes.get(task)
  };
}

/**
 * In a page, shows the suite with a button that runs it. In Node, runs it and
 * prints the results, with `globalThis.benchmarkResultsToConsole` if it's set
 * (`benchmark_runner.mjs` sets it).
 *
 * @param {Bench} bench The suite's `Bench`
 */
export async function runSuite(bench) {
  if (globalThis.document) {
    benchmarkReporter(bench, taskResult);
    return;
  }
  await bench.run();
  const benchmarkResultsToConsole = globalThis.benchmarkResultsToConsole
    ?? (await import('./benchmark_console_reporter.js')).default.benchmarkResultsToConsole;
  benchmarkResultsToConsole(bench.tasks.map(taskResult));
}
