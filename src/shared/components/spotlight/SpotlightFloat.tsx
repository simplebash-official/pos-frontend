import type { CSSProperties, ReactNode } from 'react';
import { motion, type TargetAndTransition } from 'framer-motion';
import { useMotionPresets } from '@/shared/motion';

export type SpotlightEnter = 'rise' | 'pop' | 'left' | 'right' | 'none';

export interface SpotlightFloatProps {
  children: ReactNode;
  /** Seconds before it enters, so the parts of a scene arrive one after another. */
  delay?: number;
  enter?: SpotlightEnter;
  /** How far (px) it drifts up and down once it is in; 0 keeps it still. */
  bob?: number;
  /** Seconds for one drift up and back. Give neighbours different values so they never sync. */
  bobDuration?: number;
  /** A far-away part: blurred and faded a little. */
  far?: boolean;
  style?: CSSProperties;
  className?: string;
}

const FROM: Record<SpotlightEnter, TargetAndTransition> = {
  rise: { opacity: 0, y: 18, scale: 0.96 },
  pop: { opacity: 0, scale: 0.6 },
  left: { opacity: 0, x: -28 },
  right: { opacity: 0, x: 28 },
  none: { opacity: 0 },
};

/** Brings one part of a spotlight scene in with a spring, then lets it float. */
export const SpotlightFloat = ({
  children,
  delay = 0,
  enter = 'rise',
  bob = 0,
  bobDuration = 4,
  far = false,
  style,
  className,
}: SpotlightFloatProps) => {
  const { reduced } = useMotionPresets();
  return (
    <motion.div
      className={className}
      style={{ ...style, ...(far ? { filter: 'blur(1.5px)' } : null) }}
      initial={reduced ? false : FROM[enter]}
      animate={{ opacity: far ? 0.55 : 1, x: 0, y: 0, scale: 1 }}
      transition={
        reduced
          ? { duration: 0 }
          : { type: 'spring', stiffness: 260, damping: 22, mass: 0.9, delay }
      }
    >
      <motion.div
        animate={reduced || bob === 0 ? undefined : { y: [0, -bob, 0] }}
        transition={{
          duration: bobDuration,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: delay + 0.6,
        }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
};
