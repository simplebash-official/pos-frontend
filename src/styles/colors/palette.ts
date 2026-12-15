/**
 * Raw colour values. This folder (`styles/colors`) is the only place in the app that may hold one;
 * `colorsInOnePlace.test.ts` enforces it. No imports here: `vite.config.ts` reads this file too.
 */

/** What cannot follow the theme: a printed page, a label on screen, masks. */
export const PAPER = { sheet: '#ffffff', ink: '#000000' } as const;

/** The page colour before the app's styles load (index.html, splash screen, installed app). */
export const BOOT = {
  lightPage: '#f5f5f7',
  darkPage: '#1a1b1e',
  spinner: '#4c6ef5',
  spinnerTrack: 'rgba(128, 128, 128, 0.25)',
} as const;

/** Other companies' marks keep their own colours. */
export const BRAND_MARKS = {
  facebook: '#1877F2',
  twitter: '#1DA1F2',
  appleOnLight: '#000000',
  googleRed: '#EA4335',
  googleBlue: '#4285F4',
  googleYellow: '#FBBC05',
  googleGreen: '#34A853',
} as const;

/** The two inks of the canvas-drawn loading orb. */
export const ORB_INK = { onDark: '#FFFFFF', onLight: '#18181B', secondary: '#6E6E73' } as const;

/** The shop's own colour ramps, beside Mantine's. */
export const AMBER = [
  '#fff9db',
  '#fff3bf',
  '#ffec99',
  '#ffe066',
  '#ffd43b',
  '#fcc419',
  '#fab005',
  '#f59f00',
  '#f08c00',
  '#e67700',
] as const;

export const BORDEAUX = [
  '#fbe9ea',
  '#f2c9cc',
  '#e5a4a9',
  '#d67981',
  '#c7515c',
  '#a83a44',
  '#8c2e37',
  '#72222a',
  '#5a1a20',
  '#3f1216',
] as const;

/** Darkest steps used for text on a light tint, where Mantine's own is too pale to read. */
export const DEEP_TEXT = { green: '#226b2f', orange: '#b23c09' } as const;

/**
 * Colour of one shape of the canvas-drawn loading orb. On a dark page it is a grey that gets
 * brighter the closer the shape is. On a light page grey nearly disappears, so the orb is drawn in
 * a deep blue instead, darker for the shapes in front, and a little more opaque.
 */
export function orbShade(whiteRatio: number, alpha: number, isDark: boolean): string {
  const w = Math.min(1, Math.max(0, whiteRatio));
  if (isDark) {
    const channel = Math.round((1 - w) * 255);
    return `rgba(${channel}, ${channel}, ${channel}, ${alpha})`;
  }
  const mix = Math.min(1, w / 0.65);
  const r = Math.round(23 + (59 - 23) * mix);
  const g = Math.round(37 + (130 - 37) * mix);
  const b = Math.round(84 + (246 - 84) * mix);
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, alpha * 1.35)})`;
}
