import { serveLocalFonts } from './fonts';
import { publicSitePalette } from '@mctlhq/tokens';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const syne = readFileSync(
  new URL('../../../packages/css/dist/syne-latin-wght-normal.woff2', import.meta.url),
);
const sheet = readFileSync(
  new URL('../../../packages/css/dist/ecosystem.css', import.meta.url),
  'utf8',
).replace('./syne-latin-wght-normal.woff2', 'data:font/woff2;base64,' + syne.toString('base64'));

const menuScript = readFileSync(
  new URL('../../../packages/css/dist/apps-menu.js', import.meta.url),
  'utf8',
);

async function useSheet(page: Page, content = sheet) {
  await page.addStyleTag({ content });
  expect(
    await page.evaluate(async () => (await document.fonts.load('720 24px Syne')).length),
  ).toBeGreaterThan(0);
}

// A reserved scrollbar gutter can make the root scrollWidth smaller
// than its clientWidth on Linux. Test the actual scroll range in both
// directions, including negative scrollLeft on RTL pages.
async function expectNoHorizontalScroll(page: Page) {
  const range = await page.evaluate(() => {
    const root = document.scrollingElement!;
    const original = root.scrollLeft;
    root.scrollLeft = root.scrollWidth;
    const right = root.scrollLeft;
    root.scrollLeft = -root.scrollWidth;
    const left = root.scrollLeft;
    root.scrollLeft = original;
    return right - left;
  });
  expect(range).toBe(0);
}

function rgb(hex: string) {
  return 'rgb(' + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';
}

