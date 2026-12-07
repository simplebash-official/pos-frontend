import { describe, expect, it } from 'vitest';

import { springLinear, SPRING_EASE, SPRING_EASE_BOUNCE } from '@/shared/motion';

/** The output values of a `linear()` easing, in order. */
const values = (easing: string): number[] =>
  easing
    .replace(/^linear\(|\)$/g, '')
    .split(', ')
    .map((stop) => Number(stop.split(' ')[0]));

describe('springLinear', () => {
  it('runs from 0 to 1 as a CSS linear() easing', () => {
    for (const easing of [SPRING_EASE, SPRING_EASE_BOUNCE]) {
      expect(easing.startsWith('linear(0, ')).toBe(true);
      expect(easing.endsWith(', 1)')).toBe(true);
      const all = values(easing);
      expect(all.at(-2)).toBeCloseTo(1, 2);
    }
  });

  it('overshoots by 1.5% with bounce 0.2', () => {
    expect(Math.max(...values(springLinear(0.2)))).toBeCloseTo(1.015, 2);
  });

  it('never overshoots or goes backwards with bounce 0', () => {
    const all = values(springLinear(0));
    for (let i = 1; i < all.length; i++) {
      expect(all[i]).toBeLessThanOrEqual(1);
      expect(all[i]).toBeGreaterThanOrEqual(all[i - 1]);
    }
  });

  it('gives each stop a rising position', () => {
    const positions = SPRING_EASE.replace(/^linear\(0, |, 1\)$/g, '')
      .split(', ')
      .map((stop) => Number.parseFloat(stop.split(' ')[1]));
    for (let i = 1; i < positions.length; i++) {
      expect(positions[i]).toBeGreaterThan(positions[i - 1]);
    }
  });
});
