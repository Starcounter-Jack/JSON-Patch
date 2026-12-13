const RUN_BUTTON_CLASS = 'run_benchmarks';

function benchmarkReporter(suite) {
  const label = suite.name ? `${suite.name} benchmarks` : 'benchmarks';

  function el(tag, props, ...children) {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
  }

  function resultCell(bench) {
    if (bench.running) {
      return el('td', {}, 'running…');
    }
    // Benchmark.js catches an error thrown by a benchmark and leaves hz at 0
    if (bench.error) {
      return el('td', { className: 'test_error' }, `failed: ${bench.error}`);
    }
    if (bench.hz) {
      const opsPerSec = Benchmark.formatNumber(bench.hz.toFixed(bench.hz < 100 ? 2 : 0));
      return el('td', { title: `Ran ${Benchmark.formatNumber(bench.count)} times in ${bench.times.cycle.toFixed(3)} seconds.` },
        `${opsPerSec} `,
        el('small', {}, `±${bench.stats.rme.toFixed(2)}%`)
      );
    }
    return el('td', {}, 'ready');
  }

  const table = el('table', { className: 'test_results' });

  function renderBenchmark() {
    table.replaceChildren(
      el('caption', {}, label),
      el('tr', {}, el('th', {}, 'Test'), el('th', {}, 'Ops/sec')),
      ...Array.from(suite, bench => el('tr', {}, el('td', {}, bench.name), resultCell(bench)))
    );
  }

  window.addEventListener('load', () => {
    document.body.append(
      // async: the page can repaint between cycles, instead of freezing until the suite ends
      el('button', { className: RUN_BUTTON_CLASS, onclick: () => suite.run({ async: true }) }, `Run ${label}`),
      el('p', {}, Benchmark.platform.toString()),
      table
    );
    renderBenchmark();
  });

  // one render as each benchmark starts, outside its timed cycles, and one at the end
  const renderOnStart = bench => bench.on('start', renderBenchmark);
  suite.forEach(renderOnStart);
  suite.on('add', event => renderOnStart(event.target));
  suite.on('complete', renderBenchmark);

  // one run at a time: running again restarts a suite, and two suites would interleave
  function setRunButtonsDisabled(disabled) {
    for (const button of document.getElementsByClassName(RUN_BUTTON_CLASS)) {
      button.disabled = disabled;
    }
  }
  suite.on('start', () => setRunButtonsDisabled(true));
  suite.on('complete abort', () => setRunButtonsDisabled(false));
}