for (const theme of ['light', 'dark'] as const) {
  test(
    'public document uses the selected palette and keeps its controls visible in ' + theme,
    async ({ page }) => {
      // A standalone consuming page, including a stale class from a host framework.
      await page.setContent(`<!doctype html><html class="mx-site dark" data-theme="${theme}">
      <body><header class="mx-head"><div class="mx-bar">
        <a class="mx-logo" href="/">MCTL</a>
        <nav class="mx-links">
          <button class="mx-wide" popovertarget="directory">Apps</button>
          <div class="mx-picker" id="directory" popover><a href="/">Alice</a></div>
          <a href="/">${'Destination'.repeat(16)}</a><a href="/">Docs</a>
        </nav>
        <div class="mx-tools"><div class="mx-switch">
          <button aria-pressed="true">A</button><button aria-pressed="false">B</button>
        </div></div>
        <button popovertarget="directory" class="mx-menu">M</button>
      </div></header><main>Example</main>
      <footer class="mx-foot"><small>© MCTL</small><nav>
        <a href="/">Docs</a><a href="/privacy">${'Destination'.repeat(16)}</a>
      </nav></footer></body></html>`);
      await useSheet(page);
      await expect(page.locator('.mx-head')).toHaveCSS('box-shadow', 'none');
      for (const width of [320, 961, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
        await expect(page.locator('.mx-tools')).toBeInViewport({ ratio: 1 });
        const palette = publicSitePalette[theme];
        const body = page.locator('body');
        const header = page.locator('.mx-head');
        for (const region of [body, header]) {
          await expect(region).toHaveCSS('background-color', rgb(palette.paper));
          await expect(region).toHaveCSS('color', rgb(palette.ink));
          await expect(region).toHaveCSS('border-image-source', 'none');
        }
        const toggle = page.locator('.mx-switch [aria-pressed=true]');
        await expect(toggle).toHaveCSS('background-color', rgb(palette.card));
        await expect(toggle).toHaveCSS('color', rgb(palette.ink));
        await page.locator('[popovertarget]:visible').click();
        const menu = page.locator('.mx-picker');
        await expect(menu).toBeVisible();
        await expect(menu).toHaveCSS('border-image-source', 'none');
        await expect(menu).not.toHaveCSS('box-shadow', /inset/);
        await expect(menu).toHaveCSS('background-color', rgb(palette.card));
        await expect(menu).toHaveCSS('color', rgb(palette.ink));
        const item = menu.locator('a');
        await page.mouse.move(0, 0);
        await expect(item).toHaveCSS('color', rgb(palette.ink));
        await expect(item).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(item).toHaveCSS('border-image-source', 'none');
        await expect(item).toHaveCSS('box-shadow', 'none');
        await item.focus();
        await expect(item).toHaveCSS('color', rgb(palette.ink));
        await item.hover();
        await expect(item).toHaveCSS('background-color', rgb(palette.soft));
        await expect(item).toHaveCSS('color', rgb(palette.ink));
        await page.keyboard.press('Escape');
        await expectNoHorizontalScroll(page);
      }
    },
  );
}

test('the footer links are one left group with 48px targets at every width', async ({ page }) => {
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  for (const copyright of ['', '<small>© 2026 MCTL</small>']) {
    // "X" is narrower than a target: its box stays as wide as the word, so the
    // gaps look even, and ::after widens only the target.
    await page.setContent(`<!doctype html><html class="mx-site"><body style="margin:0">
      <div class="mx-note"><p>${'Disclaimer text. '.repeat(20)}</p>
        <nav aria-label="Legal"><a href="/">Privacy</a><a href="/">Terms</a></nav></div>
      <footer class="mx-foot">${copyright}<nav aria-label="Footer">
        <a href="/">GitHub</a><a href="/">Contact</a><a href="/">X</a>
      </nav></footer></body></html>`);
    await useSheet(page);
    for (const width of [320, 390, 760, 761, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const [note, foot, nav] = await Promise.all(
        ['.mx-note', '.mx-foot', '.mx-foot nav'].map(box),
      );
      expect([note!.x, note!.width]).toEqual([foot!.x, foot!.width]);
      const links = [];
      for (const link of await page.locator('.mx-foot a').all()) {
        links.push((await link.boundingBox())!);
      }
      for (const [i, link] of links.entries()) {
        expect(link.height).toBeGreaterThanOrEqual(48);
        const prev = links[i - 1];
        if (!prev) continue;
        expect(link.y).toBe(prev.y);
        expect(link.x - (prev.x + prev.width)).toBeCloseTo(28, 0);
      }
      expect(links[0]!.x).toBeCloseTo(nav!.x, 0);
      for (const link of await page.locator('.mx-foot nav a').all()) {
        const target = await link.evaluate((el) =>
          parseFloat(getComputedStyle(el, '::after').width),
        );
        expect(target).toBeGreaterThanOrEqual(47.9);
      }
      await expect(page.locator('.mx-foot nav')).toHaveCSS('margin-left', '0px');
      await expect(page.locator('.mx-foot nav')).toHaveCSS('margin-right', '0px');
      await expect(page.locator('.mx-foot nav')).toHaveCSS('column-gap', '28px');
      await expect(page.locator('.mx-foot nav')).toHaveCSS('justify-content', 'normal');
      if (copyright && width > 760) {
        // One row: the copyright on the edge, the links right after it.
        const small = await box('.mx-foot small');
        expect(small.x).toBeCloseTo(foot!.x, 0);
        expect(small.y + small.height / 2).toBeCloseTo(nav!.y + nav!.height / 2, 0);
        const between = nav!.x - (small.x + small.width);
        expect(between).toBeGreaterThan(0);
        expect(between).toBeLessThanOrEqual(44);
      } else {
        expect(nav!.x).toBeCloseTo(foot!.x, 0);
      }
      await expect(page.locator('.mx-note')).toHaveCSS('text-align', 'start');
      for (const link of await page.locator('.mx-note nav a').all()) {
        const target = (await link.boundingBox())!;
        expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(44);
      }
      await expectNoHorizontalScroll(page);
    }
  }
});

test('on small screens the directory opens under Menu, on the right edge', async ({ page }) => {
  await page.setContent(`<!doctype html><html class="mx-site"><body style="margin:0">
    <header class="mx-head"><div class="mx-bar"><a class="mx-logo" href="/">MCTL</a>
      <nav class="mx-links"><div id="m" class="mx-picker" popover="auto">
        <a href="/">Telegram</a><a href="/">Alice</a><a href="/">Job Feed</a><a href="/">Academy</a></div></nav>
      <button type="button" popovertarget="m" class="mx-menu">=</button></div></header></body></html>`);
  await useSheet(page);
  for (const width of [320, 411, 820, 960]) {
    await page.setViewportSize({ width, height: 800 });
    await page.locator('.mx-menu').click();
    const [bar, trigger, menu] = await Promise.all(
      ['.mx-bar', '.mx-menu', '.mx-picker'].map(
        async (s) => (await page.locator(s).boundingBox())!,
      ),
    );
    expect(menu!.x + menu!.width).toBeCloseTo(bar!.x + bar!.width, 0);
    expect(menu!.y - (trigger!.y + trigger!.height)).toBeCloseTo(8, 0);
    expect(menu!.x).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Escape');
  }
});

test('the bar is lower on low screens and full height on the rest', async ({ page }) => {
  await page.setContent(`<!doctype html><html class="mx-site"><body style="margin:0">
    <header class="mx-head"><div class="mx-bar"><a class="mx-logo" href="/">MCTL</a>
      <button type="button" class="mx-menu">=</button></div></header></body></html>`);
  await useSheet(page);
  for (const [width, height, bar] of [
    [1440, 850, 78],
    [1440, 640, 54],
    [900, 900, 68],
    [411, 800, 66.4],
    [390, 660, 57.42],
    [390, 500, 52],
  ] as const) {
    await page.setViewportSize({ width, height });
    expect((await page.locator('.mx-bar').boundingBox())!.height).toBeCloseTo(bar, 1);
  }
});

test("the service row keeps one line, one height and the bar's edges", async ({ page }) => {
  await page.setContent(`<!doctype html><html class="mx-site" lang="en"><body style="margin:0">
    <header class="mx-head"><div class="mx-bar"><a class="mx-logo" href="/">MCTL</a></div></header>
    <div class="mx-sub"><nav class="mx-sub-bar" aria-label="Service">
      <a class="mx-sub-name" href="/">Service</a>
      <div class="mx-sub-links"><a href="/" aria-current="page">Setup</a><a href="/">Examples</a><a href="/">Access</a></div>
      <a class="mx-button" href="/"><span class="mx-long">Sign in with Google</span><span class="mx-short">Sign in</span></a>
    </nav></div></body></html>`);
  await useSheet(page);
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  for (const width of [320, 390, 760, 761, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const [bar, row, name, link, button] = await Promise.all(
      ['.mx-bar', '.mx-sub-bar', '.mx-sub-name', '.mx-sub-links a', '.mx-button'].map(box),
    );
    expect([row!.x, row!.width, row!.height]).toEqual([bar!.x, bar!.width, 60]);
    expect(name!.x).toBeCloseTo(row!.x, 0);
    expect(button!.x + button!.width).toBeCloseTo(row!.x + row!.width, 0);
    for (const item of [name!, link!, button!]) {
      expect(item.y + item.height / 2).toBeCloseTo(row!.y + 30, 0);
    }
    await expect(page.locator('.mx-long')).toBeVisible({ visible: width > 760 });
    await expectNoHorizontalScroll(page);
  }
  await expect(page.locator('.mx-sub-name')).toHaveCSS('font-family', /^Onest/);
  await expect(page.locator('.mx-logo')).toHaveCSS('font-family', /^Syne/);
});

test('with no data-theme the public palette follows the system, live', async ({ page }) => {
  // [markup attributes of <html>, of a wrapper, the fixed theme or null]
  const cases = [
    ['', '', null],
    ['data-theme="light"', '', 'light'],
    ['data-theme="dark"', '', 'dark'],
    ['', 'data-theme="light"', 'light'],
    ['', 'data-theme="dark"', 'dark'],
    ['class="light"', '', 'light'],
  ] as const;
  for (const [root, wrapper, fixed] of cases) {
    const inner = wrapper ? `<div ${wrapper}><div class="mx-site" id="t">x</div></div>` : 'x';
    const html = wrapper
      ? `<!doctype html><html><body>${inner}</body></html>`
      : `<!doctype html><html ${root.startsWith('class') ? 'class="mx-site light"' : `class="mx-site" ${root}`} id="t"><body>x</body></html>`;
    await page.setContent(html);
    await useSheet(page);
    for (const system of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: system });
      const expected = fixed ?? system;
      const target = page.locator('#t');
      await expect(target).toHaveCSS('color-scheme', expected);
      expect(
        await target.evaluate((el) => getComputedStyle(el).getPropertyValue('--mx-paper')),
      ).toBe(publicSitePalette[expected].paper);
    }
  }
});

test('without popovers all destinations stay in the page and the tab order', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 120 });
  await page.setContent(`<!doctype html><html class="mx-site"><body><header class="mx-head">
     <div class="mx-bar"><nav class="mx-links">
     <button class="mx-wide" popovertarget="mx-apps">Apps</button>
     <a class="mx-fallback" href="#mx-apps">Menu</a>
     <div id="mx-apps" class="mx-picker"><a class="mx-fallback" href="#mx-bar">Close menu</a>
     <a href="/">Telegram</a><a href="/">Alice</a><a href="/">Job Feed</a><a href="/">Academy</a>
     <div class="mx-more"><a href="/">Docs</a></div></div><a href="/">Docs</a></nav>
     <div class="mx-tools"><button>Theme</button></div></div></header>
     <main style="height:200px">Content</main>
     <footer class="mx-foot"><a href="/">GitHub</a></footer></body></html>`);
  // The browser ignores the popover attribute on this path.
  await useSheet(page, sheet.replace('selector(:popover-open)', '(display: unsupported)'));
  await expect(page.locator('.mx-head')).toHaveCSS('position', 'relative');
  const stops = ['Telegram', 'Alice', 'Job Feed', 'Academy', 'Docs', 'Theme', 'GitHub'];
  for (const label of stops) {
    await page.keyboard.press('Tab');
    const item = page.getByText(label, { exact: true }).filter({ visible: true });
    await expect(item).toBeFocused();
    await item.click({ trial: true, timeout: 2500 });
  }
  for (const label of stops.slice(0, -1).reverse()) {
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByText(label, { exact: true }).filter({ visible: true })).toBeFocused();
  }
  await expectNoHorizontalScroll(page);
});

