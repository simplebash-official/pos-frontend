import type { CartItem } from '@/store/slices/cartSlice';
import type { BundleItem } from '../types';

export type ExcludedReason = 'not_a_product' | 'serial';

export interface ExcludedLine {
  name: string;
  reason: ExcludedReason;
}

export interface BundleDraft {
  items: BundleItem[];
  /** Cart lines a bundle cannot hold, with why, so the person is told instead of surprised. */
  excluded: ExcludedLine[];
}

/**
 * The bundle a cart would make: each product once, its units added up across price lines.
 * Job tickets, one-time charges and serial-tracked units stay out (a saved list cannot give a
 * serial number per unit).
 */
export const bundleDraftFromCart = (cart: readonly CartItem[]): BundleDraft => {
  const quantities = new Map<string, number>();
  const excluded: ExcludedLine[] = [];
  for (const line of cart) {
    const isProduct =
      (line.sourceType === undefined || line.sourceType === 'retail') &&
      line.productKey !== undefined;
    if (!isProduct) {
      excluded.push({ name: line.name, reason: 'not_a_product' });
      continue;
    }
    if (line.serialNumbers !== undefined) {
      excluded.push({ name: line.name, reason: 'serial' });
      continue;
    }
    const key = line.productKey as string;
    quantities.set(key, (quantities.get(key) ?? 0) + line.quantity);
  }
  return {
    items: [...quantities].map(([productKey, quantity]) => ({ productKey, quantity })),
    excluded,
  };
};
