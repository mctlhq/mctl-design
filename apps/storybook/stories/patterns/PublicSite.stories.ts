// Product section links (Docs, course tabs, setup) sit in the page under the
// product title. They are not a second header. The bar may add only a language
// switch and one account control, and that name stays on one line.
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref, nextTick, onMounted, onUnmounted } from 'vue';
import '@mctlhq/css/ecosystem.css';

function directoryMenu() {
  return document.querySelector<HTMLElement>('.mx-head .mx-picker');
}

function focusDirectoryTrigger() {
  const menu = directoryMenu();
  if (!menu) return;
  const buttons = document.querySelectorAll<HTMLButtonElement>(
    `[popovertarget="${CSS.escape(menu.id)}"]`,
  );
  Array.from(buttons)
    .find((button) => button.getClientRects().length)
    ?.focus();
}

// The disappearing element may still have focus at the media event, or
// the browser can blur it first. Handle either order, including the links
// nested in the mobile directory. Ordinary dismissal must not steal focus.
function restoreHiddenControl(event: FocusEvent) {
  if (
    !event.relatedTarget &&
    event.target instanceof HTMLElement &&
    !event.target.getClientRects().length
  ) {
    restoreDirectoryFocus(event.target);
  }
}

function restoreDirectoryFocus(target: Element | null) {
  const menu = directoryMenu();
  const open = menu?.hidePopover && menu.matches(':popover-open');
  const inside = open && menu.contains(target);
  const trigger = target?.matches('.mx-head [popovertarget]');
  const hiddenLink = target?.matches('.mx-links > a') && !target.getClientRects().length;
  if (inside || trigger || hiddenLink) focusDirectoryTrigger();
}

