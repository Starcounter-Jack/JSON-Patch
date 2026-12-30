// Shows a benchmark suite in `test/index.html`: a button that runs it, and a
// table of its results.

const RUN_BUTTON_CLASS = 'run_benchmarks';

function el(tag, props, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

function formatCallsPerSecond(hz) {
  return hz < 100 ? hz.toFixed(2) : Math.round(hz).toLocaleString('en-US');
}

function resultCell(result) {
  if (result.error) {
    return el('td', { className: 'test_error' }, `failed: ${result.error}`);
  }
  const calls = result.callsPerSample === 1 ? 'call' : 'calls';
  return el('td', { title: `${result.samples.toLocaleString('en-US')} samples of ${result.callsPerSample.toLocaleString('en-US')} ${calls}.` },
    `${formatCallsPerSecond(result.hz)} `,
    el('small', {}, `±${result.rme.toFixed(2)}%`)
  );
}

// one run at a time: two suites at once would slow each other down
function setRunButtonsDisabled(disabled) {
  for (const button of document.getElementsByClassName(RUN_BUTTON_CLASS)) {
    button.disabled = disabled;
  }
}

/**
 * @param {import('tinybench').Bench} bench The suite
 * @param {(task: import('tinybench').Task) => object} taskResult From `benchmark_helper.mjs`
 */
export function benchmarkReporter(bench, taskResult) {
  const label = bench.name ? `${bench.name} benchmarks` : 'benchmarks';
  const table = el('table', { className: 'test_results' });
  // The task running, and its phase. tinybench warms up every task, then
  // times each, and its state says 'not-started' during a warmup
  let current = null;

  function cell(task) {
    if (current && current.task === task) {
      return el('td', {}, current.phase);
    }
    return task.result.state === 'not-started' ? el('td', {}, 'ready') : resultCell(taskResult(task));
  }

  function render() {
    table.replaceChildren(
      el('caption', {}, label),
      el('tr', {}, el('th', {}, 'Test'), el('th', {}, 'Ops/sec')),
      ...bench.tasks.map(task => el('tr', {}, el('td', {}, task.name), cell(task)))
    );
  }

  // one render as each task starts a phase, outside its timed part, and one as it ends
  function show(task, phase) {
    current = phase ? { task, phase } : null;
    render();
  }
  for (const task of bench.tasks) {
    task.addEventListener('warmup', () => show(task, 'warming up…'));
    task.addEventListener('start', () => show(task, 'running…'));
    task.addEventListener('complete', () => show(task, null));
    task.addEventListener('error', () => show(task, null));
  }

  async function run() {
    setRunButtonsDisabled(true);
    try {
      bench.reset();
      await bench.run();
    } finally {
      current = null;
      render();
      setRunButtonsDisabled(false);
    }
  }

  function append() {
    document.body.append(
      el('button', { className: RUN_BUTTON_CLASS, onclick: run }, `Run ${label}`),
      el('p', {}, navigator.userAgent),
      table
    );
    render();
  }
  // after Jasmine's report, which it shows on `load`
  if (document.readyState === 'complete') {
    append();
  } else {
    window.addEventListener('load', append);
  }
}
