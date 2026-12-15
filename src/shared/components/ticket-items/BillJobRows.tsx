import { Box, Group, Stack, Text, rem } from '@mantine/core';
import { IconCornerDownRight } from '@tabler/icons-react';

import { t } from '@/shared/i18n/t';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatMoney } from '@/shared/lib/money';
import type { BillJobRow } from '@/shared/types/billJobRow';

const AMOUNT = { fontFamily: 'monospace', whiteSpace: 'nowrap' } as const;

/** What makes up a job's bill line: one row per service or item, with its discount. */
export function BillJobRows({ rows }: { rows: BillJobRow[] }) {
  return (
    <Stack
      component="ul"
      aria-label={t('Job items')}
      gap={4}
      m={0}
      py={2}
      pl="xs"
      style={{ listStyle: 'none', borderLeft: '2px solid var(--border)' }}
    >
      {rows.map((row) => (
        <Box component="li" key={row.key}>
          <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
            <Text size="xs" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {row.description}
            </Text>
            <Text size="xs" style={AMOUNT}>
              {formatBillAmount(row.quantity * row.unitPriceCents)}
            </Text>
          </Group>
          {row.quantity > 1 && (
            <Text size="xs" c="dimmed" style={AMOUNT}>
              {row.quantity} × {formatMoney(row.unitPriceCents)}
            </Text>
          )}
          {row.discountCents > 0 && (
            <Group justify="space-between" wrap="nowrap" gap="sm" c="error">
              <Group gap={4} wrap="nowrap">
                <IconCornerDownRight size={rem(12)} />
                <Text size="xs">{t('Discount')}</Text>
              </Group>
              <Text size="xs" style={AMOUNT}>
                -{formatMoney(row.discountCents)}
              </Text>
            </Group>
          )}
        </Box>
      ))}
    </Stack>
  );
}
