import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useMotionPresets } from '@/shared/motion';
import { rem } from '@mantine/core';

export interface SpotlightStageProps {
  /** The scene: mock cards, chips and icons, usually each wrapped in `SpotlightFloat`. */
  children: ReactNode;
  /** `fade` melts into the card below it; `inset` is a rounded panel with an even gap around it. */
  variant: 'fade' | 'inset';
  /** Height on a computer or tablet; a phone gets a little less. */
  height: number;
  /** Faint graph-paper lines behind the scene. */
  grid: boolean;
  /** Tiny dots that twinkle. */
  sparkles: boolean;
}

// Fixed places so every render draws the same sky: [left %, top %, size px, delay s].
const SPARKLES: ReadonlyArray<readonly [number, number, number, number]> = [
  [8, 18, 3, 0],
  [18, 62, 2, 1.1],
  [27, 12, 2, 0.6],
  [36, 80, 3, 1.8],
  [62, 10, 2, 0.3],
  [71, 72, 3, 1.4],
  [82, 24, 2, 0.9],
  [91, 56, 3, 2.1],
  [48, 6, 2, 1.6],
  [12, 88, 2, 0.4],
  [88, 88, 2, 1.2],
  [56, 92, 2, 2.4],
];

/** The illustrated top (or side) of a spotlight window, tinted with the primary colour. */
export const SpotlightStage = ({
  children,
  variant,
  height,
  grid,
  sparkles,
}: SpotlightStageProps) => {
  const { reduced } = useMotionPresets();
  const isMobile = useIsMobile();

  return (
    <div
      className="spotlight-stage"
      data-variant={variant}
      style={{ height: rem(isMobile ? Math.round(height * 0.85) : height) }}
    >
      {grid && <div className="spotlight-grid" aria-hidden />}
      <motion.div
        className="spotlight-glow"
        aria-hidden
        style={{ left: '50%', top: '30%', marginLeft: rem(-130), marginTop: rem(-130) }}
        animate={reduced ? undefined : { x: [-40, 40, -40], y: [-10, 20, -10] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      {sparkles &&
        SPARKLES.map(([left, top, size, delay]) => (
          <motion.span
            key={`${left}-${top}`}
            className="spotlight-sparkle"
            aria-hidden
            style={{ left: `${left}%`, top: `${top}%`, width: rem(size), height: rem(size) }}
            initial={{ opacity: 0.4 }}
            animate={reduced ? undefined : { opacity: [0.15, 0.85, 0.15] }}
            transition={{ duration: 3.2, delay, repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
      {children}
    </div>
  );
};