test('the first block keeps its size and spacing whatever the site styles', async ({ page }) => {
  await page.setContent(`<!doctype html><html class="mx-site" lang="en"><style>
      h1 { font: 700 20px serif; margin: 40px; } p { margin: 30px; font-size: 11px; }
      .wrap { width: var(--mx-width); margin-inline: auto; }
    </style><body style="margin:0"><section class="mx-hero wrap">
      <p class="mx-hero-eyebrow">On the web</p>
      <h1 class="mx-hero-title">IT jobs. <em>Matched.</em></h1>
      <p class="mx-hero-lead">See why each role fits.</p>
      <div class="mx-hero-actions"><a class="mx-button" href="/">Try</a><a class="mx-button mx-button--quiet" href="/">Match</a></div>
    </section></body></html>`);
  await useSheet(page);
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  for (const [width, top, title] of [
    [1440, 80, 64],
    [390, 40, 32],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    // Centered in the body: on Linux the reserved scrollbar gutter narrows it,
    // while the viewport and the root's clientWidth keep the full width.
    const available = (await box('body')).width;
    const left = (available - Math.min(1160, available * 0.9)) / 2;
    const parts = ['eyebrow', 'title', 'lead', 'actions'].map((part) => box(`.mx-hero-${part}`));
    const [eyebrow, heading, lead, actions] = await Promise.all(parts);
    for (const part of [eyebrow!, heading!, lead!, actions!]) expect(part.x).toBeCloseTo(left, 0);
    expect(eyebrow!.y).toBeCloseTo(top, 0);
    expect(heading!.y - eyebrow!.y - eyebrow!.height).toBeCloseTo(16, 0);
    expect(lead!.y - heading!.y - heading!.height).toBeCloseTo(20, 0);
    expect(actions!.y - lead!.y - lead!.height).toBeCloseTo(32, 0);
    await expect(page.locator('.mx-hero-title')).toHaveCSS('font-size', `${title}px`);
    const button = await box('.mx-hero-actions .mx-button');
    expect(button.height).toBeCloseTo(44, 0);
    if (width < 540) expect(button.width).toBeCloseTo(actions!.width, 0);
    await expectNoHorizontalScroll(page);
  }
});

test('page parts keep their look whatever the site styles', async ({ page }) => {
  await page.setContent(`<!doctype html><html class="mx-site" lang="en"><style>
      h2 { font: 700 13px serif; border-bottom: 1px solid; padding-bottom: 9px; } a { color: blue; }
      code { font-size: 20px; } pre { padding: 0; } .mx-card { padding: 60px; }
    </style><body><main>
      <section class="mx-section"><h2 class="mx-title">Tools</h2><p>Lead with a <a href="/">link</a>.</p>
      <div class="mx-card"><span class="mx-label">Read</span></div>
      <div class="mx-endpoint"><code>https://academy.mctl.ai/mcp/me</code><button class="mx-button">Copy</button></div>
      <pre><code>a long command that never wraps ${'x'.repeat(200)}</code></pre></section>
    </main></body></html>`);
  await useSheet(page);
  const title = page.locator('.mx-title');
  await expect(title).toHaveCSS('border-bottom-width', '0px');
  for (const [width, size] of [
    [1440, '32px'],
    [390, '24px'],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect(title).toHaveCSS('font-size', size);
    const address = (await page.locator('.mx-endpoint code').boundingBox())!;
    expect(address.height).toBeLessThan(24);
    const row = (await page.locator('.mx-endpoint').boundingBox())!;
    expect(row.height).toBeCloseTo(44, 0);
    await expectNoHorizontalScroll(page);
  }
  const ink = await title.evaluate((node) => getComputedStyle(node).color);
  await expect(page.locator('p a')).toHaveCSS('color', ink);
  await expect(page.locator('.mx-card')).toHaveCSS('border-radius', '8px');
});

test('a document page reads the same whatever the site styles', async ({ page }) => {
  await page.setContent(`<!doctype html><html class="mx-site" lang="en"><style>
      h1, h2 { font: 700 13px serif; border-bottom: 1px solid; } section { padding: 48px 0; }
      p { margin: 30px; font-size: 11px; line-height: 1; } ol { padding: 60px; } li { margin: 40px; }
      th { text-transform: uppercase; } td { border: 4px solid; } summary { padding: 30px; }
    </style><body><main class="mx-doc">
      <h1>Privacy</h1><p>${'What we store and for how long. '.repeat(12)}</p>
      <nav class="mx-toc" aria-label="On this page"><a href="#data" aria-current="true">Data</a><a href="#bare" aria-current="false">Tables</a><a href="#bare" aria-current="">Empty</a><a href="#bare" aria-current="step">Step</a><a href="#bare" aria-current="date">Date</a><a href="#draft" id="hidden-link" hidden>Draft</a></nav>
      <nav class="mx-toc" id="hidden-toc" hidden><a href="#data">Data</a></nav>
      <table id="hidden-table" hidden><tbody><tr><td>Draft</td></tr></tbody></table>
      <section><h2 id="data">Data</h2><ol class="mx-steps"><li>Open</li><li>Add</li><li id="hidden-step" hidden>Later</li></ol></section>
      <div class="mx-table" role="region" aria-labelledby="data" tabindex="0"><table>
        <thead><tr><th>Data</th><th>Why</th><th>Source</th><th>Retention</th></tr></thead>
        <tbody><tr><td>Email</td><td>Sign-in</td><td>GitHub</td><td>Until deletion</td></tr></tbody></table></div>
      <section><table id="bare"><thead><tr><th>Data</th><th>Why</th><th>Source</th><th>Retention</th></tr></thead>
        <tbody><tr><td>Email</td><td>Sign-in</td><td>GitHub</td><td>Until deletion</td></tr></tbody></table></section>
      <div class="mx-tabs" role="tablist"><button role="tab" aria-selected="true">Claude</button><button role="tab" aria-selected="false">Cursor</button></div>
      <div class="mx-faq"><details><summary>Is it safe?</summary><p>Yes.</p></details><details><summary id="hidden-summary" hidden>Draft</summary><p>Later.</p></details></div>
      <div class="mx-callout"><p>Note.</p></div>
      <section class="mx-card" id="card"><h3>Card</h3></section>
    </main></body></html>`);
  await useSheet(page);
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  for (const [width, h1, h2] of [
    [1440, '48px', '26px'],
    [390, '32px', '22px'],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator('h1')).toHaveCSS('font-size', h1);
    await expect(page.locator('h2')).toHaveCSS('font-size', h2);
    await expect(page.locator('h2')).toHaveCSS('border-bottom-width', '0px');
    await expect(page.locator('h1 + p')).toHaveCSS('font-size', '16px');
    expect((await box('h1 + p')).width).toBeLessThanOrEqual(720);
    const heading = await box('h1');
    expect((await box('h1 + p')).y - heading.y - heading.height).toBeCloseTo(16, 0);
    const left = heading.x;
    for (const part of ['h2', '.mx-toc', '.mx-steps', '.mx-table', '.mx-tabs', '.mx-faq'])
      expect((await box(part)).x).toBeCloseTo(left, 0);
    expect((await box('.mx-faq summary')).height).toBeCloseTo(48, 0);
    expect((await box('[role=tab]')).height).toBeGreaterThanOrEqual(44);
    await expectNoHorizontalScroll(page);
  }
  await expect(page.locator('h1')).toHaveCSS('border-bottom-width', '0px');
  await expect(page.locator('th').first()).toHaveCSS('text-transform', 'none');
  await expect(page.locator('td').first()).toHaveCSS('border-left-width', '0px');
  // On a phone the table scrolls inside its own box, not the page.
  const scrolls = await page
    .locator('.mx-table')
    .evaluate((node) => node.scrollWidth > node.clientWidth);
  expect(scrolls).toBe(true);
  // A bare table has no focus target to scroll from, so it wraps to fit.
  const bare = await box('#bare');
  expect(bare.x + bare.width).toBeLessThanOrEqual(390);
  const overflow = (selector: string) =>
    page.locator(selector).evaluate((node) => node.scrollWidth - node.clientWidth);
  expect(await overflow('#bare')).toBe(0);
  await expect(page.locator('#bare')).toHaveCSS('display', 'table');
  for (const id of ['#bare', '.mx-table'])
    await expect(page.locator(id)).toHaveCSS('box-sizing', 'border-box');
  // A section that is a card keeps the card's box.
  await expect(page.locator('#card')).not.toHaveCSS('padding-top', '0px');
  await expect(page.locator('#card')).toHaveCSS('border-top-width', '1px');
  // Only the current section is marked, and step numbers stay beside the text.
  const background = (index: number) =>
    page
      .locator('.mx-toc a')
      .nth(index)
      .evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(await background(0)).not.toBe(await background(1));
  expect(await background(2)).toBe(await background(1));
  expect(await background(3)).toBe(await background(0));
  expect(await background(4)).toBe(await background(0));
  for (const id of [
    '#hidden-toc',
    '#hidden-table',
    '#hidden-step',
    '#hidden-link',
    '#hidden-summary',
  ])
    await expect(page.locator(id)).toBeHidden();
  await expect(page.locator('.mx-steps > li').first()).toHaveCSS('padding-left', '44px');
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  await expect(page.locator('.mx-steps > li').first()).toHaveCSS('padding-right', '44px');
  await expect(page.locator('.mx-steps > li').first()).toHaveCSS('padding-left', '0px');
});

test('small, disabled and hidden buttons keep their state', async ({ page }) => {
  await page.setContent(`<!doctype html><html class="mx-site" lang="en"><body><main>
      <a class="mx-button mx-button--small" id="small" href="/">Open</a>
      <button class="mx-button" id="off" disabled>Save</button>
      <a class="mx-button" id="link" aria-disabled="true">Save</a>
      <button class="mx-button" id="gone" hidden>Gone</button>
    </main></body></html>`);
  await useSheet(page);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator('#small')).toHaveCSS('font-size', '13.6px');
    await expect(page.locator('#small')).toHaveCSS('padding-left', '12.8px');
    expect((await page.locator('#small').boundingBox())!.height).toBeCloseTo(36, 0);
  }
  for (const id of ['#off', '#link']) {
    await page.locator(id).hover({ force: true });
    await expect(page.locator(id)).toHaveCSS('opacity', '0.5');
    await expect(page.locator(id)).toHaveCSS('filter', 'none');
  }
  await expect(page.locator('#gone')).toBeHidden();
});

