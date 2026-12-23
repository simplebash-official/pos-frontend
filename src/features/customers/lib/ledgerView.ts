import { ADVANCE_PAYMENT_METHOD, PAYMENT_METHODS } from '@/constants/payment';
import { getInvoiceStatusMeta, getOverdueMeta } from '@/features/invoices/lib/invoiceStatus';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import type { LedgerBill, LedgerSummary } from '../types';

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
