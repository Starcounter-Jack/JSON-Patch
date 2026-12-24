// Updates the generated values in the project home page, `index.html` at the
// repo root.
//
// `index.html` is edited by hand. Only the values wrapped in comments like
// <!--site:version-->3.1.3<!--/site--> are written by this script, from
// master: the version in package.json, the size of the library source, the
// date of the latest release from the npm registry, and the number of npm
// packages that depend on it, from packages.ecosyste.ms.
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

// Dependents: npm has no public API for them, so this is the
// `dependent_packages_count` of packages.ecosyste.ms. It isn't the count
// npmjs.com shows, which no script can read. A third-party service can be
// down or rate-limited, so on any failure the page keeps the count it has,
// with its date, and this script warns. Returns null then
const DEPENDENTS_URL = 'https://packages.ecosyste.ms/api/v1/registries/npmjs.org/packages/fast-json-patch';
const DEPENDENTS_TIMEOUT_MS = 10_000;

async function dependentsCount() {
  try {
    const res = await fetch(DEPENDENTS_URL, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(DEPENDENTS_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const count = (await res.json()).dependent_packages_count;
    if (!Number.isSafeInteger(count) || count < 0) throw new Error(`no count in the answer (${count})`);
    return count;
  } catch (error) {
    console.warn(`site: the dependents count stays as it is. packages.ecosyste.ms: ${error.message}`);
    return null;
  }
}

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthDay = (d) => `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
const isoDate = (d) => d.toISOString().slice(0, 10);
const formatInt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const [publishedAt, bytes, dependents] = await Promise.all([publishTimes(), gzipSize(), dependentsCount()]);
const version = escapeHtml(pkg.version);
const released = publishedAt(pkg.version);
const today = new Date();

// One function per marker. `current` is the marker's text in the page now
const markers = {
  version: () => version,
  // 1 KB = 1,024 bytes, which gives the smaller of the two readings
  size: () =>
    `<abbr title="${formatInt(bytes)} bytes: the ESM build, bundled, minified and gzipped. 1 KB = 1,024 bytes">${(bytes / 1024).toFixed(1)} KB</abbr>`,
  latest: () =>
    released
      ? `<dt>${version} released</dt><dd><time datetime="${isoDate(released)}">${monthDay(released)}, ${released.getUTCFullYear()}</time></dd>`
      : `<dt>${version}</dt><dd>Not released yet</dd>`,
  // Dated when read: ecosyste.ms may have counted a little earlier
  dependents: (current) =>
    dependents === null
      ? current
      : `<abbr title="packages.ecosyste.ms, as of ${monthDay(today)}, ${today.getUTCFullYear()}">${formatInt(dependents)}</abbr>`,
};

const found = new Set();
const html = page.replace(/<!--site:([a-z]+)-->([\s\S]*?)<!--\/site-->/g, (match, key, current) => {
  if (!(key in markers)) fail(`unknown marker in index.html: <!--site:${key}-->`);
  found.add(key);
  return `<!--site:${key}-->${markers[key](current)}<!--/site-->`;
});

for (const key of Object.keys(markers)) {
  if (!found.has(key)) fail(`index.html has no <!--site:${key}--> marker`);
}

await writeFile(pagePath, html);
console.log(
  `site: ${pkg.version} (${released ? isoDate(released) : 'not on npm yet'}), ${(bytes / 1024).toFixed(1)} KB (${formatInt(bytes)} B), ${dependents === null ? 'dependents kept' : `${formatInt(dependents)} dependents`}`,
);
