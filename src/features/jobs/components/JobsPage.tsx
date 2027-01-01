import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Group, Pagination, Skeleton, Stack, Text, rem } from '@mantine/core';
import {
  IconAlertCircle,
  IconBriefcase,
  IconCash,
  IconClockExclamation,
  IconRefresh,
  IconTool,
} from '@tabler/icons-react';
import { queryKeys } from '@/api/queryKeys';
import { EmptyState } from '@/shared/components/EmptyState';
import { MetricCardRow } from '@/shared/components/MetricCard';
import { PageHeader } from '@/shared/components/PageHeader';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { usePermissions } from '@/shared/hooks/usePermissions';
import { PERMISSIONS } from '@/constants/permissions';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import {
  CLOSED_PANEL,
  createPanel,
  viewPanel,
  type JobPanelState,
} from '@/shared/lib/jobPanelState';
import { NO_TRAIL, readTrail, usePanelBack, type PanelTrail } from '@/shared/panelTrail';
import { tokenizeQuery } from '@/shared/lib/search';
import { useJobs, useJobStats } from '../hooks/useJobs';
import { JOB_KIND_LIST, JOB_KINDS, jobKindOfKey } from '../lib/jobKinds';
import {
  hasActiveFilters,
  jobsViewParams,
  MAX_LIST_DEPTH,
  parseJobsView,
  reachablePages,
} from '../lib/jobsView';
import type { Job, JobKind, JobsView } from '../types';
import { JobCard } from './JobCard';
import { JobsTable } from './JobsTable';
import { JobsToolbar } from './JobsToolbar';
import { NewJobMenu } from './NewJobMenu';
import { PrintPanelHost } from './PrintPanelHost';
import { RepairPanelHost } from './RepairPanelHost';

/** The side panel is for one kind at a time; the other kind's host stays shut. */
interface ActivePanel {
  kind: JobKind;
  panel: JobPanelState;
  /** How the person got to this job from another panel. */
  trail: PanelTrail;
}

const SEARCH_DELAY_MS = 300;

