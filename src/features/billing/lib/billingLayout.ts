import type { LayoutTier } from '@/shared/hooks/useResponsive';

/**
 * Billing screen layouts a login can pick. The ids are what the backend stores
 * per login (`preferences.billingLayout`) and validates against
 * `BILLING_LAYOUT_IDS` in `backend/src/domain/users/domain_users.rs` — keep the two in sync.
 */
export const BILLING_LAYOUTS = ['classic', 'counter'] as const;

export type BillingLayout = (typeof BILLING_LAYOUTS)[number];

/**
 * What the billing route renders. Counter is a desktop-only layout, so smaller
 * tiers always get the responsive classic regions; on desktop a login that has
 * not picked yet gets the chooser.
 */
export const layoutForTier = (
  tier: LayoutTier,
  chosen: BillingLayout | undefined
): BillingLayout | 'choose' => {
  if (tier !== 'desktop') return 'classic';
  return chosen ?? 'choose';
};
