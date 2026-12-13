import { serveLocalFonts } from './fonts';
import { publicSitePalette } from '@mctlhq/tokens';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const sheet = readFileSync(
  new URL('../../../packages/css/dist/ecosystem.css', import.meta.url),
  'utf8',
);

function rgb(hex: string) {
  return 'rgb(' + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';
}

for (const theme of ['light', 'dark'] as const) {
  test(
    'public document uses the selected palette and keeps its controls visible in ' + theme,
    async ({ page }) => {
      // A standalone consuming page, including a stale class from a host framework.
      await page.setContent(`<html class="mx-site dark" data-theme="${theme}">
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
      await page.addStyleTag({ content: sheet });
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
        await expect(item).toHaveCSS('color', rgb(palette.accent));
        await page.keyboard.press('Escape');
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
      }
    },
  );
}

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
  await page.addStyleTag({
    content: sheet.replace('@supports not selector(:popover-open)', '@media all'),
  });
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
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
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
  await page.locator('main').evaluate((main) => {
    const link = document.createElement('a');
    link.href = '#content';
    link.textContent = 'Next page';
    link.style.cssText = 'position: fixed; top: 100px; left: 100px';
    main.prepend(link);
  });
  const trigger = page.locator('.mx-menu');
  await trigger.focus();
  await page.keyboard.press('Enter');
  const menu = page.locator('.mx-picker');
  await expect(menu).toBeVisible();
  const links = menu.locator('a:visible');
  await expect(links).toHaveCount(7);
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

test('sticky navigation leaves fragment headings visible and the directory fits at 200% text size', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 800 });
  await page.setContent(`<!doctype html><html class="mx-site"><body style="margin:0">
    <header class="mx-head"><div class="mx-bar">
      <button popovertarget="apps" class="mx-menu">M</button>
      <div popover id="apps" class="mx-picker"><a href="#details">App</a><a href="#more">More</a></div>
    </div></header>
    <main><a href="#details">Details</a><div style="height:150vh"></div>
    <h2 id="details">Heading</h2><div id="more" style="height:150vh"></div></main></body></html>`);
  await page.addStyleTag({ content: sheet });
  await page.locator('#details').evaluate((el) => el.scrollIntoView());
  const header = await page.locator('.mx-head').boundingBox();
  expect((await page.locator('#details').boundingBox())!.y).toBeGreaterThan(header!.height);
  for (const height of [120, 250, 400]) {
    await page.setViewportSize({ width: 640, height });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
      window.scrollTo(0, 0);
    });
    await page.locator('.mx-menu').click();
    await expect(page.locator('.mx-picker')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('link', { name: 'App', exact: true })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
  }
});
