import type { Product } from '@/features/inventory/types';
import type { CartItem } from '@/store/slices/cartSlice';

/**
 * What is really left for each bill line whose stock figure is out of date, by line id. A line
 * keeps the figure from when it was added, which another till (or a day on hold) makes wrong. A
 * price that is not one of the product's own, such as a quotation's, counts all of its stock.
 */
export const staleStock = (items: CartItem[], products: Product[]): Record<string, number> => {
  const byKey = new Map(products.map((product) => [product.key, product]));
  const stale: Record<string, number> = {};
  for (const item of items) {
    const product = item.productKey === undefined ? undefined : byKey.get(item.productKey);
    if (item.stockQuantity === undefined || product === undefined || product.isService) continue;
    const tier = product.priceTiers.find(
      (candidate) => candidate.sellingPriceCents === item.unitPriceCents
    );
    const left = tier === undefined ? product.stockQuantity : tier.quantity;
    if (left !== item.stockQuantity) stale[item.id] = left;
  }
  return stale;
};
