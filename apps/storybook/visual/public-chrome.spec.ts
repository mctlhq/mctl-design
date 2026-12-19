import { publicChromePalette } from '@mctlhq/tokens';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const syne = readFileSync(
  new URL('../../../packages/css/dist/syne-latin-wght-normal.woff2', import.meta.url),
);
const grotesk = readFileSync(
  new URL('../../../packages/css/dist/space-grotesk-latin-wght-normal.woff2', import.meta.url),
);
const sheet = readFileSync(
  new URL('../../../packages/css/dist/public.css', import.meta.url),
  'utf8',
)
  .replace('./syne-latin-wght-normal.woff2', 'data:font/woff2;base64,' + syne.toString('base64'))
  .replace(
    './space-grotesk-latin-wght-normal.woff2',
    'data:font/woff2;base64,' + grotesk.toString('base64'),
  );

async function useSheet(page: Page) {
  await page.addStyleTag({ content: sheet });
  expect(
    await page.evaluate(async () => (await document.fonts.load('760 24px Syne')).length),
  ).toBeGreaterThan(0);
}

function rgb(hex: string) {
  return 'rgb(' + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';
}

test('public chrome keeps one bar, one footer, and the hub palette', async ({ page }) => {
  await page.setContent(`<!doctype html><html class="day-site" data-product="telegram">
    <body class="day-site">
      <header class="day-head"><div class="day-wrap">
        <a class="day-logo" href="https://mctl.ai/"><span>M</span>CTL</a>
        <div class="day-tools"><a class="day-account" href="/manage">Manage</a></div>
        <a class="connect-link apps-link" href="https://mctl.ai/#apps">All apps</a>
      </div></header>
      <main class="day-wrap">
        <h1>Ask Claude about your Telegram chats</h1>
        <nav class="page-sections" aria-label="Telegram"><a href="/docs">Docs</a></nav>
        <a class="day-primary" href="/docs">Setup guide</a>
      </main>
      <footer class="day-footer"><div class="day-wrap">
        <a class="day-logo" href="https://mctl.ai/"><span>M</span>CTL</a>
        <nav aria-label="Footer"><a href="https://mctl.ai/contact/">Contact</a><a href="https://mctl.ai/privacy/">Privacy</a></nav>
      </div></footer>
    </body></html>`);
  await useSheet(page);
  await expect(page.locator('header')).toHaveCount(1);
  await expect(page.locator('footer')).toHaveCount(1);
  await expect(page.locator('body')).toHaveCSS('background-color', rgb(publicChromePalette.night));
  await expect(page.locator('body')).toHaveCSS('color', rgb(publicChromePalette.ivory));
  await expect(page.locator('.day-primary')).toHaveCSS(
    'background-color',
    rgb(publicChromePalette.products.telegram),
  );
  await page.locator('html').evaluate((el) => el.removeAttribute('data-product'));
  await page.locator('body').evaluate((el) => el.setAttribute('data-product', 'alice'));
  await expect(page.locator('.day-primary')).toHaveCSS(
    'background-color',
    rgb(publicChromePalette.products.alice),
  );
  for (const width of [390, 768, 1280, 1728]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('.day-head .day-logo')).toBeVisible();
    await expect(page.locator('.apps-link')).toBeVisible();
    await expect(page.locator('.day-account')).toBeVisible();
    await expect(page.locator('.day-footer .day-logo')).toBeVisible();
  }
});
