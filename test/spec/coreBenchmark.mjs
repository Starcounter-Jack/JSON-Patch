import { addBatchedTask, createBench, runSuite } from '../lib/benchmark_helper.mjs';

// `jsonpatch` is a global: `test/index.html` loads it, and so does
// `benchmark_runner.mjs`, with the build it measures. Run alone in Node, this
// file does.
globalThis.jsonpatch ??= (await import('../../index.js')).default;

// Each call patches a new document, made before the timed part.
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

const bench = createBench('core');
coreCases.forEach(([name, newDocument, patch]) => {
    addBatchedTask(bench, name, doc => jsonpatch.applyPatch(doc, patch), newDocument);
    addBatchedTask(bench, name + ', with validation', doc => jsonpatch.applyPatch(doc, patch, true), newDocument);
});

await runSuite(bench);
