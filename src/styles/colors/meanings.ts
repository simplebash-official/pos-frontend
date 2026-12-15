import { alpha, DEFAULT_THEME, type MantineColorsTuple } from '@mantine/core';

import { AMBER, BORDEAUX, DEEP_TEXT } from './palette';

/**
 * What a colour says. Components write `color="error"` or `c="warn"`; which ramp that is, and how a
 * tinted box built from it looks in each theme, is decided only here.
 */
export type Meaning = 'brand' | 'ok' | 'busy' | 'warn' | 'error' | 'idle';

const withText = (ramp: MantineColorsTuple, text: string): MantineColorsTuple => [
  ramp[0],
  ramp[1],
  ramp[2],
  ramp[3],
  ramp[4],
  ramp[5],
  ramp[6],
  ramp[7],
  ramp[8],
  text,
];

const BASE = DEFAULT_THEME.colors;

const HUE_RAMPS = {
  gray: BASE.gray,
  red: BASE.red,
  pink: BASE.pink,
  grape: BASE.grape,
  violet: BASE.violet,
  indigo: BASE.indigo,
  blue: BASE.blue,
  cyan: BASE.cyan,
  teal: BASE.teal,
  green: withText(BASE.green, DEEP_TEXT.green),
  lime: BASE.lime,
  yellow: BASE.yellow,
  orange: withText(BASE.orange, DEEP_TEXT.orange),
  amber: AMBER,
  bordeaux: BORDEAUX,
} satisfies Record<string, MantineColorsTuple>;

/** Identity colours (categories, charts, sidebar). Only `roles.ts` names them. */
export type Hue = keyof typeof HUE_RAMPS;

const MEANING_RAMPS: Record<Meaning, MantineColorsTuple> = {
  brand: HUE_RAMPS.blue,
  ok: HUE_RAMPS.green,
  busy: HUE_RAMPS.blue,
  warn: HUE_RAMPS.orange,
  error: HUE_RAMPS.red,
  idle: HUE_RAMPS.gray,
};

export const THEME_COLORS: Record<Meaning | Hue, MantineColorsTuple> = {
  ...HUE_RAMPS,
  ...MEANING_RAMPS,
};

/**
 * The one tint recipe. For every theme colour: its text, the tinted fill behind a message or badge,
 * the text on that fill, and the border round it.
 */
export const tintVariables = (scheme: 'light' | 'dark'): Record<string, string> =>
  Object.fromEntries(
    Object.entries(THEME_COLORS).flatMap(([name, ramp]) => {
      const variable = `--mantine-color-${name}`;
      const look =
        scheme === 'light'
          ? {
              text: ramp[7],
              light: ramp[0],
              hover: ramp[1],
              lightColor: ramp[9],
              outline: ramp[6],
              border: ramp[3],
            }
          : {
              text: ramp[4],
              light: alpha(ramp[5], 0.13),
              hover: alpha(ramp[5], 0.24),
              lightColor: ramp[3],
              outline: ramp[4],
              border: alpha(ramp[5], 0.4),
            };
      return [
        [`${variable}-text`, look.text],
        [`${variable}-light`, look.light],
        [`${variable}-light-hover`, look.hover],
        [`${variable}-light-color`, look.lightColor],
        [`${variable}-outline`, look.outline],
        [`${variable}-border`, look.border],
        // Icons, stripes, dots and swatches: the same full shade in both themes.
        [`${variable}-mark`, ramp[6]],
      ];
    })
  );

/** What a component may name: a meaning, or (from `roles.ts`) an identity hue. */
export type Accent = Meaning | Hue;

export type TintPart =
  'filled' | 'mark' | 'text' | 'light' | 'light-hover' | 'light-color' | 'border';

/** The CSS variable of one part of a theme colour, for places that take CSS rather than a prop. */
export const colorVar = (accent: string, part: TintPart): string =>
  `var(--mantine-color-${accent}-${part})`;

/** The CSS variable for a chart colour written as `name.shade`. */
export const shadeVar = (color: string): string =>
  `var(--mantine-color-${color.replace('.', '-')})`;
