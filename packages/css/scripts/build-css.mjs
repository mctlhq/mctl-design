#!/usr/bin/env node
// Assembles the published CSS. theme.css is the self-contained artifact:
// raw token custom properties (from @mctlhq/tokens) inlined ahead of the
// semantic theme layer, so consumers need no @mctlhq/tokens at runtime.
import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { tokens, publicSitePalette, publicChromePalette } from '@mctlhq/tokens';
import { tailwindV4Css } from './tailwind-v4.mjs';

const pkgRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const src = join(pkgRoot, 'src');
const dist = join(pkgRoot, 'dist');
const require = createRequire(import.meta.url);

const version = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8')).version;

const tokensCss = readFileSync(require.resolve('@mctlhq/tokens/tokens.css'), 'utf8');
const semanticCss = readFileSync(join(src, 'theme.css'), 'utf8');
// The version is in the file, not only in the path it happens to be served
// from. A consumer that vendors this sheet (seerrsense does) then records
// exactly what it copied, and a mismatch is readable in a diff rather than
// inferred from HTTP last-modified. Nothing else varies per build — a build
// date here would make every consumer's vendored copy stale on every deploy.
// The light palette again, for a page that sets no data-theme on a light
// system. Generated from the explicit rule so the two cannot drift. :where()
// keeps the specificity of :root, so a host's own :root overrides still win.
function withSystemTheme(css) {
  const rules = [...css.matchAll(/^\[data-theme='light'\] \{\n([^{}]*)^\}\n/gm)];
  if (rules.length !== 1) throw new Error("Expected one [data-theme='light'] rule in theme.css");
  const [rule, body] = rules[0];
  const system = `
/* No data-theme: follow the system. Generated from the rule above. */
@media (prefers-color-scheme: light) {
  :root:where(:not([data-theme])) {
${body.replace(/^(?=.)/gm, '  ')}  }
}
`;
  return css.replace(rule, () => rule + system);
}
const themeCss = `/* @mctlhq/css ${version} — raw tokens + semantic theme layer. */\n${tokensCss}\n${withSystemTheme(semanticCss)}`;

