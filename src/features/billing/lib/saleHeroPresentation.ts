import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { ADVANCE_PAYMENT_METHOD, PAYMENT_METHODS } from '@/constants/payment';
import type { CalcInvoiceBalanceReply, Invoice } from '../types';
import { SALE_HERO_COLOR } from '@/styles/colors';

export interface SaleHeroPresentation {
  isCreditCompleted: boolean;
  isChangeDue: boolean;
  /** Credit sale where the customer paid part of the total up front. */
  isPartialCredit: boolean;
  /** Amount collected up front on a partial-credit sale. */
  paidNowCents: number;
  /** Amount left on the customer's account. */
  balanceDueCents: number;
  heroColor: (typeof SALE_HERO_COLOR)[keyof typeof SALE_HERO_COLOR];
  heroAmountCents: number;
  heroCaption: string;
  methodLabel: string;
}

/** A sale left on the customer's account: its paid and owed figures come from the server. */
export const isOnAccountSale = (invoice: Invoice): boolean =>
  invoice.isCredit || invoice.status === 'pending' || invoice.status === 'partially_paid';

/**
 * How the sale confirmation looks. A sale on account needs the server's paid and owed figures
 * (`useInvoiceBalance`); until they arrive there is nothing to show, so this returns `null`.
 */
export const getSaleHeroPresentation = (
  invoice: Invoice,
  changeDueCents: number,
  balance: CalcInvoiceBalanceReply | undefined
): SaleHeroPresentation | null => {
  const isFree = invoice.totalCents === 0;
  const isCreditCompleted = isOnAccountSale(invoice);
  if (isCreditCompleted && balance === undefined) return null;
  const isChangeDue = !isCreditCompleted && changeDueCents > 0;

  const paidNowCents = balance === undefined ? 0 : balance.paidCents;
  const balanceDueCents = balance === undefined ? 0 : balance.balanceDueCents;
  const isPartialCredit = isCreditCompleted && paidNowCents > 0 && balanceDueCents > 0;

  const heroColor: SaleHeroPresentation['heroColor'] = isCreditCompleted
    ? SALE_HERO_COLOR.onAccount
    : isChangeDue
      ? SALE_HERO_COLOR.changeDue
      : SALE_HERO_COLOR.paid;

  const cardSuffix =
    invoice.paymentMethod === PAYMENT_METHODS.CARD && (invoice.cardLast4 || invoice.cardRef)
      ? ` ····${invoice.cardLast4 || invoice.cardRef}`
      : '';

  let methodLabel: string;
  if (isFree) {
    methodLabel = t('Free');
  } else if (invoice.paymentMethod === PAYMENT_METHODS.CARD) {
    methodLabel = `Card${cardSuffix}`;
  } else if (invoice.paymentMethod === ADVANCE_PAYMENT_METHOD) {
    methodLabel = t('Advance paid earlier');
  } else if (invoice.paymentMethod === PAYMENT_METHODS.SPLIT) {
    methodLabel = 'Split';
  } else if (invoice.paymentMethod === PAYMENT_METHODS.ONLINE) {
    methodLabel = 'Online';
  } else if (isPartialCredit) {
    methodLabel = `On account (${formatMoney(paidNowCents)} paid now)`;
  } else if (isChangeDue) {
    methodLabel = `Cash (${formatMoney(invoice.amountReceivedCents ?? 0)} in)`;
  } else {
    methodLabel = 'Cash';
  }

  let heroCaption: string;
  if (isFree) {
    heroCaption = t('FREE SALE');
  } else if (isPartialCredit) {
    heroCaption = `PAID ${formatMoney(paidNowCents)} · BALANCE DUE`;
  } else if (isCreditCompleted) {
    heroCaption = 'BALANCE DUE · ON ACCOUNT';
  } else if (isChangeDue) {
    heroCaption = `CHANGE DUE · TOTAL ${formatMoney(invoice.totalCents)}`;
  } else {
    const paidVia =
      invoice.paymentMethod === PAYMENT_METHODS.CARD
        ? `CARD${cardSuffix.toUpperCase()}`
        : invoice.paymentMethod === ADVANCE_PAYMENT_METHOD
          ? 'FROM ADVANCE'
          : invoice.paymentMethod === PAYMENT_METHODS.SPLIT
            ? 'SPLIT PAYMENT'
            : invoice.paymentMethod === PAYMENT_METHODS.ONLINE
              ? 'ONLINE PAYMENT'
              : 'EXACT CASH';
    heroCaption = `TOTAL PAID · ${paidVia}`;
  }

  const heroAmountCents = isChangeDue
    ? changeDueCents
    : isPartialCredit
      ? balanceDueCents
      : invoice.totalCents;

  return {
    isCreditCompleted,
    isChangeDue,
    isPartialCredit,
    paidNowCents,
    balanceDueCents,
    heroColor,
    heroAmountCents,
    heroCaption,
    methodLabel,
  };
};
