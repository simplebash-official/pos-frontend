import type { ReactNode } from 'react';
import { Box, Group, SimpleGrid, Text, UnstyledButton, rem } from '@mantine/core';
import { Sparkline } from '@mantine/charts';
import {
  IconCash,
  IconCashRegister,
  IconDeviceMobileCheck,
  IconTool,
  IconTrendingUp,
} from '@tabler/icons-react';
import type { Icon } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { AnimatedNumber } from '@/shared/motion';
import type { CashDrawerShiftSummary, DashboardDayReply, DashboardPulseKpis } from '../types';

export interface DashboardKpiStripProps {
  kpis: DashboardPulseKpis;
  day: DashboardDayReply;
  /** `null` when no shift is open on this computer. */
  shift: CashDrawerShiftSummary | null;
}

const KpiCard = ({
  label,
  icon: CardIcon,
  accent,
  children,
}: {
  label: string;
  icon: Icon;
  /** A `--dash-accent-*` token. */
  accent: string;
  children: ReactNode;
}) => (
  <Box
    className="dash-card"
    p="md"
    style={{
      position: 'relative',
      overflow: 'hidden',
      borderRadius: 'var(--mantine-radius-default)',
      minWidth: 0,
    }}
  >
    <Box
      aria-hidden
      style={{
        position: 'absolute',
        inset: '0 0 auto 0',
        height: rem(3),
        background: `var(${accent})`,
      }}
    />
    <Group gap={8} wrap="nowrap">
      <Box
        aria-hidden
        style={{
          width: rem(28),
          height: rem(28),
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          borderRadius: 'var(--mantine-radius-default)',
          color: `var(${accent})`,
          background: `color-mix(in srgb, var(${accent}) 16%, transparent)`,
        }}
      >
        <CardIcon size={16} stroke={1.8} />
      </Box>
      <Text
        size="xs"
        fw={700}
        c="dimmed"
        tt="uppercase"
        lh={1.3}
        style={{ letterSpacing: '0.06em' }}
      >
        {label}
      </Text>
    </Group>
    {children}
  </Box>
);

const Figure = ({ children }: { children: ReactNode }) => (
  <Text fz={28} fw={800} mt="sm" lh={1.15} style={{ letterSpacing: '-0.025em' }}>
    {children}
  </Text>
);

/** The four headline figures: sales with their week, repairs, pickups and the cash drawer. */
export const DashboardKpiStrip = ({ kpis, day, shift }: DashboardKpiStripProps) => {
  const navigate = useNavigate();
  const ahead = day.changeVsLastWeekCents > 0;

  return (
    <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} spacing={{ base: 'sm', sm: 'md' }}>
      <KpiCard label={t('Sales today')} icon={IconCash} accent="--dash-accent-blue">
        <Figure>
          <AnimatedNumber value={day.todaySalesCents} format={formatMoney} />
        </Figure>
        <Group justify="space-between" gap={6} mt={4} wrap="wrap">
          <Text size="sm" c="dimmed">
            {kpis.todayInvoicesCount} {t(kpis.todayInvoicesCount === 1 ? 'bill' : 'bills')}
          </Text>
          {ahead && (
            <Group
              gap={4}
              px={8}
              py={2}
              wrap="nowrap"
              style={{
                borderRadius: 999,
                background: 'var(--mantine-color-ok-light)',
                color: 'var(--mantine-color-ok-text)',
                whiteSpace: 'nowrap',
              }}
            >
              <IconTrendingUp size={14} stroke={2} />
              <Text size="xs" fw={700}>
                +{formatMoney(day.changeVsLastWeekCents)} {t('vs last week')}
              </Text>
            </Group>
          )}
        </Group>
        <Sparkline
          mt="sm"
          h={38}
          data={day.last7Days.map((d) => d.salesCents)}
          color="var(--dash-accent-blue)"
          curveType="monotone"
          fillOpacity={0.25}
          strokeWidth={2}
          aria-label={t('Sales over the last seven days')}
        />
      </KpiCard>

      <KpiCard label={t('Repairs in progress')} icon={IconTool} accent="--dash-accent-orange">
        <Figure>
          <AnimatedNumber value={kpis.activeRepairsCount} format={String} />
        </Figure>
        <Text size="sm" c="dimmed" mt={4}>
          {kpis.activePrintJobsCount} {t('print jobs in progress')}
        </Text>
      </KpiCard>

      <KpiCard
        label={t('Ready to hand back')}
        icon={IconDeviceMobileCheck}
        accent="--dash-accent-teal"
      >
        <Figure>
          <AnimatedNumber value={kpis.readyToHandBackCount} format={String} />
        </Figure>
        <Text size="sm" c="dimmed" mt={4}>
          {formatMoney(kpis.uncollectedReadyValueCents)} {t('to collect')}
        </Text>
      </KpiCard>

      <KpiCard label={t('Cash drawer')} icon={IconCashRegister} accent="--dash-accent-violet">
        {shift === null ? (
          <>
            <Text fz={20} fw={700} mt="sm">
              {t('No shift open')}
            </Text>
            <UnstyledButton
              mt={6}
              onClick={() => navigate(ROUTES.BILLING)}
              style={{
                minHeight: rem(44),
                fontSize: 'var(--mantine-font-size-sm)',
                fontWeight: 700,
                color: 'var(--dash-accent-blue)',
              }}
            >
              {t('Open a shift at the till')}
            </UnstyledButton>
          </>
        ) : (
          <>
            <Figure>
              <AnimatedNumber value={shift.expectedDrawerCashCents} format={formatMoney} />
            </Figure>
            <Text size="sm" c="dimmed" mt={4}>
              {t('Float')} {formatMoney(shift.openingFloatCents)} · {t('Cash sales')}{' '}
              {formatMoney(shift.cashSalesCents)}
            </Text>
          </>
        )}
      </KpiCard>
    </SimpleGrid>
  );
};
