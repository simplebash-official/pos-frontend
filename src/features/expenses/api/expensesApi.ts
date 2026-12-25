import { apiClient } from '@/api/client';
import { postOnce } from '@/api/confirmedWrite';
import { HEADER_IF_MATCH } from '@/offline/constants';
import type { ApiResponse } from '@/shared/types/common';
import type {
  CreateExpenseInput,
  CreateExpensePaymentInput,
  ExpenseDetail,
  ExpenseListQuery,
  ExpenseListResponse,
  ExpenseStats,
  RemoveInput,
  RemovedExpense,
  UpdateExpenseInput,
  UpdateExpensePaymentInput,
} from '../types';

export const listExpenses = async (query: ExpenseListQuery): Promise<ExpenseListResponse> => {
  const response = await apiClient.get<ApiResponse<ExpenseListResponse>>('/expenses', {
    params: query as Record<string, string | number | undefined>,
  });
  return response.data;
};

export const fetchExpenseStats = async (): Promise<ExpenseStats> => {
  const response = await apiClient.get<ApiResponse<ExpenseStats>>('/expenses/stats');
  return response.data;
};

export const getExpense = async (key: string): Promise<ExpenseDetail> => {
  const response = await apiClient.get<ApiResponse<ExpenseDetail>>(
    `/expenses/${encodeURIComponent(key)}`
  );
  return response.data;
};

export const createExpense = async (input: CreateExpenseInput): Promise<ExpenseDetail> => {
  // Only the Pay Supplier window says which bills the money pays.
  const kind = input.settlements === undefined ? 'expense' : 'supplier_payment';
  const response = await postOnce<ApiResponse<ExpenseDetail>>(kind, '/expenses', input);
  return response.data;
};

export const addExpensePayment = async (
  key: string,
  input: CreateExpensePaymentInput
): Promise<ExpenseDetail> => {
  const response = await postOnce<ApiResponse<ExpenseDetail>>(
    'expense_payment',
    `/expenses/${encodeURIComponent(key)}/payments`,
    input
  );
  return response.data;
};

const ifMatch = (version: number) => ({ headers: { [HEADER_IF_MATCH]: String(version) } });

const paymentPath = (key: string, paymentKey: string) =>
  `/expenses/${encodeURIComponent(key)}/payments/${encodeURIComponent(paymentKey)}`;

export const updateExpense = async (
  key: string,
  version: number,
  input: UpdateExpenseInput
): Promise<ExpenseDetail> => {
  const response = await apiClient.put<ApiResponse<ExpenseDetail>>(
    `/expenses/${encodeURIComponent(key)}`,
    input,
    ifMatch(version)
  );
  return response.data;
};

export const deleteExpense = async (
  key: string,
  version: number,
  input: RemoveInput
): Promise<RemovedExpense> => {
  const response = await apiClient.post<ApiResponse<RemovedExpense>>(
    `/expenses/${encodeURIComponent(key)}/delete`,
    input,
    ifMatch(version)
  );
  return response.data;
};

export const updateExpensePayment = async (
  key: string,
  paymentKey: string,
  version: number,
  input: UpdateExpensePaymentInput
): Promise<ExpenseDetail> => {
  const response = await apiClient.put<ApiResponse<ExpenseDetail>>(
    paymentPath(key, paymentKey),
    input,
    ifMatch(version)
  );
  return response.data;
};

export const deleteExpensePayment = async (
  key: string,
  paymentKey: string,
  version: number,
  input: RemoveInput
): Promise<ExpenseDetail> => {
  const response = await apiClient.post<ApiResponse<ExpenseDetail>>(
    `${paymentPath(key, paymentKey)}/delete`,
    input,
    ifMatch(version)
  );
  return response.data;
};
