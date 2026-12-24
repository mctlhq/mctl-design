#!/usr/bin/env node
// Writes <outDir>/llms.txt, the plain-text entry point for AI agents on
// ui.mctl.ai. Run after `storybook build` (apps/storybook's build:storybook),
// so the file ships in the same image as the sheets it describes.
//
// Everything that can change is read from the repository at build time, not
// written by hand: the version and package list from the package.json files,
// the CDN sheets from apps/storybook/public (what the image actually serves),
// the components from packages/ui/src/components, the brand kit from
// public/brand. A sheet added without a line in SHEETS fails the build rather
// than being listed with no description. No dates: the file only changes when
// what it describes does.
//
// It refuses (exit 1, one-line reason) rather than write a guide that names
// something the build does not serve: mctl.css and global.css must exist for
// the version, and every file the guide links (and the Storybook home page)
// must be a non-blank regular file in <outDir>, the directory nginx serves.
// Links are URL-encoded per path segment, so any file name stays one URL.
//
// Usage: node scripts/build-llms-txt.mjs <outDir> [--public=<dir>]
// --public replaces apps/storybook/public as the source of the sheet list;
// scripts/check-nginx.mjs uses it to test the refusals.
import { lstatSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// existsSync is not enough: a directory named like a file, or a file where the
// version directory should be, would pass it.
// What the guide links must also have content: a zero-byte sheet or page is
// as unusable as a missing one, and so is a text file of only whitespace.
const TEXT = /\.(?:css|html|txt|svg)$/;
const isServable = (p) => {
  const st = statSync(p, { throwIfNoEntry: false });
  if (!st?.isFile() || st.size === 0) return false;
  return !TEXT.test(p) || readFileSync(p, 'utf8').trim() !== '';
};
const isDir = (p) => statSync(p, { throwIfNoEntry: false })?.isDirectory() ?? false;
const fail = (msg) => {
  console.error(`build-llms-txt: ${msg}`);
  process.exit(1);
};

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const outDir = args.find((a) => !a.startsWith('--'));
const publicArg = args.find((a) => a.startsWith('--public='));
if (!outDir) fail('usage: node scripts/build-llms-txt.mjs <outDir> [--public=<dir>]');

const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const rootPkg = readJson('package.json');
const version = rootPkg.version;
const base = rootPkg.homepage.replace(/\/$/, '');
// A link to a served path, each segment URL-encoded: a file named
// logo#dark.svg must not turn into /brand/logo plus a fragment.
const url = (path) => `${base}/${path.split('/').map(encodeURIComponent).join('/')}`;
const repo = rootPkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');

// One line per sheet the CDN serves. The list of sheets comes from the files;
// this only supplies the words.
const SHEETS = {
  'mctl.css':
    'all design tokens as CSS custom properties plus the light/dark theme; follows the system theme unless <html data-theme="light|dark">',
  'global.css': 'body typography and base element styles',
  'prose.css': 'rendered Markdown and documentation text',
  'site.css': 'public-site shell (header, hero, sections, footer), classes prefixed mctl-site-',
  'ecosystem.css': 'shared look of the MCTL product sites, classes prefixed mx-',
};
const describe = (name) => {
  const text = SHEETS[name];
  if (!text) fail(`no description for ${name}; add it to SHEETS`);
  return text;
};

const pub = publicArg
  ? resolve(publicArg.slice('--public='.length))
  : join(root, 'apps/storybook/public');

// No symlinks in what this reads or what nginx serves. The build has none;
// one would make the guide describe, and the image serve, a file from
// somewhere else. Checked before anything is read or written.
const firstSymlink = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) return p;
    if (e.isDirectory()) {
      const found = firstSymlink(p);
      if (found) return found;
    }
  }
  return null;
};
for (const dir of [pub, resolve(outDir)]) {
  const link = lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink()
    ? dir
    : isDir(dir) && firstSymlink(dir);
  if (link) fail(`${link} is a symlink; public/ and the build output must hold only real files`);
}
// In SHEETS order (mctl.css first, it is the one every page needs).
const order = Object.keys(SHEETS);
// Regular files only: a directory named x.css would not serve CSS.
const filesIn = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name);
const cssIn = (dir) =>
  filesIn(dir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => (describe(f), f))
    .sort((a, b) => order.indexOf(a) - order.indexOf(b));
const versionDir = join(pub, version);
if (!isDir(versionDir)) fail(`${versionDir} is not a directory; run pnpm build first`);
const pinned = cssIn(versionDir);
const floating = cssIn(pub);
// The two every page needs; the guide tells readers to load both.
for (const [where, list] of [
  [`${version}/`, pinned],
  ['the unversioned sheets', floating],
]) {
  for (const name of ['mctl.css', 'global.css']) {
    if (!list.includes(name)) fail(`${name} is required in ${where} but missing from ${pub}`);
  }
}
// Everything else in the version directory: the menu script of ecosystem.css,
// the fonts it loads by relative URL, and their licences.
const pinnedOther = filesIn(versionDir)
  .filter((f) => !f.endsWith('.css'))
  .sort();
