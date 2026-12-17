// Updates the generated values in the project home page, `index.html` at the
// repo root.
//
// `index.html` is edited by hand. Only the values wrapped in comments like
// <!--site:version-->3.1.3<!--/site--> are written by this script, from
// master: the version in package.json, the size of the library source, and
// the date of the latest release from the npm registry.
//
// GitHub Pages serves master's root as it is, so `index.html` is committed.
// The Site workflow (.github/workflows/site.yml) runs this script when a
// GitHub Release is published, and commits the result to a `site/v<version>`
// branch for a pull request (see "Releasing a new version" in
// CONTRIBUTING.md). Run by hand, it rewrites `index.html` in place: discard
// or commit the change.
//
// Usage: npm run site

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, constants as zlib } from 'node:zlib';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pagePath = join(root, 'index.html');

const fail = (message) => {
  console.error(`site: ${message}`);
  process.exit(1);
};

const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const page = await readFile(pagePath, 'utf8');

// Release date. A version that isn't on npm yet (the commit `npm version`
// makes, before the publish is approved) shows as not released, so run this
// after the publish is approved
async function publishTimes() {
  const res = await fetch('https://registry.npmjs.org/fast-json-patch', {
    headers: { accept: 'application/json' },
  });
  if (!res.ok) fail(`npm registry answered ${res.status}`);
  const times = (await res.json()).time ?? {};
  return (version) => (times[version] ? new Date(times[version]) : null);
}

// Smallest real output: the library's ESM entry bundled and minified, then
// gzipped at level 9. The license comment stays inline, as in the repo's own
// `bundle` script
async function gzipSize() {
  const result = await build({
    entryPoints: [join(root, 'index.mjs')],
    bundle: true,
    format: 'esm',
    minify: true,
    legalComments: 'inline',
    write: false,
    logLevel: 'silent',
  });
  return gzipSync(result.outputFiles[0].contents, { level: zlib.Z_BEST_COMPRESSION }).length;
}

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthDay = (d) => `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
const isoDate = (d) => d.toISOString().slice(0, 10);
const formatInt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const [publishedAt, bytes] = await Promise.all([publishTimes(), gzipSize()]);
const version = escapeHtml(pkg.version);
const released = publishedAt(pkg.version);

// One function per marker. `arg` is the text after the key, if any
const markers = {
  version: () => version,
  // 1 KB = 1,024 bytes, which gives the smaller of the two readings
  size: () =>
    `<abbr title="${formatInt(bytes)} bytes: the ESM build, bundled, minified and gzipped. 1 KB = 1,024 bytes">${(bytes / 1024).toFixed(1)} KB</abbr>`,
  latest: () =>
    released
      ? `<dt>${version} released</dt><dd><time datetime="${isoDate(released)}">${monthDay(released)}, ${released.getUTCFullYear()}</time></dd>`
      : `<dt>${version}</dt><dd>Not released yet</dd>`,
};

const found = new Set();
const html = page.replace(/<!--site:([a-z]+)-->[\s\S]*?<!--\/site-->/g, (match, key) => {
  if (!(key in markers)) fail(`unknown marker in index.html: <!--site:${key}-->`);
  found.add(key);
  return `<!--site:${key}-->${markers[key]()}<!--/site-->`;
});

for (const key of Object.keys(markers)) {
  if (!found.has(key)) fail(`index.html has no <!--site:${key}--> marker`);
}

await writeFile(pagePath, html);
console.log(
  `site: ${pkg.version} (${released ? isoDate(released) : 'not on npm yet'}), ${(bytes / 1024).toFixed(1)} KB (${formatInt(bytes)} B)`,
);
