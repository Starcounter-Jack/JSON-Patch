// Runs one benchmark file on one build of fast-json-patch, in this process,
// and prints one JSON line per benchmark. `benchmark_compare.mjs` runs it.
//
//   node test/lib/benchmark_runner.mjs <package directory> <benchmark file>
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [packageDirectory, benchmarkFile] = process.argv.slice(2);

// The benchmark files use these globals when they are already set.
// A CommonJS build's `default` is its `module.exports`, what `require` gives
const build = await import(pathToFileURL(path.resolve(packageDirectory, 'index.js')).href);
globalThis.jsonpatch = build.default ?? build;
globalThis.benchmarkResultsToConsole = function (results) {
    for (const result of results) {
        // The first line only: a `JsonPatchError` goes on with the whole document
        console.log(JSON.stringify(result.error
            ? { name: result.name, error: result.error.split('\n')[0] }
            : { name: result.name, hz: result.hz, callsPerSample: result.callsPerSample }));
    }
};

// Imported only now, as it reads the globals while it loads
await import(pathToFileURL(path.resolve(benchmarkFile)).href);
