// `jsonpatch` and `Benchmark` are globals: `test/index.html` loads them, and
// run alone in Node, this file does.
globalThis.jsonpatch ??= (await import('../../index.js')).default;
globalThis.Benchmark ??= (await import('benchmark')).default;

// Each call patches a new document.
const coreCases = [
    [
        'add operation',
        () => ({ foo: 1, baz: [{ qux: 'hello' }] }),
        [{ op: 'add', path: '/bar', value: [1, 2, 3, 4] }]
    ],
    [
        'remove operation',
        () => ({ foo: 1, baz: [{ qux: 'hello' }], bar: [1, 2, 3, 4] }),
        [{ op: 'remove', path: '/bar' }]
    ],
    [
        'replace operation',
        () => ({ foo: 1, baz: [{ qux: 'hello' }] }),
        [{ op: 'replace', path: '/foo', value: [1, 2, 3, 4] }]
    ],
    [
        'move operation',
        () => ({ foo: 1, baz: [{ qux: 'hello' }], bar: [1, 2, 3, 4] }),
        [{ op: 'move', from: '/baz/0', path: '/bar/0' }]
    ],
    [
        'move operation, within an array',
        () => ({ foo: 1, baz: [{ qux: 'hello' }], bar: [1, 2, 3, 4] }),
        [{ op: 'move', from: '/bar/0', path: '/bar/3' }]
    ],
    [
        'copy operation',
        () => ({ foo: 1, baz: [{ qux: 'hello' }], bar: [1, 2, 3, 4] }),
        [{ op: 'copy', from: '/baz/0', path: '/bar/0' }]
    ],
    [
        'test operation',
        () => ({ foo: 1, baz: [{ qux: 'hello' }] }),
        [{ op: 'test', path: '/baz', value: [{ qux: 'hello' }] }]
    ]
];

const coreSuite = new Benchmark.Suite('core');
coreCases.forEach(([name, newDocument, patch]) => {
    coreSuite.add(name, function () {
        jsonpatch.applyPatch(newDocument(), patch);
    });
    coreSuite.add(name + ', with validation', function () {
        jsonpatch.applyPatch(newDocument(), patch, true);
    });
});

// if we are in the browser with benchmark < 2.1.2
if(typeof benchmarkReporter !== 'undefined'){
    benchmarkReporter(coreSuite);
} else {
    // Imported here only: the console reporter is CommonJS, so the browser can't load it
    const benchmarkResultsToConsole = globalThis.benchmarkResultsToConsole
        ?? (await import('../lib/benchmark_console_reporter.js')).default.benchmarkResultsToConsole;
    coreSuite.on('complete', function () {
        benchmarkResultsToConsole(coreSuite);
    });
    coreSuite.run();
}
