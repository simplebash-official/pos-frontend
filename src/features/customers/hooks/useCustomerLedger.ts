import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import type { SearchTerm } from '@/shared/lib/search';
import {
  fetchLedgerActivity,
  fetchLedgerBills,
  fetchLedgerItems,
  fetchLedgerPayments,
  fetchLedgerSummary,
} from '../api/customerLedgerApi';
import { fetchCustomerById } from '../api/customersApi';
import { ACTIVITY_FIELDS, BILL_FIELDS, ITEM_FIELDS, PAYMENT_FIELDS } from '../lib/historySearch';
import type { LedgerBillView } from '../types';
import { useHistoryList } from './useHistoryList';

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

export const useLedgerActivity = (customerKey: string, terms: readonly SearchTerm[]) =>
  useHistoryList(
    queryKeys.customers.ledgerList(customerKey, 'activity'),
    (page, limit) => fetchLedgerActivity(customerKey, page, limit),
    ACTIVITY_FIELDS,
    terms
  );

export const useLedgerBills = (
  customerKey: string,
  view: LedgerBillView,
  terms: readonly SearchTerm[]
) =>
  useHistoryList(
    queryKeys.customers.ledgerList(customerKey, view),
    (page, limit) => fetchLedgerBills(customerKey, view, page, limit),
    BILL_FIELDS,
    terms
  );

export const useLedgerPayments = (customerKey: string, terms: readonly SearchTerm[]) =>
  useHistoryList(
    queryKeys.customers.ledgerList(customerKey, 'payments'),
    (page, limit) => fetchLedgerPayments(customerKey, page, limit),
    PAYMENT_FIELDS,
    terms
  );

export const useLedgerItems = (customerKey: string, terms: readonly SearchTerm[]) =>
  useHistoryList(
    queryKeys.customers.ledgerList(customerKey, 'items'),
    (page, limit) => fetchLedgerItems(customerKey, page, limit),
    ITEM_FIELDS,
    terms
  );
