// How a window pops up and leaves when framer-motion moves it (`.spotlight-window` is the box).
import type { ModalProps } from '@mantine/core';
import type { Transition, Variants } from 'framer-motion';
import { DURATION, EASE, WINDOW_EXIT_SECONDS, WINDOW_SPRING } from './presets';

/** Leaving speeds up as it goes. */
const LEAVE: Transition = { duration: WINDOW_EXIT_SECONDS, ease: [0.4, 0, 1, 1] };

// No scale: Mantine's SegmentedControl would measure its highlight on the shrunken window for good.
/** On a computer the window rises in and drops away. */
export const WINDOW_POP: Variants = {
  hidden: { opacity: 0, y: 28 },
  shown: { opacity: 1, y: 0, transition: WINDOW_SPRING },
  closed: { opacity: 0, y: 16, transition: LEAVE },
};

/** On a phone it fills the screen, so it slides up and down (no bounce, which would show a gap). */
export const WINDOW_SHEET: Variants = {
  hidden: { y: '100%' },
  shown: { y: '0%', transition: { duration: 0.35, ease: EASE } },
  closed: { y: '100%', transition: LEAVE },
};

/** A side panel slides in from the right edge; no bounce, which would show a gap behind it. */
export const DRAWER_SLIDE: Variants = {
  // Past 100%, to clear the margin Mantine leaves around the panel.
  hidden: { x: '105%' },
  shown: { x: '0%', transition: { type: 'spring', visualDuration: DURATION.fast, bounce: 0 } },
  closed: { x: '105%', transition: { ...LEAVE, duration: DURATION.fast } },
};

/**
 * No CSS movement of Mantine's own: it only keeps the window (and fades the backdrop) long enough
 * for framer-motion to play the way out.
 */
export const HOLD_WHILE_LEAVING: ModalProps['transitionProps'] = {
  transition: { in: {}, out: {}, transitionProperty: 'none' },
  duration: WINDOW_EXIT_SECONDS * 1000 + 20,
};
