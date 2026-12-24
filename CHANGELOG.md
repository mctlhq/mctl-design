# Changelog

All `@mctlhq/*` packages, the Docker image and the CDN sheets share one
version. Versions follow semver with no `v` prefix. `ui.mctl.ai/<version>/`
serves each version's CSS immutably as soon as it reaches `main`; the npm
packages are published to GitHub Packages when the version is tagged.

0.6.0 and 0.7.0 reached the CDN but were never tagged, so GitHub Packages
goes from 0.5.0 straight to 0.8.0. Their changes are listed under their own
headings below and are all included in 0.8.0.

## 0.29.0 — 2026-12-24

One Apps menu script for every public site, and no orange in their icons.

### Added

- `apps-menu.js` (`@mctlhq/css/apps-menu.js`, `ui.mctl.ai/0.29.0/apps-menu.js`): the behaviour of the Apps menu, until now a separate copy on each site. It closes the menu after a link is followed, on Back and when Tab leaves it, and keeps keyboard focus when the 960px breakpoint swaps the two buttons.
- `scripts/build-brand-images.mjs` draws the PNG and ICO icons and the social cards of the public sites from the shared marks.

### Changed

- `/brand/favicon.svg`, its academy, alice, docs, telegram and web variants, `/brand/favicon.ico` and `/brand/apple-touch-icon.png` are ink instead of terracotta. The portal and SeerrSense marks and the sidebar wordmarks are not affected.

### Fixed

- `ecosystem.css`: in a short window, where the bar scrolls away, it stays on screen while the Apps menu or its button is in use.

## 0.28.0 — 2026-12-23

### Changed

- `publicSitePalette`: `accent` and `mark` are now the ink color, so public sites have no orange buttons, current items, focus rings or link underlines. Buttons are light on dark and dark on light. The variable names stay. The dashboard and `data-accent` are not affected.
- `ecosystem.css`: links in the header, the section bar, the footer and `.mx-note` go to ink with a thin underline on hover; the current page has a 2px underline; the wordmark dims.
- `ecosystem.css`: `.mx-callout--warn` has an amber border.

### Added

- `ui.mctl.ai/llms.txt` for AI agents: how to link the CSS by version, the tokens, the packages, the docs. `build:storybook` writes it from the package.json files, the committed CDN sheets, the component sources and the brand kit, so it follows each version without a hand edit.
- `ui.mctl.ai/robots.txt`: allows everything except the Storybook preview frame (`/iframe.html`).

### Fixed

- `ui.mctl.ai` no longer answers unknown paths with a file extension (`/sitemap.xml`, `/index.md`, `/favicon.ico`, `/x.pdf`, any other) with the Storybook page and HTTP 200; they are 404. Paths without an extension still open Storybook. `pnpm check:nginx` (in CI) runs the real `nginx.conf` in the runtime image to keep it so.

## 0.27.0 — 2026-12-19

One look for documents on every public site.

### Added

- `ecosystem.css`: `.mx-doc` for docs, setup, privacy and terms pages. Headings, text, lists and tables inside it need no class, so generated HTML fits. Text keeps a 45rem reading width and tables may be wider.
- `ecosystem.css`: `.mx-toc`, `.mx-steps`, `.mx-table`, `.mx-tabs`, `.mx-faq`, `.mx-callout` and `.mx-updated`. The sites drew each of these differently.

## 0.26.0 — 2026-12-19

One first block and one set of page parts for every product site.

### Added

- `ecosystem.css`: `.mx-hero` with `.mx-hero-eyebrow`, `.mx-hero-title`, `.mx-hero-lead` and `.mx-hero-actions`. The four product sites each set their own sizes and spacing here, so the first screen moved between them. Buttons in the actions are 44px tall and take the full width up to 540px.
- `ecosystem.css`: `.mx-section`, `.mx-title` and `.mx-label` for the sections under the first block, and `.mx-card`.
- `ecosystem.css`: `.mx-endpoint`, an address with its copy button on one line at every width, and `.mx-stats`, one or two figures as a line of text.
- `ecosystem.css`: links without a class, inline code and `pre` inside `main` of a `.mx-site` page look the same on every site.
- `ecosystem.css`: `.mx-button--small` (36px), and disabled and `hidden` states for `.mx-button`.

### Changed

