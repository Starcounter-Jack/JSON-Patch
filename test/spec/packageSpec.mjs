import { execFileSync } from 'node:child_process';

// The contract for the files in the npm package. Run through `npm test`: npm sets `npm_execpath`, and `tsc` emits `commonjs/*.d.ts`.
describe('npm package', () => {
    const output = execFileSync(
        process.execPath,
        [process.env.npm_execpath, 'pack', '--dry-run', '--json', '--ignore-scripts'],
        { encoding: 'utf8' }
    );
    const [{ files }] = JSON.parse(output);
    const paths = files.map(file => file.path).sort();

    it('contains exactly these files', () => {
        expect(paths).toEqual([
            'LICENSE.txt',
            'README.md',
            'commonjs/core.d.ts',
            'commonjs/core.js',
            'commonjs/duplex.d.ts',
            'commonjs/duplex.js',
            'commonjs/helpers.d.ts',
            'commonjs/helpers.js',
            'dist/fast-json-patch.js',
            'dist/fast-json-patch.min.js',
            'index.d.ts',
            'index.js',
            'index.mjs',
            'module/core.d.ts',
            'module/core.mjs',
            'module/duplex.d.ts',
            'module/duplex.mjs',
            'module/helpers.d.ts',
            'module/helpers.mjs',
            'package.json'
        ]);
    });
});
