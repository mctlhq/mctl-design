// Public websites share one palette independently of the dashboard and Telegram Mini Apps.
// accent and mark are the ink: public sites use no brand color for text, buttons,
// focus or the current page. The two names stay for the sheets that read them.
// The CSS build emits these values into the standalone ecosystem sheet.
export const publicSitePalette = {
  light: {
    paper: '#faf9f6',
    card: '#ffffff',
    ink: '#191a1c',
    muted: '#555962',
    soft: '#efeee9',
    line: '#dfdfda',
    accent: '#191a1c',
    mark: '#191a1c',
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
    accent: '#f6f5f2',
    mark: '#f6f5f2',
    blue: '#61bffc',
    violet: '#b596ff',
    amber: '#ffad5e',
    green: '#5cd3b4',
  },
} as const;
