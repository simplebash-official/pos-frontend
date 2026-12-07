import { Box, Button, Group, Paper, Select } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { CountChip } from '@/shared/components/drawer';
import { SearchHistoryInput } from '@/shared/components/SearchHistoryInput';
import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { useAllEmployees } from '@/features/employees/hooks/useEmployees';
import { t } from '@/shared/i18n/t';
import { moreStageOptions } from '../lib/jobPresentation';
import type { JobKind, JobsView, JobStage, JobStats } from '../types';

type StageTab = { value: JobStage | 'all'; label: string; count: number | undefined };

interface JobsToolbarProps {
  view: JobsView;
  stats: JobStats | undefined;
  searchText: string;
  onSearchText: (text: string) => void;
  onChange: (patch: Partial<JobsView>) => void;
  /** Whether this person may read the staff list, which the technician filter needs. */
  canFilterTechnician: boolean;
}

/** The technician filter. Its own component, so the staff list is only read when it is shown. */
const TechnicianFilter = ({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (key: string | null) => void;
}) => {
  const { data: employees } = useAllEmployees();
  return (
    <Select
      size="xs"
      clearable
      searchable
      aria-label={t('Technician')}
      placeholder={t('All technicians')}
      value={value}
      onChange={onChange}
      data={employees.map((employee) => ({ value: employee.key, label: employee.name }))}
      style={{ width: 170, flexShrink: 0 }}
    />
  );
};

/** Search, kind, stage and the other ways to narrow the jobs list. */
export const JobsToolbar = ({
  view,
  stats,
  searchText,
  onSearchText,
  onChange,
  canFilterTechnician,
}: JobsToolbarProps) => {
  const tabs: StageTab[] = [
    { value: 'open', label: t('Open jobs'), count: stats?.openJobCount },
    { value: 'overdue', label: t('Overdue'), count: stats?.overdueJobCount },
    { value: 'ready', label: t('Ready for Pickup'), count: stats?.readyJobCount },
    { value: 'delivered', label: t('Delivered'), count: undefined },
    { value: 'all', label: t('All jobs'), count: undefined },
  ];
  const activeTab = view.stage === null ? 'all' : view.stage;
  const tabValues: readonly string[] = tabs.map((tab) => tab.value);
  const moreStage = tabValues.includes(activeTab) ? null : activeTab;

  return (
    <Paper p="sm" withBorder style={{ backgroundColor: 'var(--bg-card)' }}>
      <Group gap="sm" wrap="wrap" align="center">
        <SearchHistoryInput
          namespace="jobs"
          placeholder={t('Search ticket #, customer, phone, device or job type')}
          leftSection={<IconSearch size={16} />}
          value={searchText}
          onValueChange={onSearchText}
          wrapperStyle={{ flex: 1, minWidth: 240 }}
          size="sm"
        />
        <Group gap="xs" wrap="wrap">
          <SegmentedToggle
            size="xs"
            aria-label={t('Kind of job')}
            value={view.kind === null ? 'all' : view.kind}
            onChange={(value) => onChange({ kind: value === 'all' ? null : (value as JobKind) })}
            data={[
              { label: t('All'), value: 'all' },
              { label: t('Repairs'), value: 'repair' },
              { label: t('Print jobs'), value: 'print' },
            ]}
          />
          {canFilterTechnician && (
            <TechnicianFilter
              value={view.technicianKey}
              onChange={(technicianKey) => onChange({ technicianKey })}
            />
          )}
          <SegmentedToggle
            size="xs"
            aria-label={t('Created')}
            value={view.today ? 'today' : 'all'}
            onChange={(value) => onChange({ today: value === 'today' })}
            data={[
              { label: t('All Time'), value: 'all' },
              { label: t('Today'), value: 'today' },
            ]}
          />
        </Group>
      </Group>
      <Box mt="sm" style={{ overflowX: 'auto', paddingBottom: 2 }}>
        <Group gap="xs" wrap="nowrap" align="center">
          {tabs.map((tab) => {
            const active = tab.value === activeTab;
            return (
              <Button
                key={tab.value}
                size="xs"
                variant={active ? 'filled' : 'default'}
                aria-pressed={active}
                onClick={() => onChange({ stage: tab.value === 'all' ? null : tab.value })}
                rightSection={
                  tab.count === undefined ? undefined : (
                    <CountChip count={tab.count} active={active} />
                  )
                }
                style={{ flexShrink: 0, minHeight: 32 }}
              >
                {tab.label}
              </Button>
            );
          })}
          <Select
            size="xs"
            clearable
            aria-label={t('More stages')}
            placeholder={t('More stages')}
            value={moreStage}
            onChange={(value) => onChange({ stage: value === null ? 'open' : (value as JobStage) })}
            data={moreStageOptions(view.kind)}
            style={{ width: 170, flexShrink: 0 }}
          />
        </Group>
      </Box>
    </Paper>
  );
};
