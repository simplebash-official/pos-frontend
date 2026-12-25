import { describe, expect, it } from 'vitest';
import type { CartItem } from '@/store/slices/cartSlice';
import { calc_checkout, type CalcCheckoutRequest } from '@/wasm';
import { checkoutBlocker, type CheckoutState } from '../checkoutBlocker';

const item = (over: Partial<CartItem> = {}): CartItem => ({
  id: 'line',
  productId: 'p1',
  name: 'Cable',
  unitPriceCents: 125_050,
  quantity: 1,
  discount: null,
  sourceType: 'retail',
  stockQuantity: 5,
  ...over,
});

/** The figures come from the real calculator, so the checks are tested on what the till sees. */
const state = (
  over: Partial<Omit<CheckoutState, 'checkout'>> = {},
  payment: Partial<CalcCheckoutRequest['payment']> = {}
): CheckoutState => {
  const items = over.items ?? [item()];
  const method = over.paymentMethod ?? 'cash';
  const isCredit = over.isCredit ?? false;
  const splitPayments = over.splitPayments ?? [];
  return {
    items,
    billToBlocked: false,
    paymentMethod: method,
    isCredit,
    cardRef: '',
    splitPayments,
    creditDepositMethod: 'cash',
    dueDate: null,
    ...over,
    checkout: calc_checkout({
      items: items.map((line) => ({
        key: line.id,
        unitPriceCents: line.unitPriceCents,
        quantity: line.quantity,
        discount: undefined,
        sourceType: line.sourceType ?? 'retail',
      })),
      orderDiscount: undefined,
      payment: {
        method,
        tenderedCents: 0,
        splitLegsCents: splitPayments.map((leg) => leg.amountCents),
        customerBalanceCents: 0,
        isCredit,
        creditDepositCents: 0,
        advanceCents: 0,
        ...payment,
      },
    }),
  };
};

describe('checkoutBlocker', () => {
  it('lets a cash sale through only when the cash covers it', () => {
    expect(checkoutBlocker(state())).toBe('short');
    expect(checkoutBlocker(state({}, { tenderedCents: 125_000 }))).toBe('short');
    expect(checkoutBlocker(state({}, { tenderedCents: 125_050 }))).toBeNull();
  });

  it('asks for the four card digits', () => {
    expect(checkoutBlocker(state({ paymentMethod: 'card', cardRef: '12' }))).toBe('card_digits');
    expect(checkoutBlocker(state({ paymentMethod: 'card', cardRef: '1234' }))).toBeNull();
  });

  it('needs split payments that add up exactly, with digits on each card', () => {
    const split = (cash: number, card: number, cardLast4?: string) =>
      state({
        paymentMethod: 'split',
        splitPayments: [
          { id: 'a', method: 'cash', amountCents: cash },
          { id: 'b', method: 'card', amountCents: card, cardLast4 },
        ],
      });
    expect(checkoutBlocker(state({ paymentMethod: 'split' }))).toBe('split');
    expect(checkoutBlocker(split(100_000, 25_000, '1234'))).toBe('split');
    expect(checkoutBlocker(split(100_000, 25_100, '1234'))).toBe('split');
    expect(checkoutBlocker(split(100_000, 25_050))).toBe('card_digits');
    expect(checkoutBlocker(split(100_000, 25_050, '1234'))).toBeNull();
  });

  it('stops an empty cart, missing stock, an uncosted charge and an unanswered bill-to', () => {
    const paid = { tenderedCents: 10_000_000 };
    expect(checkoutBlocker(state({ items: [] }, paid))).toBe('empty');
    expect(checkoutBlocker(state({ items: [item({ quantity: 6 })] }, paid))).toBe('stock');
    expect(
      checkoutBlocker(
        state({ items: [item({ sourceType: 'charge', stockQuantity: undefined })] }, paid)
      )
    ).toBe('charge_cost');
    expect(checkoutBlocker(state({ billToBlocked: true }, paid))).toBe('bill_to');
  });

  it('asks what happens to a job only on a credit sale', () => {
    const items = [item({ sourceType: 'repair', stockQuantity: undefined })];
    expect(checkoutBlocker(state({ items }, { tenderedCents: 125_050 }))).toBeNull();
    expect(checkoutBlocker(state({ items, isCredit: true }))).toBe('handover');
  });

  it('lets a credit sale go without a date, but not one that is part paid now', () => {
    const deposit = { creditDepositCents: 50_000 };
    expect(checkoutBlocker(state({ isCredit: true }))).toBeNull();
    expect(checkoutBlocker(state({ isCredit: true }, deposit))).toBe('due_date');
    expect(checkoutBlocker(state({ isCredit: true, dueDate: '2027-01-20' }, deposit))).toBeNull();
    const card = { isCredit: true, dueDate: '2027-01-20', creditDepositMethod: 'card' as const };
    expect(checkoutBlocker(state(card, deposit))).toBe('card_digits');
    expect(checkoutBlocker(state({ ...card, cardRef: '1234' }, deposit))).toBeNull();
  });

  it('asks for no money on a free sale or one the advances cover', () => {
    expect(
      checkoutBlocker(state({ items: [item({ unitPriceCents: 0 })], paymentMethod: 'card' }))
    ).toBeNull();
    expect(
      checkoutBlocker(state({ paymentMethod: 'split' }, { advanceCents: 125_050 }))
    ).toBeNull();
  });
});
