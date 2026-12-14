#!/usr/bin/env node
// Nested theme and accent scopes resolve to the right palette.
//
// data-theme and data-accent may be set on any element, at any depth, in any
// combination. theme.css used to pair them only on the same element, so
// data-accent inside data-theme="light" got the dark palette and a nested
// data-theme reset the accent. jsdom does not resolve custom properties and
// CI has no browser, so this applies the cascade itself: the selectors
// theme.css uses (:root and attribute compounds), specificity, source order,
// inheritance, and var() with fallbacks and the guaranteed-invalid value.
// Every case runs under both system colour schemes: with no data-theme in the
// chain the theme follows the system, and an explicit one always wins.
// Run after `pnpm build` (it reads packages/css/dist and packages/tokens/dist).
import { existsSync, readFileSync } from 'node:fs';

let tokens;
let defaultAccent;
try {
  ({ tokens, defaultAccent } = await import('../packages/tokens/dist/index.js'));
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  console.error('check-themes: packages/tokens/dist is missing -- run `pnpm build` first.');
  process.exit(1);
}

// Custom-property rules of a sheet, in source order. The array also carries
// `reducedMotion`: what the sheet's reduced-motion block sets, name -> value,
// or null if it has none.
function parseRules(text, scheme = 'dark') {
  let reducedMotion = null;
  let css = text.replace(/\/\*[\s\S]*?\*\//g, ' ');
  // The system-theme block applies under a light system only; in place, so
  // that source order is kept.
  css = css.replace(
    /@media\s*\(prefers-color-scheme:\s*light\)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g,
    (block, inner) => (scheme === 'light' ? inner : ''),
  );
  // The reduced-motion block only zeroes motion durations, which no case
  // reads; drop it, but refuse it if it ever sets anything else.
  css = css.replace(
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g,
    (block, inner) => {
      reducedMotion = {};
      for (const [, name, value] of inner.matchAll(/[{;]\s*([-\w]+)\s*:\s*([^;}]*)/g)) {
        reducedMotion[name] = value.trim();
        if (!name.startsWith('--mctl-motion-')) {
          throw new Error(
            `check-themes: the reduced-motion block sets ${name}; check it here first.`,
          );
        }
      }
      return '';
    },
  );
  // Top-level rules only: any other at-rule would be silently skipped here,
  // so refuse it.
  if (/@(media|supports|layer|scope|container)/.test(css)) {
    throw new Error('check-themes: the sheet has an at-rule; teach this check about it first.');
  }
  const rules = [];
  for (const [, selectorText, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decls = [];
    for (const part of body.split(';')) {
      const i = part.indexOf(':');
      if (i === -1) continue;
      const name = part.slice(0, i).trim();
      // color-scheme is inherited like a custom property, so it resolves
      // the same way.
      if (name.startsWith('--') || name === 'color-scheme') decls.push([name, part.slice(i + 1)]);
    }
    for (const selector of selectorText.split(',').map((t) => t.trim())) {
      rules.push({ selector: parseSelector(selector), decls, order: rules.length });
    }
  }
  rules.reducedMotion = reducedMotion;
  return rules;
}

function parseSelector(text) {
  const parts = text.match(/:where\(:not\(\[[a-z-]+\]\)\)|:root|\[[a-z-]+(?:='[^']*')?\]/g) ?? [];
  if (parts.join('') !== text) {
    throw new Error(`check-themes: unsupported selector "${text}"; extend parseSelector`);
  }
  return parts.map((p) => {
    if (p === ':root') return { root: true };
    // :where() adds no specificity.
    const absent = p.match(/^:where\(:not\(\[([a-z-]+)\]\)\)$/);
    if (absent) return { absent: absent[1] };
    const [, attr, value] = p.match(/^\[([a-z-]+)(?:='([^']*)')?\]$/);
    return { attr, value };
  });
}

const matches = (selector, el) =>
  selector.every((p) => {
    if (p.root) return el.root;
    if (p.absent) return !(p.absent in el.attrs);
    return p.value === undefined ? p.attr in el.attrs : el.attrs[p.attr] === p.value;
  });

// Winning declared value per custom property: specificity, then source order.
function declared(rules, el) {
  const won = new Map();
  for (const rule of rules) {
    if (!matches(rule.selector, el)) continue;
    const rank = [rule.selector.filter((p) => !p.absent).length, rule.order];
    for (const [name, value] of rule.decls) {
      const prev = won.get(name);
      if (
        !prev ||
        rank[0] > prev.rank[0] ||
        (rank[0] === prev.rank[0] && rank[1] >= prev.rank[1])
      ) {
        won.set(name, { value, rank });
      }
    }
  }
  return won;
}

// Computed custom properties for each element of a root-first chain.
// null is the guaranteed-invalid value.
function computeChain(rules, chain) {
  let inherited = new Map();
  for (const el of chain) {
    const own = declared(rules, el);
    const done = new Map();
    const resolving = new Set();
    const valueOf = (name) => {
      if (!own.has(name)) return inherited.get(name) ?? null;
      if (done.has(name)) return done.get(name);
      if (resolving.has(name)) return null; // a cycle is invalid at computed-value time
      resolving.add(name);
      const raw = own.get(name).value.trim();
      const value = raw === 'initial' ? null : substitute(raw, valueOf);
      resolving.delete(name);
      done.set(name, value);
      return value;
    };
    for (const name of own.keys()) valueOf(name);
    inherited = new Map([...inherited, ...done]);
  }
  return inherited;
}

function substitute(value, valueOf) {
  let out = '';
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf('var(', i);
    if (at === -1) {
      out += value.slice(i);
      break;
    }
    out += value.slice(i, at);
    let depth = 0;
    let end = at + 3;
    for (; end < value.length; end++) {
      if (value[end] === '(') depth++;
      else if (value[end] === ')' && --depth === 0) break;
    }
    const inner = value.slice(at + 4, end);
    const comma = inner.indexOf(',');
    const name = (comma === -1 ? inner : inner.slice(0, comma)).trim();
    let resolved = valueOf(name);
    if (resolved === null && comma !== -1) resolved = substitute(inner.slice(comma + 1), valueOf);
    if (resolved === null) return null;
    out += resolved;
    i = end + 1;
  }
  return out.replace(/\s+/g, ' ').trim();
}

const { accent, surface } = tokens;
// Every accent the tokens define; vermilion is an alias of terracotta.
const ACCENTS = Object.keys(accent).filter((name) => name !== 'vermilion');
const THEMES = ['dark', 'light'];
const SCHEMES = THEMES;
const runAll = (text) => SCHEMES.flatMap((scheme) => run(text, scheme));
const scope = (attrs = {}) => ({ root: false, attrs });
const html = (attrs = {}) => ({ root: true, attrs });

// [description, chain below <html>, expected theme, expected accent]
const cases = [
  ['the root default', [], 'dark', defaultAccent],
  [
    'a plain element inherits the nearest scopes',
    [scope({ 'data-theme': 'light' }), scope({ 'data-accent': 'lilac' }), scope()],
    'light',
    'lilac',
  ],
  [
    'data-theme="dark" inside a light, lime scope',
    [scope({ 'data-theme': 'light', 'data-accent': 'lime' }), scope({ 'data-theme': 'dark' })],
    'dark',
    'lime',
  ],
  [
    'four levels, each overriding one of the two',
    [
      scope({ 'data-theme': 'light' }),
      scope({ 'data-accent': 'lilac' }),
      scope({ 'data-theme': 'dark' }),
      scope({ 'data-accent': 'vermilion' }),
    ],
    'dark',
    'terracotta',
  ],
];
// A theme scope with no accent keeps the default one, on <html> and below it.
for (const theme of THEMES) {
  cases.push([
    `<html data-theme="${theme}">`,
    [html({ 'data-theme': theme })],
    theme,
    defaultAccent,
  ]);
  cases.push([
    `${theme} alone keeps the default accent`,
    [scope({ 'data-theme': theme })],
    theme,
    defaultAccent,
  ]);
}
// An unknown or empty data-accent on <html> falls back to the default rather
// than leaving no accent at all; inside a scope it keeps the one around it.
for (const value of ['', 'brand']) {
  cases.push([
    `<html data-accent="${value}"> falls back`,
    [html({ 'data-accent': value })],
    'dark',
    defaultAccent,
  ]);
  cases.push([
    `data-accent="${value}" inside lime keeps lime`,
    [scope({ 'data-accent': 'lime' }), scope({ 'data-accent': value })],
    'dark',
    'lime',
  ]);
}
// The attributes on <html> itself, where the README puts them first.
for (const name of ACCENTS) {
  cases.push([`<html data-accent="${name}">`, [html({ 'data-accent': name })], 'dark', name]);
  cases.push([
    `<html data-theme="light" data-accent="${name}">`,
    [html({ 'data-theme': 'light', 'data-accent': name })],
    'light',
    name,
  ]);
}
// Every theme and accent pair, three ways: on one element, accent inside
// theme, theme inside accent. Derived from the tokens, so an accent added
// there but not wired into theme.css fails here.
for (const theme of THEMES) {
  for (const name of ACCENTS) {
    cases.push(
      [
        `${theme} + ${name} on one element`,
        [scope({ 'data-theme': theme, 'data-accent': name })],
        theme,
        name,
      ],
      [
        `${name} inside ${theme}`,
        [scope({ 'data-theme': theme }), scope({ 'data-accent': name })],
        theme,
        name,
      ],
      [
        `${theme} inside ${name}`,
        [scope({ 'data-accent': name }), scope({ 'data-theme': theme })],
        theme,
        name,
      ],
    );
  }
}

const ROLES = {
  '--accent': 'primary',
  '--accent-highlight': 'highlight',
  '--accent-fg': 'fg',
  '--accent-soft': 'soft',
  '--accent-text': 'text',
};

// Wrong values the sheet produces across all cases under one system scheme.
function run(text, scheme) {
  const rules = parseRules(text, scheme);
  const failures = [];
  for (const [label, chain, explicit, name] of cases) {
    const set = chain.some((el) => el.attrs['data-theme']);
    const theme = set ? explicit : scheme;
    const got = computeChain(rules, chain[0]?.root ? chain : [html(), ...chain]);
    const expect = {
      '--surface-bg': surface[theme].bg,
      'color-scheme': theme,
      '--focus-ring': accent[name][theme].primary,
      ...Object.fromEntries(Object.entries(ROLES).map(([v, r]) => [v, accent[name][theme][r]])),
    };
    for (const [prop, want] of Object.entries(expect)) {
      const have = got.get(prop);
      if (have?.toLowerCase() !== want.toLowerCase()) {
        failures.push(
          `${scheme} system, ${label}: ${prop} is ${have ?? '(invalid)'}, expected ${want} (${theme} ${name})`,
        );
      }
    }
  }
  return failures;
}

// Self-test: the resolver passes a sheet wired the 0.9.0 way and fails one
// with the 0.8.0 same-element pairing, both built from the tokens here.
// The reduced-motion block has to exist and zero every motion duration that
// is not already zero, so deleting it, mistyping a name, or adding a duration
// token without zeroing it fails here rather than silently.
const ZERO = ['0ms', '0s', 'var(--mctl-motion-duration-instant)'];
function motionFailures({ reducedMotion }) {
  if (!reducedMotion) return ['theme.css has no @media (prefers-reduced-motion: reduce) block'];
  const out = [];
  for (const [k, v] of Object.entries(tokens.motion.duration)) {
    if (parseFloat(v) === 0) continue;
    const name = `--mctl-motion-duration-${k}`;
    if (!ZERO.includes(reducedMotion[name])) {
      out.push(`reduced motion: ${name} is ${reducedMotion[name] ?? 'not set'}, expected 0`);
    }
  }
  return out;
}

if (process.argv.includes('--selftest')) {
  const raw = [':root {'];
  for (const theme of THEMES) {
    raw.push(`--mctl-surface-${theme}-bg: ${surface[theme].bg};`);
    for (const name of ACCENTS) {
      for (const role of Object.values(ROLES)) {
        raw.push(`--mctl-accent-${name}-${theme}-${role}: ${accent[name][theme][role]};`);
      }
    }
  }
  raw.push('}');
  const themeBlock = (theme, selector, accentDecls) =>
    `${selector} { color-scheme: ${theme}; --surface-bg: var(--mctl-surface-${theme}-bg); ${accentDecls(theme)} }`;
  const aliases = (name) =>
    name === 'terracotta'
      ? `[data-accent='terracotta'], [data-accent='vermilion']`
      : `[data-accent='${name}']`;
  const roleDecls = (prefix, name, theme) =>
    Object.entries(ROLES)
      .map(([v, r]) => `${prefix(v)}: var(--mctl-accent-${name}-${theme}-${r});`)
      .join(' ');

  const palettes = (theme) =>
    ACCENTS.map((name) => roleDecls((v) => `--_accent-${name}-${ROLES[v]}`, name, theme)).join(' ');
  const system = `@media (prefers-color-scheme: light) { ${themeBlock(
    'light',
    ':root:where(:not([data-theme]))',
    palettes,
  )} }`;
  const wired = [
    ...raw,
    themeBlock('dark', `:root, [data-theme='dark']`, palettes),
    themeBlock('light', `[data-theme='light']`, palettes),
    system,
    ...ACCENTS.map(
      (picked) =>
        `${picked === defaultAccent ? ':root, ' : ''}${aliases(picked)} { ${ACCENTS.map(
          (n) => `--_pick-${n}: ${n === picked ? 'initial' : '/*!*/ /*!*/'};`,
        ).join(' ')} }`,
    ),
    `:root, [data-theme], [data-accent] { ${Object.entries(ROLES)
      .map(
        ([v, r]) =>
          `${v}: ${ACCENTS.map((n) => `var(--_pick-${n}, var(--_accent-${n}-${r}))`).join(' ')};`,
      )
      .join(' ')} --focus-ring: var(--accent); }`,
  ].join('\n');

  const paired = [
    ...raw,
    themeBlock('dark', `:root, [data-theme='dark']`, (t) => roleDecls((v) => v, 'terracotta', t)),
    themeBlock('light', `[data-theme='light']`, (t) => roleDecls((v) => v, 'terracotta', t)),
    ...ACCENTS.flatMap((name) => [
      `${aliases(name)} { ${roleDecls((v) => v, name, 'dark')} }`,
      `${aliases(name)
        .split(', ')
        .map((sel) => `[data-theme='light']${sel}`)
        .join(', ')} { ${roleDecls((v) => v, name, 'light')} }`,
    ]),
    `:root, [data-theme], [data-accent] { --focus-ring: var(--accent); }`,
  ].join('\n');

  const wiredFailures = runAll(wired);
  const pairedFailures = run(paired, 'dark');
  // A sheet that ignores the system, and one whose system block outranks an
  // explicit data-theme="dark" on <html>, must both fail on a light system.
  const ignoring = run(wired.replace(system, ''), 'light');
  const overriding = run(wired.replace(':where(:not([data-theme]))', ''), 'light');

  // The reduced-motion guard: a block that sets anything but motion tokens
  // is refused, one that leaves a duration non-zero fails, and one that
  // zeroes them all passes.
  const motionBlock = (decls) =>
    `${wired}\n@media (prefers-reduced-motion: reduce) { :root { ${decls} } }`;
  const zeroAll = (zero) =>
    Object.keys(tokens.motion.duration)
      .map((k) => `--mctl-motion-duration-${k}: ${zero};`)
      .join(' ');
  const motionProblems = [];
  try {
    parseRules(motionBlock('--mctl-color-ink2: #fff;'));
    motionProblems.push('a reduced-motion block setting --mctl-color-ink2 was accepted');
  } catch (error) {
    if (!error.message.includes('reduced-motion block sets --mctl-color-ink2')) throw error;
  }
  const nonZero = parseRules(motionBlock(`${zeroAll('0ms')} --mctl-motion-duration-slow: 200ms;`));
  if (!motionFailures(nonZero).length) motionProblems.push('a non-zero slow duration passed');
  if (!motionFailures(parseRules(wired)).length)
    motionProblems.push('a sheet with no reduced-motion block passed');
  for (const zero of ZERO)
    motionProblems.push(
      ...motionFailures(parseRules(motionBlock(zeroAll(zero)))).map((f) => `${zero}: ${f}`),
    );

  if (
    wiredFailures.length ||
    !pairedFailures.length ||
    !ignoring.length ||
    !overriding.length ||
    motionProblems.length
  ) {
    console.error('check-themes selftest failed:');
    if (wiredFailures.length)
      console.error(
        `  wired sheet: ${wiredFailures.length} wrong\n    ${wiredFailures.join('\n    ')}`,
      );
    if (!pairedFailures.length)
      console.error('  the 0.8.0 pairing passed; the resolver no longer sees the bug');
    if (!ignoring.length) console.error('  a sheet ignoring the system scheme passed');
    if (!overriding.length) console.error('  a system block beating data-theme passed');
    if (motionProblems.length)
      console.error(`  reduced motion:\n    ${motionProblems.join('\n    ')}`);
    process.exit(1);
  }
  console.log(
    `check-themes: selftest ok (wired sheet passes ${cases.length} cases; the 0.8.0 pairing fails ${pairedFailures.length} values; the reduced-motion guard holds).`,
  );
  process.exit(0);
}

const SHEET = 'packages/css/dist/theme.css';
if (!existsSync(SHEET)) {
  console.error(`check-themes: ${SHEET} is missing -- run \`pnpm build\` first.`);
  process.exit(1);
}
const text = readFileSync(SHEET, 'utf8');
const failures = runAll(text);

failures.push(...motionFailures(parseRules(text)));
if (failures.length) {
  console.log(failures.map((f) => `FAIL ${f}`).join('\n'));
  console.error(
    `\ncheck-themes: ${failures.length} wrong values across ${cases.length} nesting cases.`,
  );
  process.exit(1);
}
console.log(
  `check-themes: all ${cases.length} nesting cases resolve to the right palette under a dark and a light system, and reduced motion zeroes every duration.`,
);
