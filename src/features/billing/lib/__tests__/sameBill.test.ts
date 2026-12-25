import { describe, expect, it } from 'vitest';
import type { InvoiceItem } from '@/features/billing/types';
import type { CartItem } from '@/store/slices/cartSlice';
import { isSameBill } from '../sameBill';

const cable = {
  productId: '65aa',
  productKey: 'prod_1',
  name: 'Cable',
  quantity: 2,
  sourceType: 'retail',
} as CartItem;
const repair = {
  productId: 'rep_1',
  name: 'Screen',
  quantity: 1,
  sourceType: 'repair',
} as CartItem;
const fee = {
  productId: 'charge-9',
  name: 'Delivery',
  quantity: 1,
  sourceType: 'charge',
} as CartItem;
const line = (productId: string, name: string, quantity: number, sourceType: string) =>
  ({ productId, name, quantity, sourceType }) as InvoiceItem;

describe('isSameBill', () => {
  it('recognises the bill an invoice was made from, in any order', () => {
    const lines = [
      line('', 'Delivery', 1, 'charge'),
      line('rep_1', 'Screen replaced', 1, 'repair'),
      line('prod_1', 'Cable 2 m', 2, 'retail'),
    ];
    expect(isSameBill([cable, repair, fee], lines)).toBe(true);
  });

  it('tells a different item, quantity or number of lines apart', () => {
    expect(isSameBill([cable], [line('prod_2', 'Cable', 2, 'retail')])).toBe(false);
    expect(isSameBill([cable], [line('prod_1', 'Cable', 1, 'retail')])).toBe(false);
    expect(isSameBill([cable, fee], [line('prod_1', 'Cable', 2, 'retail')])).toBe(false);
    expect(isSameBill([], [line('prod_1', 'Cable', 2, 'retail')])).toBe(false);
  });
});
