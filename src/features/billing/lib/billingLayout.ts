/**
 * Billing screen layouts a login can pick. The ids are what the backend stores
 * per login (`preferences.billingLayout`) and validates against
 * `BILLING_LAYOUT_IDS` in `backend/src/domain/users/domain_users.rs` — keep the two in sync.
 */
export const BILLING_LAYOUTS = ['classic', 'counter'] as const;

export type BillingLayout = (typeof BILLING_LAYOUTS)[number];
