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
// Usage: node scripts/build-llms-txt.mjs <outDir>
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

// existsSync is not enough: a directory named index.json, or a file where the
// version directory should be, would pass it.
const isFile = (p) => statSync(p, { throwIfNoEntry: false })?.isFile() ?? false;
const isDir = (p) => statSync(p, { throwIfNoEntry: false })?.isDirectory() ?? false;
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = process.argv[2];
if (!outDir) {
  console.error('Usage: node scripts/build-llms-txt.mjs <outDir>');
  process.exit(1);
}

const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const rootPkg = readJson('package.json');
const version = rootPkg.version;
const base = rootPkg.homepage.replace(/\/$/, '');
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
  if (!text) throw new Error(`build-llms-txt: no description for ${name}; add it to SHEETS`);
  return text;
};

const pub = join(root, 'apps/storybook/public');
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
if (!isDir(versionDir)) {
  throw new Error(`build-llms-txt: ${versionDir} is missing; run pnpm build first`);
}
const pinned = cssIn(versionDir);
const floating = cssIn(pub);
// Everything else in the version directory: the fonts ecosystem.css loads by
// relative URL, and their licences.
const pinnedOther = filesIn(versionDir)
  .filter((f) => !f.endsWith('.css'))
  .sort();
// The font variables the theme defines. mctl.css names the families but
// carries no @font-face, so a page has to load the fonts itself.
const fontVars = [
  ...new Set(
    [...readFileSync(join(versionDir, 'mctl.css'), 'utf8').matchAll(/(--font-[a-z]+):/g)].map(
      (m) => m[1],
    ),
  ),
];
if (!fontVars.length) throw new Error('build-llms-txt: no --font-* variables in mctl.css');
const brand = filesIn(join(pub, 'brand')).sort();

// The Storybook index is a real file in the build output; refuse to point
// agents at it if this build did not produce one.
if (!isFile(join(outDir, 'index.json'))) {
  throw new Error(
    `build-llms-txt: ${join(outDir, 'index.json')} is missing; run storybook build first`,
  );
}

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
  ...pinned.map((f) => `- ${base}/${version}/${f}: ${describe(f)}`),
  '',
  ...(pinnedOther.length
    ? [
        `Next to them, the fonts ecosystem.css loads by relative URL and their licences. A page that copies ecosystem.css to its own host copies these from the same version too: ${pinnedOther
          .map((f) => `${base}/${version}/${f}`)
          .join(', ')}.`,
        '',
      ]
    : []),
  `Load mctl.css first, then global.css. The same sheets without a version (${floating
    .map((f) => `${base}/${f}`)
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
  `- ${base}/index.json: machine-readable index of every story and docs page in that Storybook`,
  `- ${repo}: source, README with consumption details, CHANGELOG per version`,
  '',
  '## Brand',
  '',
  ...brand.map((f) => `- ${base}/brand/${f}`),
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