- `ecosystem.css`: `.mx-button` is 44px tall on a page. In the service row it stays 40px.
- `ecosystem.css`: `.mx-site` sets the text font, page, text and line tokens of `mctl.css` to this sheet's palette, so a site that loads both needs no mapping. `MButton` takes the same font and corners there.

## 0.25.0 — 2026-12-19

One service row and one footer for every product site.

### Added

- `ecosystem.css`: `.mx-sub`, the row under `.mx-head` with a service's own name, sections and action. It is 60px tall, on the bar's width, with one text size. Up to 760px the sections scroll sideways between the name and the action.
- `ecosystem.css`: `.mx-button` (the sign-in) and `.mx-button--quiet`, 40px tall, with optional `.mx-long` / `.mx-short` labels.
- `ecosystem.css`: `.mx-legal`, the small print inside `.mx-foot`, on a line of its own under the links.

### Changed

- `ecosystem.css`: headings are Space Grotesk and text is Onest, as on mctl.ai. Both used to be Syne, which is now only the wordmark (`--mx-brand`). New variables: `--mx-display` for headings. Space Grotesk is served beside Syne.
- `ecosystem.css`: the wordmark is one color, the text color. Its M used to be terracotta.
- `ecosystem.css`: the bar is lower on low screens: 54px in a wide window up to 660px tall, and down to 52px on phones shorter than about 760px. mctl.ai uses the same rule, so the wordmark keeps its place.
- `ecosystem.css`: up to 960px the app directory opens under the Menu button, on the page's right edge. It used to open beside the button, over the middle of the page. With no room below it still does.
- `ecosystem.css`: `.mx-foot` links are as wide as their words, so the gaps are even. The 48px target stays, on `::after`.

## 0.24.0 — 2026-12-14

Shared small print for the public sites, and a system theme that needs no script.

### Added

- `ecosystem.css`: `.mx-note`, the small, muted, left-aligned note above `.mx-foot`, on the footer's width. It takes paragraphs and an optional `nav` of links with 44px targets.

### Changed

- `ecosystem.css`: the `.mx-foot` links are one group on the content's left edge at every width, 1.75rem apart, and every footer link is at least 48px by 48px. A footer that keeps its `<small>` now has the links right after it on wider screens (they used to sit at the right end) and on their own row up to 760px. An app can drop its local `.mx-foot nav` override.
- `theme.css` (`mctl.css`): with no `data-theme` on `<html>`, a light system now gets the light palette. It used to be dark. A page that must stay dark has to set `data-theme="dark"`.
- `ecosystem.css`: with no `data-theme` on `.mx-site` or around it, a dark system now gets the dark palette. It used to be light. A page that must stay light has to set `data-theme="light"`.
- `telegram.css` is unchanged: a Mini App takes its theme from Telegram.

## 0.23.1 — 2026-12-14

The public bar no longer covers a fragment target in a viewport just over 24rem tall: the root keeps its scroll padding whenever the bar is pinned. 0.23.0 reached the CDN but was not tagged; pin 0.23.1 instead.

## 0.23.0 — 2026-12-14

The public bar is sticky in viewports taller than 24rem and scrolls away at that height and below. The document root gets scroll padding so fragment links stay visible; hosts with a wrapper `.mx-site` set `--mx-scroll-pad` on the root. An account control in the bar keeps a long name on one line with ellipsis. The app menu can show the same colored marks as mctl.ai: `.mx-glyph` with `tg`, `alice`, `gm` or `academy`, using `--mx-blue`, `--mx-violet`, `--mx-amber` and `--mx-green`.

## 0.22.0 — 2026-12-13

Opt-in public site styles, the Syne variable font and a working Storybook header and footer example. Existing site and dashboard defaults are unchanged.

## 0.21.0 — 2026-11-14

Card, button and select primitives for course catalogues (the academy's
course cards and header course switcher), so consumers stop building them
locally. Every addition is opt-in; existing markup renders as before.

### Added

- `MCard`: a `media` slot rendered full bleed above the header (no padding,
  no divider, clipped by the card radius), an `actions` slot (a button row
  under the body that wraps on narrow widths), `as` (default `div`; e.g.
  `article`, `a` or `RouterLink`), `interactive` (stronger border and
  `--shadow-md` on hover and focus-within, the shared focus ring when the card
  itself is focused) and `font` (`mono` by default; `sans` sets
  `--font-display`).
- `MButton`: a `neutral` variant, filled with `--surface-fg` and lettered in
  `--surface-bg` (dark on paper, light on ink), with hover and active fills
  mixed 85% and 75% toward the page. `check:contrast` now measures all three
  states in both themes.
