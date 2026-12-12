import { t } from '@/shared/i18n/t';
import { Box, Group, Progress, Stack, Text, rem } from '@mantine/core';
import { IconTool, IconUser, IconUsersGroup } from '@tabler/icons-react';
import type { TechnicianWorkload } from '../types';
import { DashboardSection } from './DashboardSection';

export interface TechnicianWorkloadWidgetProps {
  technicians: TechnicianWorkload[];
}

const STATUS: Record<TechnicianWorkload['status'], { label: string; tone: string }> = {
  available: { label: 'Free', tone: '--dash-accent-teal' },
  busy: { label: 'Busy', tone: '--dash-accent-blue' },
  overloaded: { label: 'Very busy', tone: '--plan-soon' },
};

/** Calm colours: a full bench is something to know, not an alarm. */
const capacityTone = (pct: number): string => {
  if (pct < 50) return '--dash-accent-teal';
  if (pct < 80) return '--dash-accent-blue';
  return '--plan-soon';
};

export const TechnicianWorkloadWidget = ({ technicians }: TechnicianWorkloadWidgetProps) => (
  <DashboardSection
    title={t('Your team')}
    description={t('Who is working on what, and how full each bench is.')}
    icon={IconUsersGroup}
    accent="--dash-accent-blue"
  >
    {technicians.length === 0 ? (
      <Text size="sm" c="dimmed">
        {t('Technicians you add to your staff will show here with the jobs they hold.')}
      </Text>
    ) : (
      <Stack gap="xs">
        {technicians.map((tech) => {
          const status = STATUS[tech.status];
          return (
            <Box
              key={tech.employeeKey}
              p="sm"
              style={{ borderRadius: 'var(--mantine-radius-default)', background: 'var(--bg-app)' }}
            >
              <Group justify="space-between" align="center" wrap="wrap" gap="xs">
                <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                  <Box
                    aria-hidden
                    style={{
                      width: rem(36),
                      height: rem(36),
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: '50%',
                      color: 'var(--dash-accent-blue)',
                      background: 'color-mix(in srgb, var(--dash-accent-blue) 14%, transparent)',
                    }}
                  >
                    <IconUser size={18} stroke={1.8} />
                  </Box>
                  <Box style={{ minWidth: 0 }}>
                    <Text fw={700} size="sm" truncate>
                      {tech.name}
                    </Text>
                    <Group gap={6} wrap="nowrap">
                      <Box
                        aria-hidden
                        style={{
                          width: rem(8),
                          height: rem(8),
                          borderRadius: '50%',
                          background: `var(${status.tone})`,
                        }}
                      />
                      <Text size="xs" c="dimmed">
                        {t(status.label)} · {tech.role}
                      </Text>
                    </Group>
                  </Box>
                </Group>
                <Text size="sm" fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {tech.activeJobsCount} {t('in hand')} · {tech.completedTodayCount}{' '}
                  {t('done today')}
                </Text>
              </Group>
              {tech.currentTask && (
                <Group gap={6} mt={8} c="dimmed" wrap="nowrap">
                  <IconTool size={14} stroke={1.8} />
                  <Text size="xs" truncate>
                    {t('Working on:')} <b>{tech.currentTask}</b>
                  </Text>
                </Group>
              )}
              <Group gap="xs" mt={8} wrap="nowrap">
                <Progress
                  value={tech.capacityPercentage}
                  color={`var(${capacityTone(tech.capacityPercentage)})`}
                  size="sm"
                  style={{ flex: 1 }}
                  aria-label={t('Bench filled')}
                />
                <Text size="xs" fw={700} c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {tech.capacityPercentage}%
                </Text>
              </Group>
            </Box>
          );
        })}
      </Stack>
    )}
  </DashboardSection>
);
