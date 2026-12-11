import type { CartItem } from '@/store/slices/cartSlice';

/** A repair or print ticket: always one unit, and the customer is asked about handing it over. */
export const isTicketLine = (item: CartItem): boolean =>
  item.sourceType === 'repair' || item.sourceType === 'print';

/** More of a stock item on the bill than the shop has. */
export const isStockShort = (item: CartItem): boolean =>
  (item.sourceType || 'retail') === 'retail' &&
  typeof item.stockQuantity === 'number' &&
  item.quantity > item.stockQuantity;
