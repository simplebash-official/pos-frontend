import type { CashCategory } from '@/features/billing/types';

export const ITEM_DESCRIPTION_MAX = 100;
export const NOTE_MAX = 200;

/**
 * Whether a cost under this category must say what it was spent on: all but supplier payments and
 * stock purchases, which the supplier and its bills already explain. The server enforces the same
 * rule. Until a category is chosen the box is shown as needed.
 */
export const needsItemDescription = (category: CashCategory | undefined): boolean =>
  category === undefined ||
  (category.movementType !== 'supplier_payment' && category.reportGroup !== 'purchases');
