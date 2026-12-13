import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const sheet = readFileSync(
  new URL('../../../packages/css/dist/ecosystem.css', import.meta.url),
  'utf8',
);

for (const theme of ['light', 'dark']) {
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
        const result = await page.evaluate(() => {
          const body = getComputedStyle(document.body);
          const probe = document.createElement('span');
          document.body.appendChild(probe);
          const color = (role: string) => {
            probe.style.color = 'var(--mx-' + role + ')';
            return getComputedStyle(probe).color;
          };
          const matches = body.color === color('ink') && body.backgroundColor === color('paper');
          probe.remove();
          return { matches, overflow: document.documentElement.scrollWidth - innerWidth };
        });
        expect(result).toEqual({ matches: true, overflow: 0 });
      }
    },
  );
}

test('the fragment directory opens and closes without native popovers', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 120 });
  // Simulate older CSS support and the inert popover attribute.
  await page.route('https://example.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html class="mx-site"><body><header class="mx-head">
      <div class="mx-bar" id="mx-bar"><nav class="mx-links">
      <a class="mx-fallback" href="#mx-apps">Menu</a>
      <div id="mx-apps" class="mx-picker"><a class="mx-fallback" href="#mx-bar">Close menu</a>
      <a href="/">Telegram</a></div></nav>
      <div class="mx-tools"><button>Theme</button></div></div></header>
      <main style="height: 200px">Content</main>
      <footer class="mx-foot"><a href="/github">GitHub</a></footer></body></html>`,
    }),
  );
  await page.goto('https://example.test/');
  await page.addStyleTag({
    content: sheet.replace('@supports not selector(:popover-open)', '@media all'),
  });
  const picker = page.locator('.mx-picker');
  await expect(picker).toBeHidden();
  const trigger = page.getByRole('link', { name: 'Menu', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(picker).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Close menu' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Telegram' })).toBeFocused();
  await page.keyboard.press('Tab');
  const theme = page.getByRole('button', { name: 'Theme' });
  await expect(theme).toBeFocused();
  await theme.click({ trial: true });
  await page.keyboard.press('Tab');
  const github = page.getByRole('link', { name: 'GitHub' });
  await expect(github).toBeFocused();
  await expect(picker).toBeHidden();
  await github.click({ trial: true, timeout: 2500 });
  await page.getByRole('link', { name: 'Menu', exact: true }).click();
  await page.getByRole('link', { name: 'Close menu' }).click();
  await expect(picker).toBeHidden();
});
