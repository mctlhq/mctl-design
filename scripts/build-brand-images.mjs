#!/usr/bin/env node
/* global document, innerWidth, innerHeight -- used inside page.evaluate */
// Draws the raster icons and social cards of the public sites from the marks in
// apps/storybook/public/brand, so every site gets the same picture.
//
//   node scripts/build-brand-images.mjs <out-dir>
//
// Each site keeps its own copies: copy <out-dir>/<site>/* into its repository
// and bump the ?v= on its links. Needs the Chromium that Playwright installs
// (pnpm --filter @mctlhq/storybook exec playwright install chromium).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
// Run pnpm build first.
import { publicSitePalette } from '../packages/tokens/dist/index.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const require = createRequire(join(root, 'apps/storybook/package.json'));
const { chromium } = require('@playwright/test');

const outArg = process.argv[2];
if (!outArg) {
  console.error('usage: build-brand-images.mjs <out-dir>');
  process.exit(1);
}

// mctl.ai has a card of its own (the room), so it only gets icons.
const SITES = {
  web: { mark: 'favicon.svg' },
  telegram: {
    mark: 'favicon-telegram.svg',
    name: 'Assistant',
    title: ['Your Telegram,', 'inside your AI assistant'],
    lead: 'Summarise chats, draft replies, and search your history from Claude, ChatGPT, or any MCP client.',
    foot: ['tg.mctl.ai', 'Unofficial client. Not affiliated with Telegram.'],
  },
  alice: {
    mark: 'favicon-alice.svg',
    name: 'Alice',
    title: ['Yandex Alice Smart Home,', 'inside your AI assistant'],
    lead: 'Connect Yandex Smart Home devices to Claude, ChatGPT, Cursor, and other MCP clients.',
    foot: ['alice.mctl.ai', 'Unofficial client. Not affiliated with Yandex.'],
  },
  jobfeed: {
    // No mark of its own yet: the shared one.
    mark: 'favicon.svg',
    name: 'Job Feed',
    title: ['IT jobs,', 'matched to your profile'],
    lead: 'A live dashboard on the web, in ChatGPT and in Claude.',
    foot: ['jf.mctl.ai', 'A2UI · MCP Apps · MCP Events'],
    height: 627,
  },
  academy: {
    mark: 'favicon-academy.svg',
    name: 'Academy',
    title: ['Agentic AI practice,', 'with verified citations'],
    lead: 'Free, open-source scenario practice for Nebius AI certifications: Agentic AI Builder, AI Leader, and AI CloudOps Engineer.',
    foot: ['academy.mctl.ai', 'Open source'],
  },
  docs: {
    mark: 'favicon-docs.svg',
    name: 'Docs',
    title: ['Architecture and guides,', 'from zero to production'],
    lead: 'GitOps service delivery, Vault secrets, MCP connectors, team isolation, and platform operations.',
    foot: ['docs.mctl.ai', 'GitOps · Services · Secrets · Observability'],
  },
};

const { paper, ink, muted, line } = publicSitePalette.dark;
const file = (path, type) => `data:${type};base64,${readFileSync(path).toString('base64')}`;
const css = join(root, 'packages/css/src');
const onest = dirname(require.resolve('@fontsource/onest/package.json'));
const face = (family, weight, path) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(${file(path, 'font/woff2')})}`;
const fonts = [
  face('Syne', '400 800', join(css, 'syne-latin-wght-normal.woff2')),
  face('Space Grotesk', '300 700', join(css, 'space-grotesk-latin-wght-normal.woff2')),
  ...[400, 700].map((w) => face('Onest', w, join(onest, `files/onest-latin-${w}-normal.woff2`))),
].join('');

// The mark inline, so its letter uses the fonts above. Its own style follows
// the color scheme, which the page below fixes to dark. The hexagon spans
// 60..452 of 512; the crop leaves its stroke room.
const mark = (name) =>
  readFileSync(join(root, 'apps/storybook/public/brand', name), 'utf8')
    .replace(/<title>.*?<\/title>/s, '')
    .replace(
      /<svg [^>]*>/,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="32 32 448 448" fill="none">',
    );

const icon = (svg, size, { fill, radius }) =>
  `<style>${fonts}html,body{margin:0;background:transparent}
  div{width:${size}px;height:${size}px;display:grid;place-items:center;background:${paper};border-radius:${radius}}
  svg{width:${fill * 100}%;height:${fill * 100}%}</style><div>${svg}</div>`;

const card = (svg, { name, title, lead, foot }) =>
  `<style>${fonts}html,body{margin:0}
  body{box-sizing:border-box;height:100vh;padding:72px 80px 60px;display:flex;flex-direction:column;background:${paper};color:${ink};font-family:Onest}
  header{display:flex;align-items:center;gap:18px;font-size:34px;line-height:1}
  svg{width:60px;height:60px}
  b{font-family:Syne;font-weight:720;letter-spacing:.01em}
  header span{color:${muted}}
  h1{margin:auto 0 0;font:600 74px/1.08 'Space Grotesk';letter-spacing:-.03em}
  h1 span{display:block;color:${muted}}
  p{margin:28px 0 auto;max-width:860px;font-size:28px;line-height:1.45;color:${muted}}
  footer{display:flex;justify-content:space-between;padding-top:24px;border-top:1px solid ${line};font-size:21px;color:${muted}}
  footer span:first-child{color:${ink}}</style>
  <header>${svg}<b>MCTL</b><span>${name}</span></header>
  <h1>${title[0]}<span>${title[1]}</span></h1><p>${lead}</p>
  <footer>${foot.map((f) => `<span>${f}</span>`).join('')}</footer>`;

// An .ico is a small directory followed by the images; PNG entries are allowed.
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map(({ png }) => png)]);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ colorScheme: 'dark' });
  const draw = async (html, width, height) => {
    await page.setViewportSize({ width, height });
    await page.setContent(`<!doctype html><meta charset="utf-8">${html}`);
    await page.evaluate(async () => {
      await document.fonts.ready;
      const broken = [...document.fonts].filter((f) => f.status === 'error');
      if (broken.length) throw new Error(`font not loaded: ${broken[0].family}`);
      const { scrollWidth, scrollHeight } = document.documentElement;
      if (scrollWidth > innerWidth || scrollHeight > innerHeight) throw new Error('does not fit');
    });
    return page.screenshot({ omitBackground: true });
  };
  for (const [site, spec] of Object.entries(SITES)) {
    const out = join(resolve(outArg), site);
    mkdirSync(out, { recursive: true });
    const svg = mark(spec.mark);
    const save = (name, data) => writeFileSync(join(out, name), data);
    // Phones round these corners themselves.
    const square = { fill: 0.68, radius: '0' };
    save('apple-touch-icon.png', await draw(icon(svg, 180, square), 180, 180));
    save('icon-192.png', await draw(icon(svg, 192, square), 192, 192));
    save('icon-512.png', await draw(icon(svg, 512, square), 512, 512));
    // Launchers crop this one to a circle; the mark stays in the safe middle.
    save('icon-maskable-512.png', await draw(icon(svg, 512, { ...square, fill: 0.56 }), 512, 512));
    // A tab can be light or dark and an .ico cannot tell, hence the tile.
    const tab = [];
    for (const size of [16, 32, 48]) {
      const png = await draw(icon(svg, size, { fill: 0.94, radius: '20%' }), size, size);
      tab.push({ size, png });
    }
    save('favicon.ico', ico(tab));
    if (spec.title) save('og-image.png', await draw(card(svg, spec), 1200, spec.height ?? 630));
    console.log(`brand images: ${site}`);
  }
} finally {
  await browser.close();
}
