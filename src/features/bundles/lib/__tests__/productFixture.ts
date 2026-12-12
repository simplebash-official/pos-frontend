import type { PriceTier, Product } from '@/features/inventory/types';

export const tier = (
  sellingPriceCents: number,
  quantity: number,
  oldestReceivedAt = '2026-10-01T00:00:00Z'
): PriceTier => ({ sellingPriceCents, quantity, oldestReceivedAt });

export const product = (
  key: string,
  priceTiers: PriceTier[],
  over?: Partial<Product>
): Product => ({
  id: `id_${key}`,
  key,
  name: `Name ${key}`,
  sku: `SKU-${key}`,
  category: 'Cat',
  categoryKey: 'cat_1',
  subcategory: 'Sub',
  subcategoryKey: 'sub_1',
  lastDelivery: null,
  priceTiers,
  stockQuantity: priceTiers.reduce((sum, t) => sum + t.quantity, 0),
  minStockThreshold: null,
  isSerialized: false,
  isService: false,
  servicePriceCents: null,
  warranty: { coverage: { kind: 'none' } },
  ...over,
});