- `MSelect`: options take `disabled`, and `size="sm"` sets the 32px
  `--mctl-control-height-sm`.
- `site.css`: `.mctl-site-header__context--select`, for a `<select>` or an
  `MSelect size="sm"` in the header context slot. It keeps the `/` separator,
  drops the button padding, sets the select in the display family at
  `--site-nav-size`, focuses with `--control-focus-shadow` (no outline ring),
  and is not clipped by the below-768px truncation.

## 0.20.2 — 2026-11-08

Spacing follow-ups to the 0.20.1 header, so consumers stop carrying local
overrides.

### Fixed

- A header with a `.mctl-site-header__actions` slot and a burger now keeps the
  pair together: the actions take the right-edge push (`margin-left: auto`,
  8px gap) and the burger, placed inside `__actions`, follows with no margin
  (a burger placed as a sibling after `__actions` gets the 16px `__inner` gap
  instead). Before, every consumer
  (alice, seerrsense, academy, mctl.ai) repeated this locally, and a bare
  `.mctl-site-burger { margin-left: 0 }` lost to the `:has()` rule on
  specificity.
- The brand no longer wraps and the burger no longer shrinks in a narrow bar
  (`flex: none`, `white-space: nowrap`).

### Notes

- `__context` truncation (max-width 40vw, ellipsis) applies only inside a
  header that contains a `.mctl-site-burger`, since 0.20.1 gated it with
  `:has()`; a header without a burger keeps its context picker untruncated.
- The `DrawerWide` story comment named the tablet viewport 768px; it is 800px.

## 0.20.1 — 2026-11-08

Follow-ups to the 0.20.0 header, found in review.

### Added

- `.mctl-site-header--drawer-wide`: the same burger drawer up to 980px instead
  of 768px, for apps whose inline nav needs the room (the academy kept a local
  copy of the rules for 768-980px). Pair it with a `(min-width: 981px)` resize
  listener.

### Fixed

- The burger is now shown only inside a header that `:has()` confirms contains
  it, like the drawer, so a browser without `:has()` no longer shows a dead
  burger over an inline nav.
- `prefers-reduced-motion` now cancels the drawer slide: the reduced-motion
  rule lost to the drawer's `:has()` selector on specificity.

## 0.20.0 — 2026-11-08

One header for every platform site. The academy, alice, seerrsense and docs
each carried their own nav, with an orange active underline in one and a local
mobile drawer in another; the shared shell now covers all of them.

### Added

- `.mctl-site-header--app` variant with `__context` (context picker),
  `.mctl-site-badge` (counter pill) and `__actions` slots.
- `.mctl-site-burger` and a right-hand drawer below 768px (70% wide, 300px
  max, over an `--overlay-scrim` overlay); toggle `data-nav-open` on the
  header. Opt-in: only a header that contains a burger gets the drawer, so a
  site that has not migrated keeps its nav.
- `.mctl-site-chip` (BETA status chip) and `.mctl-site-brand__mark` (inline SVG
  mark before the wordmark).
- Storybook: Foundations/Site Header with play checks for the active item, the
  app variant and the mobile drawer, plus a static-HTML recipe.

### Changed

- The active nav item (`aria-current="page"`) is neutral: text colour plus a
  2px underline in `currentColor`, never the accent. `MNav` follows.
- `MFooter` renders the `.mctl-site-footer` look: a centred column in the
  display font, muted links, an elevated full-bleed background and 48px
  vertical padding. Props are unchanged. It was a mono-type left/right bar, so
  an app on `MFooter` (academy) no longer differs from the plain-class sites.
- The header's translucent background and blur moved from the header to its
  `::before`, so the fixed mobile drawer is not clipped by the header's
  `backdrop-filter`. The rendered header is unchanged.

## 0.19.0 — 2026-10-31

Accent discipline and vertical rhythm for the public sites. The terracotta
accent was on headings, buttons, secondary buttons, inline code, step
counters, table keys and footer links at once, so nothing stood out; the
hero stack was spaced by one uniform 24px gap.

### Added

- Layout tokens: `--mctl-layout-measure-lede` (58ch) and
  `--mctl-layout-measure-prose` (65ch); the hero rhythm
  `--mctl-layout-hero-eyebrow-gap` (20px), `-title-gap` (24px),
  `-actions-gap` (40px) and `-meta-gap` (32px).
