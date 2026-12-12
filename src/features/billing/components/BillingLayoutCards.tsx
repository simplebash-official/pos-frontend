import { t } from '@/shared/i18n/t';
import type { ReactNode } from 'react';
import { SimpleGrid, Text, rem } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { motion } from 'framer-motion';
import { staggerDelay, useMotionPresets } from '@/shared/motion';
import type { BillingLayout } from '../lib/billingLayout';
import { ChoiceGroup } from './sessions/movement/ChoiceCard';

const BLOCK = (style: React.CSSProperties): React.CSSProperties => ({
  borderRadius: 4,
  background: 'var(--bg-hover)',
  border: '1px solid var(--border)',
  ...style,
});

/** Three columns: products, bill, payment. */
const ClassicSketch = () => (
  <div aria-hidden style={{ display: 'grid', gridTemplateColumns: '5fr 4fr 3fr', gap: rem(6) }}>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: rem(4) }}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} style={BLOCK({ height: rem(26) })} />
      ))}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: rem(4) }}>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} style={BLOCK({ height: rem(18) })} />
      ))}
    </div>
    <div style={BLOCK({ height: '100%', background: 'var(--mantine-primary-color-light)' })} />
  </div>
);

/** A scan bar over a table, payment on the right. */
const CounterSketch = () => (
  <div aria-hidden style={{ display: 'grid', gridTemplateColumns: '9fr 3fr', gap: rem(6) }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: rem(4) }}>
      <div
        style={BLOCK({
          height: rem(16),
          border: '1px solid var(--mantine-primary-color-filled)',
        })}
      />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} style={BLOCK({ height: rem(12), background: 'transparent' })} />
      ))}
    </div>
    <div style={BLOCK({ height: '100%', background: 'var(--mantine-primary-color-light)' })} />
  </div>
);

const OPTIONS: {
  id: BillingLayout;
  label: () => string;
  hint: () => string;
  sketch: () => ReactNode;
}[] = [
  {
    id: 'classic',
    label: () => t('Classic'),
    hint: () => t('Product cards to tap, the bill beside them. Good for touch screens.'),
    sketch: () => <ClassicSketch />,
  },
  {
    id: 'counter',
    label: () => t('Counter'),
    hint: () => t('A big scan box and the bill as a table. Good for barcode scanners.'),
    sketch: () => <CounterSketch />,
  },
];

export interface BillingLayoutCardsProps {
  /** `undefined` when nothing is chosen yet: no card is ticked. */
  value: BillingLayout | undefined;
  onSelect: (layout: BillingLayout) => void;
}

/** The two billing screen layouts as picture cards to choose from. */
export function BillingLayoutCards({ value, onSelect }: BillingLayoutCardsProps) {
  const { fadeUp, pop, transition, reduced } = useMotionPresets();
  return (
    <ChoiceGroup label={t('Billing screen layout')}>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        {OPTIONS.map((option, index) => {
          const selected = value === option.id;
          return (
            <motion.div
              key={option.id}
              initial={fadeUp.initial}
              animate={fadeUp.animate}
              transition={reduced ? transition : { ...transition, delay: staggerDelay(index) }}
            >
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={option.label()}
                tabIndex={selected || (value === undefined && index === 0) ? 0 : -1}
                className="choice-card"
                onClick={() => onSelect(option.id)}
                style={{
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  gap: rem(12),
                  padding: rem(14),
                  height: '100%',
                }}
              >
                {/* Its own panel, so the chosen card's tint never washes out the sketch. */}
                <div
                  style={{
                    height: rem(96),
                    display: 'grid',
                    padding: rem(6),
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--mantine-radius-default)',
                  }}
                >
                  {option.sketch()}
                </div>
                <span>
                  <Text size="md" fw={700} component="span" style={{ display: 'block' }}>
                    {option.label()}
                  </Text>
                  <Text size="sm" c="dimmed" component="span" style={{ display: 'block' }}>
                    {option.hint()}
                  </Text>
                </span>
                <span
                  aria-hidden
                  style={{
                    position: 'absolute',
                    top: rem(8),
                    right: rem(8),
                    display: 'flex',
                    color: 'var(--mantine-primary-color-filled)',
                  }}
                >
                  {selected && (
                    <motion.span
                      initial={pop.initial}
                      animate={pop.animate}
                      transition={transition}
                      style={{ display: 'flex' }}
                    >
                      <IconCheck size={18} />
                    </motion.span>
                  )}
                </span>
              </button>
            </motion.div>
          );
        })}
      </SimpleGrid>
    </ChoiceGroup>
  );
}
