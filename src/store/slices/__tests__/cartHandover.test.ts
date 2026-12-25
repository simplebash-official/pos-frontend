import { beforeEach, describe, expect, it } from 'vitest';
import { PAYMENT_METHODS } from '@/constants/payment';
import type { Invoice } from '@/features/billing/types';
import type { Quotation } from '@/features/quotations/types';
import { logout } from '../authSlice';
import cartReducer, {
  addItem,
  clearCart,
  completeSaleSuccess,
  deleteHeldCart,
  loadQuotationIntoCart,
  parkCart,
  removeItem,
  restoreCart,
  saleSendingEnded,
  saleSendingStarted,
  setActiveQuotationKey,
  setAppliedAdvance,
  setAssignedStaff,
  setCardRef,
  setCustomer,
  setDiscount,
  setDueDate,
  setIsCredit,
  setPaymentMethod,
  setTenderedAmountCents,
  startNewSale,
  updateQuantity,
  type CartItem,
} from '../cartSlice';

const invoice = { invoiceNumber: 'INV-000006' } as Invoice;
const item = (id: string): CartItem => ({
  id,
  productId: id,
  name: id,
  unitPriceCents: 500,
  quantity: 1,
  discount: null,
  sourceType: 'retail',
});

type Action = Parameters<typeof cartReducer>[1];
const start = () => cartReducer(undefined, { type: '@@INIT' });
const run = (state: ReturnType<typeof start>, ...actions: Action[]) =>
  actions.reduce(cartReducer, state);
const names = (items: CartItem[]) => items.map((line) => line.id);

beforeEach(() => localStorage.clear());

describe('holding a sale', () => {
  const withEverything = () =>
    run(
      start(),
      addItem(item('screen')),
      setCustomer({
        id: 'cus_1',
        name: 'Nimal',
        phone: '0771234567',
        address: '12 Lake Road',
        outstandingBalanceCents: 900,
      }),
      setActiveQuotationKey('quo_1'),
      setPaymentMethod(PAYMENT_METHODS.CARD),
      setCardRef('4242'),
      setIsCredit(true),
      setDueDate('2026-12-30'),
      setTenderedAmountCents(500),
      setAppliedAdvance({ advanceKey: 'adv_1', amountCents: 100 }),
      setAssignedStaff({ id: 'emp_1', name: 'Kamal' })
    );

  it('leaves nothing of that customer for the next sale', () => {
    const { heldCarts, saleNumber, ...rest } = run(withEverything(), parkCart());
    const { heldCarts: none, saleNumber: first, ...fresh } = start();
    expect(rest).toEqual(fresh);
    expect(heldCarts).toHaveLength(1);
    expect(none).toHaveLength(0);
    expect(saleNumber).not.toBe(first);
  });

  it('brings the quotation, address, balance, due date and staff back with it', () => {
    const held = run(withEverything(), parkCart());
    const back = run(held, restoreCart(held.heldCarts[0].id));
    expect(back).toMatchObject({
      activeQuotationKey: 'quo_1',
      customerId: 'cus_1',
      customerAddress: '12 Lake Road',
      customerBalanceCents: 900,
      dueDate: '2026-12-30',
      assignedStaffId: 'emp_1',
      assignedStaffName: 'Kamal',
      paymentMethod: PAYMENT_METHODS.CARD,
    });
    // An advance may have been used elsewhere meanwhile, so it is picked again.
    expect(back.appliedAdvances).toEqual([]);
  });

  it('still opens a sale held before those details were kept', () => {
    const old = {
      id: 'held-1',
      items: [item('old')],
      customerId: null,
      customerName: null,
      discountType: null,
      discountValue: 0,
      paymentMethod: PAYMENT_METHODS.CASH,
      notes: '',
      heldAt: '2026-12-01T00:00:00.000Z',
    };
    const back = run({ ...start(), heldCarts: [old] }, restoreCart('held-1'));
    expect(names(back.items)).toEqual(['old']);
    expect(back).toMatchObject({
      customerAddress: null,
      customerBalanceCents: 0,
      activeQuotationKey: null,
      dueDate: null,
      assignedStaffId: null,
    });
  });

  it('gives every held sale its own id', () => {
    const state = run(start(), addItem(item('a')), parkCart(), addItem(item('b')), parkCart());
    expect(new Set(state.heldCarts.map((held) => held.id)).size).toBe(2);
  });
});

