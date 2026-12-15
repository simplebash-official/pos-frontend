import { Box, Paper, Stack, Text, UnstyledButton, rem } from '@mantine/core';
import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { AnimatedNumber } from '@/shared/motion';
import { FULL_GOAL, goalNudge } from '../lib/goal';

const SIZE = 168;
const THICKNESS = 14;
const FILL_SECONDS = 0.7;

export interface GoalRingProps {
  todaySalesCents: number;
  goalCents: number;
  /** The server's progress; 10000 is the goal reached. */
  progressBasisPoints: number;
  remainingCents: number;
  /** Admins may change the goal; the link opens its setting. */
  canChange: boolean;
}

/**
 * One half of the ring: a half-disc turning into view behind a window onto the other half.
 * `side` is the half the window shows; the turn starts at 12 o'clock for the right half and at
 * 6 o'clock for the left, so the two together fill clockwise.
 */
const Half = ({
  side,
  turn,
  delay,
  color,
}: {
  side: 'right' | 'left';
  turn: number;
  delay: number;
  color: string;
}) => {
  const reduced = useReducedMotion();
  return (
    <Box
      style={{
        position: 'absolute',
        inset: 0,
        clipPath: side === 'right' ? 'inset(0 0 0 50%)' : 'inset(0 50% 0 0)',
      }}
    >
      <motion.div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: color,
          clipPath: side === 'right' ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)',
        }}
        initial={{ rotate: 0 }}
        animate={{ rotate: turn }}
        transition={
          reduced ? { duration: 0 } : { duration: FILL_SECONDS, delay, ease: [0.22, 1, 0.36, 1] }
        }
      />
    </Box>
  );
};

/**
 * A still right half, one pixel wider, shown once the right half has turned all the way: the
 * turned half-discs' edges are anti-aliased, which leaves a hairline at 12 and 6 o'clock.
 */
const SeamCover = ({ color }: { color: string }) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      style={{
        position: 'absolute',
        inset: 0,
        borderRadius: '50%',
        background: color,
        clipPath: 'inset(0 0 0 calc(50% - 1px))',
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={reduced ? { duration: 0 } : { duration: 0, delay: FILL_SECONDS }}
    />
  );
};

/** Today's sales filling a ring towards the shop's daily goal. */
export const GoalRing = ({
  todaySalesCents,
  goalCents,
  progressBasisPoints,
  remainingCents,
  canChange,
}: GoalRingProps) => {
  const navigate = useNavigate();
  const reached = progressBasisPoints >= FULL_GOAL;
  // How much of the ring to draw: a passed goal is a full ring.
  const shown = Math.min(progressBasisPoints, FULL_GOAL) / FULL_GOAL;
  const rightTurn = Math.min(shown, 0.5) * 360;
  const leftTurn = Math.max(shown - 0.5, 0) * 360;
  const color = reached ? 'var(--mantine-color-ok-text)' : 'var(--dash-accent-blue)';
  const ringMask = `radial-gradient(farthest-side, transparent calc(100% - ${THICKNESS}px), var(--mask-solid) calc(100% - ${THICKNESS - 1}px))`;

  return (
    <Paper
      p="lg"
      withBorder
      h="100%"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border)',
        boxShadow: 'var(--dash-shadow)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Stack align="center" gap={10} ta="center">
        <Text size="xs" fw={700} tt="uppercase" c="dimmed" style={{ letterSpacing: '0.06em' }}>
          {t("Today's goal")}
        </Text>
        <Box
          role="img"
          aria-label={`${Math.floor(progressBasisPoints / 100)}% ${t("of today's goal")}`}
          style={{ position: 'relative', width: rem(SIZE), height: rem(SIZE) }}
        >
          <Box
            style={{
              position: 'absolute',
              inset: 0,
              maskImage: ringMask,
              WebkitMaskImage: ringMask,
            }}
          >
            <Box
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                background: 'var(--bg-active)',
              }}
            />
            {rightTurn === 180 && <SeamCover color={color} />}
            <Half side="right" turn={rightTurn} delay={0} color={color} />
            <Half
              side="left"
              turn={leftTurn}
              delay={rightTurn === 180 ? FILL_SECONDS : 0}
              color={color}
            />
          </Box>
          <Stack gap={0} align="center" justify="center" style={{ position: 'absolute', inset: 0 }}>
            <Text fz={34} fw={800} lh={1.1} style={{ letterSpacing: '-0.03em' }}>
              <AnimatedNumber value={Math.floor(progressBasisPoints / 100)} format={String} />%
            </Text>
            <Text size="xs" c="dimmed" fw={600}>
              {t('of the goal')}
            </Text>
          </Stack>
        </Box>
        <Text size="sm" c="dimmed">
          <Text span fw={700} c="var(--text-primary)">
            {formatMoney(todaySalesCents)}
          </Text>{' '}
          {t('of')} {formatMoney(goalCents)}
        </Text>
        <Text
          size="sm"
          fw={700}
          c={reached ? 'var(--mantine-color-ok-text)' : 'var(--dash-accent-blue)'}
        >
          {goalNudge(progressBasisPoints, remainingCents)}
        </Text>
        {canChange && (
          <UnstyledButton
            onClick={() => navigate(ROUTES.SETTINGS, { state: { section: 'daily-goal' } })}
            style={{ fontSize: 'var(--mantine-font-size-xs)', color: 'var(--text-secondary)' }}
          >
            {t('Change the goal')}
          </UnstyledButton>
        )}
      </Stack>
    </Paper>
  );
};
