import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { useModuleStats } from '@/shared/hooks/useModuleStats';
import {
  addExpensePayment,
  createExpense,
  deleteExpense,
  deleteExpensePayment,
  fetchExpenseStats,
  getExpense,
  listExpenses,
  updateExpense,
  updateExpensePayment,
} from '../api/expensesApi';
import type {
  CreateExpenseInput,
  CreateExpensePaymentInput,
  ExpenseListQuery,
  RemoveInput,
  UpdateExpenseInput,
  UpdateExpensePaymentInput,
} from '../types';

export const useExpenses = (query: ExpenseListQuery) =>
  useQuery({
    queryKey: queryKeys.expenses.list(query as Record<string, unknown>),
    queryFn: () => listExpenses(query),
  });

/** The Expenses page's headline figures, from the server, with the last answer kept for offline. */
export const useExpenseStats = () =>
  useModuleStats('expenses', queryKeys.expenses.stats(), fetchExpenseStats);

/** One ledger expense with its payments; waits until a key is given. */
export const useExpenseDetail = (key: string | null) =>
  useQuery({
    queryKey: queryKeys.expenses.detail(key),
    queryFn: () => getExpense(key as string),
    enabled: key !== null,
  });

export const useCreateExpense = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExpenseInput) => createExpense(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      // A supplier payment can pay supplier bills.
      void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.moneyReports.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.balances.all });
    },
    // A saved name joins the payee list, and a refusal can mean the month was paid elsewhere.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
    },
  });
};

export const useAddExpensePayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: CreateExpensePaymentInput }) =>
      addExpensePayment(key, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.moneyReports.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.balances.all });
    },
  });
};

/** Everything an expense or a payment feeds: lists, accounts, reports, balances and supplier bills. */
const useRefreshAfterChange = () => {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.moneyReports.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.balances.all });
  };
};

export const useUpdateExpense = () => {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: ({
      key,
      version,
      input,
    }: {
      key: string;
      version: number;
      input: UpdateExpenseInput;
    }) => updateExpense(key, version, input),
    onSuccess: refresh,
  });
};

export const useDeleteExpense = () => {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: ({ key, version, input }: { key: string; version: number; input: RemoveInput }) =>
      deleteExpense(key, version, input),
    onSuccess: refresh,
  });
};

export const useUpdateExpensePayment = () => {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: ({
      key,
      paymentKey,
      version,
      input,
    }: {
      key: string;
      paymentKey: string;
      version: number;
      input: UpdateExpensePaymentInput;
    }) => updateExpensePayment(key, paymentKey, version, input),
    onSuccess: refresh,
  });
};

export const useDeleteExpensePayment = () => {
  const refresh = useRefreshAfterChange();
  return useMutation({
    mutationFn: ({
      key,
      paymentKey,
      version,
      input,
    }: {
      key: string;
      paymentKey: string;
      version: number;
      input: RemoveInput;
    }) => deleteExpensePayment(key, paymentKey, version, input),
    onSuccess: refresh,
  });
};
