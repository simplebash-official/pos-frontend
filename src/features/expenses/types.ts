import type { CashMovementType, CashReportGroup, PeriodPayment } from '@/features/billing/types';
import type { ReceiptSettlementInput } from '@/features/purchases/types';

/** Where the money for a cost comes from. `drawer` is never entered here; those rows come from cash movements. */
export type PaidFrom = 'drawer' | LedgerPaidFrom | 'unpaid';

/** The ways a payment entered on the Expenses page is made. `cash` did not come from the drawer. */
export type LedgerPaidFrom = 'cash' | 'bank' | 'card' | 'online';

export type ExpenseStatus = 'unpaid' | 'part_paid' | 'paid';

/** `ledger` rows are entered on the Expenses page; `drawer` rows are cash movements read from the drawer. */
export type ExpenseSource = 'ledger' | 'drawer';

export interface ExpenseRow {
  key: string;
  source: ExpenseSource;
  number: string;
  date: string;
  categoryKey: string;
  categoryName: string;
  reportGroup: CashReportGroup;
  /** What the money was spent on; absent on drawer rows and where it was never asked. */
  itemDescription?: string;
  payeeKey?: string;
  payeeName?: string;
  amountCents: number;
  paidCents: number;
  balanceCents: number;
  status: ExpenseStatus;
  paidFrom: PaidFrom;
  dueDate?: string;
  /** First day of the period a drawer payment covers, when it names one. */
  periodStart?: string;
  isOverdue: boolean;
  referenceNo?: string;
  note?: string;
  movementType?: CashMovementType;
  recordedByNameSnapshot: string;
  createdAt: string;
  /** The version to send back as `If-Match`; ledger rows only. */
  version?: number;
}

export interface ExpensePayment {
  id: string;
  key: string;
  expenseKey: string;
  amountCents: number;
  paidFrom: PaidFrom;
  paidOn: string;
  referenceNo?: string;
  note?: string;
  recordedByNameSnapshot: string;
  /** The version to send back as `If-Match` when editing or deleting the payment. */
  version: number;
  createdAt: string;
}

export interface ExpenseDetail {
  expense: ExpenseRow;
  payments: ExpensePayment[];
  /** Payments that paid supplier bills: their amount cannot change and they cannot be deleted. */
  settledPaymentKeys: string[];
}

export interface ExpenseStats {
  thisMonthCents: number;
  thisMonthDrawerCents: number;
  unpaidCents: number;
  unpaidCount: number;
  overdueCents: number;
  overdueCount: number;
}

export interface ExpenseListQuery {
  search?: string;
  categoryKey?: string;
  payeeKey?: string;
  status?: 'unpaid' | 'overdue' | 'paid';
  source?: ExpenseSource;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface ExpenseListResponse {
  expenses: ExpenseRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateExpenseInput {
  expenseDate: string;
  categoryKey: string;
  /** Required unless a supplier payment or stock purchase (`needsItemDescription`). */
  itemDescription?: string;
  payeeKey?: string;
  payeeName?: string;
  amountCents: number;
  paidFrom: Exclude<PaidFrom, 'drawer'>;
  dueDate?: string;
  referenceNo?: string;
  note?: string;
  /** A supplier payment paid on entry: the supplier's bills it pays, and how much of it each. */
  settlements?: ReceiptSettlementInput[];
  /** Set to record a rent or bill cost for a month that is already paid. */
  confirmDuplicate?: boolean;
}

export interface CreateExpensePaymentInput {
  amountCents: number;
  paidFrom: LedgerPaidFrom;
  paidOn: string;
  referenceNo?: string;
  note?: string;
  /** Set to pay a rent or bill whose month another payment already covers. */
  confirmDuplicate?: boolean;
}

/** The edited bill. Every field is sent: one left out is cleared. */
export interface UpdateExpenseInput {
  expenseDate: string;
  categoryKey: string;
  itemDescription?: string;
  payeeKey?: string;
  payeeName?: string;
  amountCents: number;
  dueDate?: string;
  referenceNo?: string;
  note?: string;
  /** Set to move a rent or bill to a month another payment already covers. */
  confirmDuplicate?: boolean;
}

export interface UpdateExpensePaymentInput {
  amountCents: number;
  paidFrom: LedgerPaidFrom;
  paidOn: string;
  referenceNo?: string;
  note?: string;
}

/** Why something is being deleted; kept with who and when. */
export interface RemoveInput {
  reason: string;
}

export interface RemovedExpense {
  key: string;
  number: string;
}

/** A regular bill: what the shop usually pays every month. */
export interface RecurringExpense {
  id: string;
  key: string;
  categoryKey: string;
  categoryName: string;
  /** What the bill pays for. */
  itemDescription?: string;
  payeeKey?: string;
  payeeName?: string;
  amountCents: number;
  /** Day of the month it falls due, 1 to 31. */
  dueDay: number;
  remindDaysBefore: number;
  /** Where it is usually paid from. */
  paidFrom: Exclude<PaidFrom, 'unpaid'>;
  note?: string;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type BillStatus = 'upcoming' | 'due' | 'overdue' | 'paid';

/** A regular bill with where it stands for the month that needs attention. */
export interface RecurringBill {
  template: RecurringExpense;
  /** `YYYY-MM`. */
  period: string;
  dueDate: string;
  /** Negative once overdue. */
  daysUntilDue: number;
  paidCents: number;
  balanceCents: number;
  status: BillStatus;
  payments: PeriodPayment[];
}

export interface CreateRecurringExpenseInput {
  categoryKey: string;
  itemDescription?: string;
  payeeKey?: string;
  amountCents: number;
  dueDay: number;
  remindDaysBefore: number;
  paidFrom: RecurringExpense['paidFrom'];
  note?: string;
}

export interface UpdateRecurringExpenseInput {
  /** An empty text clears it. */
  itemDescription?: string;
  amountCents?: number;
  dueDay?: number;
  remindDaysBefore?: number;
  paidFrom?: RecurringExpense['paidFrom'];
  note?: string;
  active?: boolean;
}
