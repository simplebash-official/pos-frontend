import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { useModuleStats, type ModuleStatsResult } from '@/shared/hooks/useModuleStats';
import { fetchJobs, fetchJobStats } from '../api/jobsApi';
import type { JobKind, JobsView, JobStats } from '../types';

/** One page of the Jobs list. The page before stays on screen while the next one loads. */
export const useJobs = (view: JobsView) =>
  useQuery({
    queryKey: queryKeys.jobs.list({ ...view, search: view.search.trim() }),
    queryFn: () => fetchJobs(view),
    placeholderData: keepPreviousData,
  });

/** The KPI cards and stage counts for one kind of job, or all of them. */
export const useJobStats = (kind: JobKind | null): ModuleStatsResult<JobStats> =>
  useModuleStats(
    kind === null ? 'jobs' : kind === 'repair' ? 'jobsRepair' : 'jobsPrint',
    queryKeys.jobs.stats(kind),
    () => fetchJobStats(kind)
  );
