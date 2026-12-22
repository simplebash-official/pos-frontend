import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import {
  forfeitAdvance,
  getAdvance,
  getHeldSummary,
  listAdvances,
  receiveAdvance,
  refundAdvance,
  reverseAdvance,
} from '../api/advancesApi';
import type {
  AdvanceListFilters,
  ForfeitAdvanceInput,
  ReceiveAdvanceInput,
  RefundAdvanceInput,
  ReverseAdvanceInput,
} from '../types';

/** Everything an advance can change: the advance lists, the drawer and the money screens. */
export const refreshAfterChange = (queryClient: QueryClient) => {
  const roots = [
    queryKeys.advances.all,
    queryKeys.customers.all,
    queryKeys.repairs.all,
    queryKeys.printJobs.all,
    queryKeys.jobs.all,
    queryKeys.billing.sessions.all,
    queryKeys.accounts.all,
    queryKeys.income.all,
    queryKeys.moneyReports.all,
  ];
  return Promise.all(roots.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
};

export const useAdvanceList = (filters: AdvanceListFilters, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.advances.list({ ...filters }),
    queryFn: () => listAdvances(filters),
    enabled,
  });

/** What one customer still has held, newest first; waits until a customer is known. */
export const useCustomerAdvances = (customerKey: string | null) =>
  useQuery({
    queryKey: queryKeys.advances.forCustomer(customerKey),
    queryFn: () => listAdvances({ customerKey: customerKey as string, page: 1, limit: 100 }),
    enabled: customerKey !== null,
  });

/** The advances taken for one job, newest first; waits until a job is known. */
export const useJobAdvances = (jobKey: string | null) =>
  useQuery({
    queryKey: queryKeys.advances.forJob(jobKey),
    queryFn: () => listAdvances({ jobKey: jobKey as string, page: 1, limit: 100 }),
    enabled: jobKey !== null,
  });

export const useAdvanceDetail = (key: string | null) =>
  useQuery({
    queryKey: queryKeys.advances.detail(key),
    queryFn: () => getAdvance(key as string),
    enabled: key !== null,
  });

/** Each of these advances, for screens that only know their keys (a bill's payment rows). */
export const useAdvancesByKey = (keys: readonly string[]) =>
  useQueries({
    queries: keys.map((key) => ({
      queryKey: queryKeys.advances.detail(key),
      queryFn: () => getAdvance(key),
    })),
  });

export const useHeldAdvanceSummary = (enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.advances.heldSummary(),
    queryFn: getHeldSummary,
    enabled,
  });

export const useReceiveAdvance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReceiveAdvanceInput) => receiveAdvance(input),
    onSuccess: () => refreshAfterChange(queryClient),
  });
};

export const useRefundAdvance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: RefundAdvanceInput }) =>
      refundAdvance(key, input),
    onSuccess: () => refreshAfterChange(queryClient),
  });
};

export const useForfeitAdvance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: ForfeitAdvanceInput }) =>
      forfeitAdvance(key, input),
    onSuccess: () => refreshAfterChange(queryClient),
  });
};

export const useReverseAdvance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: ReverseAdvanceInput }) =>
      reverseAdvance(key, input),
    onSuccess: () => refreshAfterChange(queryClient),
  });
};