- Semantic colours, in both themes: `--code-fg` (the body foreground),
  `--code-bg` (a 6.5% tint of it), `--marker-fg` (subtle text, for eyebrows
  and step numbers) and `--link-underline` (the accent at 45%).
- `site.css`: `.mctl-site-hero__eyebrow`, a neutral mono label above the
  hero title.
- The Site Shell story asserts the hero rhythm gap by gap and that footer
  links, inline code and prose links are not accent-coloured. Baselines
  changed for it and for the stories that render `prose.css` (Introduction,
  MLogo, Product Scale, Surfaces).

### Changed

- `site.css`: the hero text stack has no uniform gap; the title sits 24px
  above its lede, the actions 40px below it and a meta line 32px below the
  actions. A hero child outside that sequence (a badge between the lede and
  the actions, a second line after the meta) no longer gets the old 24px
  gap; give it its own margin. A hero lede is capped at 58ch in either layout (was 720px when
  centred, uncapped beside a visual), a section lede at 65ch (was 720px).
- `site.css`: footer links are muted text, foreground on hover (were accent).
- `prose.css`: inline code is `--code-fg` on `--code-bg` with a hairline
  border (was `--syntax-key` on the card surface), which code inside `pre`
  resets; links are foreground text
  with a `--link-underline` underline, accent on hover (were accent text).

Pinned `ui.mctl.ai/0.18.0/` URLs do not move.

## 0.18.0 — 2026-10-31

### Changed

- `site.css`: the public-site shell is centred by default. Section titles
  (with balanced wrapping) and ledes sit on the content box's centre line, a
  hero without a visual is one centred column like `--stacked`, and the
  720px `.mctl-site-prose` column is centred in the container (its text stays
  start-aligned). A left-aligned heading over a full-width, centred card grid
  read as off-centre on mctl.ai, and tg.mctl.ai's reading pages hung their
  720px column off the left of a 1440px container. A hero with a visual
  keeps text left and visual right above 960px.

### Added

- `.mctl-site-section--start` opts one section back into the pre-0.18.0
  left-aligned title, lede and reading column. `.mctl-site-section--center`
  stays as an alias of the new default.
- The Site Shell story asserts the new contract: centred section title, lede
  and reading column, a centred hero without a visual, and a `--start`
  section whose title is back on the brand's left edge.

No token or theme value changed; `mctl.css`, `global.css` and `prose.css` are
identical to 0.17.0 apart from the version line. Pinned `ui.mctl.ai/0.17.0/`
URLs do not move; each site centres when it bumps its pin.

## 0.17.0 — 2026-10-26

### Added

- `site.css`: `.mctl-site-hero--stacked`, a hero that stays one centred
  column at every width: title and lede centred, the actions centred, and the
  visual under the text instead of to its right. The lede keeps the 720px
  reading width; `--mctl-site-hero-text-width` (default 960px) caps the text
  column. mctl.ai asked for its hero centred above the terminal; the default
  two-column hero is unchanged, so docs.mctl.ai and tg.mctl.ai do not move.
- The Site Shell story gains a stacked hero, and its play function fails when
  that hero's title, lede, actions or visual leave the centre line, or when
  the visual is not under the text.

No token or theme value changed; `mctl.css`, `global.css` and `prose.css` are
identical to 0.16.0 apart from the version line.

## 0.16.0 — 2026-10-26

### Added

- `site.css`: `.mctl-site-section--center` and `.mctl-site-section__narrow`.
  0.15.0 made every section title left-aligned, which reads right above a
  full card grid but not above a section whose content is one narrow block:
  on mctl.ai the request-access form, the single pricing plan and the contact
  form sat on the left edge with most of the row empty beside them. The
  modifier centres the title and lede, and `__narrow` is a centred block up to
  `--mctl-site-narrow-width` (default 600px) wide. Sections with a full grid
  are unchanged and stay left-aligned.
- The Site Shell story gains a centred section, and its play function fails
  when that section's title, lede or narrow block leave the content box's
  centre line.

No token or theme value changed; `mctl.css`, `global.css` and `prose.css` are
identical to 0.15.0 apart from the version line.

## 0.15.0 — 2026-10-23

### Added

