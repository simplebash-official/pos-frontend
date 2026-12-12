import { useCallback, useState, type ReactNode } from 'react';
import { rem } from '@mantine/core';
import { motion } from 'framer-motion';
import { SWAP_SPRING } from './presets';
import { useMotionPresets } from './useMotionPresets';

/** Room for focus rings and card shadows, which the clipping would otherwise cut off. */
const BLEED = 6;

/** Grows and shrinks smoothly with its content, so swapping views does not jump the window. */
export const AutoHeight = ({ children }: { children: ReactNode }) => {
  const { reduced } = useMotionPresets();
  const [height, setHeight] = useState<number | 'auto'>('auto');
  const measure = useCallback((node: HTMLDivElement | null) => {
    if (node === null) return;
    const observer = new ResizeObserver(() => setHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={reduced ? { duration: 0 } : SWAP_SPRING}
      style={{ overflow: 'hidden', margin: rem(-BLEED) }}
    >
      <div ref={measure} style={{ padding: rem(BLEED) }}>
        {children}
      </div>
    </motion.div>
  );
};