function closeOnLayoutChange() {
  const menu = directoryMenu();
  restoreDirectoryFocus(document.activeElement);
  if (menu?.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
}

function dismissDirectory(event: FocusEvent) {
  const menu = directoryMenu();
  const target = event.target;
  if (!menu?.hidePopover || !(target instanceof Element) || menu.contains(target)) return;
  if (target.getAttribute('popovertarget') === menu.id) return;
  if (menu.matches(':popover-open')) menu.hidePopover();
}

export default {
  title: 'Patterns/Public Site',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export const Ecosystem: StoryObj = {
  play: async ({ canvasElement }) => {
    const pressed = canvasElement.querySelector<HTMLButtonElement>(
      '[data-mx-theme][aria-pressed="true"]',
    )!;
    const other = canvasElement.querySelector<HTMLButtonElement>(
      '[data-mx-theme][aria-pressed="false"]',
    )!;
    const bar = canvasElement.querySelector('.mx-bar')!;
    const position = () =>
      [pressed, other, bar]
        .map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [x, y, width, height].join(',');
        })
        .join('|');
    await document.fonts.ready;
    const initial = position();
    const paper = () => getComputedStyle(bar).getPropertyValue('--mx-paper').trim();
    const originalPaper = paper();
    for (const button of [other, pressed]) {
      button.click();
      await nextTick();
      if (!paper() || (paper() === originalPaper) !== (button === pressed))
        throw new Error('The public color palette did not follow the selected theme');
      if (button.getAttribute('aria-pressed') !== 'true' || initial !== position())
        throw new Error('Theme selection or layout changed unexpectedly');
    }
    const trigger = Array.from(
      canvasElement.querySelectorAll<HTMLButtonElement>('[popovertarget]'),
    ).find((el) => el.offsetWidth);
    const menu = canvasElement.querySelector<HTMLElement>('.mx-picker')!;
    if (!trigger) {
      const links = menu.querySelectorAll<HTMLAnchorElement>(':scope > a:not(.mx-fallback)');
      if (links.length !== 4 || Array.from(links).some((link) => !link.offsetWidth))
        throw new Error('Missing inline app directory');
      return;
    }
    trigger.click();
    if (
      !menu.matches(':popover-open') ||
      menu.querySelector<HTMLElement>('.mx-fallback')?.offsetWidth ||
      menu.querySelectorAll(':scope > a:not(.mx-fallback)').length !== 4
    )
      throw new Error('Missing app directory');
    const link = menu.querySelector<HTMLElement>(':scope > a:not(.mx-fallback)')!;
    const labelNode = Array.from(link.childNodes).find(
      (node): node is Text => node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim()),
    );
    if (!labelNode) throw new Error('Missing app directory label');
    const label = labelNode.textContent;
    try {
      labelNode.textContent = 'LongDestination'.repeat(8);
      if (menu.scrollWidth > menu.clientWidth) throw new Error('App directory label clipped');
    } finally {
      labelNode.textContent = label;
      menu.hidePopover();
    }
    if (menu.matches(':popover-open')) throw new Error('App directory did not close');
  },
  render: () => ({
    setup() {
      const root = document.documentElement;
      const theme = ref(root.dataset.theme ?? 'light');
      const observer = new MutationObserver(() => {
        theme.value = root.dataset.theme ?? 'light';
      });
      observer.observe(root, { attributeFilter: ['data-theme'] });
      const layout = window.matchMedia('(max-width: 960px)');
      onMounted(() => {
        document.addEventListener('focusin', dismissDirectory);
        document.addEventListener('focusout', restoreHiddenControl);
        layout.addEventListener('change', closeOnLayoutChange);
      });
      onUnmounted(() => {
        layout.removeEventListener('change', closeOnLayoutChange);
        document.removeEventListener('focusin', dismissDirectory);
        document.removeEventListener('focusout', restoreHiddenControl);
        observer.disconnect();
      });
      return { theme };
    },
    template: `
    <div class="mx-site" :data-theme="theme">
      <div class="mx-page" style="min-height:100vh;display:flex;flex-direction:column">
      <header class="mx-head">
  <div class="mx-bar" id="mx-bar">
    <a class="mx-logo" href="https://mctl.ai/" aria-label="MCTL home"><span>M</span>CTL</a>
    <nav class="mx-links" aria-label="MCTL">
      <button type="button" popovertarget="mx-apps" class="mx-wide">Apps <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
      <div id="mx-apps" class="mx-picker" popover="auto">
        <a href="https://tg.mctl.ai/"><span class="mx-glyph tg" aria-hidden="true"></span>Telegram</a>
<a href="https://alice.mctl.ai/en/"><span class="mx-glyph alice" aria-hidden="true"></span>Alice</a>
<a href="https://jf.mctl.ai/"><span class="mx-glyph gm" aria-hidden="true"></span>Job Feed</a>
<a href="https://academy.mctl.ai/"><span class="mx-glyph academy" aria-hidden="true"></span>Academy</a>
<div class="mx-more"><a href="https://mctl.ai/platform/">Platform</a> <a href="https://mctl.ai/approach/">Approach</a> <a href="https://docs.mctl.ai/">Docs</a></div>
      </div>
      <a href="https://mctl.ai/platform/">Platform</a> <a href="https://mctl.ai/approach/">Approach</a> <a href="https://docs.mctl.ai/">Docs</a>
    </nav>
    <div class="mx-tools">
      <div class="mx-switch" role="group" aria-label="Theme">
        <button type="button" data-mx-theme="light" :aria-pressed="theme === 'light'" @click="theme = 'light'" aria-label="Light theme"><svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg></button>
<button type="button" data-mx-theme="dark" :aria-pressed="theme === 'dark'" @click="theme = 'dark'" aria-label="Dark theme"><svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/></svg></button>
</div>
    </div>
        <button type="button" popovertarget="mx-apps" class="mx-menu" aria-label="MCTL menu"><svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18M3 12h18M3 17h18"/></svg></button>
  </div>
</header>
      <main style="width:var(--mx-width);margin:auto;padding:3rem 0">
        <p style="color:var(--mx-accent);font-weight:600">MCTL Design System</p>
        <h1 style="font-size:clamp(2rem,6vw,4rem);letter-spacing:-.04em;line-height:1.1;margin:1rem 0;color:var(--mx-ink)">Public websites</h1>
        <p style="max-width:52ch;color:var(--mx-muted)">Use Syne for headings and body text, Onest for Cyrillic, and Syne at weight 720 for the wordmark. Try both themes or open the app menu.</p>
      </main>
      <div class="mx-note">
        <p>Example disclaimer: an independent MCTL project, not affiliated with the services it connects to.</p>
        <nav aria-label="Legal">
          <a href="https://mctl.ai/privacy/">Privacy</a>
          <a href="https://mctl.ai/contact/">Support</a>
        </nav>
      </div>
      <footer class="mx-foot">
        <nav aria-label="MCTL footer">
          <a href="https://github.com/mctlhq">GitHub</a>
          <a href="https://mctl.ai/contact/">Contact</a>
          <a href="https://mctl.ai/privacy/">Privacy</a>
        </nav>
      </footer>
      </div>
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
    const account = canvasElement.querySelector<HTMLElement>('.mx-account');
    if (!account) throw new Error('Missing account control');
    const name = account.matches('a, button, summary')
      ? account
      : account.querySelector<HTMLElement>('a, button, summary');
    if (!name) throw new Error('Missing account name element');
    name.textContent = 'ashkovd-a-much-longer-account-name';
    if (getComputedStyle(name).whiteSpace !== 'nowrap' || name.getClientRects().length !== 1)
      throw new Error('Account name wrapped');
    const head = canvasElement.querySelector('.mx-head')!;
    const pageNav = canvasElement.querySelector('main nav[aria-label="Telegram"]');
    if (!pageNav || head.contains(pageNav)) throw new Error('Product links belong in the page');
  },
  render: () => ({
    setup() {
      const root = document.documentElement;
      const theme = ref(root.dataset.theme ?? 'light');
      const language = ref('en');
      const observer = new MutationObserver(() => {
        theme.value = root.dataset.theme ?? 'light';
      });
      observer.observe(root, { attributeFilter: ['data-theme'] });
      const layout = window.matchMedia('(max-width: 960px)');
      onMounted(() => {
        document.addEventListener('focusin', dismissDirectory);
        document.addEventListener('focusout', restoreHiddenControl);
        layout.addEventListener('change', closeOnLayoutChange);
      });
      onUnmounted(() => {
        layout.removeEventListener('change', closeOnLayoutChange);
        document.removeEventListener('focusin', dismissDirectory);
        document.removeEventListener('focusout', restoreHiddenControl);
        observer.disconnect();
      });
      return { theme, language };
    },
    template: `
    <div class="mx-site" :data-theme="theme">
      <div class="mx-page" style="min-height:100vh;display:flex;flex-direction:column">
      <header class="mx-head">
        <div class="mx-bar">
          <a class="mx-logo" href="https://mctl.ai/" aria-label="MCTL home"><span>M</span>CTL</a>
          <nav class="mx-links" aria-label="MCTL">
            <button type="button" popovertarget="mx-apps-account" class="mx-wide">Apps <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
            <div id="mx-apps-account" class="mx-picker" popover="auto">
              <a href="https://tg.mctl.ai/">Telegram</a>
              <div class="mx-more"><a href="https://mctl.ai/approach/">Approach</a> <a href="https://mctl.ai/platform/">Platform</a> <a href="https://docs.mctl.ai/">Docs</a></div>
            </div>
            <a href="https://mctl.ai/approach/">Approach</a>
            <a href="https://mctl.ai/platform/">Platform</a>
            <a href="https://docs.mctl.ai/">Docs</a>
          </nav>
          <div class="mx-tools">
            <div class="mx-switch" role="group" aria-label="Language">
              <button type="button" :aria-pressed="language === 'en'" @click="language = 'en'">EN</button>
              <button type="button" :aria-pressed="language === 'ru'" @click="language = 'ru'">RU</button>
            </div>
            <a class="mx-account" href="/account" title="ashkovd">ashkovd</a>
            <div class="mx-switch" role="group" aria-label="Theme">
              <button type="button" data-mx-theme="light" :aria-pressed="theme === 'light'" @click="theme = 'light'" aria-label="Light theme">Light</button>
              <button type="button" data-mx-theme="dark" :aria-pressed="theme === 'dark'" @click="theme = 'dark'" aria-label="Dark theme">Dark</button>
            </div>
          </div>
          <button type="button" popovertarget="mx-apps-account" class="mx-menu" aria-label="MCTL menu"><svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18M3 12h18M3 17h18"/></svg></button>
        </div>
      </header>
      <main style="width:var(--mx-width);margin:auto;padding:2rem 0">
        <h1 style="color:var(--mx-ink)">Telegram</h1>
        <nav aria-label="Telegram">
          <a href="/docs">Docs</a>
          <a href="/platforms">Platforms</a>
        </nav>
      </main>
      <footer class="mx-foot">
        <nav aria-label="MCTL footer">
          <a href="https://github.com/mctlhq">GitHub</a>
          <a href="https://mctl.ai/contact/">Contact</a>
          <a href="https://mctl.ai/privacy/">Privacy</a>
        </nav>
      </footer>
      </div>
    </div>
   `,
  }),
};
