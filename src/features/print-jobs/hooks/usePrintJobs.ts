import { refreshAfterChange } from '@/features/advances/hooks/useAdvances';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { createPrintJobRaw, deletePrintJobsRaw, updatePrintJobRaw } from '../api/printJobsApi';
import type { PrintJobInput, NewPrintJobInput } from '../types';

export interface UpdatePrintJobPayload {
  printJobKey: string;
  input: Partial<PrintJobInput>;
}
export interface DeletePrintJobsPayload {
  printJobKeys: string[];
}

export const useCreatePrintJob = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewPrintJobInput) => createPrintJobRaw(input),
    onSuccess: ({ advance }) => {
      // An advance also moves the drawer and the money screens.
      if (advance !== null) void refreshAfterChange(queryClient);
      void queryClient.invalidateQueries({ queryKey: queryKeys.printJobs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    },
  });
};

export const useUpdatePrintJob = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ printJobKey, input }: UpdatePrintJobPayload) =>
      updatePrintJobRaw(printJobKey, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.printJobs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    },
  });
};

export const useDeletePrintJobs = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ printJobKeys }: DeletePrintJobsPayload) => deletePrintJobsRaw(printJobKeys),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.printJobs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
    },
  });
};
