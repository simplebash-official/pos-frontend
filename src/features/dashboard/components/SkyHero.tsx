import type { ReactNode } from 'react';
import { Box, Group, Stack, Text, Title, rem } from '@mantine/core';
import { IconChecks, IconDeviceMobileCheck, IconReceipt } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { GREETING, type DayPhase } from '../lib/dayPhase';
import type { InsightPart } from '../lib/insight';
import { PhaseMark } from './PhaseMark';
import { ShopHelper } from './ShopHelper';

export interface SkyHeroProps {
  phase: DayPhase;
  firstName: string;
  insight: InsightPart[];
  billsToday: number;
  readyToHandBack: number;
  doneToday: number;
  goalReached: boolean;
  shiftOpen: boolean;
  cheer: boolean;
}

const InsightText = ({ parts, ink }: { parts: InsightPart[]; ink: string }) => (
  <Text fz={{ base: 'md', sm: 'lg' }} lh={1.5} maw={640} mt="sm">
    {parts.map((part, i) => {
      const gap = i === 0 ? '' : ' ';
      if (typeof part === 'string') return `${gap}${t(part)}`;
      return (
        <Text key={i} span fw={700} c={ink} style={{ whiteSpace: 'nowrap' }}>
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
 * slow-drifting colour, a greeting by name, one true sentence about the shop and its helper.
 */
export const SkyHero = ({
  phase,
  firstName,
  insight,
  billsToday,
  readyToHandBack,
  doneToday,
  goalReached,
  shiftOpen,
  cheer,
}: SkyHeroProps) => {
  const ink = `var(--dash-ink-${phase})`;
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
        minHeight: rem(240),
        // The helper's size follows this card, not the screen.
        containerType: 'inline-size',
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
      <Group justify="space-between" align="stretch" gap="md" wrap="nowrap" style={{ flex: 1 }}>
        <Stack justify="space-between" gap="lg" style={{ minWidth: 0 }}>
          <Box>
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
        </Stack>
        {!isMobile && (
          <ShopHelper
            phase={phase}
            doneToday={doneToday}
            readyToHandBack={readyToHandBack}
            goalReached={goalReached}
            shiftOpen={shiftOpen}
            cheer={cheer}
          />
        )}
      </Group>
    </Box>
  );
};
