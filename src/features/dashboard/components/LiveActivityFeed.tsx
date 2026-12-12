import { useMemo, useState } from 'react';
import { t } from '@/shared/i18n/t';
import { Box, Group, Pagination, Stack, Text, UnstyledButton, rem } from '@mantine/core';
import {
  IconActivity,
  IconAlertTriangle,
  IconChevronRight,
  IconHammer,
  IconPrinter,
  IconReceipt,
  type Icon,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import type { ActivityEvent } from '../types';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { DashboardSection } from './DashboardSection';

export interface LiveActivityFeedProps {
  activities: ActivityEvent[];
}

const PAGE_SIZE = 5;

const EVENT: Record<ActivityEvent['type'], { icon: Icon; accent: string }> = {
  sale: { icon: IconReceipt, accent: '--dash-accent-teal' },
  repair_update: { icon: IconHammer, accent: '--dash-accent-orange' },
  print_new: { icon: IconPrinter, accent: '--dash-accent-violet' },
  stock_alert: { icon: IconAlertTriangle, accent: '--plan-soon' },
};

export const LiveActivityFeed = ({ activities }: LiveActivityFeedProps) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(activities.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const shown = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return activities.slice(start, start + PAGE_SIZE);
  }, [activities, currentPage]);

  return (
    <DashboardSection
      title={t('What just happened')}
      description={t('Sales, job updates and stock changes, newest first.')}
      icon={IconActivity}
      accent="--dash-accent-blue"
    >
      {activities.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t('Sales, job updates and stock changes will show here as they happen.')}
        </Text>
      ) : (
        <Stack gap="xs">
          {shown.map((act) => {
            const { icon: EventIcon, accent } = EVENT[act.type];
            return (
              <UnstyledButton
                key={act.id}
                className="dashboard-interactive-card"
                onClick={() => navigate(act.linkTo)}
                p="sm"
                style={{
                  borderRadius: 'var(--mantine-radius-default)',
                  background: 'var(--bg-app)',
                  minHeight: rem(44),
                }}
              >
                <Group gap="sm" wrap="nowrap" align="flex-start">
                  <Box
                    aria-hidden
                    mt={2}
                    style={{
                      width: rem(30),
                      height: rem(30),
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 'var(--mantine-radius-default)',
                      color: `var(${accent})`,
                      background: `color-mix(in srgb, var(${accent}) 14%, transparent)`,
                    }}
                  >
                    <EventIcon size={16} stroke={1.8} />
                  </Box>
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text fw={700} size="sm" truncate>
                      {act.title}
                    </Text>
                    <Text size="xs" c="dimmed" lineClamp={2}>
                      {act.description}
                    </Text>
                  </Box>
                  <Group gap={2} wrap="nowrap" c="dimmed" style={{ flexShrink: 0 }}>
                    <Text size="xs">{act.timeAgo}</Text>
                    <IconChevronRight size={14} />
                  </Group>
                </Group>
              </UnstyledButton>
            );
          })}
          {totalPages > 1 && (
            <Group justify="flex-end" pt="xs">
              <Pagination
                total={totalPages}
                value={currentPage}
                onChange={setPage}
                size="sm"
                withEdges={!isMobile}
                aria-label={t('More activity')}
              />
            </Group>
          )}
        </Stack>
      )}
    </DashboardSection>
  );
};
