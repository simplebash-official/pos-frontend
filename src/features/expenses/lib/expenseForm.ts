// The Expenses forms' state and rules, free of React so they can be tested on their own. The
// server enforces every rule again; these say what is wrong in plain words before anything is sent.

import { t } from '@/shared/i18n/t';
import { pickPayeeText, savedPayeeType } from '@/features/billing/lib/savedPayee';
import type { CashCategory } from '@/features/billing/types';
import { formatMoney } from '@/shared/lib/money';
import type {
  CreateExpenseInput,
  CreateExpensePaymentInput,
  ExpensePayment,
  ExpenseRow,
  LedgerPaidFrom,
  PaidFrom,
  UpdateExpenseInput,
} from '../types';
import { needsItemDescription } from './itemDescription';

/** A real calendar day written `YYYY-MM-DD`. */
export const isDay = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

export type ExpensePaidFrom = Exclude<PaidFrom, 'drawer'>;

export interface ExpenseFormState {
  date: string;
  categoryKey: string | null;
  itemDescription: string;
  payeeKey: string | null;
  /** A name typed instead of picking a saved payee. */
  payeeName: string;
  amountCents: number;
  /** Chosen on purpose; `null` until the person says how it was paid. */
  paidFrom: ExpensePaidFrom | null;
  dueDate: string;
  referenceNo: string;
  note: string;
  /** The person said a rent or bill for a month already paid is another payment. */
  confirmDuplicate: boolean;
}

/** A new expense dated `today`, with nothing chosen yet. */
export const emptyExpenseForm = (today: string): ExpenseFormState => ({
  date: today,
  categoryKey: null,
  itemDescription: '',
  payeeKey: null,
  payeeName: '',
  amountCents: 0,
  paidFrom: null,
  dueDate: '',
  referenceNo: '',
  note: '',
  confirmDuplicate: false,
});

/** Asks for the saved payee this kind of cost must name, or `null` when nobody is missing. */
const missingPayee = (
  form: ExpenseFormState,
  category: CashCategory | undefined
): string | null => {
  const payeeType = savedPayeeType(category?.movementType);
  return payeeType !== undefined && form.payeeKey === null ? pickPayeeText(payeeType) : null;
};

/**
 * The first thing that stops this expense from being saved, in plain words, or `null`.
 * `category` is the chosen one.
 */
export const validateExpense = (
  form: ExpenseFormState,
  category: CashCategory | undefined
): string | null => {
  if (!isDay(form.date)) return t('Please pick the date of the bill.');
  if (!form.categoryKey) return t('Please pick what this cost is for.');
  if (needsItemDescription(category) && !form.itemDescription.trim()) {
    return t('Please type what the money was spent on.');
  }
  const payeeProblem = missingPayee(form, category);
  if (payeeProblem !== null) return payeeProblem;
  if (form.amountCents <= 0) return t('Please enter an amount greater than zero.');
  if (form.paidFrom === null) return t('Please say how it was paid, or that it is not paid yet.');
  if (form.paidFrom === 'unpaid' && form.dueDate !== '' && !isDay(form.dueDate)) {
    return t('Please pick a valid due date.');
  }
  return null;
};

/** The request body, with only the fields this kind of entry uses. */
export const toExpenseInput = (form: ExpenseFormState): CreateExpenseInput => {
  const text = (value: string) => value.trim() || undefined;
  const unpaid = form.paidFrom === 'unpaid';
  return {
    expenseDate: form.date,
    categoryKey: form.categoryKey as string,
    itemDescription: text(form.itemDescription),
    payeeKey: form.payeeKey ?? undefined,
    payeeName: form.payeeKey ? undefined : text(form.payeeName),
    amountCents: form.amountCents,
    paidFrom: form.paidFrom as ExpensePaidFrom,
    dueDate: unpaid ? text(form.dueDate) : undefined,
    referenceNo: text(form.referenceNo),
    note: text(form.note),
    confirmDuplicate: form.confirmDuplicate ? true : undefined,
  };
};

/** The form of a saved expense, to be changed. How it was paid is not part of it: payments are edited on their own. */
export const expenseToForm = (row: ExpenseRow): ExpenseFormState => ({
  date: row.date,
  categoryKey: row.categoryKey,
  itemDescription: row.itemDescription ?? '',
  payeeKey: row.payeeKey ?? null,
  payeeName: '',
  amountCents: row.amountCents,
  paidFrom: null,
  dueDate: row.dueDate ?? '',
  referenceNo: row.referenceNo ?? '',
  note: row.note ?? '',
  confirmDuplicate: false,
});

