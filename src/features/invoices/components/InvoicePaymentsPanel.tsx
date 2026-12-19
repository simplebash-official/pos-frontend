import { t } from '@/shared/i18n/t';
import { Box, Divider, Group, Skeleton, Stack, Text } from '@mantine/core';
import { formatMoney } from '@/shared/lib/money';
import { formatDateTime } from '@/shared/lib/date';
import type { useInvoicePayments } from '@/features/billing/hooks/usePayments';
import { useAdvancesByKey } from '@/features/advances';

const TABULAR = { fontVariantNumeric: 'tabular-nums' } as const;

type Payments = ReturnType<typeof useInvoicePayments>['data'];
type Payment = Payments[number];

/**
 * Every payment on a bill with its date and time, and what is still owed. A payment from an
 * advance shows when the customer handed the money over, as the printed bill does, not when the
 * bill used it.
 */
export const InvoicePaymentsPanel = ({
  payments,
  remainingCents,
}: {
  payments: Payments;
  remainingCents: number;
}) => {
  const keys = payments.flatMap((p) => (p.advanceKey === undefined ? [] : [p.advanceKey]));
  const results = useAdvancesByKey(keys);
  const receivedAt = new Map(
    results.flatMap((r) =>
      r.data === undefined ? [] : [[r.data.advance.key, r.data.advance.receivedAt] as const]
    )
  );
  const failed = new Set(keys.filter((_, index) => results[index].isError));
  const paidAt = (p: Payment): string | undefined =>
    p.advanceKey === undefined ? p.recordedAt : receivedAt.get(p.advanceKey);
  // In the order the money was handed over; a row still loading stays where the server put it.
  const rows = [...payments].sort((a, b) => {
    const first = paidAt(a);
    const second = paidAt(b);
    return first === undefined || second === undefined ? 0 : Date.parse(first) - Date.parse(second);
  });

  const when = (p: Payment) => {
    const at = paidAt(p);
    if (at !== undefined) return formatDateTime(at);
    return p.advanceKey !== undefined && failed.has(p.advanceKey) ? (
      t('Could not load when this was paid')
    ) : (
      <Skeleton component="span" display="inline-block" h={10} w={110} />
    );
  };

  return (
    <Stack gap="xs">
      {rows.map((p, index) => (
        <Box
          key={p.id}
          pt={index === 0 ? 0 : 'xs'}
          style={{ borderTop: index === 0 ? undefined : '1px solid var(--border)' }}
        >
          <Group justify="space-between" wrap="nowrap" gap="sm">
            <Text size="xs" c="dimmed">
              {when(p)} ·{' '}
              {p.advanceKey === undefined
                ? p.paymentMethod.toUpperCase()
                : t('ADVANCE PAID EARLIER')}
              {p.notes ? ` · ${p.notes}` : ''}
            </Text>
            <Text size="sm" fw={700} c="ok" style={TABULAR}>
              {formatMoney(p.amountCents)}
            </Text>
          </Group>
        </Box>
      ))}
      <Divider my={2} />
      <Group justify="space-between">
        <Text size="sm" fw={700}>
          {t('Remaining Balance')}
        </Text>
        <Text size="md" fw={800} c={remainingCents > 0 ? 'error' : 'ok'} style={TABULAR}>
          {formatMoney(remainingCents)}
        </Text>
      </Group>
    </Stack>
  );
};
