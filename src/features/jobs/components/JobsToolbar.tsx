import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Button, Group, Menu, Paper, Select } from '@mantine/core';
import {
  IconAlarm,
  IconBriefcase,
  IconCalendar,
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
import { motion } from 'framer-motion';
import { SearchHistoryInput } from '@/shared/components/SearchHistoryInput';
import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { useAllEmployees } from '@/features/employees/hooks/useEmployees';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { useMotionPresets } from '@/shared/motion';
import { JOB_KIND_LIST, JOB_KINDS, type JobKindSpec } from '../lib/jobKinds';
import { moreStageOptions } from '../lib/jobPresentation';
import type { JobKind, JobsView, JobStage, JobStats } from '../types';

type StageTab = {
  value: JobStage | 'all';
  label: string;
  count: number | undefined;
  icon: Icon;
  /** The stage's own colour: its icon, its count and the highlight behind it. */
  tone: string;
};

interface JobsToolbarProps {
  view: JobsView;
  stats: JobStats | undefined;
  searchText: string;
  onSearchText: (text: string) => void;
  onChange: (patch: Partial<JobsView>) => void;
  /** Whether this person may read the staff list, which the technician filter needs. */
  canFilterTechnician: boolean;
}

/** A colour that stays a colour on dark: the theme's `-light-color` turns near white there. */
const accent = (tone: string) =>
  `light-dark(var(--mantine-color-${tone}-7), var(--mantine-color-${tone}-4))`;

/** Hands a stage's colour to `.jobs-stage-tab` in global.css. */
const toneVars = (tone: string) =>
  ({
    '--stage': `var(--mantine-color-${tone}-filled)`,
    '--stage-soft': `var(--mantine-color-${tone}-light)`,
    '--stage-text': accent(tone),
  }) as CSSProperties;

/** The coloured highlight behind the chosen stage; it glides from tab to tab. */
const StageHighlight = () => {
  const { transition } = useMotionPresets();
  return (
    <motion.span
      layoutId="jobs-stage-highlight"
      className="jobs-stage-highlight"
      // framer keeps the corners true while it stretches only when the radius is set here.
      style={{ borderRadius: 'var(--mantine-radius-default)' }}
      transition={transition}
    />
  );
};

const StageButton = ({
  active,
  tone,
  onClick,
  children,
}: {
  active: boolean;
  tone: string;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    className="jobs-stage-tab"
    style={toneVars(tone)}
    aria-pressed={active}
    onClick={onClick}
  >
    {active && <StageHighlight />}
    {children}
  </button>
);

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
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
    <span
      style={{
        display: 'flex',
        color: color ? accent(color) : undefined,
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
          height,
          minHeight: height,
          fontSize: isMobile ? 16 : undefined,
          background: 'var(--bg-app)',
        },
      }}
      style={isMobile ? { flex: 1, minWidth: 0 } : { width: 200, flexShrink: 0 }}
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
  const isMobile = useIsMobile();
  const height = isMobile ? 44 : 36;
  const tabs: StageTab[] = [
    { value: 'all', label: t('All jobs'), count: undefined, icon: IconList, tone: 'violet' },
    {
      value: 'open',
      label: t('Open jobs'),
      count: stats?.openJobCount,
      icon: IconBriefcase,
      tone: 'blue',
    },
    {
      value: 'overdue',
      label: t('Overdue'),
      count: stats?.overdueJobCount,
      icon: IconAlarm,
      tone: 'red',
    },
    {
      value: 'ready',
      label: t('Ready for Pickup'),
      count: stats?.readyJobCount,
      icon: IconCircleCheck,
      tone: 'teal',
    },
    {
      value: 'delivered',
      label: t('Delivered'),
      count: undefined,
      icon: IconPackage,
      tone: 'green',
    },
  ];
  const activeTab = view.stage === null ? 'all' : view.stage;
  const moreOptions = moreStageOptions(view.kind).filter(
    (option) => !tabs.some((tab) => tab.value === option.value)
  );
  const moreStage = moreOptions.find((option) => option.value === activeTab);

  // On a narrow screen the tabs scroll sideways; the chosen one stays in view.
  const stagesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chosen = stagesRef.current?.querySelector('[aria-pressed="true"]');
    // jsdom has no scrollIntoView.
    chosen?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [activeTab]);

  return (
    <Paper p={0} withBorder style={{ backgroundColor: 'var(--bg-card)', overflow: 'hidden' }}>
      {/* `layoutScroll` keeps the gliding underline right when this row is scrolled. */}
      <motion.div
        layoutScroll
        ref={stagesRef}
        className="jobs-stage-tabs"
        role="group"
        aria-label={t('Stage')}
      >
        {tabs.map((tab) => (
          <StageButton
            key={tab.value}
            tone={tab.tone}
            active={tab.value === activeTab}
            onClick={() => onChange({ stage: tab.value === 'all' ? null : tab.value })}
          >
            <tab.icon size={18} className="jobs-stage-icon" />
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="jobs-stage-count" data-empty={tab.count === 0 || undefined}>
                {tab.count}
              </span>
            )}
          </StageButton>
        ))}
        <Menu position="bottom-start" shadow="md" width={230}>
          <Menu.Target>
            <button
              type="button"
              className="jobs-stage-tab"
              style={toneVars('orange')}
              aria-pressed={moreStage !== undefined}
            >
              {moreStage !== undefined && <StageHighlight />}
              <IconDots size={18} className="jobs-stage-icon" />
              <span>{moreStage === undefined ? t('More') : moreStage.label}</span>
              <IconChevronDown size={14} style={{ position: 'relative', opacity: 0.6 }} />
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            {moreOptions.map((option) => (
              <Menu.Item
                key={option.value}
                aria-current={option.value === activeTab ? 'true' : undefined}
                rightSection={option.value === activeTab ? <IconCheck size={14} /> : null}
                onClick={() => onChange({ stage: option.value as JobStage })}
              >
                {option.label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      </motion.div>

      <Group gap="sm" wrap="wrap" align="center" p="sm">
        <SearchHistoryInput
          namespace="jobs"
          placeholder={t('Search ticket #, customer, phone, device or job type')}
          leftSection={<IconSearch size={16} />}
          value={searchText}
          onValueChange={onSearchText}
          wrapperStyle={isMobile ? { width: '100%' } : { flex: 1, minWidth: 260 }}
          styles={{
            input: {
              height,
              minHeight: height,
              fontSize: isMobile ? 16 : undefined,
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
            root: { height, width: isMobile ? '100%' : undefined },
            // The track has 4px of padding above and below the segments.
            label: {
              height: height - 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            },
          }}
        />
        <Group gap="sm" wrap="nowrap" style={isMobile ? { width: '100%' } : undefined}>
          {canFilterTechnician && (
            <TechnicianFilter
              value={view.technicianKey}
              onChange={(technicianKey) => onChange({ technicianKey })}
              height={height}
              isMobile={isMobile}
            />
          )}
          <Button
            variant={view.today ? 'light' : 'default'}
            aria-pressed={view.today}
            leftSection={<IconCalendar size={16} />}
            onClick={() => onChange({ today: !view.today })}
            style={{ height, width: 110, flexShrink: 0 }}
          >
            {t('Today')}
          </Button>
        </Group>
      </Group>
    </Paper>
  );
};
