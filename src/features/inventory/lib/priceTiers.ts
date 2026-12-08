import { t } from '@/shared/i18n/t';
import {
  calculateProfitRange,
  getTiersWithRoom,
  formatCentsRange,
  type CentsRange,
  type TierWithRoom as CalcTierWithRoom,
} from '@/shared/calculations';
import type { PriceTier, Product } from '../types';

export { formatCentsRange };
export type { CentsRange };

/**
 * The prices a product is in stock at, cheapest to dearest, or the price of its
 * last delivery when it is out of stock. `null` when it was never delivered.
 */
export const sellingPriceRange = (product: Product): CentsRange | null => {
  const tiers = product.priceTiers;
  if (tiers.length === 0) {
    if (product.lastDelivery === null) return null;
    const { sellingPriceCents } = product.lastDelivery;
    return { min: sellingPriceCents, max: sellingPriceCents };
  }
  return {
    min: tiers[0].sellingPriceCents,
    max: tiers[tiers.length - 1].sellingPriceCents,
  };
};

/**
 * What the shop paid across the product's in-stock deliveries, for screens
 * only an Admin or Manager sees. The server leaves the cost out for Staff,
 * so a missing cost here means the screen was reached by someone it was not
 * meant for — fail loudly rather than show a made-up number. `null` when
 * nothing is in stock.
 */
export const shopCostRange = (product: Product): CentsRange | null => {
  if (product.priceTiers.length === 0) return null;
  const mins: number[] = [];
  const maxes: number[] = [];
  for (const tier of product.priceTiers) {
    if (tier.minUnitCostCents === undefined || tier.maxUnitCostCents === undefined) {
      throw new Error(
        `The cost of product ${product.key} was not sent; this view is not for Staff.`
      );
    }
    mins.push(tier.minUnitCostCents);
    maxes.push(tier.maxUnitCostCents);
  }
  return { min: Math.min(...mins), max: Math.max(...maxes) };
};

/** A price tier with how many of its units the current sale has not taken yet. */
export type TierWithRoom = CalcTierWithRoom<PriceTier>;

/**
 * Each tier's units still free for this sale, given how many the cart already
 * holds per selling price (`reservedByPrice`). Tiers keep their order.
 */
export const tiersWithRoom = (
  tiers: PriceTier[],
  reservedByPrice: ReadonlyMap<number, number>
): TierWithRoom[] => getTiersWithRoom(tiers, reservedByPrice);

/**
 * The tiers this sale can still take from. More than one means the cashier
 * has to pick a price, so the catalog flags the card and opens the picker.
 */
export const availableTiers = (
  tiers: PriceTier[],
  reservedByPrice: ReadonlyMap<number, number>
): TierWithRoom[] => tiersWithRoom(tiers, reservedByPrice).filter((tier) => tier.left > 0);

/** The newest delivery of an out-of-stock product, with its cost; not for Staff, like `shopCostRange`. */
export const shopLastDelivery = (product: Product) => {
  if (product.lastDelivery === null) return null;
  const { sellingPriceCents, unitCostCents } = product.lastDelivery;
  if (unitCostCents === undefined) {
    throw new Error(`The cost of product ${product.key} was not sent; this view is not for Staff.`);
  }
  return { sellingPriceCents, unitCostCents };
};

/** The product's price(s) as shown in lists; it has none until its first delivery. */
export const priceText = (product: Product): string => {
  const range = sellingPriceRange(product);
  return range === null ? t('No price yet') : formatCentsRange(range);
};

/** The product's cost(s) for a list Staff never see; the last one, marked, while out of stock. */
export const shopCostText = (product: Product): string => {
  const last = shopLastDelivery(product);
  if (last !== null) {
    const cost = formatCentsRange({ min: last.unitCostCents, max: last.unitCostCents });
    return `${cost} (${t('last')})`;
  }
  const range = shopCostRange(product);
  return range === null ? t('No stock') : formatCentsRange(range);
};

/**
 * Profit per unit across the product's in-stock deliveries — each price less
 * the costs of the deliveries selling at it. Not for Staff, like the cost; `null`
 * when nothing is in stock.
 */
export const profitRange = (product: Product): CentsRange | null => {
  if (shopCostRange(product) === null) return null;
  return calculateProfitRange(product.priceTiers);
};
