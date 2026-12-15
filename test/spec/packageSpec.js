const { execFileSync } = require('node:child_process');

describe('npm package', function () {
    it('includes the built entry points and declarations without the source entry point', function () {
        const output = execFileSync(
            process.execPath,
            [process.env.npm_execpath, 'pack', '--dry-run', '--json', '--ignore-scripts'],
            { encoding: 'utf8' }
        );
        const [{ files }] = JSON.parse(output);
        const paths = files.map(file => file.path);

        expect(paths).toContain('index.js');
        expect(paths).toContain('index.mjs');
        expect(paths).toContain('index.d.ts');
        expect(paths).not.toContain('index.ts');
    });
});
