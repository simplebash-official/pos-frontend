import { describe, expect, it } from 'vitest';
import cartReducer, {
  clearAppliedAdvances,
  selectAdvanceCents,
  selectAppliedAdvances,
  setAppliedAdvance,
  startNewSale,
} from '../cartSlice';

const empty = cartReducer(undefined, { type: 'init' });
const wrap = (cart: typeof empty) => ({ cart });

describe('advances applied to the cart', () => {
  it('adds, replaces and removes one advance at a time', () => {
    let cart = cartReducer(empty, setAppliedAdvance({ advanceKey: 'a1', amountCents: 3000 }));
    cart = cartReducer(cart, setAppliedAdvance({ advanceKey: 'a2', amountCents: 2000 }));
    expect(selectAdvanceCents(wrap(cart))).toBe(5000);
    cart = cartReducer(cart, setAppliedAdvance({ advanceKey: 'a1', amountCents: 1000 }));
    expect(selectAppliedAdvances(wrap(cart))).toHaveLength(2);
    expect(selectAdvanceCents(wrap(cart))).toBe(3000);
    cart = cartReducer(cart, setAppliedAdvance({ advanceKey: 'a2', amountCents: 0 }));
    expect(selectAppliedAdvances(wrap(cart))).toEqual([{ advanceKey: 'a1', amountCents: 1000 }]);
  });

  it('clears them on request and when a new sale starts', () => {
    const cart = cartReducer(empty, setAppliedAdvance({ advanceKey: 'a1', amountCents: 3000 }));
    expect(selectAppliedAdvances(wrap(cartReducer(cart, clearAppliedAdvances())))).toEqual([]);
    expect(selectAppliedAdvances(wrap(cartReducer(cart, startNewSale())))).toEqual([]);
  });
});