- `site.css`, the shared public-site shell for mctl.ai, docs.mctl.ai and
  tg.mctl.ai, served at `ui.mctl.ai/0.15.0/site.css` and exported as
  `@mctlhq/css/site.css`. The three sites had the same tokens but each built
  its own header, hero, sections and footer from them, and drifted: tg's
  content column was 872px against 1400px elsewhere, its brand sat one gutter
  in, and the hero was centred on one site and left-aligned on another.
  Classes, all `mctl-site-` prefixed so they sit next to Nuxt or VitePress
  styles:
  - `.mctl-site-container`: `--site-content-width` plus both gutters, centred,
    so the content box stays 1400px under `box-sizing: border-box`;
  - `.mctl-site-header` / `__inner`, `.mctl-site-brand` / `__accent`,
    `.mctl-site-nav`;
  - `.mctl-site-hero` with `__text`, `__title`, `__lede`, `__actions` and
    `__visual`: text left, visual right, one column below 960px;
  - `.mctl-site-section` / `__title` / `__lede`, left-aligned;
  - `.mctl-site-grid`: three columns, two below 960px, one below 640px;
  - `.mctl-site-prose`: the 720px reading column for long-form pages;
  - `.mctl-site-footer` / `__inner` / `__links` / `__copy`: full-bleed and
    centred.
- Storybook "Foundations/Public Sites/Site Shell", whose play function fails
  when the brand, hero title, section title, first card and reading column do
  not share one left edge.

No token or theme value changed; `mctl.css`, `global.css` and `prose.css` are
identical to 0.14.0 apart from the version line.

## 0.14.0 — 2026-10-18

Every colour pair the system ships now meets WCAG AA: `pnpm check:contrast`
passes all 300 pairs with an empty `KNOWN` list, and every story passes axe,
colour contrast included, in both themes.

### Added

- Text shades for colours that were too light to read as text:
  `--accent-text` (per accent and per theme), `--status-ok-text`,
  `--status-warn-text` and `--status-bad-text`. The tint and fill colours are
  unchanged; use the `-text` role when the colour is the text itself. Tokens:
  `statusText`, and a `text` role on each `accent` / theme entry.
- `--surface-control-border`, the border of a form field, at 3:1 against the
  surface as WCAG 1.4.11 asks of a control's boundary. Token:
  `surface.<theme>.controlBorder`.
- Telegram: `--tg-accent-text`, `--tg-success-text`, `--tg-danger-text` and
  `--tg-warn-text`, mixed from the client's colour and `--tg-ink` so they follow
  the Telegram theme, and `--tg-button` / `--tg-button-text` for filled
  buttons, darker than `--tg-accent` so white text reads on it in both themes.
  Tokens: `telegramTextMix`, `telegramButtonMix`.

### Changed

- `--control-border` (`MInput`, `MSelect`, `MTextarea`) resolves to
  `--surface-control-border` instead of `--surface-line-strong`, which stays
  as it was for dividers and cards.
- `MPill`'s filled variants, `MTgDeltaTag`, `MTgOrderCard`, `MTgStatusBadge` and
  `MTgTabBar`'s active tab use the new text shades.
- Telegram `--tg-muted` is darker in light (`#60646c`) and lighter in dark
  (`#9fa4ae`), so secondary text passes AA. `--tg-faint` is for icons and
  dividers only, at 3:1; text that used it moves to `--tg-muted`.
- The light `syntax.key` colour is `#1f6e6f` (was `#287576`), so it reads on
  `MTable`'s highlighted row.
- Storybook renders Telegram stories on `--tg-bg` with `--tg-ink`, the surface
  the components are built for, and the `contrastDebt` opt-out is gone.

- `MTable`, `MCodeBlock` and `MYamlBlock` are a tab stop only while their
  content overflows, measured with a `ResizeObserver`; one that fits no longer
  leaves an empty stop in the tab order. They still render focusable on the
  server and before hydration, and stay focusable where `ResizeObserver` is
  missing.

### Removed

- **Breaking:** `MTgSheet`'s plain `v-model` (`modelValue`), deprecated in
  0.13.0. Bind visibility with `v-model:open` (or `:open` /
  `@update:open`), as `MModal` does.

## 0.13.0 — 2026-10-18

### Added

- `@mctlhq/ui` exports each component's props type (`MButtonProps`,
  `MModalProps`, … one `M<Name>Props` per component), plus the item types the
  list props take: `MAccordionItem`, `MSelectOption` and `MTabsItem`, next to
  the existing `MTgTab`. Type-only: the built JavaScript and CSS are
  unchanged.
