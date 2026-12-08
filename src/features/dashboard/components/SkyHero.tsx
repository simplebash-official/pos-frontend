import type { ReactNode } from 'react';
import { Box, Group, Text, Title } from '@mantine/core';
import { IconChecks, IconDeviceMobileCheck, IconReceipt } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { ModernClock } from '@/shared/components/ModernClock';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { GREETING, type DayPhase } from '../lib/dayPhase';
import type { InsightPart } from '../lib/insight';
import { PhaseMark } from './PhaseMark';

export interface SkyHeroProps {
  phase: DayPhase;
  firstName: string;
  insight: InsightPart[];
  billsToday: number;
  readyToHandBack: number;
  doneToday: number;
}

const InsightText = ({ parts, ink }: { parts: InsightPart[]; ink: string }) => (
  <Text fz={{ base: 'md', sm: 'lg' }} lh={1.5} maw={640} mt="sm">
    {parts.map((part, i) => {
      const gap = i === 0 ? '' : ' ';
      if (typeof part === 'string') return `${gap}${t(part)}`;
      return (
        <Text key={i} span fw={700} c={ink}>
          {gap}
          {'money' in part ? formatMoney(part.money) : part.count}
        </Text>
      );
    })}
  </Text>
);

const Pill = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <span className="dash-glass-pill">
    {icon}
    {children}
  </span>
);

/**
 * The first thing seen each day: a sky that follows the time of day (dawn, bright day, dusk),
 * slow-drifting colour, a greeting by name, one true sentence about the shop and the clock.
 */
export const SkyHero = ({
  phase,
  firstName,
  insight,
  billsToday,
  readyToHandBack,
  doneToday,
}: SkyHeroProps) => {
  const ink = `var(--dash-ink-${phase})`;
  // The hero-size clock is wider than a phone's hero card.
  const isMobile = useIsMobile();
  return (
    <Box
      className="dash-sky"
      p={{ base: 'lg', sm: 32 }}
      h="100%"
      style={{
        borderRadius: 'var(--mantine-radius-default)',
        background: `var(--dash-sky-${phase})`,
        color: ink,
        minHeight: 240,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 'var(--mantine-spacing-lg)',
      }}
    >
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          aria-hidden
          className={`dash-blob dash-blob-${n}`}
          style={{ background: `var(--dash-blob-${phase}-${n})` }}
        />
      ))}
      <Group justify="space-between" align="flex-start" gap="md" wrap="wrap">
        <Box style={{ minWidth: 0, flex: '1 1 320px' }}>
          <Group gap={8} c={`var(--dash-ink-soft-${phase})`}>
            <PhaseMark phase={phase} size={18} />
            <Text size="sm" fw={600}>
              {t('Your shop today')}
            </Text>
          </Group>
          <Title
            order={1}
            mt={8}
            fz={{ base: 28, sm: 36, lg: 44 }}
            fw={800}
            lh={1.08}
            c={ink}
            style={{ letterSpacing: '-0.025em' }}
          >
            {t(GREETING[phase])}, {firstName}
          </Title>
          <Box c={`var(--dash-ink-soft-${phase})`}>
            <InsightText parts={insight} ink={ink} />
          </Box>
        </Box>
        <ModernClock id="dashboard-hero-clock" variant={isMobile ? 'header' : 'hero'} />
      </Group>
      <Group gap={10} wrap="wrap">
        <Pill icon={<IconReceipt size={16} stroke={1.8} />}>
          {billsToday} {t(billsToday === 1 ? 'bill today' : 'bills today')}
        </Pill>
        <Pill icon={<IconDeviceMobileCheck size={16} stroke={1.8} />}>
          {readyToHandBack} {t('ready to hand back')}
        </Pill>
        <Pill icon={<IconChecks size={16} stroke={1.8} />}>
          {doneToday} {t(doneToday === 1 ? 'task done' : 'tasks done')}
        </Pill>
      </Group>
    </Box>
  );
};
