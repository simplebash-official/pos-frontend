import type { ReactNode } from 'react';
import { Box, Group, Stack, Text, Title } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { IconChecks, IconDeviceMobileCheck, IconReceipt } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { ModernClock } from '@/shared/components/ModernClock';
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

/** From this content width the big clock fits beside the greeting. */
const WIDE_CARD_PX = 700;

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
  goalReached,
  shiftOpen,
  cheer,
}: SkyHeroProps) => {
  const ink = `var(--dash-ink-${phase})`;
  const isMobile = useIsMobile();
  // The card's own width decides, since the sidebar and the goal card share the screen with it.
  const { ref, width } = useElementSize();
  const wide = width >= WIDE_CARD_PX;
  return (
    <Box
      ref={ref}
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
        {wide && <ModernClock id="dashboard-hero-clock" variant="hero" />}
      </Group>
      <Group justify="space-between" align="flex-end" gap="md" wrap="nowrap">
        <Stack gap="sm" align="flex-start" style={{ minWidth: 0 }}>
          {!wide && <ModernClock id="dashboard-hero-clock" variant="header" />}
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
            goalReached={goalReached}
            shiftOpen={shiftOpen}
            cheer={cheer}
          />
        )}
      </Group>
    </Box>
  );
};
