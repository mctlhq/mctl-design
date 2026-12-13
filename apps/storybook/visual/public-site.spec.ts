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
      </div></header><main>Example</main></body></html>`);
      await page.addStyleTag({ content: sheet });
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