test('tabbing out of the app directory uncovers the next page link', async ({ page }) => {
  await serveLocalFonts(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    '/iframe.html?id=patterns-public-site--ecosystem&viewMode=story&globals=theme:light',
  );
  await page.waitForFunction(
    () =>
      (window as unknown as { __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } } })
        .__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished',
  );
  await page.locator('.mx-head').evaluate((head) => {
    const link = document.createElement('a');
    link.href = '#content';
    link.textContent = 'Next page';
    link.style.cssText = 'position: fixed; top: 100px; left: 100px';
    head.after(link);
  });
  const trigger = page.locator('.mx-menu');
  await trigger.focus();
  await page.keyboard.press('Enter');
  const menu = page.locator('.mx-picker');
  await expect(menu).toBeVisible();
  const links = menu.locator('a:visible');
  await expect(links).toHaveCount(5);
  for (const link of await links.all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Next page' })).toBeFocused();
  await expect(menu).toBeHidden();
  await page.keyboard.press('Shift+Tab');
  await expect(trigger).toBeFocused();
  await expect(menu).toBeHidden();
});

test('wrapped navigation cannot hide fragments or cover either trigger', async ({ page }) => {
  await page.setViewportSize({ width: 961, height: 800 });
  await page.setContent(`<!doctype html><html class="mx-site" style="font-size:32px"><body style="margin:0">
    <header class="mx-head"><div class="mx-bar">
      <a class="mx-logo" href="/">MCTL</a>
      <nav class="mx-links"><button popovertarget="apps" class="mx-wide">Browse all MCTL apps and services</button>
      <div popover id="apps" class="mx-picker"><a href="#details">App</a><a href="#more">More</a></div>
      <a href="#details">A<br>six<br>line<br>link<br>to<br>details</a></nav>
      <div class="mx-tools"><div class="mx-switch"><button>EN</button><button>RU</button></div>
      <div class="mx-switch"><button>A</button><button>B</button></div></div>
      <button popovertarget="apps" class="mx-menu" aria-label="Menu"><svg width="22" height="22"></svg></button>
    </div></header>
    <main><div style="height:150vh"></div>
    <h2 id="details">Heading</h2><div id="more" style="height:150vh"></div></main></body></html>`);
  await useSheet(page);
  await page.locator('.mx-links > a').click();
  const header = await page.locator('.mx-head').boundingBox();
  const details = await page.locator('#details').boundingBox();
  const viewport = page.viewportSize()!;
  expect(details!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
  expect(details!.y + details!.height).toBeLessThanOrEqual(viewport.height);
  const trigger = page.locator('[popovertarget]:visible');
  for (const direction of ['ltr', 'rtl']) {
    await page.evaluate((value) => {
      document.documentElement.dir = value;
    }, direction);
    for (const [width, height, size] of [
      [1600, 800, 16],
      [961, 800, 32],
      [961, 120, 64],
      [320, 120, 16],
      [640, 120, 32],
      [640, 250, 16],
      [640, 250, 32],
      [480, 250, 32],
      [640, 400, 32],
      [320, 800, 64],
      [320, 120, 64],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        ({ width, size }) => {
          document.body.style.marginInline =
            width === 640 ? '80px' : width === 480 ? '110px' : '0px';
          document.documentElement.style.fontSize = size + 'px';
          window.scrollTo(0, 0);
        },
        { width, size },
      );
      await expectNoHorizontalScroll(page);
      await trigger.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('.mx-picker')).toBeInViewport({ ratio: 1 });
      const panel = (await page.locator('.mx-picker').boundingBox())!;
      const button = (await trigger.boundingBox())!;
      expect(
        panel.x + panel.width <= button.x ||
          button.x + button.width <= panel.x ||
          button.y + button.height <= panel.y,
      ).toBe(true);
      await trigger.click({ trial: true, timeout: 2000 });
      await page.keyboard.press('Tab');
      const first = page.getByRole('link', { name: 'App', exact: true });
      await expect(first).toBeFocused();
      await expect(first).toBeInViewport();
      await page.keyboard.press('Shift+Tab');
      await expect(trigger).toBeFocused();
      await trigger.click({ trial: true, timeout: 2000 });
      await page.keyboard.press('Escape');
    }
  }
});

