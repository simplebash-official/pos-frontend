import { describe, expect, it } from 'vitest';
import type { Product } from '@/features/inventory/types';
import type { CartItem } from '@/store/slices/cartSlice';
import { staleStock } from '../freshStock';

const product = (patch: object) =>
  ({
    key: 'prod_1',
    isService: false,
    stockQuantity: 7,
    priceTiers: [
      { sellingPriceCents: 1_000, quantity: 5 },
      { sellingPriceCents: 1_200, quantity: 2 },
    ],
    ...patch,
  }) as Product;
const line = (patch: Partial<CartItem>) =>
  ({
    id: 'line-1',
    productKey: 'prod_1',
    sourceType: 'retail',
    unitPriceCents: 1_000,
    quantity: 1,
    stockQuantity: 9,
    ...patch,
  }) as CartItem;

describe('staleStock', () => {
  it("answers what is left at the line's own price", () => {
    expect(staleStock([line({})], [product({})])).toEqual({ 'line-1': 5 });
    expect(staleStock([line({ unitPriceCents: 1_200 })], [product({})])).toEqual({ 'line-1': 2 });
  });

  it("answers the product's stock for a price of its own, such as a quotation's", () => {
    expect(staleStock([line({ unitPriceCents: 900 })], [product({})])).toEqual({ 'line-1': 7 });
  });

  it('answers nothing for lines that are right already or have no stock', () => {
    const items = [
      line({ stockQuantity: 5 }),
      line({ id: 'service', stockQuantity: undefined }),
      line({ id: 'job', sourceType: 'repair', productKey: undefined, stockQuantity: undefined }),
      line({ id: 'gone', productKey: 'prod_deleted' }),
    ];
    expect(staleStock(items, [product({})])).toEqual({});
  });
});