- `@mctlhq/ui` types its slots: the 16 components that take slots declare them
  with `defineSlots` and export the type as `M<Name>Slots` (`MFieldSlots`,
  `MTabsSlots`, …), so an IDE completes slot names and slot props (`MField`'s
  `id` / `describedBy` / `required`, `MTabs`' `active`, `MTooltip`'s `tipId`).
  Type-only.

### Changed

- `MInput`, `MTextarea`, `MSelect`, `MModal` and `MTgSheet` declare their
  v-model with `defineModel`, as `MTabs` and `MTgTabBar` already did. With a
  `v-model` nothing changes. Without one they now keep their own value, so an
  uncontrolled field works on its own. The v-model prop (`modelValue`, or
  `open` for `MModal` and `MTgSheet`) is now part of each component's exported props type,
  `MTabsProps` and `MTgTabBarProps` included.
- **Breaking for Vue 3.4 consumers:** `@mctlhq/ui` needs Vue 3.5 (peer
  `^3.5.0`, was `^3.4.0 || ^3.5.0`), so the release carrying this is a minor.
- Ids now number per Vue app (`useId()`), where they used to be unique across
  the runtime. A page mounting several Vue apps should set a distinct
  `app.config.idPrefix` on each; the Storybook preview does.
- The token and CSS sources are now Prettier-formatted like the rest of the
  repo. The published CSS differs from 0.12.1 only in whitespace (a few
  multi-line custom property values reflow).

### Deprecated

- `MTgSheet`'s plain `v-model` (`modelValue`): use `v-model:open`, the name
  `MModal` already uses, so both overlays bind the same way. The old binding
  keeps working in this release, with a dev-only warning, and is removed in
  the next minor. To migrate, replace `v-model="x"` with `v-model:open="x"`
  (or `:model-value` / `@update:model-value` with `:open` / `@update:open`).

### Fixed

- `MInput`, `MTextarea` and `MSelect` used without a `v-model` lost what the
  user typed or picked on the next re-render: the stale prop was written back
  over it. They keep it now.
- `MModal` and `MTgSheet` opened without a `v-model` (say `:open="true"` with no
  `@update:open` listener) could not be dismissed: Escape, the backdrop and
  the close button only emitted an event nothing heard. They close themselves
  now.
- `MTabs`, `MField`, `MTooltip` and `MAccordion` built their ids from the
  component instance uid, a process-wide counter, so a server render and the
  client numbered them differently and every `aria-*` / `for` reference broke
  on hydration. They now use `useId()`, which is stable across the two (the
  reason for the Vue 3.5 floor). `MModal` and `MTgSheet` had the same bug in
  their title ids (a module-level counter) and use `useId()` too.

## 0.12.1 — 2026-10-17

### Fixed

- `MModal` and `MTooltip` drew no shadow: they used `--mctl-shadow-overlay`,
  which nothing defines, so the declaration was invalid. They now use the
  theme-scoped `--shadow-overlay`. `check:component-tokens` now fails on any
  `var()` with no fallback whose name nothing defines.
- `telegram.css` and the `MTg*` components set their font through
  `var(--font-display)`, which only `theme.css` defines, so a Mini App
  loading `telegram.css` alone fell back to the browser default face.
  `telegram.css` now defines `--tg-font` (`--font-display` when present,
  otherwise the same Onest stack) and the components use it with that
  stack as a fallback. `check:component-tokens` now checks `MTg*` against
  `telegram.css` alone and the rest against `theme`/`global`/`prose`,
  ignores comments and `--x: var(--x)` re-exports, and scopes
  component-defined names to their own file.

## 0.12.0 — 2026-10-17

### Added

- `--control-focus-shadow-invalid`, the focus halo of an invalid field.
  `MInput`, `MSelect` and `MTextarea` used a literal at 22% while the valid
  halo is 20%; both are now 20% and both are overridable.
- `pnpm check:component-tokens`, run in CI: component styles may not carry
  a literal border or outline width, focus offset, fractional opacity,
  duration or z-index. `MTg*` components are exempt; their literals are
  `var()` fallbacks for Mini Apps that load only `telegram.css`.

### Changed

- `MAlert`'s accent stripe is `--mctl-border-width-thick` (2px, as on
  prose blockquotes) instead of a literal 3px.
- `MTabs` pulls the active tab over the list rule by the hairline token
  rather than a literal `-1px`, so the two stay aligned if it is overridden.

## 0.11.0 — 2026-10-17

