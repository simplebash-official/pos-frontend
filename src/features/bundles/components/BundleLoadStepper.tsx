import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import { Box, Button, Group, Paper, Stack, Table, Text, UnstyledButton } from '@mantine/core';
import { motion } from 'framer-motion';
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { useAppShortcuts } from '@/shared/hooks/useShortcuts';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { formatMoney } from '@/shared/lib/money';
import { formatDate } from '@/shared/lib/date';
import { staggerDelay, StepSwitch, useMotionPresets } from '@/shared/motion';
import type { Product } from '@/features/inventory/types';
import {
  planBundleLoad,
  splitAcrossTiers,
  type PlannedLine,
  type ReservedByProduct,
  type SkippedItem,
  type TierDecision,
} from '../lib/planBundleLoad';
import type { BundleItem } from '../types';

const MotionRow = motion.create(Table.Tr);

export interface BundleLoadStepperProps {
  items: BundleItem[];
  productsByKey: ReadonlyMap<string, Product>;
  reserved: ReservedByProduct;
  /** The products that came in at several prices, in bundle order. */
  decisions: TierDecision[];
  onConfirm: (lines: PlannedLine[]) => void;
  onCancel: () => void;
}

const skippedText = (item: SkippedItem): string => {
  const name = item.name === null ? t('An item that was removed') : item.name;
  if (item.reason === 'removed') return `${name}: ${t('is no longer sold, so it was left out.')}`;
  if (item.reason === 'out_of_stock')
    return `${name}: ${t('is out of stock, so it was left out.')}`;
  return `${name}: ${t('only')} ${item.added} ${t('of')} ${item.wanted} ${t('are in stock, so that many were added.')}`;
};

/**
 * Asks, one product at a time, which price to sell first when a product came in at several
 * prices, then shows everything that will be added before the cashier confirms.
 */
