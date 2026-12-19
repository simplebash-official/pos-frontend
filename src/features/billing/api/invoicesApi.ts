import type { ProductWarranty } from '@/features/warranties/types';
import { apiClient } from '@/api/client';
import { ApiResponse } from '@/shared/types/common';
import type {
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  Handover,
  LineSourceType,
  SplitPaymentDetail,
} from '../types';
import type { BillJobRow } from '@/shared/types/billJobRow';

// Request shape for `POST /billing/sales` — mirrors the backend's
// `domain::billing::CreateSaleRequest`. `cashierId` is deliberately absent:
// the completing cashier is always derived server-side from the bearer
// token, never client-supplied (see that struct's doc comment).
// Only ad-hoc lines (no `productKey`/`sourceTicketKey`) need `name`/`sku`/
// `unitPriceCents`/`totalCents`/`sourceTicketNumber`/`assignedEmployeeName` —
// when a key is present the server resolves those from the product/ticket
// record and ignores anything sent for them.
export interface CompleteSaleItemInput {
  productKey?: string;
  /**
   * The price tier a product line is sold at — required with `productKey`.
   * The server draws the units from that price's deliveries, oldest first.
   */
  sellingPriceCents?: number;
  sourceTicketKey?: string;
  quantity: number;
  discountCents: number;
  sourceType: LineSourceType;
  name?: string;
  sku?: string;
  unitPriceCents?: number;
  totalCents?: number;
  sourceTicketNumber?: string;
  assignedEmployeeName?: string;
  /** Which specific in-stock units are being sold, for a serial-tracked product. */
  serialNumbers?: string[];
  /** A different warranty for this product line (needs `warranties:adjust_at_sale`). */
  warrantyOverride?: ProductWarranty;
  /** Required on a repair or print line that names its ticket, refused on any other line. */
  handover?: Handover;
  /**
   * The job's own customer, sent when someone else is billed and the cashier confirmed it;
   * refused otherwise.
   */
  confirmedJobCustomerKey?: string;
  /** Required on a one-time charge, refused on any other line. */
  unitCostCents?: number;
  /** Required on a charge whose cost is above 0. */
  costPayment?: CompleteSaleCostPayment;
}
export type CompleteSaleCostPayment =
  | { paidFrom: 'drawer'; terminalId: string }
  | { paidFrom: 'unpaid'; dueDate?: string }
  | { paidFrom: 'cash' | 'bank' | 'card' | 'online' | 'already_paid' };

export interface CompleteSaleSplitPaymentInput {
  method: string;
  amountCents: number;
  cardLast4?: string;
  reference?: string;
}

export interface CompleteSalePricingAdjustments {
  discountType: 'percentage' | 'fixed';
  discountValue: number;
}

export interface CompleteSalePaymentInput {
  paymentMethod: string;
  /** Advances this bill takes; an empty list when none. */
  advances: { advanceKey: string; amountCents: number }[];
  isCredit?: boolean;
  amountReceivedCents?: number;
  /** Credit sale only: how an up-front partial payment was taken ('cash' | 'card'). */
  depositMethod?: string;
  splitPayments?: CompleteSaleSplitPaymentInput[];
  cardLast4?: string;
  cardRef?: string;
  onlineRef?: string;
  onlineNote?: string;
  dueDate?: string;
}

export interface CompleteSaleInput {
  sessionKey?: string;
  staff: { cashierName: string };
  customer?: {
    customerKey?: string;
    customerName?: string;
    customerPhone?: string;
    customerAddress?: string;
  };
  items: CompleteSaleItemInput[];
  pricingAdjustments?: CompleteSalePricingAdjustments;
  payment: CompleteSalePaymentInput;
  quotationKey?: string;
  /** A manager's approval for charge costs that take cash out of the drawer. */
  costApproval?: { managerPin: string; overrideReason?: string };
  notes?: string;
  // The frontend's current `ShopProfile` object, embedded verbatim by the
  // backend as a frozen snapshot on the invoice — see CLAUDE.md's D2 note.
  // Untyped here on purpose: this module doesn't need to know the shape,
  // only pass it through.
  shopProfileSnapshot: unknown;
  warrantyTermsSnapshot?: string;
  documentSelection?: string;
}

interface BackendInvoiceItem {
  productKey?: string;
  name: string;
  sku?: string;
  unitPriceCents: number;
  quantity: number;
  discountCents: number;
  totalCents: number;
  sourceType: string;
  sourceTicketKey?: string;
  sourceTicketNumber?: string;
  assignedEmployeeName?: string;
  returnedQuantity?: number;
  serialNumbers?: string[];
  unitCostCents?: number;
  jobItems?: BillJobRow[];
}

interface BackendSplitPayment {
  method: string;
  amountCents: number;
  cardLast4?: string;
  reference?: string;
}

