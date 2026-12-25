import { apiClient } from '@/api/client';
import type { ApiResponse } from '@/shared/types/common';
import type {
  LedgerActivity,
  LedgerBill,
  LedgerBillView,
  LedgerItem,
  LedgerPage,
  LedgerPayment,
  LedgerSummary,
} from '../types';

const path = (customerKey: string) => `/customers/${encodeURIComponent(customerKey)}/ledger`;

const getPage = async <T>(
  url: string,
  params: { page: number; limit: number; view?: LedgerBillView }
): Promise<LedgerPage<T>> => {
  const response = await apiClient.get<ApiResponse<LedgerPage<T>>>(url, { params });
  return response.data;
};

/** What the customer owes at a glance. */
export const fetchLedgerSummary = async (customerKey: string): Promise<LedgerSummary> => {
  const response = await apiClient.get<ApiResponse<LedgerSummary>>(path(customerKey));
  return response.data;
};

/** Bills, payments and returns, newest first, with what the customer owed after each. */
export const fetchLedgerActivity = (customerKey: string, page: number, limit: number) =>
  getPage<LedgerActivity>(`${path(customerKey)}/activity`, { page, limit });

export const fetchLedgerBills = (
  customerKey: string,
  view: LedgerBillView,
  page: number,
  limit: number
) => getPage<LedgerBill>(`${path(customerKey)}/bills`, { view, page, limit });

export const fetchLedgerPayments = (customerKey: string, page: number, limit: number) =>
  getPage<LedgerPayment>(`${path(customerKey)}/payments`, { page, limit });

/** What the customer bought and kept. */
export const fetchLedgerItems = (customerKey: string, page: number, limit: number) =>
  getPage<LedgerItem>(`${path(customerKey)}/items`, { page, limit });
