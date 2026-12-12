// One source of truth for how things move: short, compositor-only (opacity + transform).
import type { Transition } from 'framer-motion';

export const EASE = [0.22, 1, 0.36, 1] as const;
export const DURATION = { fast: 0.15, base: 0.2 } as const;
/**
 * Something entering or moving into place: a critically damped spring that looks done in
 * `DURATION.base`. Springs, not timed curves, for anything that moves.
 */
export const MOVE_SPRING: Transition = { type: 'spring', visualDuration: DURATION.base, bounce: 0 };
/** A swap between panels or steps (`AnimatePresence mode="wait"`): looks done in `DURATION.fast`. */
export const SWAP_SPRING: Transition = { type: 'spring', visualDuration: DURATION.fast, bounce: 0 };
/** The spring the tab pill and the sidebar pill glide with. */
export const SPRING: Transition = { type: 'spring', stiffness: 500, damping: 38 };
/** The highlight that follows the pointer or arrow keys down a list: it must keep up with them. */
export const HIGHLIGHT_SPRING: Transition = { type: 'spring', visualDuration: 0.08, bounce: 0 };
/** Where a scroll-driven bar settles once the reader stops: critically damped, so no wobble. */
export const SPRING_SETTLE: Transition = { type: 'spring', stiffness: 380, damping: 36, mass: 0.9 };
/** How a big window pops up: quick, with a slight bounce. */
export const WINDOW_SPRING: Transition = { type: 'spring', stiffness: 380, damping: 28 };
/** How long a big window takes to leave. */
export const WINDOW_EXIT_SECONDS = 0.2;
/** A later item in a list enters a touch later, capped so a long list still settles at once. */
export const STAGGER_STEP = 0.03;
export const STAGGER_CAP = 8;

export const staggerDelay = (index: number): number => Math.min(index, STAGGER_CAP) * STAGGER_STEP;

export interface MotionPresets {
  reduced: boolean;
  /** A fade+rise on enter; reduced motion keeps the fade only and does not move. */
  fadeUp: {
    initial: false | { opacity: number; y?: number };
    animate: { opacity: number; y: number };
  };
  /** A small pop (opacity + scale) for badges, ticks and counters. */
  pop: {
    initial: false | { opacity: number; scale: number };
    animate: { opacity: number; scale: number };
  };
  /** How a scroll-driven element settles; instant for reduced motion. */
  settle: Transition;
  transition: Transition;
}

export const resolvePresets = (reduced: boolean): MotionPresets => ({
  reduced,
  fadeUp: {
    initial: reduced ? false : { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
  },
  pop: {
    initial: reduced ? false : { opacity: 0, scale: 0.85 },
    animate: { opacity: 1, scale: 1 },
  },
  settle: reduced ? { duration: 0 } : SPRING_SETTLE,
  transition: reduced ? { duration: 0 } : MOVE_SPRING,
});