export interface BackendInvoice {
  id: string;
  key: string;
  invoiceNumber: string;
  customerKey?: string;
  customerNameSnapshot?: string;
  customerPhoneSnapshot?: string;
  customerAddressSnapshot?: string;
  cashierId: string;
  cashierNameSnapshot: string;
  items: BackendInvoiceItem[];
  subtotalCents: number;
  discountCents: number;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  totalCents: number;
  paymentMethod: string;
  advanceCents: number;
  splitPayments?: BackendSplitPayment[];
  isCredit: boolean;
  amountReceivedCents?: number;
  changeDueCents?: number;
  dueDate?: string;
  cardLast4?: string;
  cardRef?: string;
  onlineRef?: string;
  onlineNote?: string;
  status: InvoiceStatus;
  isOverdue: boolean;
  // The backend only ever sends `creditNoteCount` — there is no
  // `hasCreditNotes` field on the wire. It's a convenience flag computed
  // client-side in `toInvoice` (`creditNoteCount > 0`), never read directly
  // off this response type.
  creditNoteCount: number;
  refundedCents: number;
  voidedAt?: string;
  voidedBy?: string;
  voidedReason?: string;
  closedAt?: string;
  closedBy?: string;
  sessionKey?: string;
  notes?: string;
  warrantyTermsSnapshot?: string;
  documentSelection?: string;
  createdAt: string;
}

export interface BackendPaymentRecord {
  id: string;
  key: string;
  invoiceKey: string;
  amountCents: number;
  paymentMethod: string;
  notes?: string;
  recordedByUserId: string;
  recordedByNameSnapshot: string;
  recordedAt: string;
}

interface CompleteSaleResponseData {
  invoice: BackendInvoice;
  payments: BackendPaymentRecord[];
  warnings: string[];
}

