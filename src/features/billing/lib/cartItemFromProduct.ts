import type { PriceTier, Product } from '@/features/inventory/types';
import type { CartItem } from '@/store/slices/cartSlice';

/**
 * The retail cart line for `quantity` units of `product` at the price tier `tier` (one line per
 * price). A service has no units to run out of and carries no warranty. `serialNumber` is the
 * one unit of a serial-tracked product.
 */
export const cartItemFromProduct = (
  product: Product,
  tier: PriceTier,
  quantity: number,
  serialNumber?: string
): CartItem => ({
  id: `item-${Date.now()}-${Math.random()}`,
  productId: product.id,
  productKey: product.key,
  name: product.name,
  sku: product.sku,
  category: product.category,
  subcategory: product.subcategory,
  unitPriceCents: tier.sellingPriceCents,
  originalUnitPriceCents: tier.sellingPriceCents,
  costRangeCents:
    tier.minUnitCostCents !== undefined && tier.maxUnitCostCents !== undefined
      ? { min: tier.minUnitCostCents, max: tier.maxUnitCostCents }
      : undefined,
  quantity,
  discount: null,
  sourceType: 'retail',
  stockQuantity: product.isService ? undefined : tier.quantity,
  serialNumbers: serialNumber ? [serialNumber] : undefined,
  warranty: product.isService ? undefined : product.warranty,
});
