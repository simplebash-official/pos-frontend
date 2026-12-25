import { invalidateInvoiceBalance } from './useInvoiceBalance';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import {
  closeInvoice,
  completeSale,
  fetchPaginatedInvoices,
  voidInvoice,
  type CompleteSaleInput,
  type CompleteSaleResult,
  type FetchInvoicesParams,
} from '../api/invoicesApi';

export interface VoidInvoicePayload {
  invoiceKey: string;
  reason: string;
}

export interface CloseInvoicePayload {
  invoiceKey: string;
}

/** One page of the shop's invoices, newest first; the server does the searching and filtering. */
export const useInvoicePage = (params: FetchInvoicesParams) =>
  useQuery({
    queryKey: queryKeys.billing.invoices({ ...params }),
    queryFn: () => fetchPaginatedInvoices(params),
    placeholderData: keepPreviousData,
  });

export const useSessionInvoices = (
  sessionKey?: string,
  page: number = 1,
  limit: number = 15,
  enabled: boolean = true
) => {
  return useQuery({
    queryKey: ['billing', 'invoices', 'session', sessionKey, { page, limit }],
    queryFn: () => fetchPaginatedInvoices({ sessionKey, page, limit }),
    enabled: Boolean(sessionKey) && enabled,
    staleTime: 30_000,
    placeholderData: (previousData) => previousData,
  });
};

const invalidateAfterSale = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: queryKeys.billing.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.customers.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.repairs.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.printJobs.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.quotations.all });
  // A sale issues warranties and voiding it cancels them.
  void queryClient.invalidateQueries({ queryKey: queryKeys.warranties.all });
  // Applying an advance uses it up and voiding the bill gives it back.
  void queryClient.invalidateQueries({ queryKey: queryKeys.advances.all });
  void invalidateInvoiceBalance(queryClient);
};

/**
 * Checkout. Resolves to `{ invoice, warnings }` — `warnings` covers a
 * partial side-effect failure in the backend's compound sale write (e.g. a
 * ticket that couldn't be marked delivered); the caller is responsible for
 * surfacing them since they arrive with the response now, not via a
 * deferred sync notification.
 */
export const useCompleteSale = () => {
  const queryClient = useQueryClient();
  return useMutation<CompleteSaleResult, unknown, CompleteSaleInput>({
    mutationFn: (input) => completeSale(input),
    onSuccess: () => invalidateAfterSale(queryClient),
  });
};

/** Reverses an invoice's stock/payment effects — admin-gated in the UI, mandatory reason. */
export const useVoidInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ invoiceKey, reason }: VoidInvoicePayload) => voidInvoice(invoiceKey, reason),
    onSuccess: () => invalidateAfterSale(queryClient),
  });
};

/** Manual terminal action — only valid from Paid with zero open credit notes. */
export const useCloseInvoice = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ invoiceKey }: CloseInvoicePayload) => closeInvoice(invoiceKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.all });
    },
  });
};
