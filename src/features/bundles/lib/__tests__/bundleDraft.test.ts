import { describe, expect, it } from 'vitest';
import type { CartItem } from '@/store/slices/cartSlice';
import { bundleDraftFromCart } from '../bundleDraft';

const line = (over: Partial<CartItem>): CartItem => ({
  id: 'l',
  productId: 'p',
  productKey: 'prod_a',
  name: 'A',
  unitPriceCents: 100,
  quantity: 1,
  discount: null,
  sourceType: 'retail',
  ...over,
});

describe('bundleDraftFromCart', () => {
  it('adds up one product sold at two prices', () => {
    const draft = bundleDraftFromCart([
      line({ id: '1', quantity: 2, unitPriceCents: 100 }),
      line({ id: '2', quantity: 3, unitPriceCents: 120 }),
      line({ id: '3', productKey: 'prod_b', quantity: 1 }),
    ]);
    expect(draft.items).toEqual([
      { productKey: 'prod_a', quantity: 5 },
      { productKey: 'prod_b', quantity: 1 },
    ]);
    expect(draft.excluded).toEqual([]);
  });

  it('leaves out serial units, tickets and charges and says why', () => {
    const draft = bundleDraftFromCart([
      line({ serialNumbers: ['S1'], name: 'Phone' }),
      line({ sourceType: 'repair', productKey: undefined, name: 'Repair REP-1' }),
      line({ sourceType: 'charge', productKey: undefined, name: 'Delivery' }),
    ]);
    expect(draft.items).toEqual([]);
    expect(draft.excluded).toEqual([
      { name: 'Phone', reason: 'serial' },
      { name: 'Repair REP-1', reason: 'not_a_product' },
      { name: 'Delivery', reason: 'not_a_product' },
    ]);
  });
});
