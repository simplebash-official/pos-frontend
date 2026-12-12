import { Box, rem } from '@mantine/core';
import { IconTrendingUp } from '@tabler/icons-react';
import { motion, useReducedMotion } from 'framer-motion';
import { formatMoney } from '@/shared/lib/money';
import { EASE } from '@/shared/motion';
import { t } from '@/shared/i18n/t';
import { ReceiptCard } from './ReceiptCard';

// Shown once the receipt has finished printing (its last row starts at 0.3 + 5 * 0.18 s).
const PROFIT_DELAY = 1.5;

/** An amber price tag hanging from its string, swaying a little. */
const PriceTag = ({ reduced }: { reduced: boolean }) => (
  <motion.div
    style={{ transformOrigin: 'top center', display: 'flex', flexDirection: 'column' }}
    animate={reduced ? undefined : { rotate: [-4, 4, -4] }}
    transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
  >
    {/* The pin the tag hangs from, then its string. */}
    <Box
      style={{
        width: rem(8),
        height: rem(8),
        margin: '0 auto',
        borderRadius: '50%',
        background: 'var(--brand-on-muted)',
      }}
    />
    <Box
      style={{ width: 1, height: rem(48), margin: '0 auto', background: 'var(--brand-on-muted)' }}
    />
    <Box
      pt={18}
      pb={10}
      px={14}
      style={{
        position: 'relative',
        background: 'var(--brand-accent)',
        color: 'var(--brand-accent-on)',
        // A tag shape: the top corners are clipped into a point where the string ties on.
        clipPath: 'polygon(50% 0, 100% 16px, 100% 100%, 0 100%, 0 16px)',
        borderRadius: rem(4),
        textAlign: 'center',
        fontWeight: 800,
        fontSize: rem(15),
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
      }}
    >
      <Box
        style={{
          position: 'absolute',
          top: rem(7),
          left: '50%',
          width: rem(7),
          height: rem(7),
          marginLeft: rem(-3.5),
          borderRadius: '50%',
          background: 'var(--brand-grad-from)',
        }}
      />
      {formatMoney(125000)}
    </Box>
  </motion.div>
);

/** The day's profit, popping in once the receipt has been added up. */
const ProfitChip = ({ reduced }: { reduced: boolean }) => (
  <motion.div
    initial={reduced ? false : { opacity: 0, scale: 0.85, y: 8 }}
    animate={{ opacity: 1, scale: 1, y: 0 }}
    transition={reduced ? { duration: 0 } : { delay: PROFIT_DELAY, duration: 0.3, ease: EASE }}
  >
    <Box
      py={10}
      px={14}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        borderRadius: rem(14),
        background: 'var(--brand-chip-bg)',
        border: '1px solid var(--brand-chip-border)',
        backdropFilter: 'blur(10px)',
        color: '#FFFFFF',
        boxShadow: '0 14px 30px rgba(0, 0, 0, 0.3)',
        transform: 'rotate(2deg)',
      }}
    >
      <Box
        style={{
          width: rem(30),
          height: rem(30),
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--brand-grad-to)',
          flexShrink: 0,
        }}
      >
        <IconTrendingUp size={18} stroke={2.5} />
      </Box>
      <Box>
        <Box style={{ fontSize: rem(12), opacity: 0.7 }}>{t("Today's profit")}</Box>
        <Box style={{ fontSize: rem(15), fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
          +{formatMoney(1245000)}
        </Box>
      </Box>
    </Box>
  </motion.div>
);

/**
 * The checkout counter on the brand panel: a receipt printing the day, a price tag and
 * the day's profit. Decorative only, so it is hidden from screen readers.
 */
export const CounterScene = () => {
  const reduced = useReducedMotion() === true;
  return (
    <Box
      aria-hidden
      data-testid="counter-scene"
      visibleFrom="md"
      className="auth-counter-scene"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      {/* Needs the wider panel: below lg the receipt would cover it. */}
      <Box visibleFrom="lg" style={{ position: 'absolute', top: rem(130), left: '14%' }}>
        <PriceTag reduced={reduced} />
      </Box>
      <Box style={{ position: 'absolute', top: rem(96), right: '8%' }}>
        <ReceiptCard />
      </Box>
      <Box style={{ position: 'absolute', top: rem(350), right: `calc(8% + ${rem(150)})` }}>
        <ProfitChip reduced={reduced} />
      </Box>
    </Box>
  );
};