test('the directory opens on the side with enough room for a late Apps button', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.setContent(`<!doctype html><html class="mx-site" style="font-size:32px">
    <body style="margin:0"><header class="mx-head"><div class="mx-bar"><nav class="mx-links">
    <a href="#docs" style="width:600px">Documentation</a>
    <button popovertarget="apps" class="mx-wide">Apps</button>
    <div popover id="apps" class="mx-picker"><a href="#alice">Alice</a></div>
    </nav></div></header></body></html>`);
  await useSheet(page);
  const trigger = page.locator('.mx-wide');
  for (const dir of ['ltr', 'rtl']) {
    await page.evaluate((dir) => {
      document.documentElement.dir = dir;
    }, dir);
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.locator('.mx-picker');
    await expect(menu).toBeInViewport({ ratio: 1 });
    const panel = (await menu.boundingBox())!,
      button = (await trigger.boundingBox())!;
    if (dir === 'ltr') expect(panel.x + panel.width).toBeLessThan(button.x);
    else expect(panel.x).toBeGreaterThan(button.x + button.width);
    await page.keyboard.press('Tab');
    await expect(menu.locator('a')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await trigger.click({ trial: true, timeout: 2000 });
    await page.keyboard.press('Escape');
  }
});

test('popovers without flip support use inline links after a long desktop label', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 120 });
  await page.setContent(`<!doctype html><html class="mx-site" style="font-size:32px"><body>
    <header class="mx-head"><div class="mx-bar"><nav class="mx-links">
      <a href="#start" style="width:600px">Documentation</a>
      <button class="mx-wide" popovertarget="apps">Apps</button>
      <div id="apps" class="mx-picker" popover>
        <a href="#tg">Telegram</a><a href="#alice">Alice</a><a href="#gm">Job Feed</a><a href="#ac">Academy</a>
      </div>
    </nav></div></header><main><a href="#next">Next</a></main></body></html>`);
  await useSheet(page, sheet.replaceAll('position-try-fallbacks:', 'unsupported-property:'));
  await expect(page.locator('.mx-wide')).toBeHidden();
  for (const link of await page.getByRole('link').all()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await link.click({ trial: true, timeout: 2000 });
  }
  await expect(page.getByRole('link')).toHaveCount(6);
  await expectNoHorizontalScroll(page);
});

test('an open directory follows the visible trigger across breakpoints', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.setContent(`<!doctype html><html class="mx-site"><body style="margin:0">
    <header class="mx-head"><div class="mx-bar"><nav class="mx-links">
      <button class="mx-wide" popovertarget="apps">Browse all MCTL apps and services</button>
      <div id="apps" class="mx-picker" popover>
        <a href="#tg">Telegram</a><a href="#alice">Alice</a><a href="#gm">Job Feed</a><a href="#ac">Academy</a>
      </div>
    </nav><button popovertarget="apps" class="mx-menu">M</button></div></header>
  </body></html>`);
  await useSheet(page);
  const menu = page.locator('.mx-picker');
  const active = page.locator('[popovertarget]:visible');
  await active.click();
  for (const width of [640, 1000, 640]) {
    await page.locator('body').evaluate((el, width) => {
      el.style.marginRight = width === 640 ? '400px' : '0';
    }, width);
    await page.setViewportSize({ width, height: 250 });
    await expect(menu).toBeInViewport({ ratio: 1 });
    const panel = (await menu.boundingBox())!,
      button = (await active.boundingBox())!;
    expect(panel.x + panel.width <= button.x || button.x + button.width <= panel.x).toBe(true);
    await active.click({ trial: true, timeout: 2000 });
  }
  await active.click();
  await expect(menu).toBeHidden();
});

