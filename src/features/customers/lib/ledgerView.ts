import { ADVANCE_PAYMENT_METHOD, PAYMENT_METHODS } from '@/constants/payment';
import type { CustomerJob } from '@/features/customer-jobs/types';
import { getInvoiceStatusMeta, getOverdueMeta } from '@/features/invoices/lib/invoiceStatus';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import type { LedgerActivity, LedgerBill, LedgerSummary } from '../types';

/** The name of a payment method as it is stored on a payment. */
export const paymentMethodName = (method: string): string => {
  switch (method) {
    case PAYMENT_METHODS.CASH:
      return t('Cash');
    case PAYMENT_METHODS.CARD:
      return t('Card');
    case PAYMENT_METHODS.ONLINE:
      return t('Online');
    case ADVANCE_PAYMENT_METHOD:
      return t('Advance');
    default:
      return method;
  }
};

/** One word for where a bill stands. A bill past its due date says so before anything else. */
export const billStatus = (bill: Pick<LedgerBill, 'status' | 'isOverdue'>) => {
  const overdue = getOverdueMeta(bill);
  const meta = overdue === null ? getInvoiceStatusMeta(bill) : overdue;
  return { color: meta.color, label: t(meta.label) };
};

/** The day that matters on a bill: when it is due while it is unpaid, otherwise when it was made. */
export const billDate = (
  bill: Pick<LedgerBill, 'balanceDueCents' | 'dueDate' | 'createdAt'>
): string =>
  bill.balanceDueCents > 0 && bill.dueDate !== undefined
    ? `${t('Due')} ${formatDate(bill.dueDate)}`
    : formatDate(bill.createdAt);

/** What happened, in a word or two. */
export const activityName = (row: Pick<LedgerActivity, 'kind' | 'amountCents'>): string => {
  switch (row.kind) {
    case 'bill':
      return t('Bill');
    case 'payment':
      return row.amountCents < 0 ? t('Money paid back') : t('Payment');
    case 'return':
      return t('Return');
  }
};

/** Why a row leaves the balance alone; `null` when it changes it. */
export const activityStanding = (
  row: Pick<LedgerActivity, 'kind' | 'isVoided' | 'isCredit'>
): string | null => {
  if (row.isVoided) return t('Voided');
  if (row.isCredit) return null;
  return row.kind === 'bill' ? t('Paid at the counter') : t('Counter sale');
};

/** The way the money of a return went; `null` when none changed hands. */
export const cashBackWord = (row: Pick<LedgerActivity, 'cashBackCents'>): string | null => {
  if (row.cashBackCents === undefined || row.cashBackCents === 0) return null;
  return row.cashBackCents > 0 ? t('paid back') : t('paid extra');
};

/** What a job costs the customer, or why it has no price. */
export const jobPrice = (job: Pick<CustomerJob, 'priceCents' | 'isRework'>): string => {
  if (job.priceCents !== undefined) return formatMoney(job.priceCents);
  return job.isRework ? t('Free (warranty)') : t('Not priced yet');
};

/** A change to what the customer owes, always with its sign. */
export const signedMoney = (cents: number): string =>
  `${cents < 0 ? '−' : '+'}${formatMoney(Math.abs(cents))}`;

/** What to say under the balance, and its colour: red only once a due date has passed. */
export const balanceLook = (summary: LedgerSummary): { color: string; hint: string } => {
  if (summary.overdueCents > 0) {
    return { color: 'error', hint: `${formatMoney(summary.overdueCents)} ${t('overdue')}` };
  }
  if (summary.balanceDueCents === 0) return { color: 'ok', hint: t('Nothing to pay') };
  return {
    color: 'warn',
    hint:
      summary.nextDueDate === undefined
        ? t('No due date')
        : `${t('Next due')} ${formatDate(summary.nextDueDate)}`,
  };
};
