# mctl-design

The shared **MCTL design system** — design tokens, CSS themes, a Tailwind
preset, and Vue 3 UI components, plus a Storybook showcase deployed at
[ui.mctl.ai](https://ui.mctl.ai).

## Packages

| Package          | Description                                                                          | Framework |
| ---------------- | ------------------------------------------------------------------------------------ | --------- |
| `@mctlhq/tokens` | Design tokens — colors, surfaces, accents, typography, spacing (TS, CSS, JSON, DTCG) | agnostic  |
| `@mctlhq/css`    | CSS variables, global styles, prose styles, Tailwind v3 preset and v4 theme          | agnostic  |
| `@mctlhq/ui`     | Vue 3 component library                                                              | Vue 3     |

`@mctlhq/tokens` and `@mctlhq/css` are framework-agnostic and can be consumed
by any frontend. `@mctlhq/ui` ships Vue 3 SFCs — consumable from Nuxt/Vue and
VitePress. It needs Vue 3.5: element ids come from `useId()`, so they match
between a server render and hydration. `useId()` numbers per app, so a page
that mounts several Vue apps should give each its own
`app.config.idPrefix`, or their ids (and `MAccordion`'s exclusive groups)
collide.

## Repository layout

```
packages/tokens   @mctlhq/tokens
packages/css      @mctlhq/css
packages/ui       @mctlhq/ui
apps/storybook    component showcase -> static build -> ui.mctl.ai
```

Monorepo managed with **pnpm workspaces** + **Turborepo**. Node 22.

## Development

Requirements: Node 22+ and pnpm (enabled via `corepack`).

```bash
corepack enable
pnpm install
pnpm build            # build all packages
pnpm build:storybook  # build the static showcase
pnpm dev              # run Storybook in watch mode
```

## Versioning

All published packages and the Docker image are versioned **lockstep** with the
repository: a single semver tag `X.Y.Z` (no `v` prefix). `pnpm check:versions`
fails the build if any package version drifts from the root.

**Changing a token or the theme layer requires a version bump.** `ui.mctl.ai`
serves `/<version>/mctl.css` with a one-year immutable cache, and it deploys on
every merge to `main` rather than on a tag — so two different sheets under one
version would be permanently cached by consumers who can never refresh them.
`pnpm check:token-version` fails any pull request that touches
`packages/tokens/src`, `packages/css/src`, or either package's `scripts/`
directory — `gen-assets.mjs` and `build-css.mjs` produce the bytes just as much
as the sources do — without moving the root version, and refuses a version that
moves backwards. It also refuses any diff that touches a version directory already on `main` — by edit, `git rm` or `git mv` — so a published sheet can only be superseded, never changed or removed. That second rule is what makes the pinned path in the table below actually never move. It also refuses a root version that is not `X.Y.Z` with an optional `-prerelease` suffix: `build-css.mjs` writes the directory verbatim while nginx matches only that shape, so anything else would be served without CORS and never frozen.

Withdrawing published bytes — a sheet built from the wrong branch, a token file that briefly carried something it should not have — is deliberately not something CI will do for you. Superseding leaves the old URL serving the bad bytes for a year to everyone already pinned, so a real removal takes an admin merge past the check and a CDN purge, on purpose.
Everything else — Storybook, docs, components that do not feed `theme.css` —
lands without one.

## Consuming

There are three supported ways to consume the CSS, and they differ only in what
moves under you.

| Path                                                     | Moves when            | Use for                                              |
| -------------------------------------------------------- | --------------------- | ---------------------------------------------------- |
| `https://ui.mctl.ai/0.19.0/{mctl,global,prose,site}.css` | never                 | anything shipped to users                            |
| `https://ui.mctl.ai/{mctl,global,prose,site}.css`        | every merge to `main` | previews, internal tools, seeing a token change land |
| `@mctlhq/css` on GitHub Packages                         | on a semver tag       | builds that already have a Packages token            |

For AI agents the same facts are at
[ui.mctl.ai/llms.txt](https://ui.mctl.ai/llms.txt): plain text that
`build:storybook` writes from this repository (`scripts/build-llms-txt.mjs`),
so it names the current version and sheets without a hand edit. Storybook
itself is a JavaScript app; there are no Markdown copies of its pages.

`mctl.css` sets `color-scheme`, so from 0.10.0 importing it also themes the
page canvas, default text colour and scrollbars. From 0.24.0, with no
`data-theme` on `<html>`, it follows the system preference (before that it was
dark). A host page with one fixed look sets `data-theme="light"` or
`data-theme="dark"` there.

All three sheets are versioned together. Pinning `mctl.css` alone leaves
`global.css` — body typography and base element styles — floating, which is
pinned in name only.

Each sheet names its own version on line 1 (`/* @mctlhq/css 0.19.0 … */`), so a
vendored copy records what it was taken from and a mismatch shows up in a diff.

**CSS — CDN, pinned (preferred).** No npm tag, no GitHub Packages token.

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  rel="stylesheet"
  href="https://fonts.googleapis.com/css2?family=Onest:wght@300;400;500;600;700;800&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
/>
<link rel="stylesheet" href="https://ui.mctl.ai/0.19.0/mctl.css" />
<link rel="stylesheet" href="https://ui.mctl.ai/0.19.0/global.css" />
<!-- docs / markdown only: https://ui.mctl.ai/0.19.0/prose.css -->
<!-- public sites (mctl.ai, docs, tg): https://ui.mctl.ai/0.19.0/site.css -->
```

`site.css` (from 0.15.0) is the shared public-site shell: `.mctl-site-container`
(content width plus both gutters), `.mctl-site-header` / `__inner`,
`.mctl-site-brand`, `.mctl-site-nav`, a two-column `.mctl-site-hero` (text
left, visual right; a hero without a visual, or `.mctl-site-hero--stacked`
from 0.17.0, is one centred column with any visual under the text),
`.mctl-site-section` / `__title` / `__lede`, `.mctl-site-grid`,
`.mctl-site-section__narrow` (a form or a single plan, centred),
`.mctl-site-prose` (720px reading column) and a full-bleed centred
`.mctl-site-footer`. From 0.18.0 section titles, ledes and the reading
column are centred by default; `.mctl-site-section--start` puts one section
back on the left edge, and `.mctl-site-section--center` (0.16.0) is now an
alias of the default. From 0.19.0 the hero stack is spaced by the
`--mctl-layout-hero-*-gap` rhythm (an optional mono `.mctl-site-hero__eyebrow`
sits above the title), ledes are capped in characters
(`--mctl-layout-measure-lede` 58ch, `--mctl-layout-measure-prose` 65ch), and
the accent is kept for the primary action: `--code-fg` / `--code-bg`,
`--marker-fg` and footer links are neutral. From 0.20.0 the active nav item
(`aria-current="page"`) is neutral with a 2px underline, `.mctl-site-header--app`
adds `__context`, `.mctl-site-badge` and `__actions` slots, `.mctl-site-chip`
is a status chip and `.mctl-site-brand__mark` an inline SVG mark. A header that
contains a `.mctl-site-burger` gets a right-hand drawer below 768px; a header
without one is untouched, so nothing changes until a site adds the burger. The
CSS owns the look; the site owns the behaviour: toggle `data-nav-open` on the
header with `aria-expanded` / `aria-controls` on the burger, close on Escape, on
a click outside the nav (the scrim is a `::after`, so listen on the header or
document), on route change and when the viewport passes 768px (981px with
`.mctl-site-header--drawer-wide`, which extends the drawer to 980px), and return focus
to the burger. From 0.21.0 `.mctl-site-header__context--select` holds a
`<select>` or an `MSelect size="sm"` as the context picker. It only assembles tokens `mctl.css` already defines, so it
needs `mctl.css` and nothing else; every class is `mctl-site-` prefixed and
sets only what it owns, so it sits next to Nuxt or VitePress styles. The
"Foundations/Public Sites/Site Shell" story shows the full page.

Bumping to a new version is then a one-line edit made on purpose, not something
that happens to a product page four hours after an unrelated merge. The
unversioned `https://ui.mctl.ai/mctl.css` still works and still floats with
`main` — use it where you want the change, not where you want the pin.

Flip surface and accent with `data-theme` (`dark` | `light`) and optional
`data-accent` (`terracotta` default | `cyan` | `lime` | `lilac`; `vermilion`
is kept as an alias of `terracotta`). Omit
`data-accent` to follow the CDN default. Both nest independently at any
depth: a scope with only `data-accent` keeps the theme around it, and one
with only `data-theme` keeps the accent around it (from 0.9.0).

Allow `https://ui.mctl.ai` in `style-src`, `img-src` (favicons and marks),
and `https://fonts.gstatic.com` in `font-src` if the app ships a CSP.

**Brand marks — CDN.** Same pipeline as `mctl.css`. Do not vendor copies;
one change here updates every product after the SHA deploy.

| URL                                             | Use                                           |
| ----------------------------------------------- | --------------------------------------------- |
| `https://ui.mctl.ai/brand/hex.svg`              | Hex mark, `currentColor`. Inline or CSS mask. |
| `https://ui.mctl.ai/brand/favicon.svg`          | Baked ink hex (default).                      |
| `https://ui.mctl.ai/brand/sidebar-dark.svg`     | Manager wordmark (dark chrome).               |
| `https://ui.mctl.ai/brand/sidebar-light.svg`    | Manager wordmark (light chrome).              |
| `https://ui.mctl.ai/brand/favicon-docs.svg`     | Docs tab (D)                                  |
| `https://ui.mctl.ai/brand/favicon-web.svg`      | Landing tab (W)                               |
| `https://ui.mctl.ai/brand/favicon-academy.svg`  | Academy tab (A)                               |
| `https://ui.mctl.ai/brand/favicon-alice.svg`    | Alice tab (sound waves)                       |
| `https://ui.mctl.ai/brand/favicon-telegram.svg` | MCTL connector tab (M), tg.mctl.ai            |
| `https://ui.mctl.ai/brand/favicon-portal.svg`   | Portal tab (P)                                |

Favicons cannot use CSS `currentColor`; the public sites' `/brand/favicon*.svg`
files bake the ink (`#f6f5f2` dark / `#191a1c` light). The portal and SeerrSense
marks and the sidebar wordmarks keep the dashboard terracotta. Use a **letter
variant** in `<link rel="icon">` so browser tabs are distinguishable; use the
plain hex or `MLogo` in-app.

The PNG and ICO icons and the social cards of the public sites come from the same
marks: after `pnpm build`, `node scripts/build-brand-images.mjs <out-dir>` draws one directory per
site. Copy the files into the site and bump the `?v=` on its links.

```html
<link rel="icon" type="image/svg+xml" href="https://ui.mctl.ai/brand/favicon-docs.svg" />
```

**Vue components — npm.** `@mctlhq/ui` is still a GitHub Packages package
(SFCs cannot ship from the CSS CDN). Add an `.npmrc`:

```
@mctlhq:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```ts
import '@mctlhq/ui/style.css';
import { MButton } from '@mctlhq/ui';
```

`style.css` holds the components' own rules and defines no variables: colours,
fonts, spacing and motion come from the theme. Load `mctl.css` from the CDN
(above) or `@mctlhq/css/theme.css` first, or the components render unstyled.
The `MTg*` components are the exception: they read the `--tg-*` palette from
`@mctlhq/css/telegram.css` and work with that sheet alone (with `theme.css`
too, they pick up its motion tokens and reduced-motion handling).

**Tailwind — npm**, same registry. Tailwind v3 takes the JS preset
(`@mctlhq/css/tailwind-preset`). Tailwind v4 is configured in CSS, so it takes
a theme sheet instead, imported after `theme.css`:

```css
@import 'tailwindcss';
@import '@mctlhq/css/theme.css';
@import '@mctlhq/css/tailwind.css';
```

Utility names match the v3 preset (`bg-surface-card`, `text-accent`,
`font-mono`, `shadow-md`, `text-hero`), and opacity modifiers on the
theme-aware colours (`bg-accent/50`) work. The differences, all deliberate:

| v3 preset                                     | Tailwind v4                                                                       | Why                                                                                                                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `p-5`, `p-10` … (MCTL scale)                  | `p-mctl-5`, `p-mctl-10` …                                                         | keeps Tailwind's own numeric spacing intact                                                                                                                           |
| `max-w-page`                                  | `max-w-pagew`                                                                     | in v4 `max-w-page` resolves to the page padding                                                                                                                       |
| `max-w-prose`                                 | `max-w-(--container-prose)`                                                       | `max-w-prose` is Tailwind's built-in 65ch                                                                                                                             |
| `divide-y-hairline` … (divide width)          | `divide-y-(length:--mctl-border-width-hairline)`; `divide-y-none` is `divide-y-0` | v4 divide widths take a number or a variable, not a named key                                                                                                         |
| `bg-ink/disabled` … (opacity key as modifier) | `bg-ink/45` (the token × 100)                                                     | v4 modifiers take a number, not a named key; the `--mctl-opacity-*` tokens are unitless, so `bg-ink/(--mctl-opacity-disabled)` would produce an invalid `color-mix()` |

`duration-*`, `opacity-*`, `border-hairline` / `border-thick` (with the
per-side `border-b-hairline` … forms) and `outline-focus` /
`outline-offset-focus` keep their v3 names (emitted as `@utility`, since v4
has no theme namespace for them). `border-none` is
Tailwind's own, which sets `border-style: none` rather than a zero width.
`outline-focus` also sets a `solid` style, as Tailwind's `outline-2` does, so
unlike its v3 namesake it draws without a separate `outline` style utility.

`pnpm check:generated` compiles every v3 preset key against the v4 sheet and
fails on one that neither works nor appears in this table.

`@mctlhq/css` theme/global/prose CSS remains published for offline or
air-gapped builds; prefer the CDN for product apps.

**Tokens for design tools — npm.** `@mctlhq/tokens/tokens.dtcg.json` is the
token tree in the W3C Design Tokens (DTCG 2025.10) format, readable by Style
Dictionary, Terrazzo and Tokens Studio / Figma. Semantic colours are aliases
(`surface.dark.bg` is `{color.ink}`), not copies. Values the format has no
type for — `clamp()` sizes, `em` letter spacing — keep their CSS text and are
marked `$extensions["ai.mctl"].css`.

## Browser support

Chrome and Edge 111, Firefox 113, Safari 16.2 and later: the first versions
with `color-mix()`, which the theme and the components use throughout.
`@mctlhq/ui` is built for the same list. The theme sets `color-scheme` per
`data-theme`, so native controls and scrollbars follow it. Under
`prefers-reduced-motion: reduce` the `--mctl-motion-duration-*` variables, and
the Tailwind `duration-*` utilities and the `@mctlhq/ui` transitions built on
them, drop to zero. The `MTg*` components fall back to literal durations when
`theme.css` is not loaded, and those are not covered.

## Components

`@mctlhq/ui` ships these Vue 3 components (see the
[Storybook showcase](https://ui.mctl.ai) for live examples and props):

- **Brand** — `MLogo` (token-aware hex; see also the CDN kit above)
- **Layout & structure** — `MPageLayout`, `MNav`, `MFooter`, `MCard`
- **Forms** — `MField`, `MInput`, `MTextarea`, `MSelect`, `MButton`
- **Disclosure & overlay** — `MTabs`, `MAccordion`, `MTooltip`, `MModal`
- **Data & status** — `MTable`, `MStat`, `MBadge`, `MPill`, `MAlert`
- **Content** — `MCodeBlock`, `MYamlBlock`, `MStepCard`, `MSpecCard`
- **Telegram Mini App** — `MTgTabBar`, `MTgSheet`, `MTgOrderCard`,
  `MTgStatusBadge`, `MTgDeltaTag`, `MTgEmptyState`, styled by
  `@mctlhq/css/telegram.css`

The Telegram components read the `--tg-*` palette, which follows `data-theme`
on `<html>`. Set it from `Telegram.WebApp.colorScheme` before the app mounts
(the snippet is in the header of `telegram.css`), or the first paint uses the
light palette and then flips.

`MTgEmptyState` gives its `loading` variant `role="status"` and its `error`
variant `role="alert"`; the `empty` variant has no role. A live region only
announces changes made after it is in the page, and switching `variant` adds
the role and the new text in the same update, so a switch to `error` is
usually spoken but a switch to `loading` is not reliably, and a component
mounted already in either variant is not announced at all. If the loading
announcement matters, keep your own persistent `role="status"` element next to
the component, not around it (the component's own region would shadow a
wrapper), and write the message into it yourself.

## Public site shell

Landing and documentation adapters consume the `--site-*` variables from the
same pinned `mctl.css`. Header height is 80px, content width 1400px and gutters
20px. Wordmarks use Onest 800 at 24px with 2px tracking; navigation uses Onest
500 at 0.95rem. Load Onest through weight 800 in each consumer. The header uses
the semantic surface at 80% opacity, a neutral divider and 12px backdrop blur.
Adapters own framework-specific sidebar and mobile positioning. These tokens
are additive; they do not change existing component layout automatically.

The CSS interface is `--site-header-{height,bg,blur,border}`,
`--site-content-width`, `--site-gutter`,
`--site-wordmark-{size,weight,tracking,accent-gap}` and
`--site-nav-{size,weight}`.

## Public typography and state colors

The public sites pin the same version of `mctl.css`. Families are `--font-display`
(Onest), `--font-mono` (JetBrains Mono), and optional `--font-editorial`
(Instrument Serif). Public roles expose `--text-<role>-size`, `-weight`,
`-leading`, and `-tracking`: hero, docs-hero, section, title, subtitle, body,
small, caption, micro, label, marker, code, prose, prose-title, prose-section,
and prose-subsection. Existing product/editorial recipes remain unchanged.

Use the prose roles for articles (16px/1.75); do not apply the marketing hero
scale to documentation headings. Adapters retain engine-specific article
width, sidebar, table overflow and mobile navigation.

Forms use `--control-bg`, `--control-disabled-bg`, `--control-border`,
`--control-focus-shadow` and, on an invalid field,
`--control-focus-shadow-invalid`. Feedback uses `--status-{ok,warn,bad}-soft`
with the matching foreground. Overlays use `--overlay-scrim` and
`--shadow-overlay`; public background grids use `--site-grid-line`. Derived
colors recompute at every scoped theme or accent boundary, and the two
attributes nest independently, so `data-accent="cyan"` inside
`data-theme="light"` gets the light cyan. Up to 0.8.0, a scope had to set both
on the same element. Read from script, `--accent` and its `-highlight`, `-fg`
and `-soft` variants are the colour padded with whitespace, so trim before
comparing. See **Foundations/Public Sites** and **Foundations/Typography** in
Storybook for both themes and the complete scale.

## Public websites

Use the **Patterns / Public Site** story as the markup reference. Import
`@mctlhq/css/ecosystem.css` or pin `https://ui.mctl.ai/0.29.0/ecosystem.css`.
For same-origin deployments, vendor that file, both fonts (`syne-*`,
`space-grotesk-*`) and their `*-OFL.txt` together from the same version. Syne is
the wordmark, Space Grotesk the headings, Onest the rest; the host loads Onest.
Add `mx-site` to the document root. From 0.24.0 the theme follows the system
with no script; a site with its own theme choice sets `data-theme` on that
element before paint and owns its persistence. The host also owns localized
links and any secondary product navigation. Use native auto popovers for
the app directory and keep product controls out of the global bar.
A product site adds one `.mx-sub` row under the bar: its name
(`.mx-sub-name`), its sections (`.mx-sub-links`) and one `.mx-button`. The bar
holds only what every site shares.
A landing page opens with one `.mx-hero`: `.mx-hero-eyebrow`, `.mx-hero-title`
(wrap the accented words in `em`), `.mx-hero-lead` and `.mx-hero-actions` with
one `.mx-button` and any number of `.mx-button--quiet`, always in this order.
Anything else (an endpoint, counts, small print) goes after the actions. Do not
set sizes or spacing for these parts in the site.
Below it, each `section` is an `.mx-section` with an `.mx-title` (a paragraph
right after the title is its lead), `.mx-card` blocks and `.mx-label` captions.
An address to copy is an `.mx-endpoint` with a `code` and a button. Usage
figures are an `.mx-stats` line with the numbers in `b`. Links without a class,
inline code and `pre` inside `main` need no class. A link that looks disabled
needs `aria-disabled="true"` and no `href`: the style alone leaves it working.
A page of text (docs, setup, privacy, terms) is one `.mx-doc`: an `h1` (accented
words in `em`), an optional `.mx-hero-lead` or `.mx-updated` date, then plain
headings, text and lists with no class. Parts that need one: `.mx-toc` (links to
the sections), `.mx-steps` on an `ol`, `.mx-table` around a `table` (give it
`role="region"`, a label and `tabindex="0"`, it scrolls by itself; a bare table wraps
to fit, so use the wrapper for any table wider than a phone),
`.mx-callout` (`--warn` when ignoring it costs something). `.mx-steps`,
`.mx-table`, `.mx-tabs` (a `role="tablist"`; the site switches the panels) and
`.mx-faq` (a column of `details`) work on landing pages too.
The footer is one `.mx-foot`: a `nav` of the service's own links, always in the
order GitHub, Support, Privacy, Terms, Security, then anything extra (a page the
service lacks is skipped), and a one-sentence disclaimer in `.mx-legal`. No copyright line and no second footer row.
The bar sticks only in viewports taller than 24rem and, with `apps-menu.js`, in
shorter ones while its menu or menu button is in use and the bar fits the window.
Fragment targets are
offset by `scroll-padding-top` on the root element; if the bar wraps to more
lines than the default allows for, set `--mx-scroll-pad` on the root.
Vendor `apps-menu.js` next to the sheet, from the same version, and load it once
per page (`<script defer>`, or import it for its side effect; it does nothing on a
server). The menu is a native popover and opens without it. The script closes the
menu when one of its links is followed, on Back and when Tab leaves it, and at the
960px breakpoint it closes the menu and moves keyboard focus to the button that is
visible there. The site adds only the markup: one `.mx-picker` in `.mx-head` and
the buttons that open it. Native light dismissal covers Escape and pointer clicks.

This public website layer is deliberately independent of the dashboard tokens.
It follows the brand palette and type scale of mctl.ai. The publicSitePalette export in
`packages/tokens/src/public-site.ts` supplies the CSS build and token contrast tests.
The browser tests exercise the compiled sheet, including the inline directory
used by browsers without native popovers or anchor positioning with a placement fallback.
Do not replace the default Onest stack or the Mini App theme when updating
the public sites. A different surface or text colour must pass
`pnpm check:contrast` for both public themes and ship under a new version.

## License

Apache-2.0 — see [LICENSE](./LICENSE).
