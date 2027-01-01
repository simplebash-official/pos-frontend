import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { deletePrintJobRaw } from '@/features/print-jobs/api/printJobsApi';
import type { PrintJob } from '@/features/print-jobs/types';
import { deleteRepairJobRaw } from '@/features/repairs/api/repairsApi';
import type { RepairJob } from '@/features/repairs/types';
import type { DeleteJobInput } from '@/shared/types/jobDeletion';
import type { Job } from '../types';

export interface DeleteJobPayload {
  job: Job;
  input: DeleteJobInput;
}

/** Everything that shows a job, its advances or the warranty claim it was opened from. */
const AFFECTED = [
  queryKeys.jobs.all,
  queryKeys.repairs.all,
  queryKeys.printJobs.all,
  queryKeys.advances.all,
  queryKeys.customers.all,
  queryKeys.warranties.all,
  queryKeys.warrantyClaims.all,
  queryKeys.reports.all,
];

/** Deletes one job, at the version the person was looking at. */
export const useDeleteJob = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ job: { kind, job }, input }: DeleteJobPayload): Promise<RepairJob | PrintJob> =>
      kind === 'repair'
        ? deleteRepairJobRaw(job.id, job.version, input)
        : deletePrintJobRaw(job.id, job.version, input),
    onSuccess: (deleted) => queryClient.setQueryData(queryKeys.jobs.detail(deleted.id), deleted),
    // After a refusal too: the job or the money on screen is then older than what is saved.
    onSettled: () => {
      for (const queryKey of AFFECTED) void queryClient.invalidateQueries({ queryKey });
    },
  });
};
