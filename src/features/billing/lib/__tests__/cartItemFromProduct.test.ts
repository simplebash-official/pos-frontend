import { describe, expect, it } from 'vitest';
import { product, tier } from '@/features/bundles/lib/__tests__/productFixture';
import { cartItemFromProduct } from '../cartItemFromProduct';

describe('cartItemFromProduct', () => {
  it('builds a retail line at the chosen price tier', () => {
    const p = product('a', [{ ...tier(120, 5), minUnitCostCents: 80, maxUnitCostCents: 90 }], {
      warranty: { coverage: { kind: 'lifetime' }, warrantyType: 'shop', terms: null },
    } as never);
    const item = cartItemFromProduct(p, p.priceTiers[0], 2, 'SN1');
    expect(item).toMatchObject({
      productId: 'id_a',
      productKey: 'a',
      unitPriceCents: 120,
      originalUnitPriceCents: 120,
      costRangeCents: { min: 80, max: 90 },
      quantity: 2,
      discount: null,
      sourceType: 'retail',
      stockQuantity: 5,
      serialNumbers: ['SN1'],
      warranty: p.warranty,
    });
  });

  it('gives a service no stock count and no warranty', () => {
    const s = product('s', [tier(500, 0)], { isService: true, servicePriceCents: 500 });
    const item = cartItemFromProduct(s, s.priceTiers[0], 1);
    expect(item.stockQuantity).toBeUndefined();
    expect(item.warranty).toBeUndefined();
    expect(item.serialNumbers).toBeUndefined();
    expect(item.costRangeCents).toBeUndefined();
  });
});
