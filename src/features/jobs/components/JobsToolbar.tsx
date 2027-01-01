import { Group, Menu, Paper, Select, rem } from '@mantine/core';
import {
  IconAlarm,
  IconBriefcase,
  IconCheck,
  IconChevronDown,
  IconCircleCheck,
  IconDots,
  IconLayoutGrid,
  IconList,
  IconPackage,
  IconSearch,
  IconUser,
  type Icon,
} from '@tabler/icons-react';
import { DateRangeFilter } from '@/shared/components/DateRangeFilter';
import { FilterTabButton, FilterTabs, type FilterTab } from '@/shared/components/FilterTabs';
import { SearchHistoryInput } from '@/shared/components/SearchHistoryInput';
import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { useAllEmployees } from '@/features/employees/hooks/useEmployees';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { createdPresets, duePresets } from '../lib/jobDatePresets';
import { JOB_KIND_LIST, JOB_KINDS, type JobKindSpec } from '../lib/jobKinds';
import { moreStageOptions } from '../lib/jobPresentation';
import type { JobKind, JobsView, JobStage, JobStats } from '../types';
import { ACCENT, colorVar } from '@/styles/colors';

interface JobsToolbarProps {
  view: JobsView;
  stats: JobStats | undefined;
  searchText: string;
  onSearchText: (text: string) => void;
  onChange: (patch: Partial<JobsView>) => void;
  /** Whether this person may read the staff list, which the technician filter needs. */
  canFilterTechnician: boolean;
  /** Whether this person may delete jobs, and so see the deleted ones. */
  mayDelete: boolean;
}

/** One choice of the kind filter: the kind's own icon and colour, as on its jobs. */
const KindLabel = ({
  icon: KindIcon,
  color,
  text,
}: {
  icon: JobKindSpec['icon'] | Icon;
  color?: string;
  text: string;
}) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: rem(6) }}>
    <span
      style={{
        display: 'flex',
        color: color ? colorVar(color, 'light-color') : undefined,
      }}
    >
      <KindIcon size={16} />
    </span>
    {text}
  </span>
);

