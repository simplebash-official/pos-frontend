import type { PrintJob } from '@/features/print-jobs/types';
import type { RepairJob } from '@/features/repairs/types';
import type { DayRange } from '@/shared/lib/date';

/** The kinds of job the Jobs screen lists. A new kind is added here and in `JOB_KINDS`. */
export type JobKind = 'repair' | 'print';

/** One row of the list: the whole job, tagged with its kind. */
export type Job = { kind: 'repair'; job: RepairJob } | { kind: 'print'; job: PrintJob };

/**
 * Stages the server filters by. `open` is every job still being worked on (received, diagnosing,
 * in repair) and `overdue` the late ones among them; a job that is ready is in neither. `deleted`
 * is the deleted jobs, which no other stage lists; it needs `jobs:delete`.
 */
export type JobStage =
  | 'open'
  | 'overdue'
  | 'received'
  | 'diagnosing'
  | 'in_repair'
  | 'ready'
  | 'delivered'
  | 'cancelled'
  | 'deleted';

/** The columns the server can sort by. */
export type JobSortField = 'ticket' | 'customer' | 'created' | 'due';

export interface JobSort {
  field: JobSortField;
  direction: 'asc' | 'desc';
}

/** What the Jobs screen is showing, read from the address (see `parseJobsView`). */
export interface JobsView {
  /** `null` lists every kind. */
  kind: JobKind | null;
  /** `null` lists every stage. */
  stage: JobStage | null;
  search: string;
  /** An employee key; `null` lists every technician. */
  technicianKey: string | null;
  /** Only jobs created on these days; `null` for any day. */
  created: DayRange | null;
  /** Only jobs promised on these days; `null` for any day, also jobs without a promised date. */
  due: DayRange | null;
  /** `null` is newest change first. */
  sort: JobSort | null;
  page: number;
  pageSize: number;
}

export interface JobStats {
  todayJobCount: number;
  todayRevenueCents: number;
  openJobCount: number;
  overdueJobCount: number;
  readyJobCount: number;
}
