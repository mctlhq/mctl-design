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
  },
} as const;