### Added

- `layout.containerSm`, `containerMd` and `containerLg` (640, 960 and
  1280px; `--mctl-layout-container-{sm,md,lg}`), the widths `MPageLayout`
  and `MFooter` used as literals.

### Changed

- Components take their values from tokens instead of literals:
  hairline and thick borders, focus rings (`--focus-ring`,
  `--focus-ring-width`, `--focus-ring-offset`), the disabled opacity
  (`--mctl-opacity-disabled`, 0.45 everywhere; the form fields were 0.5)
  and `MPageLayout` / `MFooter` widths.
- `MInput`, `MSelect` and `MTextarea` use the documented `--control-bg`,
  `--control-border`, `--control-focus-shadow` and `--control-disabled-bg`.
  Fields now sit on the page background rather than the card colour, and
  the focus halo is 20% accent instead of 22%.
- `MModal`'s backdrop is `--overlay-scrim`, so it follows the theme (a
  light scrim under `data-theme="light"`) instead of 70% ink everywhere.
- `MTgOrderCard`, `MTgSheet` and `MTgTabBar` use the motion tokens, so
  their transitions honour `prefers-reduced-motion` when `theme.css` is
  loaded, and `MTgTabBar` uses `--mctl-z-index-sticky`. Each keeps a
  literal fallback for Mini Apps that load only `telegram.css`. The token
  timings are slightly shorter: the `MTgSheet` slide is 200ms (was 250ms)
  and the `MTgTabBar` colour change 120ms (was 150ms), fallbacks included.

## 0.10.0 — 2026-10-17

### Changed

