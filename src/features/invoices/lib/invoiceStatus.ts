import type {
  CreditNoteItemCondition,
  CreditNoteItemDisposition,
  CreditNoteStatus,
  Invoice,
} from '@/features/billing/types';
import { ACCENT } from '@/styles/colors';

export interface InvoiceStatusMeta {
  color: string;
  label: string;
}

const STATUS_META: Record<Invoice['status'], InvoiceStatusMeta> = {
  pending: { color: 'warn', label: 'Awaiting Payment' },
  partially_paid: { color: 'warn', label: 'Partly Paid' },
  paid: { color: 'ok', label: 'Paid' },
  voided: { color: 'idle', label: 'Voided' },
  closed: { color: ACCENT.closed, label: 'Closed' },
};

/**
 * Single source of truth for the primary status badge shown on both the
 * Invoices table and the invoice detail drawer. The backend
 * now returns the authoritative `status` (including `partially_paid`), so
 * this is a direct lookup — no client-side re-derivation from payment totals.
 */
export function getInvoiceStatusMeta(invoice: Pick<Invoice, 'status'>): InvoiceStatusMeta {
  return STATUS_META[invoice.status];
}

/**
 * A second, stacked badge shown alongside the primary status badge —
 * `isOverdue` is server-computed (Pending/PartiallyPaid past `dueDate`) and
 * never itself a stored `status` value, so it's surfaced independently
 * rather than folded into `getInvoiceStatusMeta`.
 */
export function getOverdueMeta(invoice: Pick<Invoice, 'isOverdue'>): InvoiceStatusMeta | null {
  return invoice.isOverdue ? { color: 'error', label: 'Overdue' } : null;
}

const CREDIT_NOTE_STATUS_META: Record<CreditNoteStatus, InvoiceStatusMeta> = {
  resolved: { color: 'ok', label: 'Completed' },
  awaiting_resolution: { color: 'warn', label: 'Needs Review' },
  voided: { color: 'idle', label: 'Voided' },
};

export function getCreditNoteStatusMeta(status: CreditNoteStatus): InvoiceStatusMeta {
  return CREDIT_NOTE_STATUS_META[status];
}

const ITEM_CONDITION_META: Record<CreditNoteItemCondition, InvoiceStatusMeta> = {
  resalable: { color: 'ok', label: 'Good — Resalable' },
  open_box_discount: { color: ACCENT.openBox, label: 'Open Box — Discounted Resale' },
  damaged: { color: 'error', label: 'Damaged / Faulty' },
  pending_inspection: { color: 'warn', label: 'Pending Inspection' },
};

export function getItemConditionMeta(condition: CreditNoteItemCondition): InvoiceStatusMeta {
  return ITEM_CONDITION_META[condition];
}

const ITEM_DISPOSITION_META: Record<CreditNoteItemDisposition, InvoiceStatusMeta> = {
  return_to_supplier: { color: ACCENT.returnToSupplier, label: 'Return to Supplier' },
  write_off_scrap: { color: 'idle', label: 'Write Off' },
  repair_pending: { color: 'busy', label: 'Repair Pending' },
};

export function getItemDispositionMeta(disposition: CreditNoteItemDisposition): InvoiceStatusMeta {
  return ITEM_DISPOSITION_META[disposition];
}

/** Flag badges shown on a Credit Note (not tied to its `status`). */
export const CREDIT_NOTE_FLAG_META = {
  noReceipt: { color: 'error', label: 'No Receipt' } as InvoiceStatusMeta,
  managerOverride: {
    color: ACCENT.managerApproved,
    label: 'Manager Approved',
  } as InvoiceStatusMeta,
  exchange: { color: ACCENT.exchange, label: 'Exchange' } as InvoiceStatusMeta,
};

export const RETURN_REASON_OPTIONS = [
  { value: 'defective', label: 'Defective / Not Working' },
  { value: 'wrong_item', label: 'Wrong Item or Size' },
  { value: 'customer_changed_mind', label: 'Customer Changed Mind' },
  { value: 'warranty_claim', label: 'Warranty Claim' },
  { value: 'other', label: 'Other Reason' },
];

export const ITEM_CONDITION_OPTIONS: { value: CreditNoteItemCondition; label: string }[] = [
  { value: 'resalable', label: 'Good — Resalable' },
  { value: 'open_box_discount', label: 'Open Box — Discounted Resale' },
  { value: 'damaged', label: 'Damaged / Faulty' },
  { value: 'pending_inspection', label: 'Pending Inspection' },
];

export const ITEM_DISPOSITION_OPTIONS: { value: CreditNoteItemDisposition; label: string }[] = [
  { value: 'return_to_supplier', label: 'Return to Supplier' },
  { value: 'write_off_scrap', label: 'Write Off' },
  { value: 'repair_pending', label: 'Repair Pending' },
];

export interface CreditNoteCashDrawerInput {
  netRefundCents: number;
  refundCashCents: number;
  isCustomerOwing: boolean;
  refundLegs: { method: string; amountCents: number }[];
  refundBreakdown: Record<string, number>;
  noReceipt: boolean;
  invoicePaymentMethod?: string;
}

/**
 * Returns `true` when creating this credit note will move cash into or out of
 * the active register drawer (cash refund or cash difference owed on exchange).
 */
export function creditNoteUsesCashDrawer(input: CreditNoteCashDrawerInput): boolean {
  if (input.isCustomerOwing) {
    return true;
  }
  if (input.netRefundCents <= 0) {
    return false;
  }
  if (input.refundLegs.length > 1) {
    return input.refundLegs.some(
      (leg) => leg.method === 'cash' && (input.refundBreakdown[leg.method] ?? leg.amountCents) > 0
    );
  }
  if (input.refundLegs.length === 1) {
    return input.refundLegs[0].method === 'cash' && input.refundLegs[0].amountCents > 0;
  }
  return input.refundCashCents > 0 && (input.noReceipt || input.invoicePaymentMethod === 'cash');
}
