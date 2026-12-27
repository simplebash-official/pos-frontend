import type { InvoiceStatus } from '@/features/billing/types';

export interface Customer {
  id: string;
  key: string;
  name: string;
  contactPerson?: string;
  primaryPhone: string;
  secondaryPhone?: string;
  email?: string;
  address?: string;
  tags: string[];
  notes?: string;
  outstandingBalanceCents: number;
  totalPurchasesCents: number;
  createdAt: string;
  updatedAt: string;
  version?: number;
  deletedAt?: string;
  updatedByDevice?: string;
}

export interface CustomerInput {
  name: string;
  primaryPhone: string;
  contactPerson?: string;
  secondaryPhone?: string;
  email?: string;
  address?: string;
  tags?: string[];
  notes?: string;
}

export interface CustomerListParams {
  [key: string]: string | number | undefined;
  search?: string;
  tag?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CustomerListResponse {
  customers: Customer[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CustomerTagsResponse {
  tags: string[];
}

/** One page of a list from `/customers/{key}/ledger`. */
export interface LedgerPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

/** What the customer owes at a glance. */
export interface LedgerSummary {
  balanceDueCents: number;
  /** The part of `balanceDueCents` whose due date has passed. */
  overdueCents: number;
  unpaidBillCount: number;
  /** `YYYY-MM-DD`, the earliest due date still to come; absent when none is. */
  nextDueDate?: string;
}

export type LedgerBillView = 'unpaid' | 'all';

export interface LedgerBill {
  invoiceKey: string;
  invoiceNumber: string;
  createdAt: string;
  /** `YYYY-MM-DD`. */
  dueDate?: string;
  status: InvoiceStatus;
  isCredit: boolean;
  isOverdue: boolean;
  totalCents: number;
  paidCents: number;
  returnedCents: number;
  /** Left to pay; 0 for a till sale and a voided bill. */
  balanceDueCents: number;
  /** What is on the bill, one name for each line. */
  itemNames: string[];
}

/** One thing that happened, and what the customer owed after it. */
export interface LedgerActivity {
  kind: 'bill' | 'payment' | 'return';
  key: string;
  invoiceKey: string;
  invoiceNumber: string;
  /** On a return. */
  creditNoteNumber?: string;
  /** On a payment. */
  paymentMethod?: string;
  at: string;
  /** Voided, so the row changes nothing. */
  isVoided: boolean;
  isCredit: boolean;
  amountCents: number;
  /** On a return: money handed back, or taken when negative (an exchange for something dearer). */
  cashBackCents?: number;
  /** How much this changed what the customer owes. */
  effectCents: number;
  balanceAfterCents: number;
  /** A bill's lines; on a return the goods brought back, then those given for them. None on a payment. */
  itemNames: string[];
}

export interface LedgerPayment {
  key: string;
  invoiceKey: string;
  invoiceNumber: string;
  at: string;
  paymentMethod: string;
  /** Negative when money was handed back. */
  amountCents: number;
  recordedBy: string;
}

/** One product or service the customer has kept, over all their bills. */
export interface LedgerItem {
  /** Absent for a line that is not a catalog product. */
  productKey?: string;
  name: string;
  quantity: number;
  lastUnitPriceCents: number;
  lastBoughtAt: string;
  lastInvoiceKey: string;
  lastInvoiceNumber: string;
}