const brand = filesIn(join(pub, 'brand')).sort();

// Every file the guide links must be in the build output itself, not only in
// the public directory it was copied from.
const linked = [
  ...pinned.map((f) => `${version}/${f}`),
  ...pinnedOther.map((f) => `${version}/${f}`),
  ...floating,
  ...brand.map((f) => `brand/${f}`),
];
const absent = linked.filter((f) => !isServable(join(outDir, f)));
if (absent.length) fail(`not non-empty regular files in ${outDir}: ${absent.join(', ')}`);
// The guide's first link is the Storybook home page.
if (!isServable(join(outDir, 'index.html'))) {
  fail(`${join(outDir, 'index.html')} is not a non-empty regular file; run storybook build first`);
}

// The font variables the theme defines, read from the copy nginx serves.
// mctl.css names the families but carries no @font-face, so a page has to
// load the fonts itself.
const servedMctl = readFileSync(join(outDir, version, 'mctl.css'), 'utf8');
const fontVars = [...new Set([...servedMctl.matchAll(/(--font-[a-z]+):/g)].map((m) => m[1]))];
if (!fontVars.length) fail(`no --font-* variables in ${join(outDir, version, 'mctl.css')}`);

const packages = readdirSync(join(root, 'packages'))
  .sort()
  .map((dir) => ({ dir, pkg: readJson(`packages/${dir}/package.json`) }))
  .filter(({ pkg }) => !pkg.private);
const registries = new Set(packages.map(({ pkg }) => pkg.publishConfig?.registry));
if (registries.size !== 1 || registries.has(undefined)) {
  throw new Error('build-llms-txt: expected every published package to name one registry');
}
const [registry] = registries;
const scope = packages[0].pkg.name.split('/')[0];

const components = readdirSync(join(root, 'packages/ui/src/components'))
  .filter((f) => /^M[A-Za-z0-9]+\.vue$/.test(f))
  .map((f) => f.slice(0, -4))
  .sort();

const exportsOf = (pkg) =>
  Object.keys(pkg.exports ?? {})
    .filter((k) => k !== '.')
    .map((k) => `${pkg.name}/${k.replace(/^\.\//, '')}`);

const lines = [
  '# MCTL design system (ui.mctl.ai)',
  '',
  `> Design tokens, CSS themes and Vue 3 components shared by MCTL products. Current version: ${version}.`,
  '',
  'Any page can use the CSS straight from this host: no package, no build step, CORS open. Builds can also install the packages below.',
  '',
  '## Use the CSS',
  '',
  `Link the sheets by version. A versioned URL (${base}/<version>/<sheet>) never changes; to move to a new version, edit the version in the URL. Current version ${version}:`,
  '',
  ...pinned.map((f) => `- ${url(`${version}/${f}`)}: ${describe(f)}`),
  '',
  ...(pinnedOther.length
    ? [
        `Next to them, the menu script for the ecosystem.css header, the fonts that sheet loads by relative URL and their licences. A page that copies ecosystem.css to its own host copies these from the same version too: ${pinnedOther
          .map((f) => url(`${version}/${f}`))
          .join(', ')}.`,
        '',
      ]
    : []),
  `Load mctl.css first, then global.css. The same sheets without a version (${floating
    .map((f) => url(f))
    .join(', ')}) follow the main branch and change without notice: use them only for previews.`,
  '',
  `mctl.css names the font families (${fontVars.join(', ')}) but loads no font files: load them on the page (the README has the Google Fonts link).`,
  '',
  '## Tokens',
  '',
  'Every colour, surface, accent, font, size and spacing value is a CSS custom property defined by mctl.css. Use the variables (var(--name)) instead of copying their values, so a page follows token changes and both themes.',
  '',
  ...packages
    .filter(({ dir }) => dir === 'tokens')
    .map(
      ({ pkg }) =>
        `The same values as data: ${exportsOf(pkg).join(', ')} in the ${pkg.name} package.`,
    ),
  '',
  `## Packages (${registry}, scope ${scope})`,
  '',
  `GitHub Packages needs a token even to read: put ${scope}:registry=${registry} and an auth token in .npmrc.`,
  '',
  ...packages.map(({ pkg }) => `- ${pkg.name} ${pkg.version}: ${pkg.description}`),
  '',
  `${scope}/ui components: ${components.join(', ')}.`,
  '',
  '## Docs and stories',
  '',
  `- ${base}/: Storybook with the docs and live stories of every component and foundation (a JavaScript app)`,
  `- ${repo}: source, README with consumption details, CHANGELOG per version`,
  '',
  '## Brand',
  '',
  ...brand.map((f) => `- ${url(`brand/${f}`)}`),
  '',
  '## MCTL',
  '',
  '- https://mctl.ai/llms.txt: overview of MCTL and its apps',
  '- https://mctl.ai/agents.json: machine-readable list of MCTL apps and their agent (MCP) endpoints',
  '',
];

const out = resolve(outDir, 'llms.txt');
writeFileSync(out, lines.join('\n'));
console.log(`llms.txt: wrote ${out}`);