describe('restoring a held sale', () => {
  const heldThen = (...actions: Action[]) => {
    const state = run(start(), addItem(item('held')), parkCart());
    return { heldId: state.heldCarts[0].id, state: run(state, ...actions) };
  };

  it('holds the sale on screen instead of losing it', () => {
    const { heldId, state } = heldThen(addItem(item('current')));
    const back = run(state, restoreCart(heldId));
    expect(names(back.items)).toEqual(['held']);
    expect(back.heldCarts.map((held) => names(held.items))).toEqual([['current']]);
  });

  it('straight after a finished sale starts unpaid and keeps the next scan', () => {
    const { heldId, state } = heldThen(
      addItem(item('sold')),
      setTenderedAmountCents(5_000),
      setCardRef('4242'),
      completeSaleSuccess({ invoice, changeDueCents: 0 })
    );
    const back = run(state, restoreCart(heldId));
    expect(back.completedSale).toBeNull();
    expect(back.tenderedAmountCents).toBe(0);
    expect(back.cardRef).toBe('');
    expect(back.heldCarts).toEqual([]);
    expect(names(run(back, addItem(item('more'))).items)).toEqual(['more', 'held']);
  });

  it('changes nothing for a sale that is no longer held', () => {
    const { state } = heldThen(addItem(item('current')));
    expect(run(state, restoreCart('gone'))).toEqual(state);
  });
});

describe('loading a quotation', () => {
  const quotation = {
    key: 'quo_9',
    customerName: 'Sunil',
    discountType: null,
    discountValue: 0,
    items: [{ name: 'Setup', unitPriceCents: 900, quantity: 1, discountCents: 0 }],
  } as unknown as Quotation;

  it('holds the sale on screen first', () => {
    const state = run(
      start(),
      addItem(item('current')),
      loadQuotationIntoCart({ quotation, catalogProducts: [] })
    );
    expect(state.activeQuotationKey).toBe('quo_9');
    expect(state.heldCarts.map((held) => names(held.items))).toEqual([['current']]);
  });

  it('holds nothing when the last sale is finished', () => {
    const state = run(
      start(),
      addItem(item('sold')),
      completeSaleSuccess({ invoice, changeDueCents: 0 }),
      loadQuotationIntoCart({ quotation, catalogProducts: [] })
    );
    expect(state.completedSale).toBeNull();
    expect(state.heldCarts).toEqual([]);
  });
});

describe('while a sale is being sent', () => {
  const sending = () => {
    const state = run(start(), addItem(item('other')), parkCart(), addItem(item('paid')));
    return run(state, saleSendingStarted());
  };

  it('keeps the bill exactly as it was sent', () => {
    const state = sending();
    const after = run(
      state,
      updateQuantity({ id: 'paid', quantity: 4 }),
      removeItem('paid'),
      setCustomer({ id: 'cus_2', name: 'Someone' }),
      setDiscount({ type: 'percentage', value: 50 }),
      setPaymentMethod(PAYMENT_METHODS.CARD),
      parkCart(),
      restoreCart(state.heldCarts[0].id),
      clearCart(),
      startNewSale()
    );
    expect(after).toEqual(state);
  });

  it('keeps what is scanned meanwhile for the next sale', () => {
    let state = run(sending(), addItem(item('next')), addItem(item('next')));
    expect(names(state.items)).toEqual(['paid']);
    state = run(state, completeSaleSuccess({ invoice, changeDueCents: 0 }), saleSendingEnded());
    expect(names(state.items)).toEqual(['paid']);

    const pressed = run(state, startNewSale());
    expect(pressed.items).toMatchObject([{ id: 'next', quantity: 2 }]);
    expect(pressed.nextSaleItems).toEqual([]);

    const scanned = run(state, addItem(item('third')));
    expect(names(scanned.items)).toEqual(['third', 'next']);
  });

  it('can be changed again when the sale was refused', () => {
    const state = run(sending(), saleSendingEnded(), updateQuantity({ id: 'paid', quantity: 4 }));
    expect(state.items[0].quantity).toBe(4);
  });

  it('still lets a held sale be discarded', () => {
    const state = sending();
    expect(run(state, deleteHeldCart(state.heldCarts[0].id)).heldCarts).toEqual([]);
  });
});

describe('sale number', () => {
  it('changes with every new sale and stays during one', () => {
    const first = run(start(), addItem(item('a')));
    const paid = run(first, completeSaleSuccess({ invoice, changeDueCents: 0 }));
    expect(paid.saleNumber).toBe(first.saleNumber);
    expect(run(paid, addItem(item('b'))).saleNumber).not.toBe(first.saleNumber);
  });
});

describe('signing out', () => {
  it('empties the bill but keeps the held sales of the shop', () => {
    const state = run(
      start(),
      addItem(item('held')),
      parkCart(),
      addItem(item('mine')),
      setCustomer({ id: 'cus_1', name: 'Nimal' }),
      saleSendingStarted(),
      addItem(item('next')),
      logout()
    );
    expect(state.items).toEqual([]);
    expect(state.nextSaleItems).toEqual([]);
    expect(state.isSending).toBe(false);
    expect(state.customerId).toBeNull();
    expect(state.heldCarts).toHaveLength(1);
  });

  it('does not show the next person a sale that finishes after the sign-out', () => {
    const state = run(
      start(),
      addItem(item('mine')),
      saleSendingStarted(),
      logout(),
      completeSaleSuccess({ invoice, changeDueCents: 0 })
    );
    expect(state.completedSale).toBeNull();
  });
});
