import { DEFAULT_THEME } from '@mantine/core';
import { describe, expect, it } from 'vitest';

import { tintVariables, type Meaning } from '../meanings';

type Rgb = [number, number, number];

const MEANINGS: Meaning[] = ['brand', 'ok', 'busy', 'warn', 'error', 'idle'];

const parse = (colour: string): { rgb: Rgb; alpha: number } => {
  if (colour.startsWith('#')) {
    const channel = (at: number) => parseInt(colour.slice(at, at + 2), 16);
    return { rgb: [channel(1), channel(3), channel(5)], alpha: 1 };
  }
  const [r, g, b, a] = colour.match(/[\d.]+/g)!.map(Number);
  return { rgb: [r, g, b], alpha: a };
};

/** A translucent tint as the eye sees it, over the surface below. */
const over = (tint: string, surface: string): Rgb => {
  const top = parse(tint);
  const below = parse(surface).rgb;
  return top.rgb.map((value, i) => value * top.alpha + below[i] * (1 - top.alpha)) as Rgb;
};

const luminance = ([r, g, b]: Rgb): number => {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

const contrast = (a: Rgb, b: Rgb): number => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

// What a tinted box sits on: the card in light, the page and the card in dark.
const SURFACES = {
  light: ['#ffffff'],
  dark: [DEFAULT_THEME.colors.dark[7], DEFAULT_THEME.colors.dark[6]],
};

describe('a message is readable on its own tint', () => {
  it.each(['light', 'dark'] as const)('in the %s theme, for every meaning', (scheme) => {
    const tints = tintVariables(scheme);
    const hard: string[] = [];
    for (const meaning of MEANINGS) {
      // Light: a tinted box writes in `light-color`. Dark uses both on the tint.
      for (const part of scheme === 'light' ? ['light-color'] : ['text', 'light-color']) {
        for (const surface of SURFACES[scheme]) {
          const background = over(tints[`--mantine-color-${meaning}-light`], surface);
          const ratio = contrast(
            parse(tints[`--mantine-color-${meaning}-${part}`]).rgb,
            background
          );
          if (ratio < 4.5) hard.push(`${meaning} ${part} on ${surface}: ${ratio.toFixed(2)}`);
        }
      }
    }
    expect(hard).toEqual([]);
  });
});

describe('the title of a drawer card is readable on the card', () => {
  it.each(['light', 'dark'] as const)('in the %s theme', (scheme) => {
    const title = parse(tintVariables(scheme)['--mantine-color-brand-light-color']).rgb;
    for (const surface of SURFACES[scheme]) {
      expect(contrast(title, parse(surface).rgb), surface).toBeGreaterThanOrEqual(4.5);
    }
  });
});