test('a long account name stays on one line in the bar', async ({ page }) => {
  await serveLocalFonts(page);
  await page.setViewportSize({ width: 1200, height: 400 });
  await page.goto(
    '/iframe.html?id=patterns-public-site--with-account-and-language&viewMode=story&globals=theme:light',
  );
  await page.waitForFunction(
    () =>
      (window as unknown as { __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } } })
        .__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished',
  );
  const account = page.locator('.mx-account');
  await expect(account).toBeVisible();
  await account.evaluate((el) => {
    el.textContent = 'ashkovd-a-much-longer-account-name';
  });
  await expect(account).toHaveCSS('white-space', 'nowrap');
  await expect(account).toHaveCSS('overflow', 'hidden');
  await expect(account).toHaveCSS('text-overflow', 'ellipsis');
  const accountBox = await account.boundingBox();
  expect(accountBox).not.toBeNull();
  expect(accountBox!.width).toBeLessThanOrEqual(12 * 16 + 2);
  const lines = await account.evaluate((el) => el.getClientRects().length);
  expect(lines).toBe(1);
});

test('the story closes an open directory and restores keyboard focus on a layout change', async ({
  page,
}) => {
  await serveLocalFonts(page);
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto(
    '/iframe.html?id=patterns-public-site--ecosystem&viewMode=story&globals=theme:light',
  );
  await page.waitForFunction(
    () =>
      (window as unknown as { __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } } })
        .__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished',
  );
  async function resize(width: number) {
    await page.setViewportSize({ width, height: 800 });
    // Media query notifications run in the rendering phase after resize.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  }
  const menu = page.locator('.mx-picker');
  const button = page.locator('[popovertarget]:visible');
  for (const width of [640, 1200]) {
    await button.focus();
    await resize(width);
    await expect(button).toBeFocused();
    await expect(menu).toBeHidden();
  }
  const theme = page.locator('[data-mx-theme=dark]');
  await theme.focus();
  for (const width of [640, 1200]) {
    await resize(width);
    await expect(theme).toBeFocused();
  }
  for (const width of [640, 1200]) {
    await button.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(menu.locator('a').first()).toBeFocused();
    await resize(width);
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }

  await page.locator('.mx-links > a').last().focus();
  await resize(640);
  await expect(button).toBeFocused();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  await expect(menu.locator('.mx-more a').last()).toBeFocused();
  await resize(1200);
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
});

