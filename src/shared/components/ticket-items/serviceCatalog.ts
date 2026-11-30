import type { ProductWarranty } from '@/features/warranties';
import type { ApiError } from '@/shared/types/common';

/** One of the shop's ready-made services, as the shared settings screen shows it. */
export interface CatalogService {
  key: string;
  name: string;
  /** The usual charge: a repair's fee, or the price of one unit of print work. */
  priceCents: number;
  /** What the work usually costs the shop (for print work, one unit); `undefined` when none. */
  costCents: number | undefined;
  warranty: ProductWarranty;
  /** A hidden service stays on old jobs but is not offered on new ones. */
  active: boolean;
  /** Which saved copy this is; a save names it, so a newer change is never overwritten. */
  version: number;
}

export type CatalogServiceInput = Omit<CatalogService, 'key' | 'version'>;

/** The words that differ between the shop's service lists. */
export interface ServiceCatalogCopy {
  title: string;
  description: string;
  /** Shown before any service exists. */
  empty: string;
  /** The word before the price on a service's card ("Fee"). */
  priceLabel: string;
  priceFieldLabel: string;
  /** The word before the cost on a service's card ("Cost to shop"). */
  costLabel: string;
  costFieldLabel: string;
  addTitle: string;
  namePlaceholder: string;
  offerLabel: string;
  logId: string;
}

/** Saving to one of the shop's service lists. */
export interface ServiceCatalogActions {
  create: (input: CatalogServiceInput) => Promise<unknown>;
  /** `version` is the copy the person was looking at. */
  update: (key: string, version: number, input: CatalogServiceInput) => Promise<unknown>;
  saving: boolean;
  /** Why the last save failed; `null` when it did not. */
  failure: Pick<ApiError, 'message' | 'code'> | null;
  /** Forgets the last failure. */
  reset: () => void;
}
