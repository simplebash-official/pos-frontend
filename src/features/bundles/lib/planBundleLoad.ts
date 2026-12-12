import { availableTiers, type TierWithRoom } from '@/features/inventory/lib/priceTiers';
import type { PriceTier, Product } from '@/features/inventory/types';
import type { BundleItem } from '../types';

/** Units of each product the sale already holds, by product id and then selling price. */
export type ReservedByProduct = ReadonlyMap<string, ReadonlyMap<number, number>>;

/** One cart line the bundle adds. */
export interface PlannedLine {
  product: Product;
  tier: PriceTier;
  quantity: number;
}

/** A product that came in at several prices: the cashier says which to sell first. */
export interface TierDecision {
  product: Product;
  /** How many units will be added in all (what the bundle asks, or what there is). */
  quantity: number;
  /** The prices with stock left for this sale, oldest delivery first. */
  tiers: TierWithRoom[];
}

export type SkipReason = 'removed' | 'out_of_stock' | 'partly_available';

/** A bundle item that could not be added in full. */
export interface SkippedItem {
  productKey: string;
  /** The product's name, or `null` when it no longer exists. */
  name: string | null;
  reason: SkipReason;
  wanted: number;
  /** What was added anyway (0 unless the item was partly available). */
  added: number;
}

export interface BundleLoadPlan {
  /** Lines that can be added now, one per price. */
  lines: PlannedLine[];
  /** Products still waiting for the cashier's price choice; their lines are not in `lines` yet. */
  decisions: TierDecision[];
  skipped: SkippedItem[];
}

const oldestFirst = (a: TierWithRoom, b: TierWithRoom) =>
  a.oldestReceivedAt < b.oldestReceivedAt ? -1 : a.oldestReceivedAt > b.oldestReceivedAt ? 1 : 0;

/**
 * How `quantity` units are taken from `tiers`: the price the cashier chose first, then the
 * rest oldest delivery first. Never takes more than a price has left; the total is capped at
 * what all the prices hold together.
 */
export const splitAcrossTiers = (
  tiers: TierWithRoom[],
  quantity: number,
  firstPriceCents: number
): { tier: TierWithRoom; quantity: number }[] => {
  const first = tiers.filter((tier) => tier.sellingPriceCents === firstPriceCents);
  const rest = tiers.filter((tier) => tier.sellingPriceCents !== firstPriceCents).sort(oldestFirst);
  const split: { tier: TierWithRoom; quantity: number }[] = [];
  let remaining = quantity;
  for (const tier of [...first, ...rest]) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, tier.left);
    if (take > 0) split.push({ tier, quantity: take });
    remaining -= take;
  }
  return split;
};

/**
 * Works out what loading a bundle into the current sale does, without touching it.
 *
 * Removed and out-of-stock products are skipped, never added as a red line; a short count adds
 * what exists. A product at several prices needs the cashier's choice in `choices` (its key and
 * the price to take first); until it has one it is listed in `decisions`. A service item has one
 * price and no stock to check.
 */
export const planBundleLoad = (
  items: BundleItem[],
  productsByKey: ReadonlyMap<string, Product>,
  reserved: ReservedByProduct,
  choices: ReadonlyMap<string, number>
): BundleLoadPlan => {
  const plan: BundleLoadPlan = { lines: [], decisions: [], skipped: [] };
  for (const item of items) {
    const product = productsByKey.get(item.productKey);
    if (product === undefined) {
      plan.skipped.push({
        productKey: item.productKey,
        name: null,
        reason: 'removed',
        wanted: item.quantity,
        added: 0,
      });
      continue;
    }
    if (product.isService) {
      plan.lines.push({ product, tier: product.priceTiers[0], quantity: item.quantity });
      continue;
    }
    const tiers = availableTiers(product.priceTiers, reserved.get(product.id) ?? new Map());
    const room = tiers.reduce((sum, tier) => sum + tier.left, 0);
    if (room === 0) {
      plan.skipped.push({
        productKey: item.productKey,
        name: product.name,
        reason: 'out_of_stock',
        wanted: item.quantity,
        added: 0,
      });
      continue;
    }
    const quantity = Math.min(item.quantity, room);
    if (quantity < item.quantity) {
      plan.skipped.push({
        productKey: item.productKey,
        name: product.name,
        reason: 'partly_available',
        wanted: item.quantity,
        added: quantity,
      });
    }
    if (tiers.length === 1) {
      plan.lines.push({ product, tier: tiers[0], quantity });
      continue;
    }
    const choice = choices.get(item.productKey);
    if (choice === undefined) {
      plan.decisions.push({ product, quantity, tiers });
      continue;
    }
    for (const part of splitAcrossTiers(tiers, quantity, choice)) {
      plan.lines.push({ product, tier: part.tier, quantity: part.quantity });
    }
  }
  return plan;
};