test.describe('apps-menu.js on a plain page', () => {
  const settle = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  // The first link stays on this page, like the current site's own entry.
  async function open(page: Page, height = 800, withScript = true) {
    await page.setViewportSize({ width: 1200, height });
    await page.setContent(`<!doctype html><html class="mx-site"><body style="margin:0">
      <header class="mx-head"><div class="mx-bar"><nav class="mx-links">
        <button popovertarget="apps" class="mx-wide">Apps</button>
        <div popover id="apps" class="mx-picker"><a href="#here">Here</a><a href="#more">More</a></div>
        <a href="#docs">Docs</a></nav>
        <button popovertarget="apps" class="mx-menu">Menu</button></div></header>
      <main><button id="own">Own</button><div style="height:3000px"></div></main></body></html>`);
    await useSheet(page);
    // A second copy must not add a second set of handlers.
    for (const content of withScript ? [menuScript, menuScript] : []) {
      await page.addScriptTag({ content });
    }
    return { menu: page.locator('.mx-picker'), button: page.locator('[popovertarget]:visible') };
  }

  test('a link that keeps the page closes the menu, even if a router stops the click', async ({
    page,
  }) => {
    const { menu, button } = await open(page);
    await page.evaluate(() =>
      document.querySelector('.mx-picker')!.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
      }),
    );
    await button.click();
    await expect(menu).toBeVisible();
    await menu.locator('a').first().click();
    await expect(menu).toBeHidden();
  });

  test('Back closes the menu', async ({ page }) => {
    const { menu, button } = await open(page);
    await page.evaluate(() => history.pushState({}, '', '#two'));
    await button.click();
    await expect(menu).toBeVisible();
    await page.evaluate(() => history.back());
    await expect(menu).toBeHidden();
  });

  // Playwright has no browser controls to tab into, so the key and the loss of
  // focus are played by hand: focus goes nowhere in the document.
  test('Tab out of the page closes the menu, a switch of window does not', async ({ page }) => {
    const { menu, button } = await open(page);
    const leave = (key: string | null) =>
      page.evaluate((pressed) => {
        const from = document.activeElement as HTMLElement;
        if (pressed) {
          from.dispatchEvent(new KeyboardEvent('keydown', { key: pressed, bubbles: true }));
        }
        from.blur();
      }, key);
    await button.focus();
    await page.keyboard.press('Enter');
    await leave(null);
    await expect(menu).toBeVisible();
    await button.focus();
    await leave('Tab');
    await expect(menu).toBeHidden();
  });

  test('focus follows the visible button, and only from the bar', async ({ page }) => {
    const { menu, button } = await open(page);
    for (const start of ['button', 'menu link', 'bar link']) {
      await page.setViewportSize({ width: 1200, height: 800 });
      await settle(page);
      if (start === 'bar link') await page.locator('.mx-links > a').focus();
      else {
        await button.focus();
        if (start === 'menu link') {
          await page.keyboard.press('Enter');
          await page.keyboard.press('Tab');
          await expect(menu.locator('a').first()).toBeFocused();
        }
      }
      await page.setViewportSize({ width: 640, height: 800 });
      await settle(page);
      await expect(menu).toBeHidden();
      await expect(page.locator('.mx-menu')).toBeFocused();
    }
    await page.locator('#own').focus();
    await page.setViewportSize({ width: 1200, height: 800 });
    await settle(page);
    await expect(page.locator('#own')).toBeFocused();
  });

  test('focus on the panel itself keeps the menu open', async ({ page }) => {
    const { menu, button } = await open(page);
    await menu.evaluate((el) => el.setAttribute('tabindex', '0'));
    await button.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(menu).toBeFocused();
    await expect(menu).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(menu.locator('a').first()).toBeFocused();
    await expect(menu).toBeVisible();
  });

  test('a middle click closes the menu, a right click does not', async ({ page }) => {
    const { menu, button } = await open(page);
    await button.click();
    const link = menu.locator('a').first();
    await link.click({ button: 'right' });
    await expect(menu).toBeVisible();
    await link.dispatchEvent('auxclick', { button: 1 });
    await expect(menu).toBeHidden();
  });

  test('a button that a render removed does not pull focus back', async ({ page }) => {
    const { button } = await open(page);
    await button.focus();
    await page.evaluate(() => {
      // Some browsers send no focusout for a removed element.
      addEventListener('focusout', (event) => event.stopImmediatePropagation(), true);
      const head = document.querySelector('.mx-head')!;
      head.replaceWith(head.cloneNode(true));
    });
    await page.setViewportSize({ width: 640, height: 800 });
    await settle(page);
    await expect(page.locator('body')).toBeFocused();
  });

  test('a button hidden in place does not pull focus back later', async ({ page }) => {
    const { button } = await open(page);
    await button.focus();
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('.mx-wide')!.style.display = 'none';
    });
    await settle(page);
    await expect(page.locator('body')).toBeFocused();
    await page.setViewportSize({ width: 640, height: 800 });
    await settle(page);
    await expect(page.locator('body')).toBeFocused();
  });

  test('a bar taller than the window scrolls to its buttons', async ({ page }) => {
    const { button } = await open(page, 300);
    await page.evaluate(() => {
      document
        .querySelector('.mx-menu')!
        .insertAdjacentHTML('beforebegin', '<div style="flex:0 0 100%;height:320px"></div>');
      document.querySelector<HTMLElement>('.mx-bar')!.style.flexWrap = 'wrap';
    });
    await button.focus();
    await page.evaluate(() => scrollTo(0, 900));
    await page.setViewportSize({ width: 640, height: 300 });
    await settle(page);
    const menuButton = page.locator('.mx-menu');
    await expect(menuButton).toBeFocused();
    expect((await page.locator('.mx-head').boundingBox())!.height).toBeGreaterThan(300);
    // Scrolling stops at whole pixels.
    await expect(menuButton).toBeInViewport({ ratio: 0.95 });
  });

  test('another popover button in the bar is not the Apps menu', async ({ page }) => {
    const { menu, button } = await open(page);
    await page.evaluate(() => {
      document
        .querySelector('.mx-menu')!
        .insertAdjacentHTML(
          'beforebegin',
          '<button id="account" popovertarget="mine">Account</button><div popover id="mine">Mine</div>',
        );
    });
    await button.first().focus();
    await page.setViewportSize({ width: 640, height: 800 });
    await settle(page);
    await expect(page.locator('.mx-menu')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible();
    await page.locator('#account').focus();
    await expect(menu).toBeHidden();
  });

  test('a bar that outgrows the window while in use is let go', async ({ page }) => {
    const { menu, button } = await open(page, 300);
    const head = page.locator('.mx-head');
    await button.click();
    await expect(menu).toBeVisible();
    await expect(head).toHaveAttribute('data-mx-fits');
    await page.evaluate(() => {
      document
        .querySelector('.mx-bar')!
        .insertAdjacentHTML('afterbegin', '<div style="flex:0 0 100%;height:320px"></div>');
      document.querySelector<HTMLElement>('.mx-bar')!.style.flexWrap = 'wrap';
    });
    await expect(head).not.toHaveAttribute('data-mx-fits');
    await page.evaluate(() => scrollTo(0, 340));
    await expect(button).toBeInViewport();
  });

  test('padding added to the bar counts towards its size', async ({ page }) => {
    const { button } = await open(page, 300);
    const head = page.locator('.mx-head');
    await button.click();
    await expect(head).toHaveAttribute('data-mx-fits');
    await head.evaluate((el: HTMLElement) => (el.style.paddingTop = '320px'));
    await expect(head).not.toHaveAttribute('data-mx-fits');
  });

  for (const use of ['focus', 'open menu']) {
    test(`a bar in use before the script runs is pinned (${use})`, async ({ page }) => {
      const { button } = await open(page, 300, false);
      if (use === 'focus') await button.focus();
      else await button.click();
      await page.addScriptTag({ content: menuScript });
      await page.evaluate(() => scrollTo(0, 900));
      await expect(page.locator('.mx-head')).toBeInViewport({ ratio: 1 });
    });
  }

  test('a bar control that stays visible keeps its focus', async ({ page }) => {
    await open(page);
    await page.evaluate(() =>
      document
        .querySelector('.mx-links')!
        .insertAdjacentHTML('beforeend', '<button id="stays">Stays</button>'),
    );
    await page.locator('#stays').focus();
    await page.setViewportSize({ width: 640, height: 800 });
    await settle(page);
    await expect(page.locator('#stays')).toBeFocused();
  });

  for (const height of [300, 800]) {
    test(`a change of width does not scroll a page in a ${height}px window`, async ({ page }) => {
      const { button } = await open(page, height);
      await page.evaluate(() => scrollTo(0, 900));
      await button.evaluate((el: HTMLElement) => el.focus({ preventScroll: true }));
      await page.setViewportSize({ width: 640, height });
      await settle(page);
      await expect(page.locator('.mx-menu')).toBeFocused();
      // The narrow bar is about 10px lower, and the browser may make up for that.
      const moved = (await page.evaluate(() => scrollY)) - 900;
      expect(Math.abs(moved)).toBeLessThanOrEqual(12);
    });
  }

  test('a short window keeps the bar on screen while its menu is in use', async ({ page }) => {
    const { menu, button } = await open(page, 300);
    const head = page.locator('.mx-head');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible();
    await page.evaluate(() => scrollTo(0, 900));
    await expect(head).toBeInViewport({ ratio: 1 });
    await expect(menu).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await page.locator('#own').evaluate((el) => el.focus({ preventScroll: true }));
    await expect(head).not.toBeInViewport();
  });
});

const bar = `<header class="mx-head"><div class="mx-bar">
    <a class="mx-logo" href="/">MCTL</a>
    <nav class="mx-links"><button popovertarget="apps" class="mx-wide">Apps</button>
    <div popover id="apps" class="mx-picker"><a href="#details">App</a></div>
    <a href="#details">Details</a></nav>
    <div class="mx-tools">
      <div class="mx-switch"><button>EN</button><button>RU</button></div>
      <a class="mx-account" href="/account">\u00c9dgar</a>
      <div class="mx-switch"><button>Light</button><button>Dark</button></div>
    </div>
    <button popovertarget="apps" class="mx-menu">M</button>
  </div></header>`;
