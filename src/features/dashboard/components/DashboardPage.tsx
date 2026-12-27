import { useEffect, useState } from 'react';
import { Box, SimpleGrid, Skeleton, Stack } from '@mantine/core';
import { IconCloudOff } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { EmptyState } from '@/shared/components/EmptyState';
import { FadeIn, PresenceSwitch } from '@/shared/motion';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission, useIsAdmin } from '@/shared/hooks/usePermissions';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { useDashboardLivePulse } from '../hooks/useDashboardLivePulse';
import { useTodaysPlan } from '../hooks/useTodaysPlan';
import { useGoalCheer } from '../hooks/useGoalCheer';
import { dayPhase, type DayPhase } from '../lib/dayPhase';
import { pickInsight } from '../lib/insight';
import { FULL_GOAL } from '../lib/goal';
import type { DashboardData } from '../types';
import { SkyHero } from './SkyHero';
import { GoalRing } from './GoalRing';
import { Celebration } from './Celebration';
import { GoalSetupCard } from './GoalSetupCard';
import { QuickActionTiles } from './QuickActionTiles';
import { DashboardKpiStrip } from './DashboardKpiStrip';
import { TodaysPlan } from './TodaysPlan';
import { ServicePipelineWidget } from './ServicePipelineWidget';
import { WarrantyDeskWidget } from './WarrantyDeskWidget';
import { CashShiftSummaryWidget } from './CashShiftSummaryWidget';
import { TechnicianWorkloadWidget } from './TechnicianWorkloadWidget';
import { FastMoversWidget } from './FastMoversWidget';
import { LiveActivityFeed } from './LiveActivityFeed';

const MINUTE_MS = 60_000;

/** The hour now, kept current so the sky and greeting follow the day. */
const useHour = (): number => {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), MINUTE_MS);
    return () => clearInterval(timer);
  }, []);
  return hour;
};

const GoalSlot = ({ data }: { data: DashboardData }) => {
  const isAdmin = useIsAdmin();
  const { day } = data;
  if (day.goalCents !== null && day.progressBasisPoints !== null && day.remainingCents !== null) {
    return (
      <Box pos="relative" h="100%">
        <GoalRing
          todaySalesCents={day.todaySalesCents}
          goalCents={day.goalCents}
          progressBasisPoints={day.progressBasisPoints}
          remainingCents={day.remainingCents}
          canChange={isAdmin}
        />
        <Celebration reached={day.progressBasisPoints >= FULL_GOAL} today={day.today} />
      </Box>
    );
  }
  return isAdmin ? <GoalSetupCard suggestedGoalCents={day.suggestedGoalCents} /> : null;
};

const DashboardContent = ({ data, phase }: { data: DashboardData; phase: DayPhase }) => {
  const user = useAppSelector(selectAuthUser);
  const isAdmin = useIsAdmin();
  const canSeeWarranties = useHasPermission(PERMISSIONS.WARRANTIES_VIEW);
  const plan = useTodaysPlan(data.urgentActions, data.day.today);
  const goalReached =
    data.day.progressBasisPoints !== null && data.day.progressBasisPoints >= FULL_GOAL;
  const cheer = useGoalCheer(goalReached, data.day.today);
  if (user === null) {
    throw new Error('The dashboard is only shown to a signed-in person.');
  }
  const hasGoalSlot = data.day.goalCents !== null || isAdmin;
  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <Stack gap="xl" pb="xl">
      <FadeIn index={0}>
        <Box className="dash-top" data-goal={hasGoalSlot || undefined}>
          <Box className="dash-hero">
            <SkyHero
              phase={phase}
              firstName={firstName}
              insight={pickInsight(phase, data.day, data.kpis.todayInvoicesCount)}
              billsToday={data.kpis.todayInvoicesCount}
              readyToHandBack={data.kpis.readyToHandBackCount}
              doneToday={plan.doneCount}
              goalReached={goalReached}
              shiftOpen={data.shiftSummary !== null}
              cheer={cheer}
            />
          </Box>
          {hasGoalSlot && (
            <Box className="dash-goal">
              <GoalSlot data={data} />
            </Box>
          )}
          <Box className="dash-actions">
            <QuickActionTiles besideGoal={hasGoalSlot} />
          </Box>
        </Box>
      </FadeIn>
      <FadeIn index={2}>
        <DashboardKpiStrip kpis={data.kpis} day={data.day} shift={data.shiftSummary} />
      </FadeIn>
      <FadeIn index={3}>
        <TodaysPlan {...plan} />
      </FadeIn>
      <FadeIn index={4}>
        <ServicePipelineWidget
          repairPipeline={data.repairPipeline}
          printPipeline={data.printPipeline}
        />
      </FadeIn>
      {canSeeWarranties && (
        <FadeIn index={5}>
          <WarrantyDeskWidget />
        </FadeIn>
      )}
      <FadeIn index={6}>
        <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
          <CashShiftSummaryWidget shiftSummary={data.shiftSummary} />
          <TechnicianWorkloadWidget technicians={data.technicians} />
        </SimpleGrid>
      </FadeIn>
      <FadeIn index={7}>
        <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
          <FastMoversWidget items={data.fastMovingItems} />
          <LiveActivityFeed activities={data.recentActivities} />
        </SimpleGrid>
      </FadeIn>
    </Stack>
  );
};

const DashboardSkeleton = () => (
  <Stack gap="xl" pb="xl" aria-busy="true" aria-label={t('Loading your shop today')}>
    <Box className="dash-top" data-goal>
      <Skeleton h={260} className="dash-hero" />
      <Skeleton h={260} className="dash-goal" />
      <SimpleGrid cols={{ base: 2, sm: 1, lg: 4 }} spacing="md" className="dash-actions">
        {[0, 1, 2, 3].map((n) => (
          <Skeleton key={n} h={96} />
        ))}
      </SimpleGrid>
    </Box>
    <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
      {[0, 1, 2, 3].map((n) => (
        <Skeleton key={n} h={132} />
      ))}
    </SimpleGrid>
    <Skeleton h={280} />
  </Stack>
);

export const DashboardPage = () => {
  const { data, error } = useDashboardLivePulse();
  const phase = dayPhase(useHour());

  if (data === null && error !== undefined) {
    return (
      <EmptyState
        icon={<IconCloudOff size={40} stroke={1.5} />}
        title={t('Could not load your shop today')}
        description={t('Check the connection. The page tries again by itself.')}
      />
    );
  }
  return (
    <PresenceSwitch stateKey={data === null ? 'loading' : 'ready'}>
      {data === null ? <DashboardSkeleton /> : <DashboardContent data={data} phase={phase} />}
    </PresenceSwitch>
  );
};
