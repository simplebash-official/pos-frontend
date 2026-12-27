import { refreshAfterChange } from '@/features/advances/hooks/useAdvances';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { createRepairJobRaw, deleteRepairsRaw, updateRepairJobRaw } from '../api/repairsApi';
import type { RepairJobInput, NewRepairJobInput } from '../types';

export interface UpdateRepairPayload {
  repairKey: string;
  /** The version of the job the change was made on. */
  version: number;
  input: Partial<RepairJobInput>;
}
export interface DeleteRepairsPayload {
  repairKeys: string[];
}

export const useCreateRepairJob = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewRepairJobInput) => createRepairJobRaw(input),
    onSuccess: ({ advance }) => {
      // An advance also moves the drawer and the money screens.
      if (advance !== null) void refreshAfterChange(queryClient);
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    },
  });
};

export const useUpdateRepairJob = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ repairKey, version, input }: UpdateRepairPayload) =>
      updateRepairJobRaw(repairKey, version, input),
    // Shown at once, so a second change right after this one names the new version.
    onSuccess: (job) => queryClient.setQueryData(queryKeys.jobs.detail(job.id), job),
    // After a refusal too: the job on screen is then older than the saved one.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
      // Handing back a warranty rework takes its parts out of stock.
      void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
      // Handing a job back issues its work warranties, and a rework's parts are this month's
      // warranty cost on the warranty desk.
      void queryClient.invalidateQueries({ queryKey: queryKeys.warranties.all });
    },
  });
};

export const useDeleteRepairs = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ repairKeys }: DeleteRepairsPayload) => deleteRepairsRaw(repairKeys),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.repairs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    },
  });
};
