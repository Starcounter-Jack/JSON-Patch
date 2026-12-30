// Compares two builds of fast-json-patch on the benchmarks in `test/spec`.
//
//   npm run bench-compare -- <base> <head>
//
// <base> and <head> are package directories with `index.js` and a built
// `commonjs/` (`npm run tsc-common`), such as two worktrees. The benchmark
// files are this checkout's, so both builds run the same benchmarks.
//
// A single run can be tens of percent off the next one on the same build, so
// one run per build proves nothing. Here every round runs each benchmark file
// once per build, each in a fresh process, and rotates which build goes first.
// A copy of <base> runs as a third build: how far it lands from <base> is the
// noise. A difference within it isn't one.
//
// Set in the environment: ROUNDS (default 15), MAX_TIME (seconds per
// benchmark and run, default 0.5), SUITES (core or duplex; default both,
// comma-separated) and RESULTS_FILE (a file to write every run's ops/s to, as
// JSON).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_ROUNDS = 15;
const DEFAULT_MAX_TIME = 0.5;
const SPEC_DIRECTORY = path.join(import.meta.dirname, '..', 'spec');
const SUITES = {
    core: 'coreBenchmark.mjs',
    duplex: 'duplexBenchmark.mjs'
};
// What a build needs, to be loaded as the package
const BUILD_FILES = ['package.json', 'index.js', 'commonjs'];
const RUNNER = path.join(import.meta.dirname, 'benchmark_runner.mjs');

const [baseArgument, headArgument] = process.argv.slice(2);
if (!baseArgument || !headArgument) {
    console.error('Usage: npm run bench-compare -- <base package directory> <head package directory>');
    process.exit(2);
}
const rounds = Number(process.env.ROUNDS || DEFAULT_ROUNDS);
const maxTime = Number(process.env.MAX_TIME || DEFAULT_MAX_TIME);
const suites = process.env.SUITES ? process.env.SUITES.split(',') : Object.keys(SUITES);
for (const suite of suites) {
    if (!SUITES[suite]) {
        console.error(`Unknown suite "${suite}": pick from ${Object.keys(SUITES).join(', ')}`);
        process.exit(2);
    }
}

const baseCopy = fs.mkdtempSync(path.join(os.tmpdir(), 'fjp-bench-base-copy-'));
process.on('exit', () => fs.rmSync(baseCopy, { recursive: true, force: true }));
// `exit` handlers run on `process.exit()`, but not when a signal ends the process
for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => process.exit(1));
}
for (const file of BUILD_FILES) {
    fs.cpSync(path.join(baseArgument, file), path.join(baseCopy, file), { recursive: true });
}
const builds = {
    base: path.resolve(baseArgument),
    head: path.resolve(headArgument),
    copy: baseCopy
};
const buildNames = Object.keys(builds);

const loadAtStart = os.loadavg();
const hz = {}; // benchmark name -> build name -> ops/s per round, null if it failed
const callsPerSample = {}; // benchmark name -> build name -> calls each sample timed, per round
const errors = {}; // benchmark name -> build name -> error
for (let round = 0; round < rounds; round++) {
    const order = buildNames.map((_, i) => buildNames[(i + round) % buildNames.length]);
    for (const suite of suites) {
        for (const build of order) {
            const output = execFileSync(process.execPath, [RUNNER, builds[build], path.join(SPEC_DIRECTORY, SUITES[suite])], {
                encoding: 'utf8',
                env: Object.assign({}, process.env, { MAX_TIME: String(maxTime) })
            });
            for (const line of output.trim().split('\n')) {
                const result = JSON.parse(line);
                const byBuild = hz[result.name] = hz[result.name] || {};
                (byBuild[build] = byBuild[build] || [])[round] = result.error ? null : result.hz;
                const calls = callsPerSample[result.name] = callsPerSample[result.name] || {};
                (calls[build] = calls[build] || [])[round] = result.error ? null : result.callsPerSample;
                if (result.error) {
                    (errors[result.name] = errors[result.name] || {})[build] = result.error;
                }
            }
        }
    }
    process.stderr.write(`round ${round + 1}/${rounds} done\n`);
}
const loadAtEnd = os.loadavg();

function quantile(values, q) {
    const sorted = values.slice().sort((a, b) => a - b);
    const position = (sorted.length - 1) * q;
    const below = Math.floor(position);
    const above = Math.ceil(position);
    return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
}
function median(values) {
    return quantile(values, 0.5);
}
// The ratio of each round's runs, paired: runs of the same round ran close in
// time, so a slow minute on the machine slows both
function ratios(byBuild, build) {
    return byBuild.base.map((base, round) => byBuild[build][round] / base);
}
function formatRatio(values) {
    return `${median(values).toFixed(3)} (${quantile(values, 0.25).toFixed(3)}–${quantile(values, 0.75).toFixed(3)})`;
}
function formatFaster(values) {
    return `${values.filter(ratio => ratio > 1).length}/${values.length}`;
}

console.log('| Benchmark | base, ops/s | head / base | head faster | copy / base | copy faster |');
console.log('|---|---:|---:|---:|---:|---:|');
for (const name of Object.keys(hz)) {
    const byBuild = hz[name];
    if (errors[name]) {
        const failed = Object.keys(errors[name]).map(build => `${build}: ${errors[name][build]}`).join('; ');
        console.log(`| ${name} | failed in ${failed} | | | | |`);
        continue;
    }
    const base = median(byBuild.base);
    const spread = (quantile(byBuild.base, 0.75) - quantile(byBuild.base, 0.25)) / 2 / base * 100;
    const headRatios = ratios(byBuild, 'head');
    const copyRatios = ratios(byBuild, 'copy');
    console.log(`| ${name} | ${Math.round(base).toLocaleString('en-US')} ±${spread.toFixed(0)}% | ${formatRatio(headRatios)} | ${formatFaster(headRatios)} | ${formatRatio(copyRatios)} | ${formatFaster(copyRatios)} |`);
}
console.log(`
base: ${builds.base}
head: ${builds.head}
copy: a copy of base

ops/s: the median of the rounds, ± half the interquartile range. Ratios: the
median of the ratios of each round, and their interquartile range. "faster":
the rounds in which that build was faster than base. A ratio is a difference
only if its interquartile range leaves out 1 and the copy's doesn't. Among
dozens of benchmarks, one row can pass that by chance: run again before
trusting a row on its own.

Node ${process.version}, ${os.cpus()[0].model}; ${rounds} rounds, ${maxTime} s per benchmark and run,
each benchmark file in a fresh process; load average ${loadAtStart[0].toFixed(2)} at the start, ${loadAtEnd[0].toFixed(2)} at the end.`);

if (process.env.RESULTS_FILE) {
    fs.writeFileSync(process.env.RESULTS_FILE, JSON.stringify({ builds, rounds, maxTime, node: process.version, hz, callsPerSample, errors }, null, 2));
}
