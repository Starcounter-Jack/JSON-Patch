const chalk = require('chalk');

/**
 * Prints the results of a benchmark suite.
 *
 * @param {object[]} results One per task, from `taskResult` in `benchmark_helper.mjs`
 */
function benchmarkResultsToConsole(results){
    console.log("\n");
    console.log("==================");
    console.log("Benchmark results:");
    console.log("------------------");
    for (const result of results) {
        if (result.error) {
            console.log(chalk.red.underline(result.name) + "\n " + chalk.red(result.error));
            // the benchmark didn't run, so the run fails, after the other results are printed
            process.exitCode = 1;
            continue;
        }
        console.log(chalk.green.underline(result.name) +
            "\n Ops/sec: " + chalk.bold.magenta(result.hz.toFixed(result.hz < 100 ? 2 : 0)) +
                chalk.dim(' ±' + result.rme.toFixed(2) + '% ') +
                chalk.gray(result.samples + ' samples of ' + result.callsPerSample + (result.callsPerSample === 1 ? ' call.' : ' calls.')));
    }
    console.log("===================");
}
if (typeof exports !== "undefined") {
    exports.benchmarkResultsToConsole = benchmarkResultsToConsole;
}