interface InvoiceListResponseData {
  invoices: BackendInvoice[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const toInvoiceItem = (item: BackendInvoiceItem, index: number): InvoiceItem => ({
  // Indexed: a product sold at two prices is on two lines with the same key.
  id: `${item.sourceTicketKey || item.productKey || 'line'}-${index}`,
  productId: item.sourceTicketKey || item.productKey || '',
  name: item.name,
  sku: item.sku,
  unitPriceCents: item.unitPriceCents,
  quantity: item.quantity,
  discountCents: item.discountCents,
  totalCents: item.totalCents,
  sourceType: item.sourceType as InvoiceItem['sourceType'],
  sourceTicketNumber: item.sourceTicketNumber,
  assignedEmployeeName: item.assignedEmployeeName,
  returnedQuantity: item.returnedQuantity ?? 0,
  serialNumbers: item.serialNumbers,
  unitCostCents: item.unitCostCents,
  jobItems: item.jobItems,
});

export const toSplitPayment = (sp: BackendSplitPayment, index: number): SplitPaymentDetail => ({
  id: `split-${index}`,
  method: sp.method as SplitPaymentDetail['method'],
  amountCents: sp.amountCents,
  cardLast4: sp.cardLast4,
  reference: sp.reference,
});

export const toInvoice = (inv: BackendInvoice): Invoice => ({
  id: inv.key,
  invoiceNumber: inv.invoiceNumber,
  customerId: inv.customerKey,
  customerName: inv.customerNameSnapshot,
  customerPhone: inv.customerPhoneSnapshot,
  customerAddress: inv.customerAddressSnapshot,
  cashierId: inv.cashierId,
  cashierName: inv.cashierNameSnapshot,
  subtotalCents: inv.subtotalCents,
  discountCents: inv.discountCents,
  discountType: inv.discountType,
  discountValue: inv.discountValue,
  totalCents: inv.totalCents,
  paymentMethod: inv.paymentMethod as Invoice['paymentMethod'],
  advanceCents: inv.advanceCents,
  splitPayments: inv.splitPayments?.map(toSplitPayment),
  isCredit: inv.isCredit,
  amountReceivedCents: inv.amountReceivedCents,
  changeDueCents: inv.changeDueCents,
  dueDate: inv.dueDate,
  cardLast4: inv.cardLast4,
  cardRef: inv.cardRef,
  onlineRef: inv.onlineRef,
  onlineNote: inv.onlineNote,
  status: inv.status,
  isOverdue: inv.isOverdue,
  creditNoteCount: inv.creditNoteCount,
  hasCreditNotes: inv.creditNoteCount > 0,
  refundedCents: inv.refundedCents,
  voidedAt: inv.voidedAt,
  voidedBy: inv.voidedBy,
  voidedReason: inv.voidedReason,
  closedAt: inv.closedAt,
  closedBy: inv.closedBy,
  sessionKey: inv.sessionKey,
  createdAt: inv.createdAt,
  items: inv.items.map(toInvoiceItem),
  notes: inv.notes,
  warrantyTermsSnapshot: inv.warrantyTermsSnapshot,
  documentSelection: inv.documentSelection as Invoice['documentSelection'],
});

export interface CompleteSaleResult {
  invoice: Invoice;
  warnings: string[];
}

export const completeSale = async (input: CompleteSaleInput): Promise<CompleteSaleResult> => {
  const response = await apiClient.post<ApiResponse<CompleteSaleResponseData>>(
    '/billing/sales',
    input
  );
  return {
    invoice: toInvoice(response.data.invoice),
    warnings: response.data.warnings,
  };
};

export interface FetchInvoicesParams {
  /** Free-text match against invoice number / customer name / customer phone. */
  search?: string;
  /**
   * `InvoiceStatus` value, or the synthetic `"overdue"` value (Pending/
   * PartiallyPaid past `dueDate`, computed server-side — see
   * `InvoiceListQuery.status` in the backend).
   */
  status?: InvoiceStatus | 'overdue';
  /** Exact match: "cash" | "card" | "online" | "split". */
  paymentMethod?: string;
  /** Only `"today"` is meaningful; omit for all time. */
  datePreset?: 'today';
  /** Exact match on the customer's server-issued key — scopes to one customer's invoices. */
  customerKey?: string;
  /** Exact match on the key of the repair or print-job ticket a line was billed from. */
  ticketKey?: string;
  /** Filter by register shift session key. */
  sessionKey?: string;
  /** 1-based page number. */
  page?: number;
  /** Maximum number of records per page. */
  limit?: number;
}

export interface PaginatedInvoicesResult {
  invoices: Invoice[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const fetchPaginatedInvoices = async (
  params?: FetchInvoicesParams
): Promise<PaginatedInvoicesResult> => {
  const response = await apiClient.get<ApiResponse<InvoiceListResponseData>>('/billing/invoices', {
    params: {
      page: params?.page ?? 1,
      limit: params?.limit ?? 15,
      sessionKey: params?.sessionKey,
      search: params?.search,
      status: params?.status,
      paymentMethod: params?.paymentMethod,
      datePreset: params?.datePreset,
      customerKey: params?.customerKey,
    },
  });
  return {
    invoices: response.data.invoices.map(toInvoice),
    total: response.data.total,
    page: response.data.page,
    limit: response.data.limit,
    totalPages: response.data.totalPages,
  };
};

// One page (backend's 200 max), used for a filtered/searched request —
// called by `useBackendFilteredList` (`InvoicesList.tsx`) with `search`/
// `status`/`paymentMethod`/`datePreset`/`customerKey`, where the top-200
// matches are what's wanted, not every invoice. See `fetchAllInvoices`
// below for the unfiltered default view.
export const fetchInvoices = async (params?: FetchInvoicesParams): Promise<Invoice[]> => {
  const response = await apiClient.get<ApiResponse<InvoiceListResponseData>>('/billing/invoices', {
    params: {
      limit: 200,
      search: params?.search,
      status: params?.status,
      paymentMethod: params?.paymentMethod,
      datePreset: params?.datePreset,
      customerKey: params?.customerKey,
      ticketKey: params?.ticketKey,
    },
  });
  return response.data.invoices.map(toInvoice);
};

/**
 * Every invoice, looping past the backend's 200-per-page cap — for the
 * unfiltered `InvoicesList` default view, which (unlike a search) must not
 * silently truncate a shop's history once it grows past one page.
 */
export const fetchAllInvoices = async (): Promise<Invoice[]> => {
  const fetchPage = async (page: number) => {
    const response = await apiClient.get<ApiResponse<InvoiceListResponseData>>(
      '/billing/invoices',
      { params: { page, limit: 200 } }
    );
    return response.data;
  };

  const firstPage = await fetchPage(1);
  const invoices = [...firstPage.invoices];
  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const next = await fetchPage(page);
    invoices.push(...next.invoices);
  }
  return invoices.map(toInvoice);
};

export const fetchInvoiceById = async (idOrKey: string): Promise<Invoice> => {
  const response = await apiClient.get<ApiResponse<BackendInvoice>>(`/billing/invoices/${idOrKey}`);
  return toInvoice(response.data);
};

// Admin-gated on the backend (`billing::routes::void_invoice`). Reverses an
// invoice's stock/payment effects after the fact — the only "call this off"
// action this codebase has, since a sale is one atomic write with no
// pre-payment draft state to cancel without impact (see invoiceStatus.ts).
// `reason` is mandatory server-side.
export const voidInvoice = async (idOrKey: string, reason: string): Promise<Invoice> => {
  const response = await apiClient.post<ApiResponse<BackendInvoice>>(
    `/billing/invoices/${idOrKey}/void`,
    { reason }
  );
  return toInvoice(response.data);
};

// Admin-gated on the backend (`billing::routes::close_invoice`). Manual
// terminal action — only valid from Paid with zero open credit notes.
export const closeInvoice = async (idOrKey: string): Promise<Invoice> => {
  const response = await apiClient.post<ApiResponse<BackendInvoice>>(
    `/billing/invoices/${idOrKey}/close`,
    {}
  );
  return toInvoice(response.data);
};
