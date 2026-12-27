import type { LayoutTier } from '@/shared/hooks/useResponsive';

/**
 * The interface scale engine's numbers. Every screen is composed to look right at `refWidth` x
 * `refHeight` CSS pixels at scale 1; on a smaller screen the whole interface shrinks in proportion
 * instead of keeping desktop-sized controls that no longer fit.
 *
 * - `refWidth`: the width the layouts are built for (below it, controls started to wrap and clip).
 * - `refHeight`: the height the billing payment panel needs to show without scrolling. It was
 *   measured at 936px on 2026-12-12 with a one-line bill (header 48 + page padding 16 + panel 870
 *   + its border), and text lays out about 4% taller at the fractional root sizes of a smaller
 *   scale (13.6px, 12.8px), so 975 keeps the quick-cash chips and the Complete button in view.
 * - `min`: the smallest scale. Body text is 14px and small text 12px, so 0.9 keeps them at 12.6px
 *   and 10.8px. The owner chose readable text over fitting more on 2026-12-26 (the floor was 0.65,
 *   and 0.5 under 1200px, which nobody could read). Below this the layout reflows or scrolls
 *   instead of shrinking further.
 * - `step`: the scale moves in steps, so dragging a window edge relays out at most a few times
 *   and text never lands on an arbitrary fraction of a pixel.
 */
export const UI_SCALE = {
  refWidth: 1400,
  refHeight: 975,
  min: 0.9,
  step: 0.05,
} as const;

export interface UiScaleInput {
  /** `window.innerWidth`, in CSS pixels. */
  width: number;
  /** `window.innerHeight`, in CSS pixels. */
  height: number;
  /** The layout tier, which is decided from the real viewport width. */
  tier: LayoutTier;
  /** True for touch screens (`(pointer: coarse)`). */
  coarsePointer: boolean;
}

const roundToHundredths = (value: number): number => Math.round(value * 100) / 100;

/**
 * How large the interface should be, as a multiplier of its design size (1 = as designed).
 *
 * Phones and touch screens stay at 1: their layouts are designed at full size with 44px touch
 * targets. Everywhere else the scale is the tighter of what the width and the height allow,
 * rounded down to a step, and never lower than `UI_SCALE.min`.
 */
export const computeUiScale = ({ width, height, tier, coarsePointer }: UiScaleInput): number => {
  if (tier === 'mobile' || coarsePointer) return 1;
  const fit = Math.min(width / UI_SCALE.refWidth, height / UI_SCALE.refHeight, 1);
  // The small epsilon keeps an exact step (0.9 = 1260 / 1400) from falling to the step below it.
  const stepped = Math.floor(fit / UI_SCALE.step + 1e-9) * UI_SCALE.step;
  return Math.max(UI_SCALE.min, roundToHundredths(stepped));
};

/**
 * A length measured on the screen (a `clientWidth`, a pointer position), in design pixels. Layout
 * thresholds are written for design pixels, so compare them with this, not with the raw pixels.
 */
export const toDesignPx = (screenPx: number, scale: number): number => screenPx / scale;

/** A length in design pixels, as screen pixels at this scale (for math against measured values). */
export const toScreenPx = (designPx: number, scale: number): number => designPx * scale;
