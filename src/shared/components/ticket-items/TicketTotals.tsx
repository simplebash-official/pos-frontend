import { Box, Divider, Group, Stack, Text } from '@mantine/core';
import { InfoHint } from '@/shared/components/InfoHint';
import { AnimatedNumber } from '@/shared/motion';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';

export interface TicketTotalsProps {
  partsCents: number;
  servicesCents: number;
  discountCents: number;
  totalCents: number;
  totalLabel: string;
  /** The profit line only staff see; `null` to leave it out (free rework). */
  profit: { label: string; value: string } | null;
}

const Row = ({ label, value, color }: { label: string; value: string; color?: string }) => (
  <Group justify="space-between" w="100%">
    <Text size="sm" c="dimmed">
      {label}
    </Text>
    <Text size="sm" c={color} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {value}
    </Text>
  </Group>
);

/** Under a job's lines: the private profit, then the breakdown and the total. */
export const TicketTotals = ({
  partsCents,
  servicesCents,
  discountCents,
  totalCents,
  totalLabel,
  profit,
}: TicketTotalsProps) => (
  <Box pt="md" mt="md" style={{ borderTop: '1px solid var(--border)' }}>
    <Stack gap="md">
      {profit !== null && (
        <Group gap={4} wrap="nowrap">
          <Text size="sm" fw={700} c="ok">
            {profit.label} {profit.value}
          </Text>
          <InfoHint
            label={t('Profit')}
            text={t('Only you see this. The customer’s bill shows prices only.')}
          />
        </Group>
      )}

      <Stack gap={4}>
        <Row label={t('Parts')} value={formatMoney(partsCents)} />
        <Row label={t('Service fees')} value={formatMoney(servicesCents)} />
        {discountCents > 0 && (
          <Row label={t('Discount')} value={`-${formatMoney(discountCents)}`} color="warn" />
        )}
        <Divider my={4} w="100%" />
        <Group justify="space-between" w="100%">
          <Text size="md" fw={700}>
            {totalLabel}
          </Text>
          <Text size="xl" fw={800} style={{ fontVariantNumeric: 'tabular-nums' }}>
            <AnimatedNumber value={totalCents} format={formatMoney} />
          </Text>
        </Group>
      </Stack>
    </Stack>
  </Box>
);
