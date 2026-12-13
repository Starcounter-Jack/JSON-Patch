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
      el('button', { onclick: () => suite.run() }, `Run ${label}`),
      el('p', {}, Benchmark.platform.toString()),
      table
    );
    renderBenchmark();
  });

  suite.on('complete', renderBenchmark);
}
