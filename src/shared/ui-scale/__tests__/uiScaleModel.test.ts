import { describe, expect, it } from 'vitest';
import { UI_SCALE, computeUiScale, toDesignPx, toScreenPx } from '../uiScaleModel';

const desktop = (width: number, height: number) =>
  computeUiScale({ width, height, tier: 'desktop', coarsePointer: false });

describe('computeUiScale', () => {
  it.each([
    // [width, height, scale]
    [1920, 1080, 1],
    [2560, 1440, 1],
    [1400, 975, 1],
    [1400, 1400, 1],
    // Just under the reference width: the first step down.
    [1399, 975, 0.95],
    [1330, 975, 0.95],
    [1329, 975, 0.9],
    [1260, 975, 0.9],
    [1259, 975, 0.85],
    // Your screenshots: width alone, then height alone.
    [1299, 975, 0.9],
    [1670, 801, 0.8],
    [1399, 801, 0.8],
    // A 1366x768 laptop with a browser's chrome, and Windows at 125%.
    [1366, 650, 0.65],
    [1536, 730, 0.7],
    [1064, 801, 0.75],
    [980, 975, 0.7],
  ])('%ix%i gives %f', (width, height, expected) => {
    expect(desktop(width, height)).toBe(expected);
  });

  it('never goes below the floor', () => {
    expect(desktop(900, 975)).toBe(0.65);
    expect(desktop(800, 500)).toBe(UI_SCALE.min);
    expect(desktop(768, 400)).toBe(UI_SCALE.min);
  });

  it('takes the tighter of width and height', () => {
    expect(desktop(1400, 800)).toBe(0.8);
    expect(desktop(1200, 975)).toBe(0.85);
    expect(desktop(1200, 800)).toBe(0.8);
    expect(desktop(1100, 880)).toBe(0.75);
  });

  it('only returns whole steps of 0.05', () => {
    for (let width = 700; width <= 1500; width += 7) {
      for (let height = 400; height <= 1000; height += 13) {
        const scale = desktop(width, height);
        expect(Math.round(scale * 100) % 5).toBe(0);
        expect(scale).toBeGreaterThanOrEqual(UI_SCALE.min);
        expect(scale).toBeLessThanOrEqual(1);
      }
    }
  });

  it('never leaves less room than the design needs above the floor', () => {
    for (let width = 1200; width <= 1400; width += 3) {
      const scale = desktop(width, 2000);
      expect(width / scale).toBeGreaterThanOrEqual(UI_SCALE.refWidth - 1e-6);
    }
  });

  it('stays at 1 on a phone, whatever the size', () => {
    expect(computeUiScale({ width: 390, height: 600, tier: 'mobile', coarsePointer: false })).toBe(
      1
    );
    expect(computeUiScale({ width: 700, height: 300, tier: 'mobile', coarsePointer: true })).toBe(
      1
    );
  });

  it('stays at 1 on a touch screen, whatever the tier', () => {
    expect(computeUiScale({ width: 1180, height: 820, tier: 'tablet', coarsePointer: true })).toBe(
      1
    );
    expect(computeUiScale({ width: 1366, height: 700, tier: 'desktop', coarsePointer: true })).toBe(
      1
    );
  });

  it('is a flat half size for a mouse-driven window under 1200px', () => {
    for (const [width, height] of [
      [1199, 975],
      [1100, 801],
      [849, 801],
      [768, 400],
    ]) {
      expect(computeUiScale({ width, height, tier: 'tablet', coarsePointer: false })).toBe(0.5);
    }
  });
});

describe('design and screen pixels', () => {
  it('converts a measured width to design pixels and back', () => {
    expect(toDesignPx(1050, 0.75)).toBe(1400);
    expect(toScreenPx(1400, 0.75)).toBe(1050);
    expect(toDesignPx(300, 1)).toBe(300);
  });
});
