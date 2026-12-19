// Public websites share one palette independently of the dashboard and Telegram Mini Apps.
// The CSS build emits these values into the standalone ecosystem sheet.
export const publicSitePalette = {
  light: {
    paper: '#faf9f6',
    card: '#ffffff',
    ink: '#191a1c',
    muted: '#555962',
    soft: '#efeee9',
    line: '#dfdfda',
    accent: '#bc3d1d',
    mark: '#b83d28',
    blue: '#1178b4',
    violet: '#7641ca',
    amber: '#b55a10',
    green: '#087862',
  },
  dark: {
    paper: '#111316',
    card: '#1a1d21',
    ink: '#f6f5f2',
    muted: '#b8bcc3',
    soft: '#25292e',
    line: '#35393e',
    accent: '#ff9171',
    mark: '#ed6547',
    blue: '#61bffc',
    violet: '#b596ff',
    amber: '#ffad5e',
    green: '#5cd3b4',
  },
} as const;

// Living public chrome of mctl.ai. Independent of publicSitePalette, which
// still paints the previous mx-* shell. The CSS build emits these values
// into public.css. Product accents match the mctl.ai day timeline.
export const publicChromePalette = {
  night: '#0b0c0e',
  ivory: '#f8f6f0',
  ash: '#adafb4',
  footer: '#dddfdf',
  ink: '#10131a',
  products: {
    telegram: '#70beff',
    alice: '#ba9aff',
    jobfeed: '#ffb665',
    academy: '#77dabd',
    glovo: '#ffc04c',
  },
} as const;