writeFileSync(join(dist, 'theme.css'), themeCss);
// The same marker on every published sheet. A reader told the three move as a
// set will check a vendored global.css the way they check mctl.css, and finding
// no version there makes the set look like a claim rather than a fact.
// telegram.css is here too even though nothing copies it to the CDN: it is a
// public export and mctl-telegram vendors it by hand, so it is the sheet where
// "taken from which version" is asked soonest.
for (const name of [
  'global.css',
  'prose.css',
  'site.css',
  'ecosystem.css',
  'public.css',
  'telegram.css',
]) {
  let body = readFileSync(join(src, name), 'utf8');
  if (name === 'public.css') {
    const marker = '/* @public-chrome */';
    if (body.split(marker).length !== 2) throw new Error('Expected one ' + marker);
    const hex = (role, value) => {
      if (!/^#[a-f0-9]{6}$/i.test(value)) throw new Error('Invalid public chrome color: ' + role);
      return value;
    };
    const rules = [
      `--day-night: ${hex('night', publicChromePalette.night)};`,
      `--day-ivory: ${hex('ivory', publicChromePalette.ivory)};`,
      `--day-ash: ${hex('ash', publicChromePalette.ash)};`,
      `--day-footer: ${hex('footer', publicChromePalette.footer)};`,
      `--day-ink: ${hex('ink', publicChromePalette.ink)};`,
      ...Object.entries(publicChromePalette.products).map(
        ([role, value]) => `--day-${role}: ${hex(role, value)};`,
      ),
    ];
    const indent = body.split(marker)[0].match(/ *$/)[0];
    body = body.replace(marker, rules.join('\n' + indent));
  }
  if (name === 'ecosystem.css') {
    for (const [slot, theme] of [
      ['light', 'light'],
      ['dark', 'dark'],
      ['system-dark', 'dark'],
    ]) {
      const colors = publicSitePalette[theme];
      const marker = `/* @public-${slot} */`;
      if (body.split(marker).length !== 2) throw new Error('Expected one ' + marker);
      const rules = Object.entries(colors).map(([role, value]) => {
        if (!/^#[a-f0-9]{6}$/i.test(value)) throw new Error('Invalid public color: ' + role);
        return `--mx-${role}: ${value};`;
      });
      const indent = body.split(marker)[0].match(/ *$/)[0];
      body = body.replace(marker, rules.join('\n' + indent));
    }
  }
  writeFileSync(join(dist, name), `/* @mctlhq/css ${version} — ${name}. */\n${body}`);
}

const publicFonts = [
  'syne-latin-wght-normal.woff2',
  'syne-OFL.txt',
  'space-grotesk-latin-wght-normal.woff2',
  'space-grotesk-OFL.txt',
];
const publicKit = ['ecosystem.css', 'public.css', ...publicFonts];
for (const name of publicFonts) copyFileSync(join(src, name), join(dist, name));
writeFileSync(join(dist, 'tailwind.css'), tailwindV4Css(tokens, version));

console.log(
  `css: wrote theme.css, global.css, prose.css, site.css, telegram.css, tailwind.css, ${publicKit.join(', ')}`,
);

// Copy mctl.css bundle into the Storybook public dir so it's served at
// https://ui.mctl.ai/mctl.css for CDN consumers (e.g. mctl-telegram).
// Guard: only runs inside the monorepo where the storybook app exists.
//
// This write lands OUTSIDE the package, which is why turbo.json sets
// `cache: false` on `@mctlhq/css#build`. Turbo can only declare `dist/**` as an
// output, so a cache hit would replay dist/ and write nothing here — and
// ci.yml's cleanliness step proves the committed sheets match the sources only
// because the build just rewrote them. Under a replay it would pass having
// verified nothing. Do not re-enable caching for this task.
const storybookPublic = join(pkgRoot, '../../apps/storybook/public');
if (existsSync(storybookPublic)) {
  copyFileSync(join(dist, 'theme.css'), join(storybookPublic, 'mctl.css'));
  copyFileSync(join(dist, 'global.css'), join(storybookPublic, 'global.css'));
  copyFileSync(join(dist, 'prose.css'), join(storybookPublic, 'prose.css'));
  copyFileSync(join(dist, 'site.css'), join(storybookPublic, 'site.css'));
  console.log('css: copied mctl.css, global.css, prose.css, site.css to storybook/public');

  // Second copy under the version, served immutable so a consumer can pin it
  // (#75). /mctl.css keeps floating with main; this one does not move, which
  // is only true because scripts/check-token-version-bump.mjs refuses a change
  // to the token or theme sources that does not also bump the version.
  //
  // These are committed, like public/mctl.css already is, and that is what
  // keeps old pins alive: a build only ever writes the version it is building,
  // so an uncommitted directory would disappear from the image the moment the
  // next release is cut and every URL pinned to the previous one would 404.
  // All three, not only mctl.css. global.css owns body typography and base
  // element styles, so a snippet that pins the theme and leaves global.css
  // floating is pinned in name only — the reader believes they are covered.
  const versioned = join(storybookPublic, version);
  mkdirSync(versioned, { recursive: true });
  for (const name of publicKit) copyFileSync(join(dist, name), join(versioned, name));
  copyFileSync(join(dist, 'theme.css'), join(versioned, 'mctl.css'));
  copyFileSync(join(dist, 'global.css'), join(versioned, 'global.css'));
  copyFileSync(join(dist, 'prose.css'), join(versioned, 'prose.css'));
  // site.css from 0.15.0 on: the shared public-site shell (header, hero,
  // section, footer). Older version directories simply do not have it.
  copyFileSync(join(dist, 'site.css'), join(versioned, 'site.css'));
  console.log(
    `css: copied mctl.css, global.css, prose.css, site.css, ${publicKit.join(', ')} to storybook/public/${version}/`,
  );
}
