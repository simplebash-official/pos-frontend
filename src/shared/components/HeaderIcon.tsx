import type { ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type TargetAndTransition,
  type Transition,
} from 'framer-motion';

/** How a header icon moves when the pointer is over its button. */
export type HeaderIconMove = 'wiggle' | 'pulse' | 'tilt' | 'hop' | 'swing';

/** One small, quick gesture per icon; transform only. */
const HEADER_ICON_HOVER: Record<HeaderIconMove, TargetAndTransition> = {
  /** Sound: a speaker wobble. */
  wiggle: { rotate: [0, -12, 10, -6, 0], transition: { duration: 0.5 } },
  /** Focus mode: the corners push outwards. */
  pulse: { scale: [1, 1.2, 1.1], transition: { duration: 0.35 } },
  /** Shortcuts: a curious head tilt. */
  tilt: { rotate: [0, 16, -8, 0], transition: { duration: 0.5 } },
  /** Calculator: a little hop. */
  hop: { y: [0, -3, 0], transition: { duration: 0.35 } },
  /** Bell: a short ring from the top. */
  swing: { rotate: [0, -16, 12, -7, 3, 0], transition: { duration: 0.6 } },
};
const TAP: TargetAndTransition = { scale: 0.85 };
/** A swapped icon (sound on/off, focus in/out) lands with a small bounce. */
const SWAP_SPRING: Transition = { type: 'spring', stiffness: 320, damping: 16 };

interface HeaderIconProps {
  move: HeaderIconMove;
  /** Changes when the button's state flips, so the new icon pops in; leave out for none. */
  swapKey?: string;
  children: ReactNode;
}

/**
 * Fills its `ActionIcon` (which is `position: relative`) so the hover gesture starts anywhere on
 * the button, not only on the 16px glyph. Reduced motion keeps the icons still.
 */
export const HeaderIcon = ({ move, swapKey, children }: HeaderIconProps) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.span
      className="header-icon-motion"
      data-move={move}
      whileHover={reduceMotion ? undefined : HEADER_ICON_HOVER[move]}
      whileTap={reduceMotion ? undefined : TAP}
    >
      <AnimatePresence initial={false}>
        <motion.span
          key={swapKey ?? move}
          className="header-icon-glyph"
          initial={reduceMotion ? false : { scale: 0.4, rotate: -30, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={SWAP_SPRING}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
};
