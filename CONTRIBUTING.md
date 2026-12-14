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

Each of the test suite files contains *Jasmine* unit test suite and *Benchmark.js* performance test suite.

To run *Benchmark.js* performance tests, press "Run Tests" button.

### In Node.js

1. Go to directory where you have cloned the repo
2. Install dev dependencies (Jasmine Node.js module) by running command `npm install`
3. Run test `npm run test`
 - Testing **`core`** only: `npm run test-core`
 - Testing **`duplex`** only: `npm run test-duplex`
4. Run test `npm run bench` (Please, consider performance when making any change)
 - Testing **`core*`* only: `npm run bench-core`
 - Testing **`duplex`** only: `npm run bench-duplex`


## Releasing a new 2.x version

**2.x is released from the `v2` branch**, under the npm dist-tag `latest-2`, so `latest` stays on 3.x. On Node 17 or newer, webpack 4 needs `export NODE_OPTIONS=--openssl-legacy-provider`.

1. Make sure that the tests pass: `npm ci && npm test`. `npm test` rewrites `test/spec/webpack/importSpec.build.js`; restore it with `git restore test`, as `npm version` needs a clean tree.
2. Execute `npm version patch --ignore-scripts=false`. Its `version` script builds `dist/` and adds it to the version commit. `.npmrc` sets `ignore-scripts=true`, which would skip that script, and `sign-git-tag=true`, so the tag is signed with your GPG key.
3. Push the version commit to a branch, open a pull request to `v2`, and merge it with "Create a merge commit", so the tagged commit is on `v2`.
4. Call `git push origin v<version>` to push the tag. It starts this branch's [Release workflow](.github/workflows/release.yml).
5. Approve the `publish` job, check the staged version (its integrity, and that its tag is `latest-2`), and approve it on npm with 2FA, as in [`CONTRIBUTING.md` on `master`](https://github.com/Starcounter-Jack/JSON-Patch/blob/master/CONTRIBUTING.md#releasing-a-new-version). Don't run `npm publish` yourself.
6. Call `npm view fast-json-patch dist-tags` to verify that `latest-2` moved and `latest` didn't.
7. Explain the changes in [GitHub Releases](https://github.com/Starcounter-Jack/JSON-Patch/releases), without "Set as the latest release".
