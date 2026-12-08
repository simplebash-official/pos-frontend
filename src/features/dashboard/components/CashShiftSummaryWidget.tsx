import { t } from '@/shared/i18n/t';
import { Box, Button, Group, Progress, SimpleGrid, Stack, Text } from '@mantine/core';
import {
  IconBuildingBank,
  IconCash,
  IconCoin,
  IconCreditCard,
  IconReceipt,
  type Icon,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import type { CashDrawerShiftSummary } from '../types';
import { formatMoney } from '@/shared/lib/money';
import { shareOf, useShares } from '@/shared/hooks/useShares';
import { DashboardSection } from './DashboardSection';

interface Method {
  key: 'cash' | 'card' | 'online' | 'credit';
  label: string;
  icon: Icon;
  accent: string;
  cents: (shift: CashDrawerShiftSummary) => number;
}

const METHODS: Method[] = [
  {
    key: 'cash',
    label: 'Cash',
    icon: IconCoin,
    accent: '--dash-accent-teal',
    cents: (s) => s.cashSalesCents,
  },
  {
    key: 'card',
    label: 'Card',
    icon: IconCreditCard,
    accent: '--dash-accent-blue',
    cents: (s) => s.cardSalesCents,
  },
  {
    key: 'online',
    label: 'Online',
    icon: IconBuildingBank,
    accent: '--dash-accent-violet',
    cents: (s) => s.onlineSalesCents,
  },
  {
    key: 'credit',
    label: 'On credit',
    icon: IconReceipt,
    accent: '--dash-accent-orange',
    cents: (s) => s.creditSalesCents,
  },
];

const Money = ({ cents, size }: { cents: number; size: 'sm' | 'lg' }) => (
  <Text fz={size} fw={800} style={{ fontVariantNumeric: 'tabular-nums' }}>
    {formatMoney(cents)}
  </Text>
);

const OpenShift = ({ shift }: { shift: CashDrawerShiftSummary }) => {
  const shares = useShares(
    METHODS.map((m) => ({ key: m.key, cents: m.cents(shift), wholeCents: null })),
    true
  ).data;

  return (
    <Stack gap="md">
      <Progress.Root size="md" aria-label={t('How customers paid this shift')}>
        {METHODS.map(({ key, accent }) => {
          const percent = shareOf(shares, key)?.percent;
          return percent === undefined ? null : (
            <Progress.Section key={key} value={percent} color={`var(${accent})`} />
          );
        })}
      </Progress.Root>
      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
        {METHODS.map(({ key, label, icon: MethodIcon, accent, cents }) => {
          const percent = shareOf(shares, key)?.percent;
          return (
            <Box
              key={key}
              p="sm"
              style={{
                borderRadius: 'var(--mantine-radius-default)',
                background: 'var(--bg-app)',
              }}
            >
              <Group gap={6} c={`var(${accent})`} mb={4}>
                <MethodIcon size={16} stroke={1.8} />
                <Text size="xs" fw={700} c="dimmed">
                  {t(label)}
                </Text>
              </Group>
              <Money cents={cents(shift)} size="sm" />
              {percent !== undefined && (
                <Text size="xs" c="dimmed">
                  {percent}
                  {t('% of sales')}
                </Text>
              )}
            </Box>
          );
        })}
      </SimpleGrid>
      <Group
        justify="space-between"
        gap="sm"
        p="sm"
        wrap="wrap"
        style={{ borderRadius: 'var(--mantine-radius-default)', background: 'var(--bg-app)' }}
      >
        <Group gap="lg" wrap="wrap">
          <div>
            <Text size="xs" c="dimmed">
              {t('Started with')}
            </Text>
            <Money cents={shift.openingFloatCents} size="sm" />
          </div>
          <div>
            <Text size="xs" c="dimmed">
              {t('Cash sales')}
            </Text>
            <Money cents={shift.cashSalesCents} size="sm" />
          </div>
        </Group>
        <div style={{ textAlign: 'right' }}>
          <Text size="xs" c="dimmed">
            {t('Should be in the drawer')}
          </Text>
          <Money cents={shift.expectedDrawerCashCents} size="lg" />
        </div>
      </Group>
    </Stack>
  );
};

export interface CashShiftSummaryWidgetProps {
  /** `null` when no shift is open on this computer. */
  shiftSummary: CashDrawerShiftSummary | null;
}

export const CashShiftSummaryWidget = ({ shiftSummary }: CashShiftSummaryWidgetProps) => {
  const navigate = useNavigate();
  return (
    <DashboardSection
      title={t('Cash drawer')}
      description={t('How customers paid this shift, and the cash that should be in the drawer.')}
      icon={IconCash}
      accent="--dash-accent-teal"
    >
      {shiftSummary === null ? (
        <Stack gap="xs" align="flex-start">
          <Text size="sm" c="dimmed">
            {t('No shift is open on this computer yet.')}
          </Text>
          <Button variant="light" h={44} onClick={() => navigate(ROUTES.BILLING)}>
            {t('Open a shift at the till')}
          </Button>
        </Stack>
      ) : (
        <OpenShift shift={shiftSummary} />
      )}
    </DashboardSection>
  );
};
