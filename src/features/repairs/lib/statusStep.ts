import { JOB_STATUS, type JobStatus } from '@/constants';
import { t } from '@/shared/i18n/t';
import type { RepairJob } from '../types';

/**
 * Why `job` cannot take the step to `next` yet, or `null` when it can: a job with no work has no
 * price, so it cannot be ready or handed back. A warranty rework is free, so the rule does not
 * apply to it. Whether a job may be handed back at all is `canHandBack`.
 */
export const repairStepBlock = (
  job: Pick<RepairJob, 'kind' | 'items'>,
  next: JobStatus
): string | null => {
  if (job.kind.kind === 'warranty_rework') return null;
  const needsPrice = next === JOB_STATUS.READY || next === JOB_STATUS.DELIVERED;
  if (needsPrice && job.items.length === 0) {
    return t('Add the work and its price first. Press Edit.');
  }
  return null;
};
