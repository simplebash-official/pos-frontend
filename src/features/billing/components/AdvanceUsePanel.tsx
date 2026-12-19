import { useEffect } from 'react';
import { Box, Button, Group, Stack, Text, rem } from '@mantine/core';
import { IconWallet } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import {
  applicableCents,
  isHeld,
  methodLabel,
  useCustomerAdvances,
  type Advance,
} from '@/features/advances';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { formatMoney } from '@/shared/calculations/currency';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { formatDateTime } from '@/shared/lib/date';
import { t } from '@/shared/i18n/t';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  selectActiveCartItems,
  selectAdvanceCents,
  selectAppliedAdvances,
  setAppliedAdvance,
} from '@/store/slices/cartSlice';

export interface AdvanceUsePanelProps {
  /** The customer paying this bill; advances are only for the person who paid them. */
  customerKey: string | null;
  /** The bill's total, before any advance. */
  totalCents: number;
}

/**
 * Money the paying customer handed over earlier. Each advance can pay part of this bill, never
 * more than it holds and never more than the bill still asks for; what is left stays held.
 */
export const AdvanceUsePanel = ({ customerKey, totalCents }: AdvanceUsePanelProps) => {
  const dispatch = useAppDispatch();
  const isMobile = useIsMobile();
  const mayView = useHasPermission(PERMISSIONS.ADVANCES_VIEW);
  const applied = useAppSelector(selectAppliedAdvances);
  const appliedTotal = useAppSelector(selectAdvanceCents);
  const advances = useCustomerAdvances(mayView ? customerKey : null);
  const items = useAppSelector(selectActiveCartItems);
  const billedTickets = new Set(items.map((item) => item.sourceTicketNumber));
  const forThisBill = (advance: Advance): boolean =>
    advance.job !== undefined && billedTickets.has(advance.job.ticketNumber);
  // Money taken for the job being billed comes first; the sort keeps newest first within each.
  const held: Advance[] =
    advances.data === undefined
      ? []
      : advances.data.advances
          .filter(isHeld)
          .sort((a, b) => Number(forThisBill(b)) - Number(forThisBill(a)));

  const appliedTo = (key: string): number => {
    const found = applied.find((a) => a.advanceKey === key);
    return found === undefined ? 0 : found.amountCents;
  };
  /** What the bill still asks for, not counting what this advance already pays. */
  const dueFor = (key: string): number => totalCents - (appliedTotal - appliedTo(key));
  const capFor = (advance: Advance): number => applicableCents(advance, dueFor(advance.key));

  // A bill that got cheaper, or an advance that was used elsewhere, must not keep a stale amount.
  useEffect(() => {
    for (const entry of applied) {
      const advance = held.find((a) => a.key === entry.advanceKey);
      const cap = advance === undefined ? 0 : capFor(advance);
      if (entry.amountCents > cap) {
        dispatch(setAppliedAdvance({ advanceKey: entry.advanceKey, amountCents: cap }));
      }
    }
    // capFor reads applied and totalCents, both listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applied, totalCents, advances.data, dispatch]);

  if (!mayView || customerKey === null || held.length === 0) return null;

  const heldAll = held.reduce((sum, a) => sum + a.remainingCents, 0);

  return (
    <Box
      p="sm"
      style={{
        border: '1px solid var(--border)',
        borderRadius: 'var(--mantine-radius-default)',
        backgroundColor: 'var(--bg-card)',
      }}
      data-testid="advance-use-panel"
    >
      <Group gap="xs" mb="xs" wrap="nowrap">
        <IconWallet size={16} color="var(--mantine-color-brand-mark)" />
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.05em' }}>
          {t('Advance paid earlier')}
        </Text>
      </Group>
      <Text size="sm" mb="xs">
        {t('This customer has')} <b>{formatMoney(heldAll)}</b> {t('held. Use it on this bill:')}
      </Text>
      <Stack gap="xs">
        {held.map((advance) => {
          const using = appliedTo(advance.key);
          const cap = capFor(advance);
          const staysHeld = advance.remainingCents - using;
          return (
            <Box
              key={advance.key}
              p="xs"
              style={{
                border: '1px solid var(--border)',
                borderRadius: 'var(--mantine-radius-default)',
              }}
            >
              <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
                <Stack gap={0} style={{ minWidth: 0 }}>
                  <Text size="sm" fw={600}>
                    {advance.advanceNumber} · {formatMoney(advance.remainingCents)}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {formatDateTime(advance.receivedAt)} · {methodLabel(advance.paymentMethod)}
                    {advance.job === undefined ? '' : ` · ${advance.job.ticketNumber}`}
                  </Text>
                </Stack>
                <Button
                  size="compact-sm"
                  style={{ flexShrink: 0 }}
                  variant={using === cap && cap > 0 ? 'filled' : 'light'}
                  color="brand"
                  h={isMobile ? 44 : undefined}
                  disabled={cap === 0 && using === 0}
                  onClick={() =>
                    dispatch(
                      setAppliedAdvance({
                        advanceKey: advance.key,
                        amountCents: using === cap ? 0 : cap,
                      })
                    )
                  }
                  data-log-id="billing.use-advance"
                >
                  {using === cap && cap > 0 ? t('Do not use') : t('Use')}
                </Button>
              </Group>
              {using > 0 && (
                <Stack gap={4} mt="xs">
                  <MoneyInput
                    label={t('Use from this advance')}
                    valueCents={using}
                    onChangeCents={(cents) =>
                      dispatch(
                        setAppliedAdvance({
                          advanceKey: advance.key,
                          amountCents: Math.min(cents, cap),
                        })
                      )
                    }
                    styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
                  />
                  {staysHeld > 0 && (
                    <Text size="xs" c="dimmed">
                      {formatMoney(staysHeld)} {t('stays held for the next bill.')}
                    </Text>
                  )}
                </Stack>
              )}
            </Box>
          );
        })}
      </Stack>
      {appliedTotal > 0 && (
        <Stack gap={2} mt="sm">
          <Group justify="space-between">
            <Text size="sm">{t('Bill total')}</Text>
            <Text size="sm">{formatMoney(totalCents)}</Text>
          </Group>
          <Group justify="space-between">
            <Text size="sm">{t('Advance used')}</Text>
            <Text size="sm">− {formatMoney(appliedTotal)}</Text>
          </Group>
          <Group justify="space-between">
            <Text size="sm" fw={700}>
              {t('To pay now')}
            </Text>
            <Text size="sm" fw={700}>
              {formatMoney(totalCents - appliedTotal)}
            </Text>
          </Group>
        </Stack>
      )}
    </Box>
  );
};
