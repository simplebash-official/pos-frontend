import { JOB_STATUS_LABELS, PRINT_JOB_STATUS_LABELS } from '@/constants/jobs';
import { printJobTypeName } from '@/features/print-jobs/lib/jobTypeLabels';
import { t } from '@/shared/i18n/t';
import type { Job, JobStage } from '../types';

/** What a job is, in two lines for a list row or a card. */
export interface JobSummary {
  title: string;
  /** The issue of a repair, or the quantity of a print job. */
  detail: string;
  /** A print job's staff note; never shown to the customer. */
  note: string | undefined;
}

export const jobSummary = ({ kind, job }: Job): JobSummary =>
  kind === 'repair'
    ? { title: job.deviceModel, detail: job.issueDescription, note: undefined }
    : {
        title: printJobTypeName(job.jobType),
        detail: `${job.quantity} ${t('units')}`,
        note: job.note,
      };

/** The job's status in this kind's own words ("In Production" for a print job). */
export const jobStatusLabel = ({ kind, job }: Job): string =>
  kind === 'repair' ? t(JOB_STATUS_LABELS[job.status]) : t(PRINT_JOB_STATUS_LABELS[job.status]);

/** The job's price, or the short reason it has none to show. */
export type JobAmount = { cents: number } | { note: string };

export const jobAmount = ({ kind, job }: Job): JobAmount => {
  if (job.kind.kind === 'warranty_rework') return { note: t('Free (warranty)') };
  if (job.items.length > 0) return { cents: job.priceCents };
  return { note: kind === 'repair' ? t('Pending diagnosis') : t('Not priced yet') };
};

/** The ticket number of the job this one reworks under warranty, if it is a rework. */
export const reworkOf = ({ job }: Job): string | undefined =>
  job.kind.kind === 'warranty_rework' ? job.kind.originalTicketNumber : undefined;

/** The stages the "more stages" list offers, named for the kind being shown. */
export const moreStageOptions = (
  kind: 'repair' | 'print' | null,
  mayDelete: boolean
): { value: JobStage; label: string }[] => {
  const repair = kind !== 'print';
  const inProgress =
    kind === null
      ? t('In Repair / In Production')
      : kind === 'repair'
        ? t(JOB_STATUS_LABELS['in_repair'])
        : t(PRINT_JOB_STATUS_LABELS['in_repair']);
  return [
    { value: 'received', label: t('Received') },
    ...(repair ? [{ value: 'diagnosing' as const, label: t('Diagnosing') }] : []),
    { value: 'in_repair', label: inProgress },
    { value: 'cancelled', label: t('Cancelled') },
    ...(mayDelete ? [{ value: 'deleted' as const, label: t('Deleted') }] : []),
  ];
};
