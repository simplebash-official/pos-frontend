import { PRINT_JOB_STATUS, type PrintJobStatus } from '@/constants';
import { t } from '@/shared/i18n/t';
import type { PrintJob } from '../types';

/**
 * Why `job` cannot take the step to `next` yet, or `null` when it can: a job with no items has no
 * price, so it cannot be ready or handed back. A warranty rework is free, so the rule does not
 * apply to it. Whether a job may be handed back at all is `canHandBack`.
 */
export const printStepBlock = (
  job: Pick<PrintJob, 'kind' | 'items'>,
  next: PrintJobStatus
): string | null => {
  if (job.kind.kind === 'warranty_rework') return null;
  const needsPrice = next === PRINT_JOB_STATUS.READY || next === PRINT_JOB_STATUS.DELIVERED;
  if (needsPrice && job.items.length === 0) {
    return t('Add the items and their price first. Press Edit.');
  }
  return null;
};