/**
 * The first thing that stops this edit from being saved, or `null`. The bill can never come to less
 * than the `paidCents` already paid against it.
 */
export const validateExpenseEdit = (
  form: ExpenseFormState,
  category: CashCategory | undefined,
  paidCents: number
): string | null => {
  if (!isDay(form.date)) return t('Please pick the date of the bill.');
  if (!form.categoryKey) return t('Please pick what this cost is for.');
  if (needsItemDescription(category) && !form.itemDescription.trim()) {
    return t('Please type what the money was spent on.');
  }
  const payeeProblem = missingPayee(form, category);
  if (payeeProblem !== null) return payeeProblem;
  if (form.amountCents <= 0) return t('Please enter an amount greater than zero.');
  if (form.amountCents < paidCents) {
    return `${t('The bill cannot be less than what is already paid:')} ${formatMoney(paidCents)}`;
  }
  if (form.amountCents > paidCents && form.dueDate !== '' && !isDay(form.dueDate)) {
    return t('Please pick a valid due date.');
  }
  return null;
};

/** The edit's request body. Every field is sent; one left empty is cleared. */
export const toExpenseUpdateInput = (
  form: ExpenseFormState,
  paidCents: number
): UpdateExpenseInput => {
  const text = (value: string) => value.trim() || undefined;
  return {
    expenseDate: form.date,
    categoryKey: form.categoryKey as string,
    itemDescription: text(form.itemDescription),
    payeeKey: form.payeeKey ?? undefined,
    payeeName: form.payeeKey ? undefined : text(form.payeeName),
    amountCents: form.amountCents,
    // A due date only means something while a balance remains.
    dueDate: form.amountCents > paidCents ? text(form.dueDate) : undefined,
    referenceNo: text(form.referenceNo),
    note: text(form.note),
    confirmDuplicate: form.confirmDuplicate ? true : undefined,
  };
};

export interface PaymentFormState {
  amountCents: number;
  paidFrom: LedgerPaidFrom | null;
  paidOn: string;
  referenceNo: string;
  note: string;
  /** The person said this is another payment for a month already paid. */
  confirmDuplicate: boolean;
}

export const emptyPaymentForm = (today: string): PaymentFormState => ({
  amountCents: 0,
  paidFrom: null,
  paidOn: today,
  referenceNo: '',
  note: '',
  confirmDuplicate: false,
});

/** The first thing wrong with a payment against a bill that still owes `balanceCents`, or `null`. */
export const validatePayment = (form: PaymentFormState, balanceCents: number): string | null => {
  if (form.amountCents <= 0) return t('Please enter an amount greater than zero.');
  if (form.amountCents > balanceCents) return t('That is more than is still owed on this bill.');
  if (form.paidFrom === null) return t('Please say how you paid.');
  if (!isDay(form.paidOn)) return t('Please pick the date you paid.');
  return null;
};

export const toPaymentInput = (form: PaymentFormState): CreateExpensePaymentInput => {
  const text = (value: string) => value.trim() || undefined;
  return {
    amountCents: form.amountCents,
    paidFrom: form.paidFrom as LedgerPaidFrom,
    paidOn: form.paidOn,
    referenceNo: text(form.referenceNo),
    note: text(form.note),
    confirmDuplicate: form.confirmDuplicate ? true : undefined,
  };
};

/** The form of a saved payment, to be changed. */
export const paymentToForm = (payment: ExpensePayment): PaymentFormState => ({
  amountCents: payment.amountCents,
  paidFrom:
    payment.paidFrom === 'drawer' || payment.paidFrom === 'unpaid' ? null : payment.paidFrom,
  paidOn: payment.paidOn,
  referenceNo: payment.referenceNo ?? '',
  note: payment.note ?? '',
  confirmDuplicate: false,
});

/**
 * The first thing wrong with an edited payment, or `null`. `maxCents` is the bill less the other
 * payments, so the bill is never paid more than once.
 */
export const validatePaymentEdit = (form: PaymentFormState, maxCents: number): string | null => {
  if (form.amountCents <= 0) return t('Please enter an amount greater than zero.');
  if (form.amountCents > maxCents) {
    return `${t('That is more than this payment can be:')} ${formatMoney(maxCents)}`;
  }
  if (form.paidFrom === null) return t('Please say how you paid.');
  if (!isDay(form.paidOn)) return t('Please pick the date you paid.');
  return null;
};
