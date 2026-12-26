// The contract behind `sideEffects` in `package.json`: importing the package
// does nothing by itself, so bundlers may leave out what an app doesn't use.
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../../..', import.meta.url));

function bundle(options) {
    const { outputFiles } = buildSync({
        absWorkingDir: root,
        bundle: true,
        mainFields: ['module', 'main'],
        write: false,
        ...options
    });
    return outputFiles[0].text;
}

const bundleApp = contents => bundle({ stdin: { contents, resolveDir: root }, format: 'esm' });

const PUBLIC_FUNCTIONS = ['applyPatch', 'compare', 'escapePathComponent', 'observe'];
const functionsIn = code => PUBLIC_FUNCTIONS.filter(name => code.includes(`function ${name}(`));

describe('An app bundled with this package (esbuild)', () => {
    it('should not contain the package when it uses nothing from it', () => {
        const code = bundleApp(`import { applyPatch } from '.'; console.log('app');`);
        expect(functionsIn(code)).toEqual([]);
    });

    it('should contain only the functions it uses', () => {
        const compareApp = bundleApp(`import { compare } from '.'; console.log(compare({}, {}));`);
        expect(functionsIn(compareApp)).toEqual(['compare', 'escapePathComponent']);

        const applyPatchApp = bundleApp(`import { applyPatch } from '.'; console.log(applyPatch({}, []));`);
        expect(functionsIn(applyPatchApp)).toEqual(['applyPatch']);

        // Without `@__PURE__` on the default export, this one gets everything.
        const helperApp = bundleApp(`import { escapePathComponent } from '.'; console.log(escapePathComponent('/'));`);
        expect(functionsIn(helperApp)).toEqual(['escapePathComponent']);
    });

    it('should contain every function when it uses the default export', () => {
        const code = bundleApp(`import jsonpatch from '.'; console.log(jsonpatch);`);
        expect(functionsIn(code)).toEqual(PUBLIC_FUNCTIONS);
    });

    it('should keep a bare import of the browser bundles, which declare a global', () => {
        for (const file of ['fast-json-patch.js', 'fast-json-patch.min.js']) {
            const code = bundleApp(`import './dist/${file}';`);
            expect(code.includes('jsonpatch')).withContext(file).toBeTrue();
        }
    });
});

// A smoke test: it catches the likely ways to break the contract, not all of them.
describe('Importing this package', () => {
    // Every global, and every member of the built-in classes, as `Array.prototype.map`.
    const LIST_MEMBERS = `Reflect.ownKeys(globalThis).flatMap(name => {
        const value = globalThis[name];
        const list = (object, path) => Reflect.ownKeys(object).map(key => path + '.' + String(key));
        return [
            String(name),
            ...(typeof value === 'function' ? list(value, name) : []),
            ...(typeof value === 'function' && value.prototype ? list(value.prototype, name + '.prototype') : [])
        ];
    })`;

    for (const entry of ['index.mjs', 'index.js']) {
        it(`should add no listeners, timers, globals or built-in members (${entry})`, () => {
            const calls = [];
            const record = name => () => { calls.push(name); };
            const context = vm.createContext({
                addEventListener: record('addEventListener'),
                setTimeout: record('setTimeout'),
                setInterval: record('setInterval')
            });
            vm.runInContext('globalThis.window = globalThis', context); // as in a browser
            // `ignoreAnnotations` keeps the code that `sideEffects` and
            // `@__PURE__` would let esbuild drop, so a false claim shows here.
            const code = bundle({
                entryPoints: [entry],
                format: 'iife',
                globalName: 'jsonpatch',
                ignoreAnnotations: true
            });

            const before = new Set(vm.runInContext(LIST_MEMBERS, context));
            vm.runInContext(code, context);
            const added = [...vm.runInContext(LIST_MEMBERS, context)].filter(member => !before.has(member));
            expect(calls).toEqual([]);
            expect(added.filter(member => !/^jsonpatch\b/.test(member))).toEqual([]);

            // `observe` adds listeners, but only when it's called.
            context.jsonpatch.observe({}, () => {});
            expect(calls).toContain('addEventListener');
        });
    }
});
