import { PAYMENT_METHODS, type PaymentMethod } from '@/constants/payment';
import type { CartItem } from '@/store/slices/cartSlice';
import type { CalcCheckoutReply } from '@/wasm';
import type { SplitPaymentDetail } from '../types';
import { isStockShort } from './cartLine';
import { handoverBlockers } from './handover';

export interface CheckoutState {
  items: readonly CartItem[];
  checkout: CalcCheckoutReply;
  /** The bill-to question is still open (`useBillTo().blocked`). */
  billToBlocked: boolean;
  paymentMethod: PaymentMethod;
  isCredit: boolean;
  cardRef: string;
  splitPayments: readonly SplitPaymentDetail[];
  creditDepositMethod: 'cash' | 'card';
  dueDate: string | null;
}

/** Why a sale cannot be completed yet. */
export type CheckoutBlocker =
  | 'empty'
  | 'stock'
  | 'charge_cost'
  | 'bill_to'
  | 'handover'
  | 'due_date'
  | 'short'
  | 'split'
  | 'card_digits';

const hasCardDigits = (digits: string | undefined): boolean =>
  digits !== undefined && digits.trim().length === 4;

/**
 * The first thing that still stops the sale, in the order the cashier should deal with it, or
 * `null` when it can be completed. The one list of these rules: the payment panel and the checkout
 * itself both ask it, so no way of completing a sale can skip a check.
 */
export const checkoutBlocker = (state: CheckoutState): CheckoutBlocker | null => {
  const { items, checkout, paymentMethod, isCredit } = state;
  const { payment } = checkout;
  if (items.length === 0) return 'empty';
  if (items.some(isStockShort)) return 'stock';
  if (items.some((item) => item.sourceType === 'charge' && item.chargeCost === undefined)) {
    return 'charge_cost';
  }
  if (state.billToBlocked) return 'bill_to';
  if (handoverBlockers(items, isCredit).length > 0) return 'handover';

  if (isCredit) {
    if (payment.creditPaidNowCents <= 0) return null;
    // The server takes part of a credit sale now only with a date for the rest.
    if (state.dueDate === null) return 'due_date';
    return state.creditDepositMethod === 'card' && !hasCardDigits(state.cardRef)
      ? 'card_digits'
      : null;
  }

  // A free sale, or one the advances pay in full, takes no money.
  if (payment.payableCents === 0) return null;
  if (payment.isCashShort || payment.isCardShort) return 'short';
  if (paymentMethod === PAYMENT_METHODS.CARD && !hasCardDigits(state.cardRef)) return 'card_digits';
  if (paymentMethod === PAYMENT_METHODS.SPLIT) {
    if (!payment.isSplitValid) return 'split';
    const missesDigits = state.splitPayments.some(
      (leg) => leg.method === PAYMENT_METHODS.CARD && !hasCardDigits(leg.cardLast4)
    );
    if (missesDigits) return 'card_digits';
  }
  return null;
};
