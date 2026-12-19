// Living public chrome of mctl.ai: one bar, one footer. Product section
// links sit in the page. The bar may add a language switch and one account
// control, and that name stays on one line.
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { nextTick, ref } from 'vue';
import '@mctlhq/css/public.css';

export default {
  title: 'Patterns/Public Chrome',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

const arrow = '→';

export const Hub: StoryObj = {
  play: async ({ canvasElement }) => {
    const headers = canvasElement.querySelectorAll('header');
    const footers = canvasElement.querySelectorAll('footer');
    if (headers.length !== 1 || footers.length !== 1)
      throw new Error('A public page has one header and one footer');
    const apps = canvasElement.querySelector<HTMLAnchorElement>('a.apps-link');
    if (!apps || apps.getAttribute('href') !== 'https://mctl.ai/#apps')
      throw new Error('All apps must open the hub catalog');
    apps.focus();
    if (document.activeElement !== apps) throw new Error('All apps is not keyboard reachable');
  },
  render: () => ({
    template: `
    <div class="day-site">
      <header class="day-head">
        <div class="day-wrap">
          <a class="day-logo" href="https://mctl.ai/" aria-label="MCTL home"><span>M</span>CTL</a>
          <a class="connect-link apps-link" href="https://mctl.ai/#apps">All apps ${arrow}</a>
        </div>
      </header>
      <main class="day-wrap" style="padding:3rem 0">
        <h1>Your world, connected.</h1>
        <p style="color:var(--day-ash);max-width:42ch">Syne marks the wordmark. Space Grotesk sets the heading. Onest carries the page.</p>
      </main>
      <footer class="day-footer">
        <div class="day-wrap">
          <a class="day-logo" href="https://mctl.ai/" aria-label="MCTL home"><span>M</span>CTL</a>
          <nav aria-label="Footer">
            <a href="https://mctl.ai/contact/">Contact</a>
            <a href="https://mctl.ai/privacy/">Privacy</a>
          </nav>
        </div>
      </footer>
    </div>
    `,
  }),
};

export const WithAccountAndLanguage: StoryObj = {
  play: async ({ canvasElement }) => {
    const languages = Array.from(
      canvasElement.querySelectorAll<HTMLButtonElement>('[aria-label="Language"] button'),
    );
    const [english, russian] = languages;
    for (const button of [russian!, english!]) {
      button.click();
      await nextTick();
      if (languages.some((el) => (el.getAttribute('aria-pressed') === 'true') !== (el === button)))
        throw new Error('The language switch did not follow the click');
    }
    const headers = canvasElement.querySelectorAll('header');
    const footers = canvasElement.querySelectorAll('footer');
    if (headers.length !== 1 || footers.length !== 1)
      throw new Error('A public page has one header and one footer');
    const account = canvasElement.querySelector<HTMLElement>('.day-account');
    if (!account) throw new Error('Missing account control');
    account.textContent = 'ashkovd-a-much-longer-account-name';
    if (getComputedStyle(account).whiteSpace !== 'nowrap' || account.getClientRects().length !== 1)
      throw new Error('Account name wrapped');
    account.focus();
    if (document.activeElement !== account)
      throw new Error('Account control is not keyboard reachable');
    const head = canvasElement.querySelector('.day-head')!;
    const pageNav = canvasElement.querySelector('main nav[aria-label="Alice"]');
    if (!pageNav || head.contains(pageNav)) throw new Error('Product links belong in the page');
  },
  render: () => ({
    setup() {
      const language = ref('en');
      return { language };
    },
    template: `
    <div class="day-site" data-product="alice">
      <header class="day-head">
        <div class="day-wrap">
          <a class="day-logo" href="https://mctl.ai/" aria-label="MCTL home"><span>M</span>CTL</a>
          <div class="day-tools">
            <div class="day-lang" role="group" aria-label="Language">
              <button type="button" :aria-pressed="language === 'en'" @click="language = 'en'">EN</button>
              <button type="button" :aria-pressed="language === 'ru'" @click="language = 'ru'">RU</button>
            </div>
            <a class="day-account" href="/account" title="ashkovd">ashkovd</a>
          </div>
          <a class="connect-link apps-link" href="https://mctl.ai/#apps">All apps ${arrow}</a>
        </div>
      </header>
      <main class="day-wrap" style="padding:2rem 0">
        <h1>Control your Yandex Station</h1>
        <nav class="page-sections" aria-label="Alice">
          <a href="/setup">Setup guide</a>
          <a href="/account">Manage access</a>
        </nav>
        <p><a class="day-primary" href="/setup">Connect your assistant</a></p>
      </main>
      <div class="day-note">
        <p>Independent project by MCTL, not affiliated with Yandex.</p>
        <nav aria-label="Alice legal">
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
        </nav>
      </div>
      <footer class="day-footer">
        <div class="day-wrap">
          <a class="day-logo" href="https://mctl.ai/" aria-label="MCTL home"><span>M</span>CTL</a>
          <nav aria-label="Footer">
            <a href="https://mctl.ai/contact/">Contact</a>
            <a href="https://mctl.ai/privacy/">Privacy</a>
          </nav>
        </div>
      </footer>
    </div>
    `,
  }),
};

export const ProductAccents: StoryObj = {
  render: () => ({
    template: `
    <div class="day-site" style="padding:2rem">
      <div class="day-wrap" style="display:grid;gap:1rem">
        <a class="day-primary" data-product="telegram" href="https://tg.mctl.ai/">Telegram</a>
        <a class="day-primary" data-product="jobfeed" href="https://jf.mctl.ai/">Job Feed</a>
        <a class="day-primary" data-product="academy" href="https://academy.mctl.ai/">Academy</a>
        <a class="day-primary" data-product="alice" href="https://alice.mctl.ai/en/">Alice</a>
      </div>
    </div>
    `,
  }),
};
