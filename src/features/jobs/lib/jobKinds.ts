import type { ComponentType } from 'react';
import { IconHammer, IconPrinter } from '@tabler/icons-react';
import { JOB_STATUS_LABELS, PRINT_JOB_STATUS_LABELS } from '@/constants/jobs';
import type { JobStatus, PrintJobStatus } from '@/constants/jobs';
import { PERMISSIONS, type Permission } from '@/constants/permissions';
import type { JobKind, JobStage } from '../types';

export interface JobKindSpec {
  /** The kind as the server names it in a request and in a row. */
  wire: 'repair' | 'print_job';
  /** Prefix of the keys of this kind of job. */
  keyPrefix: string;
  label: string;
  plural: string;
  color: string;
  icon: ComponentType<{ size?: number }>;
  /** Who may make and change this kind of job. */
  writePermission: Permission;
  /** The button that starts a new one. */
  newLabel: string;
  /** One line under `newLabel` in the new-job menu saying what the kind is for. */
  newHint: string;
  /** The stages this kind has, with this kind's name for each. */
  stages: Partial<Record<JobStage, string>>;
}

const stageNames = (labels: Record<string, string>, statuses: readonly string[]) =>
  Object.fromEntries(statuses.map((status) => [status, labels[status]]));

/**
 * Everything the screen knows about one kind of job. The record is exhaustive, so adding a kind
 * to `JobKind` makes the compiler list every place that must learn about it.
 */
export const JOB_KINDS: Record<JobKind, JobKindSpec> = {
  repair: {
    wire: 'repair',
    keyPrefix: 'rep_',
    label: 'Repair',
    plural: 'Repairs',
    color: 'orange',
    icon: IconHammer,
    writePermission: PERMISSIONS.REPAIRS_WRITE,
    newLabel: 'New repair',
    newHint: 'Phone or device brought in for fixing',
    stages: stageNames(JOB_STATUS_LABELS satisfies Record<JobStatus, string>, [
      'received',
      'diagnosing',
      'in_repair',
      'ready',
      'delivered',
      'cancelled',
    ]),
  },
  print: {
    wire: 'print_job',
    keyPrefix: 'prn_',
    label: 'Print job',
    plural: 'Print jobs',
    color: 'teal',
    icon: IconPrinter,
    writePermission: PERMISSIONS.PRINT_JOBS_WRITE,
    newLabel: 'New print job',
    newHint: 'Mugs, T-shirts, banners and more',
    stages: stageNames(PRINT_JOB_STATUS_LABELS satisfies Record<PrintJobStatus, string>, [
      'received',
      'in_repair',
      'ready',
      'delivered',
      'cancelled',
    ]),
  },
};

export const JOB_KIND_LIST: readonly JobKind[] = ['repair', 'print'];

/** The kind a job key belongs to. A key of no known kind is a bug, not a case to guess at. */
export const jobKindOfKey = (key: string): JobKind => {
  const kind = JOB_KIND_LIST.find((candidate) => key.startsWith(JOB_KINDS[candidate].keyPrefix));
  if (kind === undefined) {
    throw new Error(`"${key}" is not the key of a job`);
  }
  return kind;
};

/** Whether `key` is the key of some kind of job. */
export const isJobKey = (key: string): boolean =>
  JOB_KIND_LIST.some((kind) => key.startsWith(JOB_KINDS[kind].keyPrefix));

export const wireKind = (kind: JobKind): JobKindSpec['wire'] => JOB_KINDS[kind].wire;