const longPage = `<main><a href="#details">Jump</a><div style="height:3000px"></div>
  <h2 id="details" style="margin:0">Heading</h2><div style="height:3000px"></div></main>`;

test('the bar scrolls away when large text leaves it no room', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 400 });
  await page.setContent(`<!doctype html><html class="mx-site" style="font-size:48px">
    <body style="margin:0">${bar}${longPage}</body></html>`);
  await useSheet(page);
  const header = page.locator('.mx-head');
  expect((await header.boundingBox())!.height).toBeGreaterThan(400);
  await page.evaluate(() => window.scrollTo(0, 2000));
  const box = (await header.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(0);
  await expect(page.locator('html')).toHaveCSS('scroll-padding-top', '0px');
});

test('a viewport exactly 24rem tall does not pin the bar over a fragment', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 480 });
  await page.setContent(`<!doctype html><html class="mx-site" style="font-size:20px">
    <body style="margin:0">${bar}${longPage}</body></html>`);
  await useSheet(page);
  await page.locator('main > a').click();
  const header = (await page.locator('.mx-head').boundingBox())!;
  const target = (await page.locator('#details').boundingBox())!;
  expect(header.y + header.height).toBeLessThanOrEqual(target.y);
  await expect(page.locator('html')).toHaveCSS('scroll-padding-top', '0px');
});

// Both sides of the unstick threshold, and the threshold itself: 24rem is 480px.
for (const height of [479, 480, 481, 482]) {
  test(`a fragment stays clear of the bar in a ${height}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width: 1200, height });
    await page.setContent(`<!doctype html><html class="mx-site" style="font-size:20px">
      <body style="margin:0">${bar}${longPage}</body></html>`);
    await useSheet(page);
    await page.locator('main > a').click();
    const header = (await page.locator('.mx-head').boundingBox())!;
    const target = (await page.locator('#details').boundingBox())!;
    expect(header.y + header.height).toBeLessThanOrEqual(target.y);
  });
}

// A 50px root puts 24rem at 1200px. A host's offset and bar can be taller
// than 1000px, so one pixel of viewport must switch each of them fully.
for (const height of [1200, 1201]) {
  test(`a very tall wrapped bar never covers a fragment at ${height}px`, async ({ page }) => {
    await page.setViewportSize({ width: 1200, height });
    await page.setContent(`<!doctype html>
      <html class="mx-site" style="font-size:50px;--mx-scroll-pad:1050px">
      <body style="margin:0">${bar}${longPage}</body></html>`);
    await useSheet(page);
    await page.addStyleTag({ content: '.mx-head{box-sizing:border-box;height:1050px}' });
    await page.locator('main > a').click();
    const header = (await page.locator('.mx-head').boundingBox())!;
    const target = (await page.locator('#details').boundingBox())!;
    expect(header.y + header.height).toBeLessThanOrEqual(target.y);
  });
}

test('a wrapper .mx-site keeps fragment targets below the sticky bar', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.setContent(`<!doctype html><html><body style="margin:0">
    <div class="mx-site">${bar}${longPage}</div></body></html>`);
  await useSheet(page);
  await page.locator('main > a').click();
  const header = (await page.locator('.mx-head').boundingBox())!;
  const target = (await page.locator('#details').boundingBox())!;
  expect(header.y).toBe(0);
  expect(target.y).toBeGreaterThanOrEqual(header.height);
  expect(target.y + target.height).toBeLessThanOrEqual(800);
});

test('the account row grows with large text instead of clipping glyphs', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.setContent(`<!doctype html><html class="mx-site" style="font-size:96px">
    <body>${bar}</body></html>`);
  await useSheet(page);
  // Where the ink of the name falls inside the clipping box.
  const ink = await page.locator('.mx-account').evaluate((el) => {
    const style = getComputedStyle(el);
    const context = document.createElement('canvas').getContext('2d')!;
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const text = context.measureText('\u00c9dgarjy');
    const content = text.fontBoundingBoxAscent + text.fontBoundingBoxDescent;
    const baseline = (el.clientHeight - content) / 2 + text.fontBoundingBoxAscent;
    return {
      top: baseline - text.actualBoundingBoxAscent,
      bottom: el.clientHeight - baseline - text.actualBoundingBoxDescent,
    };
  });
  expect(ink.top).toBeGreaterThanOrEqual(0);
  expect(ink.bottom).toBeGreaterThanOrEqual(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(
    'hover keeps every label readable and the current page marked in ' + theme,
    async ({ page }) => {
      await page.setViewportSize({ width: 1200, height: 800 });
      await page.setContent(`<!doctype html><html class="mx-site" data-theme="${theme}"><body>
      <header class="mx-head"><div class="mx-bar"><nav class="mx-links">
        <button class="mx-wide">Apps</button>
        <a href="/" aria-current="page">Docs</a><a href="/">Blog</a>
      </nav><div class="mx-tools"><a class="mx-account mx-button" href="/">Sign in</a></div>
      </div></header>
      <main><a class="mx-button" id="filled" href="/">Go</a>
      <button class="mx-button" id="off" disabled>Off</button></main></body></html>`);
      await useSheet(page);
      const palette = publicSitePalette[theme];
      const current = page.locator('.mx-links [aria-current]');
      for (const hover of [false, true]) {
        if (hover) await current.hover();
        await expect(current).toHaveCSS('text-decoration-line', 'underline');
        await expect(current).toHaveCSS('text-decoration-thickness', '2px');
      }
      for (const link of ['.mx-wide', '.mx-links > a:last-child', '.mx-account']) {
        const item = page.locator(link);
        await expect(item).toHaveCSS('text-decoration-line', 'none');
        await item.hover();
        await expect(item).toHaveCSS('text-decoration-line', 'underline');
        await expect(item).toHaveCSS('text-decoration-thickness', '1px');
        await expect(item).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(item).toHaveCSS('color', rgb(palette.ink));
      }
      const filled = page.locator('#filled');
      await expect(filled).toHaveCSS('background-color', rgb(palette.mark));
      await filled.hover();
      await expect(filled).not.toHaveCSS('background-color', rgb(palette.mark));
      await expect(filled).toHaveCSS('color', rgb(palette.paper));
      const off = page.locator('#off');
      await off.hover({ force: true });
      await expect(off).toHaveCSS('background-color', rgb(palette.mark));
    },
  );
}
