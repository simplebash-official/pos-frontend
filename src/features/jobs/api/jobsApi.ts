import { apiClient } from '@/api/client';
import { toPrintJob, type BackendPrintJob } from '@/features/print-jobs/api/printJobsApi';
import { toRepairJob, type BackendRepair } from '@/features/repairs/api/repairsApi';
import type { ApiResponse } from '@/shared/types/common';
import { wireKind } from '../lib/jobKinds';
import type { Job, JobKind, JobsView, JobStats } from '../types';

/** One row as the server sends it: the kind and the job's own body. */
type BackendJobRow =
  { kind: 'repair'; job: BackendRepair } | { kind: 'print_job'; job: BackendPrintJob };

interface JobListResponseData {
  jobs: BackendJobRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface JobPage {
  jobs: Job[];
  total: number;
  page: number;
  totalPages: number;
}

const toJob = (row: BackendJobRow): Job =>
  row.kind === 'repair'
    ? { kind: 'repair', job: toRepairJob(row.job) }
    : { kind: 'print', job: toPrintJob(row.job) };

/** One page of the combined list, filtered and ordered by the server. */
export const fetchJobs = async (view: JobsView): Promise<JobPage> => {
  const search = view.search.trim();
  const response = await apiClient.get<ApiResponse<JobListResponseData>>('/jobs', {
    params: {
      kind: view.kind === null ? undefined : wireKind(view.kind),
      stage: view.stage === null ? undefined : view.stage,
      search: search === '' ? undefined : search,
      assignedEmployeeId: view.technicianKey === null ? undefined : view.technicianKey,
      createdFrom: view.created?.from,
      createdTo: view.created?.to,
      dueFrom: view.due?.from,
      dueTo: view.due?.to,
      sortBy: view.sort?.field,
      sortDirection: view.sort?.direction,
      page: view.page,
      limit: view.pageSize,
    },
  });
  const { jobs, total, page, totalPages } = response.data;
  return { jobs: jobs.map(toJob), total, page, totalPages };
};

/** Today's numbers and the open, overdue and ready counts, for one kind or all of them. */
export const fetchJobStats = async (kind: JobKind | null): Promise<JobStats> => {
  const response = await apiClient.get<ApiResponse<JobStats>>('/jobs/stats', {
    params: { kind: kind === null ? undefined : wireKind(kind) },
  });
  return response.data;
};