- Browser floor: `@mctlhq/ui` is built for Chrome/Edge 111, Firefox 113
  and Safari 16.2, the versions the CSS already required for
  `color-mix()`. The JS target used to claim Chrome 87 and Safari 14. The
  README has a Browser support section. (#117)

### Fixed

- The theme sets `color-scheme` (`dark` by default, `light` under
  `data-theme="light"`), so native form controls, scrollbars and the page
  canvas follow it. A light host page importing `mctl.css` should set
  `data-theme="light"` on `<html>`. (#117)
- Motion durations (`--mctl-motion-duration-*`) drop to `0ms` under
  `prefers-reduced-motion: reduce`, so component transitions built on them
  stop animating. The Tailwind `duration-*` utilities (v3 preset and v4
  theme) read the same variables, with the token as fallback, so they stop
  too. (#117)
- `theme.css` no longer declares `--focus-ring`, `--site-header-bg` and
  `--site-header-border` twice; they are set once, with the other derived
  colours. (#117)
- `MTgOrderCard` activates on Space keyup after a keydown on the card,
  like a native button, rather than on keydown; Escape or leaving the card
  cancels the press. (#116)
- `MTgEmptyState`: the loading state is `role="status"` and the error state
  `role="alert"`, so both are announced; the emoji icons are replaced with
  stroke SVGs, and the loading pulse respects `prefers-reduced-motion`.
  (#116)

## 0.9.0 — 2026-10-17

### Added

- `MModal` and `MTgSheet`: an `ariaLabel` prop names the dialog when there
  is no visible title (defaults `'Dialog'` and `'Sheet'`). (#97)
- `MField` wires `MInput`, `MTextarea` and `MSelect` in its slot on its
  own: id, `aria-describedby`, `aria-invalid` and `aria-required`. Without
  `for`, the label points at the control's own `id`, or at a generated one.
  An explicit `aria-describedby` on the control still wins, and the slot
  props stay for other controls. (#113)
- `MSelect`: a `placeholder` prop, shown as a disabled empty option. (#113)
- `MNav`: an `ariaLabel` prop names the landmark (default `'Main'`). (#113)
- `MTable`: a `label` prop names the scroll region (default `'Table'`). (#113)

### Fixed

- Nested theme scopes: `data-theme` and `data-accent` now nest
  independently at any depth. `data-accent` inside `data-theme="light"` used
  to pick the dark palette, and a nested `data-theme` reset the accent to
  terracotta. `pnpm check:themes` resolves the cascade over the built sheet
  in CI. (#114)
- `MTgSheet` now behaves as the modal dialog it declared: Escape closes it,
  focus moves in and is trapped, returns to the opener on close, page scroll
  is locked and the rest of the page is inert. Its z-index moves from a
  fixed 400 to `--mctl-z-index-modal`. An app that relied on the sheet not
  trapping focus, not locking scroll or sitting under its dropdowns will see
  the change. (#97)
- `MModal`: named by its title via `aria-labelledby`; the scroll lock no
  longer shifts the layout; the page behind is inert; a drag between the
  dialog and the backdrop no longer closes it. Stacked modals and sheets can
  close in any order, and the one opened last paints on top. (#97)
- `MTooltip` meets WCAG 1.4.13: Escape hides it without moving focus (and
  does not also close a dialog around it), the pointer can move onto the
  bubble, and long text wraps instead of overflowing. (#111)
- `MModal` and `MTgSheet`: the focus trap skips controls with a negative
  `tabindex` or `visibility: hidden`, Escape that cancels IME composition no
  longer closes the dialog, and the z-index fallback without `mctl.css` is
  900, matching the token. `MTooltip`'s fallback is 800, also matching its
  token. (#112)
- `MAlert` is `role="alert"` only for `tone="bad"`; `info` and `warn` are
  `role="status"`, and `live="none"` renders a static notice. Before, every
  alert interrupted screen readers. (#113)
- `MCodeBlock`, `MYamlBlock` and `MTable` scroll regions are focusable, so
  keyboard users can scroll long lines and wide tables. (#113)

## 0.8.0 — 2026-10-17

### Added

- Tailwind preset and v4 theme: `font-extrabold` from the token scale, and
  `h-site-header`, which follows `--site-header-height` so it tracks a
  shell override. (#92)

### Fixed

- `MTabs`: arrow keys, Home and End keep roving when the parent applies
  `v-model` asynchronously (for example a router push), and focus stays on
  the selected tab when tab values repeat. `Tab.value` is documented as
  unique. (#92)
- `check:generated` checks every `var()` in the v4 sheet, fails if no
  emitted `@theme` declaration was parsed, and asserts that `duration-base`
  sets `transition-duration`. (#92)
- README: a nested theme scope must set `data-theme` and `data-accent` on
  the same element. (#92)

### Changed

- Development toolchain: tsup 9 (closes esbuild GHSA-g7r4-m6w7-qqqr),
  turbo 2.11, prettier 3.9, typescript-eslint 8.71, eslint 9.39. The
  `pnpm audit` gate is now `low`. The supported Node range for working on
  the repo is `^22.18.0 || ^24.11.0 || >=26.0.0`. Consumers are not
  affected. (#94)

## 0.7.0 — 2026-10-16 (CDN only)

### Added

- Tailwind v4 theme at `@mctlhq/css/tailwind.css`, at parity with the v3
  preset and checked by `pnpm check:generated`. The README lists the few
  deliberate naming differences. (#90)
- Design tokens in the W3C DTCG 2025.10 format at
  `@mctlhq/tokens/tokens.dtcg.json`, with semantic colours as aliases. (#90)
- Theme-aware syntax colours (`--syntax-*`, dark and light). (#90)

### Fixed

- `MTabs` works without `v-model`, uses index-based ids and keyboard roving,
  and renders no empty tablist. (#90)
- `MTgTabBar` is a `nav` landmark with `aria-current`. (#90)
- `MButton` defaults to `type="button"` and no longer submits forms by
  accident. When disabled it strips `href`, `to` and event handlers, and it
  accepts a component in `as`. (#90)
- Text colours that failed WCAG AA (fg3, paper subtle text, cyan, lime and
  status "deep" shades, syntax punctuation) were adjusted. (#90)

### Changed

- CI runs component tests with axe, a WCAG contrast check over every
  rendered pair and the generated-export checks. Deploys to ui.mctl.ai wait
  for green CI on `main`. (#90)
- tailwindcss 4 and eslint-plugin-vue 10 in development; the
  `tailwindcss` peer is `^3.4.0 || ^4.0.0`. (#91)
- UI declarations are built with vue-tsc and rollup-plugin-dts, which
  removes sprintf-js from the build. (#93)

## 0.6.0 — 2026-10-16 (CDN only)

### Added

- Public site shell tokens shared by the landing and documentation sites:
  header height, container width, gutters, wordmark and navigation
  typography. (#89)
- Public typography roles (marketing, UI, code, reading), Onest 800, and
  semantic control, status, overlay and grid colours, with examples under
  Foundations/Public Sites in Storybook. (#89)

## 0.5.0 and earlier

See the [tags](https://github.com/mctlhq/mctl-design/tags) and the git history.
