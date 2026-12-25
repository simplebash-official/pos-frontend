import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { usePagedList } from '@/shared/hooks/usePagedList';
import {
  fetchLedgerActivity,
  fetchLedgerBills,
  fetchLedgerItems,
  fetchLedgerPayments,
  fetchLedgerSummary,
} from '../api/customerLedgerApi';
import { fetchCustomerById } from '../api/customersApi';
import type { LedgerBillView } from '../types';

/** One customer, read fresh. Pass `null` to wait. */
export const useCustomer = (customerKey: string | null) =>
  useQuery({
    queryKey: queryKeys.customers.detail(customerKey === null ? '' : customerKey),
    queryFn: () => fetchCustomerById(customerKey as string),
    enabled: customerKey !== null,
    staleTime: 0,
  });

/** What one customer owes at a glance. Pass `null` to wait. */
export const useLedgerSummary = (customerKey: string | null) =>
  useQuery({
    queryKey: queryKeys.customers.ledgerSummary(customerKey === null ? '' : customerKey),
    queryFn: () => fetchLedgerSummary(customerKey as string),
    enabled: customerKey !== null,
    staleTime: 0,
  });

export const useLedgerActivity = (customerKey: string) =>
  usePagedList(queryKeys.customers.ledgerList(customerKey, 'activity'), (page, limit) =>
    fetchLedgerActivity(customerKey, page, limit)
  );

export const useLedgerBills = (customerKey: string, view: LedgerBillView) =>
  usePagedList(queryKeys.customers.ledgerList(customerKey, view), (page, limit) =>
    fetchLedgerBills(customerKey, view, page, limit)
  );

export const useLedgerPayments = (customerKey: string) =>
  usePagedList(queryKeys.customers.ledgerList(customerKey, 'payments'), (page, limit) =>
    fetchLedgerPayments(customerKey, page, limit)
  );

export const useLedgerItems = (customerKey: string) =>
  usePagedList(queryKeys.customers.ledgerList(customerKey, 'items'), (page, limit) =>
    fetchLedgerItems(customerKey, page, limit)
  );