export const BundleLoadStepper = ({
  items,
  productsByKey,
  reserved,
  decisions,
  onConfirm,
  onCancel,
}: BundleLoadStepperProps) => {
  const isMobile = useIsMobile();
  const { reduced, transition, fadeUp } = useMotionPresets();
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<ReadonlyMap<string, number>>(new Map());
  const total = decisions.length + 1;
  const onReview = step === decisions.length;
  const decision = onReview ? null : decisions[step];
  const chosen = decision === null ? undefined : choices.get(decision.product.key);

  const plan = useMemo(
    () => planBundleLoad(items, productsByKey, reserved, choices),
    [items, productsByKey, reserved, choices]
  );

  const canNext = onReview ? plan.lines.length > 0 : chosen !== undefined;
  const handleNext = () => {
    if (!canNext) return;
    if (onReview) onConfirm(plan.lines);
    else setStep(step + 1);
  };
  const handleBack = () => {
    if (step === 0) onCancel();
    else setStep(step - 1);
  };

  useAppShortcuts([{ key: 'Enter', handler: handleNext, ignoreInput: true }], true);

  const choose = (productKey: string, priceCents: number) =>
    setChoices((all) => new Map(all).set(productKey, priceCents));

  return (
    <Stack gap="md">
      {total > 1 && (
        <Box>
          <Text size="xs" c="dimmed" mb={6}>
            {t('Step')} {step + 1} {t('of')} {total}
          </Text>
          <Box
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={step + 1}
            style={{
              height: 6,
              borderRadius: 999,
              background: 'var(--bg-hover)',
              overflow: 'hidden',
            }}
          >
            <motion.div
              initial={false}
              animate={{ scaleX: (step + 1) / total }}
              transition={reduced ? { duration: 0 } : transition}
              style={{
                height: '100%',
                transformOrigin: 'left',
                background: 'var(--mantine-color-blue-filled)',
              }}
            />
          </Box>
        </Box>
      )}

      <StepSwitch step={step}>
        {decision !== null ? (
          <Stack gap="sm">
            <Text fw={700}>{decision.product.name}</Text>
            <Text size="sm" c="dimmed">
              {t('This item came in at different prices. Pick the price to sell first.')}{' '}
              {decision.quantity} {t('needed.')}
            </Text>
            {decision.tiers.map((tier, index) => {
              const isChosen = chosen === tier.sellingPriceCents;
              return (
                <UnstyledButton
                  key={tier.sellingPriceCents}
                  role="radio"
                  aria-checked={isChosen}
                  className="choice-card"
                  onClick={() => choose(decision.product.key, tier.sellingPriceCents)}
                  style={{
                    padding: 12,
                    minHeight: isMobile ? 44 : undefined,
                    borderRadius: 'var(--mantine-radius-default)',
                    border: `1px solid ${
                      isChosen
                        ? 'var(--mantine-color-blue-filled)'
                        : 'var(--mantine-color-default-border)'
                    }`,
                    background: isChosen ? 'var(--mantine-color-blue-light)' : 'var(--bg-card)',
                  }}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Box>
                      <Text fw={700}>{formatMoney(tier.sellingPriceCents)}</Text>
                      <Text size="xs" c="dimmed">
                        {tier.left} {t('left')}
                        {index === 0 ? ` · ${t('Oldest stock')}` : ''} ·{' '}
                        {formatDate(tier.oldestReceivedAt)}
                      </Text>
                    </Box>
                    {isChosen && <IconCheck size={18} />}
                  </Group>
                </UnstyledButton>
              );
            })}
            {chosen !== undefined && (
              <Paper p="sm" withBorder>
                <Text size="sm" fw={600}>
                  {t('You will get')}{' '}
                  {splitAcrossTiers(decision.tiers, decision.quantity, chosen)
                    .map((part) => `${part.quantity} × ${formatMoney(part.tier.sellingPriceCents)}`)
                    .join(' + ')}
                </Text>
              </Paper>
            )}
          </Stack>
        ) : (
          <Stack gap="sm">
            {plan.skipped.map((item) => {
              const tone = item.reason === 'partly_available' ? 'warn' : 'error';
              return (
                <Group
                  key={item.productKey}
                  gap="xs"
                  p="sm"
                  wrap="nowrap"
                  style={{
                    background: `var(--status-${tone}-bg)`,
                    borderRadius: 'var(--mantine-radius-default)',
                  }}
                >
                  <IconAlertTriangle
                    size={18}
                    color={`var(--status-${tone})`}
                    style={{ flexShrink: 0 }}
                  />
                  <Text size="sm">{skippedText(item)}</Text>
                </Group>
              );
            })}
            {plan.lines.length === 0 ? (
              <Text size="sm" c="dimmed">
                {t('Nothing from this bundle can be added right now.')}
              </Text>
            ) : (
              <>
                <Group justify="space-between">
                  <Text fw={700}>{t('Ready to add')}</Text>
                  <Text size="sm" c="dimmed">
                    {plan.lines.length} {t('items')}
                  </Text>
                </Group>
                <Box
                  mah="50dvh"
                  style={{
                    overflowY: 'auto',
                    flexShrink: 0,
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--mantine-radius-default)',
                  }}
                >
                  <Table stickyHeader verticalSpacing="xs" horizontalSpacing="sm">
                    <Table.Thead style={{ background: 'var(--bg-hover)' }}>
                      <Table.Tr>
                        <Table.Th w={44}>#</Table.Th>
                        <Table.Th>{t('Item')}</Table.Th>
                        <Table.Th ta="right">{t('Qty')}</Table.Th>
                        <Table.Th ta="right">{t('Price each')}</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {plan.lines.map((line, index) => (
                        <MotionRow
                          key={`${line.product.key}-${index}`}
                          initial={fadeUp.initial}
                          animate={fadeUp.animate}
                          transition={{
                            ...transition,
                            delay: reduced ? 0 : staggerDelay(index),
                          }}
                          style={{ height: 44 }}
                        >
                          <Table.Td c="dimmed">{index + 1}</Table.Td>
                          <Table.Td fw={600}>{line.product.name}</Table.Td>
                          <Table.Td ta="right" ff="monospace">
                            {line.quantity}
                          </Table.Td>
                          <Table.Td
                            ta="right"
                            fw={700}
                            ff="monospace"
                            style={{ whiteSpace: 'nowrap' }}
                          >
                            {formatMoney(line.tier.sellingPriceCents)}
                          </Table.Td>
                        </MotionRow>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Box>
              </>
            )}
          </Stack>
        )}
      </StepSwitch>

      <Group justify="space-between" mt="sm">
        <Button variant="default" onClick={handleBack}>
          {step === 0 ? t('Cancel') : t('Back')}
        </Button>
        <Button color="blue" disabled={!canNext} onClick={handleNext}>
          {onReview ? `${t('Add')} ${plan.lines.length} ${t('items to cart')}` : t('Next')}
        </Button>
      </Group>
    </Stack>
  );
};