/** Every repair and print job in one place: the working queue first, server-paged and filtered. */
export const JobsPage = () => {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const permissions = usePermissions();
  const mayDelete = permissions.includes(PERMISSIONS.JOBS_DELETE);
  const { view, openKey, create, invalid } = useMemo(
    () => parseJobsView(params, mayDelete),
    [params, mayDelete]
  );

  const writableKinds = JOB_KIND_LIST.filter((kind) =>
    permissions.includes(JOB_KINDS[kind].writePermission)
  );
  const canFilterTechnician = permissions.includes(PERMISSIONS.EMPLOYEES_READ);

  const [active, setActive] = useState<ActivePanel>({
    kind: 'repair',
    panel: CLOSED_PANEL,
    trail: NO_TRAIL,
  });
  const back = usePanelBack(active.trail);

  const jobsQuery = useJobs(view);
  const stats = useJobStats(view.kind);
  const page = jobsQuery.data;
  const jobs = page === undefined ? [] : page.jobs;
  const terms = useMemo(() => tokenizeQuery(view.search), [view.search]);

  const change = useCallback(
    (patch: Partial<JobsView>) => {
      // Any change but the page itself starts again at the first page.
      const next = { ...view, page: 1, ...patch };
      setParams(jobsViewParams(next), { replace: false });
    },
    [view, setParams]
  );

  // The search box types freely; the address follows once typing pauses.
  const [searchText, setSearchText] = useState(view.search);
  useEffect(() => {
    if (searchText === view.search) return undefined;
    const timer = window.setTimeout(() => change({ search: searchText }), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [searchText, view.search, change]);
  useEffect(() => {
    // The address changed from outside (Clear filters, back button): the box follows it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSearchText(view.search);
  }, [view.search]);

  // Parameters that cannot be read are dropped, never guessed at.
  useEffect(() => {
    if (invalid.length === 0) return;
    const next = new URLSearchParams(params);
    for (const name of invalid) next.delete(name);
    setParams(next, { replace: true });
  }, [invalid, params, setParams]);

  // `?jobKey=` opens that job's panel and `?new=` the new-job form; both are used up on arrival.
  useEffect(() => {
    if (openKey === null && create === null) return;
    if (openKey !== null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActive({
        kind: jobKindOfKey(openKey),
        panel: viewPanel(openKey),
        trail: readTrail(location.state),
      });
    } else if (create !== null && writableKinds.includes(create)) {
      setActive({ kind: create, panel: createPanel, trail: NO_TRAIL });
    }
    const next = new URLSearchParams(params);
    next.delete('jobKey');
    next.delete('new');
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey, create]);

  // A page past the end (after a delete or a narrower filter) steps back to the last one.
  const reachable = page === undefined ? null : reachablePages(page.totalPages, view.pageSize);
  useEffect(() => {
    if (reachable === null || view.page <= Math.max(reachable, 1)) return;
    setParams(jobsViewParams({ ...view, page: Math.max(reachable, 1) }), { replace: true });
  }, [reachable, view, setParams]);

  const openJob = (job: Job) =>
    setActive({ kind: job.kind, panel: viewPanel(job.job.id), trail: NO_TRAIL });
  const startNew = (kind: JobKind) => setActive({ kind, panel: createPanel, trail: NO_TRAIL });
  const setPanel = (kind: JobKind) => (panel: JobPanelState) =>
    setActive((current) => ({ kind, panel, trail: panel.open ? current.trail : NO_TRAIL }));
  const panelFor = (kind: JobKind): JobPanelState =>
    active.kind === kind ? active.panel : CLOSED_PANEL;
  const listedFor = <K extends JobKind>(kind: K) =>
    jobs.find((job) => job.kind === kind && job.job.id === panelFor(kind).key);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });

  const openCount = stats.data?.openJobCount;
  const cards = [
    {
      key: 'today',
      label: t("TODAY'S JOBS"),
      value: stats.data?.todayJobCount ?? 0,
      color: 'warn',
      icon: <IconTool size={20} />,
      loading: stats.isLoading,
      skeletonWidth: 50,
    },
    {
      key: 'revenue',
      label: t("TODAY'S REVENUE"),
      value: formatMoney(stats.data?.todayRevenueCents ?? 0),
      color: 'brand',
      icon: <IconCash size={20} />,
      loading: stats.isLoading,
      skeletonWidth: 90,
    },
    {
      key: 'open',
      label: t('OPEN JOBS'),
      value: openCount ?? 0,
      color: 'warn',
      icon: <IconBriefcase size={20} />,
      loading: stats.isLoading,
      skeletonWidth: 50,
    },
    {
      key: 'overdue',
      label: t('OVERDUE'),
      value: stats.data?.overdueJobCount ?? 0,
      color: 'error',
      icon: <IconClockExclamation size={20} />,
      loading: stats.isLoading,
      skeletonWidth: 50,
    },
  ];

  const clearFilters = () => {
    setSearchText('');
    setParams(new URLSearchParams(), { replace: false });
  };

  const showFirstLoad = jobsQuery.isPending;
  const empty = page !== undefined && page.jobs.length === 0;
  const truncated =
    page !== undefined && reachablePages(page.totalPages, view.pageSize) < page.totalPages;

  return (
    <Stack gap="lg">
      <PageHeader
        title={t('Jobs')}
        description={t('Repairs and print jobs in one place, newest activity first')}
        action={
          <Group gap="sm">
            <Button
              size="xs"
              variant="light"
              leftSection={<IconRefresh size={14} />}
              loading={jobsQuery.isFetching}
              onClick={refresh}
            >
              {t('Refresh List')}
            </Button>
            <NewJobMenu kinds={writableKinds} onNew={startNew} />
          </Group>
        }
      />

      <MetricCardRow staleAsOf={stats.staleAsOf} cards={cards} />

      <JobsToolbar
        view={view}
        stats={stats.data}
        searchText={searchText}
        onSearchText={setSearchText}
        onChange={change}
        canFilterTechnician={canFilterTechnician}
        mayDelete={mayDelete}
      />

      {jobsQuery.isError && (
        <Alert color="error" icon={<IconAlertCircle size={16} />} title={t('Could not load jobs')}>
          <Group justify="space-between">
            <Text size="sm">{t('Check the connection and try again.')}</Text>
            <Button
              size="xs"
              variant="light"
              color="error"
              onClick={() => void jobsQuery.refetch()}
            >
              {t('Retry')}
            </Button>
          </Group>
        </Alert>
      )}

      <Text size="xs" c="dimmed" aria-live="polite" style={{ minHeight: rem(16) }}>
        {page === undefined ? '' : `${page.total} ${page.total === 1 ? t('job') : t('jobs')}`}
      </Text>

      {showFirstLoad && isMobile && (
        <Stack gap="xs" aria-busy="true">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} height={96} />
          ))}
        </Stack>
      )}

      {empty && (
        <EmptyState
          icon={<IconBriefcase size={40} />}
          title={hasActiveFilters(view) ? t('No jobs match') : t('No jobs yet')}
          description={
            hasActiveFilters(view)
              ? t('Try a different search or clear the filters.')
              : t('New repairs and print orders appear here.')
          }
          actionLabel={hasActiveFilters(view) ? t('Clear filters') : undefined}
          onAction={hasActiveFilters(view) ? clearFilters : undefined}
        />
      )}

      {!empty && isMobile && page !== undefined && (
        <Stack gap="xs">
          {page.jobs.map((job, index) => (
            <JobCard key={job.job.id} job={job} index={index} terms={terms} onOpen={openJob} />
          ))}
          <Pagination
            value={view.page}
            total={Math.max(reachablePages(page.totalPages, view.pageSize), 1)}
            onChange={(next) => change({ page: next })}
            size="md"
            mt="sm"
            style={{ alignSelf: 'center' }}
          />
        </Stack>
      )}

      {!isMobile && !empty && (
        <JobsTable
          jobs={jobs}
          loading={showFirstLoad}
          terms={terms}
          page={view.page}
          pageSize={view.pageSize}
          total={page === undefined ? 0 : page.total}
          totalPages={
            page === undefined ? 1 : Math.max(reachablePages(page.totalPages, view.pageSize), 1)
          }
          sort={view.sort}
          onSortChange={(sort) => change({ sort })}
          onPageChange={(next) => change({ page: next })}
          onPageSizeChange={(pageSize) => change({ pageSize })}
          onOpen={openJob}
          deleted={view.stage === 'deleted'}
        />
      )}

      {truncated && (
        <Text size="xs" c="dimmed">
          {t('Only the first')} {MAX_LIST_DEPTH}{' '}
          {t('jobs can be paged through. Search or filter to narrow the list.')}
        </Text>
      )}

      <RepairPanelHost
        panel={panelFor('repair')}
        onPanelChange={setPanel('repair')}
        back={back}
        listed={(() => {
          const found = listedFor('repair');
          return found !== undefined && found.kind === 'repair' ? found.job : undefined;
        })()}
      />
      <PrintPanelHost
        panel={panelFor('print')}
        onPanelChange={setPanel('print')}
        back={back}
        listed={(() => {
          const found = listedFor('print');
          return found !== undefined && found.kind === 'print' ? found.job : undefined;
        })()}
      />
    </Stack>
  );
};
