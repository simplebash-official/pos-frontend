import { useEffect, useState } from 'react';
import { Box, rem } from '@mantine/core';
import { motion, useReducedMotion } from 'framer-motion';
import { STORAGE_KEYS } from '@/constants/storage';

const PIECES = 24;
const COLORS = [
  'var(--dash-accent-blue)',
  'var(--dash-accent-teal)',
  'var(--dash-accent-orange)',
  'var(--dash-accent-violet)',
];

/**
 * A short burst of paper pieces the first time the goal is reached on a shop day, and never
 * again that day (the day is remembered on this computer). Nothing moves under reduced motion.
 */
export const Celebration = ({ reached, today }: { reached: boolean; today: string }) => {
  const reduced = useReducedMotion();
  // The shop day whose burst is playing now.
  const [playingDay, setPlayingDay] = useState<string | null>(null);

  const due =
    reached && !reduced && localStorage.getItem(STORAGE_KEYS.DASHBOARD_GOAL_CELEBRATED) !== today;
  if (due && playingDay !== today) setPlayingDay(today);

  useEffect(() => {
    if (playingDay === null) return;
    localStorage.setItem(STORAGE_KEYS.DASHBOARD_GOAL_CELEBRATED, playingDay);
    const done = setTimeout(() => setPlayingDay(null), 1800);
    return () => clearTimeout(done);
  }, [playingDay]);

  if (playingDay === null) return null;
  return (
    <Box
      aria-hidden
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}
    >
      {Array.from({ length: PIECES }, (_, i) => {
        // Spread evenly round the circle with a little variety in reach and spin.
        const angle = (i / PIECES) * Math.PI * 2;
        const reach = 90 + (i % 4) * 18;
        return (
          <motion.span
            key={i}
            style={{
              position: 'absolute',
              left: '50%',
              top: '42%',
              width: rem(8),
              height: rem(12),
              borderRadius: 2,
              background: COLORS[i % COLORS.length],
            }}
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.6 }}
            animate={{
              x: Math.cos(angle) * reach,
              y: Math.sin(angle) * reach + 40,
              rotate: (i % 2 === 0 ? 1 : -1) * (180 + i * 12),
              opacity: 0,
              scale: 1,
            }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1], delay: (i % 6) * 0.02 }}
          />
        );
      })}
    </Box>
  );
};
