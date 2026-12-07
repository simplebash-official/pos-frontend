import { useDeletePrintJobs } from '@/features/print-jobs/hooks/usePrintJobs';
import { useDeleteRepairs } from '@/features/repairs/hooks/useRepairs';
import { jobKindOfKey } from '../lib/jobKinds';

/** Deletes jobs of any kind: each kind's keys go to that kind's own delete. */
export const useDeleteJobs = () => {
  const deleteRepairs = useDeleteRepairs();
  const deletePrintJobs = useDeletePrintJobs();

  const deleteJobs = async (keys: readonly string[]): Promise<void> => {
    const repairKeys = keys.filter((key) => jobKindOfKey(key) === 'repair');
    const printJobKeys = keys.filter((key) => jobKindOfKey(key) === 'print');
    await Promise.all([
      repairKeys.length > 0 ? deleteRepairs.mutateAsync({ repairKeys }) : undefined,
      printJobKeys.length > 0 ? deletePrintJobs.mutateAsync({ printJobKeys }) : undefined,
    ]);
  };

  return { deleteJobs, isPending: deleteRepairs.isPending || deletePrintJobs.isPending };
};
