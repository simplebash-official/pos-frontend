import type { PriceTier } from '../types';
import { SOLD_OUT_COLOR, TIER_COLORS } from '@/styles/colors';

export const tierColor = (tiers: PriceTier[], sellingPriceCents: number): string => {
  const index = tiers.findIndex((tier) => tier.sellingPriceCents === sellingPriceCents);
  return index < 0 ? SOLD_OUT_COLOR : TIER_COLORS[index % TIER_COLORS.length];
};
