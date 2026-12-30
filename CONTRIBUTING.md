# Contributing

## Making changes in TypeScript

Make sure that you edit the source files in TypeScript (`*.ts`) files.

To install the TypeScript compiler, run `npm install -g typescript`.

You can build TypeScript to JavaScript using the [`TypeScript compiler`](https://www.typescriptlang.org/docs/tutorial.html)
(and run it with npm script: `npm run tsc`).

## Testing

### In a web browser

#### Testing

 - Load `test/` in your web browser

The page runs the *Jasmine* unit tests, and shows each *tinybench* performance suite.

To run a performance suite, press its "Run … benchmarks" button.

#### Automated, in Chromium, Firefox and WebKit

1. Download the browsers once: `npx playwright install` (on Linux, `npx playwright install --with-deps` also installs the system libraries they need)
2. Run `npm run test-browser`

### In Node.js

1. Go to directory where you have cloned the repo
2. Install dev dependencies (Jasmine Node.js module) by running command `npm install`. Use npm 11.10.0 or newer, as older versions ignore the `min-release-age` setting in `.npmrc`.
3. Run test `npm run test`
 - Testing **`core`** only: `npm run test-core`
 - Testing **`duplex`** only: `npm run test-duplex`
 - Testing the browser bundles in `dist/`: `npm run build && npm run test-dist`
4. Run test `npm run bench` (Please, consider performance when making any change)
 - Testing **`core*`* only: `npm run bench-core`
 - Testing **`duplex`** only: `npm run bench-duplex`
5. To measure what a change costs, compare two builds: `npm run bench-compare -- <base> <head>`, where each is a package directory with a built `commonjs/` (`npm run tsc-common`), such as a worktree of `master` and one of your branch. It runs them in turns, 15 rounds of fresh processes, with a copy of `<base>` as a third build to show the noise. It takes about a quarter of an hour; how to read it is in `test/lib/benchmark_compare.mjs`.


## Releasing a new version

Start from an up-to-date `master` whose last [Test run](https://github.com/Starcounter-Jack/JSON-Patch/actions/workflows/test.yml?query=branch%3Amaster) passed. Don't break too much: see [how many projects depend on this](https://www.npmjs.com/browse/depended/fast-json-patch).

1. Run `npm run release <patch|minor|major>`. It takes any [`npm version`](https://docs.npmjs.com/cli/commands/npm-version) arguments, such as `npm run release -- prerelease --preid=beta`, and pushes the version commit to the `release` branch.
2. [Open the pull request](https://github.com/Starcounter-Jack/JSON-Patch/compare/release?expand=1). Run the tests in your own browsers too: start `npm run serve -- -c-1` and open http://localhost:5000/test/.
3. Once all pass, merge it with **"Create a merge commit"**, so the tagged commit is on `master`. If a check fails, don't add a commit to `release`, as the tag wouldn't include it: give up on the version (see below) and start again.
4. Run `npm run release-tag`. A pushed tag can't be moved or deleted.
5. Approve the `publish` job of the [Release workflow](.github/workflows/release.yml), which stages the package on npm. Don't run `npm publish` yourself.
6. Check that the staged version's integrity matches the workflow's run summary, then approve it with 2FA, in the package's "Staged Packages" tab on npmjs.com.
7. Publish a [GitHub Release](https://github.com/Starcounter-Jack/JSON-Patch/releases/new) for the tag. "Generate release notes" is a start; check its "Previous tag", as 2.x releases are in the same list. For a prerelease, tick "Set as a pre-release".
8. Open and merge the project page's update: the [Site workflow](.github/workflows/site.yml)'s run summary links to the pull request.

To give up on a version before the merge, delete the `release` branch on GitHub, and run `git reset --hard origin/master && git tag -d v<version>`.