/** The technician filter. Its own component, so the staff list is only read when it is shown. */
const TechnicianFilter = ({
  value,
  onChange,
  height,
  isMobile,
}: {
  value: string | null;
  onChange: (key: string | null) => void;
  height: number;
  isMobile: boolean;
}) => {
  const { data: employees } = useAllEmployees();
  return (
    <Select
      clearable
      searchable
      aria-label={t('Technician')}
      placeholder={t('All technicians')}
      leftSection={<IconUser size={16} />}
      value={value}
      onChange={onChange}
      data={employees.map((employee) => ({ value: employee.key, label: employee.name }))}
      styles={{
        input: {
          height: rem(height),
          minHeight: rem(height),
          fontSize: isMobile ? rem(16) : undefined,
          background: 'var(--bg-app)',
        },
      }}
      style={isMobile ? { flex: '1 1 100%' } : { width: rem(200), minWidth: rem(150) }}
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
  mayDelete,
}: JobsToolbarProps) => {
  const isMobile = useIsMobile();
  const height = isMobile ? 44 : 36;
  const tabs: FilterTab<JobStage | 'all'>[] = [
    {
      value: 'all',
      label: t('All jobs'),
      count: undefined,
      icon: IconList,
      tone: ACCENT.everything,
    },
    {
      value: 'open',
      label: t('Open jobs'),
      count: stats?.openJobCount,
      icon: IconBriefcase,
      tone: 'brand',
    },
    {
      value: 'overdue',
      label: t('Overdue'),
      count: stats?.overdueJobCount,
      icon: IconAlarm,
      tone: 'error',
    },
    {
      value: 'ready',
      label: t('Ready for Pickup'),
      count: stats?.readyJobCount,
      icon: IconCircleCheck,
      tone: 'ok',
    },
    {
      value: 'delivered',
      label: t('Delivered'),
      count: undefined,
      icon: IconPackage,
      tone: 'ok',
    },
  ];
  const activeTab = view.stage === null ? 'all' : view.stage;
  const moreOptions = moreStageOptions(view.kind, mayDelete).filter(
    (option) => !tabs.some((tab) => tab.value === option.value)
  );
  const moreStage = moreOptions.find((option) => option.value === activeTab);

  return (
    <Paper p={0} withBorder style={{ backgroundColor: 'var(--bg-card)', overflow: 'hidden' }}>
      <FilterTabs
        tabs={tabs}
        value={activeTab}
        onChange={(value) => onChange({ stage: value === 'all' ? null : value })}
        ariaLabel={t('Stage')}
        layoutId="jobs-stage-highlight"
        divider
      >
        <Menu position="bottom-start" shadow="md" width={230}>
          <Menu.Target>
            <FilterTabButton
              tone="warn"
              layoutId="jobs-stage-highlight"
              active={moreStage !== undefined}
            >
              <IconDots size={18} className="filter-tab-icon" />
              <span>{moreStage === undefined ? t('More') : moreStage.label}</span>
              <IconChevronDown size={14} style={{ position: 'relative', opacity: 0.6 }} />
            </FilterTabButton>
          </Menu.Target>
          <Menu.Dropdown>
            {moreOptions.map((option) => (
              <Menu.Item
                key={option.value}
                aria-current={option.value === activeTab ? 'true' : undefined}
                rightSection={option.value === activeTab ? <IconCheck size={14} /> : null}
                onClick={() =>
                  onChange(
                    // The deleted jobs start at the last one deleted; their list has no promised date.
                    option.value === 'deleted'
                      ? { stage: option.value, sort: null }
                      : { stage: option.value }
                  )
                }
              >
                {option.label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      </FilterTabs>

      <Group gap="sm" wrap="wrap" align="center" p="sm">
        <SearchHistoryInput
          namespace="jobs"
          placeholder={t('Search ticket #, customer, phone, device or job type')}
          leftSection={<IconSearch size={16} />}
          value={searchText}
          onValueChange={onSearchText}
          wrapperStyle={isMobile ? { width: '100%' } : { flex: 1, minWidth: rem(260) }}
          styles={{
            input: {
              height: rem(height),
              minHeight: rem(height),
              fontSize: isMobile ? rem(16) : undefined,
              background: 'var(--bg-app)',
            },
          }}
        />
        <SegmentedToggle
          size="sm"
          fullWidth={isMobile}
          aria-label={t('Kind of job')}
          value={view.kind === null ? 'all' : view.kind}
          onChange={(value) => onChange({ kind: value === 'all' ? null : (value as JobKind) })}
          data={[
            {
              value: 'all',
              label: <KindLabel icon={IconLayoutGrid} text={t('All types')} />,
            },
            ...JOB_KIND_LIST.map((kind) => ({
              value: kind,
              label: (
                <KindLabel
                  icon={JOB_KINDS[kind].icon}
                  color={JOB_KINDS[kind].color}
                  text={t(JOB_KINDS[kind].plural)}
                />
              ),
            })),
          ]}
          styles={{
            root: { height: rem(height), width: isMobile ? '100%' : undefined },
            // The track has 4px of padding above and below the segments.
            label: {
              height: rem(height - 8),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            },
          }}
        />
        <Group
          gap="sm"
          wrap={isMobile ? 'wrap' : 'nowrap'}
          style={isMobile ? { width: '100%' } : { minWidth: 0 }}
        >
          {canFilterTechnician && (
            <TechnicianFilter
              value={view.technicianKey}
              onChange={(technicianKey) => onChange({ technicianKey })}
              height={height}
              isMobile={isMobile}
            />
          )}
          <DateRangeFilter
            label={t('Created')}
            value={view.created}
            onChange={(created) => onChange({ created })}
            presets={createdPresets()}
          />
          <DateRangeFilter
            label={t('Promised date')}
            value={view.due}
            onChange={(due) => onChange({ due })}
            presets={duePresets()}
          />
        </Group>
      </Group>
    </Paper>
  );
};
