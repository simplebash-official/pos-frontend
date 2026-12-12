import { t } from '@/shared/i18n/t';
import { toCents } from '@/shared/lib/money';
import type { CompleteSaleCostPayment } from '../api/invoicesApi';
import type { ChargeCost, ChargePaidFrom } from '../types';

/** What a charge cost and how that was paid, as typed. */
export interface ChargeCostDraft {
  costPrice: number | '';
  paidFrom: ChargePaidFrom | null;
  /** `YYYY-MM-DD`, or empty; only used when the cost is not paid yet. */
  dueDate: string;
}

/** A one-time charge as typed: something billed with no stock, barcode or category behind it. */
export interface ChargeDraft extends ChargeCostDraft {
  name: string;
  unitPrice: number | '';
  quantity: number | '';
}

export type ChargeErrors = Partial<Record<keyof ChargeDraft, string>>;

/** What goes to the cart for a validated charge; money in cents. */
export interface ChargeLine {
  name: string;
  unitPriceCents: number;
  quantity: number;
  cost: ChargeCost;
}

export const emptyCostDraft: ChargeCostDraft = { costPrice: '', paidFrom: null, dueDate: '' };

export const validateChargeCost = (draft: ChargeCostDraft): ChargeErrors => {
  if (draft.costPrice === '' || draft.costPrice < 0) {
    return { costPrice: t('Enter what it cost you, or 0 if nothing') };
  }
  if (toCents(draft.costPrice) > 0 && draft.paidFrom === null) {
    return { paidFrom: t('Choose how you paid for it') };
  }
  return {};
};

export const validateCharge = (draft: ChargeDraft): ChargeErrors => {
  const errors: ChargeErrors = validateChargeCost(draft);
  if (draft.name.trim() === '') errors.name = t('Enter what the charge is for');
  if (draft.unitPrice === '' || draft.unitPrice < 0) {
    errors.unitPrice = t('Enter the price, or 0 to give it free');
  }
  if (draft.quantity === '' || !Number.isInteger(draft.quantity) || draft.quantity < 1) {
    errors.quantity = t('Enter how many, at least 1');
  }
  return errors;
};

/** The cost kept on the cart line for a validated draft. A charge that cost nothing has no payment. */
export const buildChargeCost = (draft: ChargeCostDraft): ChargeCost => {
  if (draft.costPrice === '') throw new Error('buildChargeCost needs a validated draft');
  const unitCostCents = toCents(draft.costPrice);
  if (unitCostCents === 0) return { unitCostCents, paidFrom: null };
  if (draft.paidFrom === null) throw new Error('buildChargeCost needs a validated draft');
  return draft.paidFrom === 'unpaid' && draft.dueDate !== ''
    ? { unitCostCents, paidFrom: draft.paidFrom, dueDate: draft.dueDate }
    : { unitCostCents, paidFrom: draft.paidFrom };
};

/** A cart line's cost payment as the sale sends it; the drawer is this register's. */
export const costPaymentOf = (
  cost: ChargeCost,
  terminalId: string
): CompleteSaleCostPayment | undefined => {
  const { paidFrom, dueDate } = cost;
  if (paidFrom === null) return undefined;
  if (paidFrom === 'drawer') return { paidFrom, terminalId };
  if (paidFrom === 'unpaid') return { paidFrom, dueDate };
  return { paidFrom };
};

/** The charge line for a validated draft. */
export const buildChargeLine = (draft: ChargeDraft): ChargeLine => {
  if (draft.unitPrice === '' || draft.quantity === '') {
    throw new Error('buildChargeLine needs a validated draft');
  }
  return {
    name: draft.name.trim(),
    unitPriceCents: toCents(draft.unitPrice),
    quantity: draft.quantity,
    cost: buildChargeCost(draft),
  };
};

/** The line total in cents, or `null` until both the price and the quantity are in. */
export const chargeTotalCents = (draft: ChargeDraft): number | null =>
  draft.unitPrice === '' || draft.quantity === ''
    ? null
    : toCents(draft.unitPrice) * draft.quantity;
