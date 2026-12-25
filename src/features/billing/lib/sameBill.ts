import type { InvoiceItem } from '@/features/billing/types';
import type { CartItem } from '@/store/slices/cartSlice';

/** A charge has no record behind it, so it goes by its name; its cart id is made up. */
const cartLine = (item: CartItem): string => {
  const sourceType = item.sourceType ?? 'retail';
  const what =
    sourceType === 'charge'
      ? item.name
      : sourceType === 'retail'
        ? item.productKey
        : item.productId;
  return `${sourceType}|${what}|${item.quantity}`;
};

const invoiceLine = (item: InvoiceItem): string =>
  `${item.sourceType}|${item.sourceType === 'charge' ? item.name : item.productId}|${item.quantity}`;

/** Was this invoice made from the bill on the counter? The same lines, in any order. */
export const isSameBill = (cart: CartItem[], invoiceItems: InvoiceItem[]): boolean =>
  cart.map(cartLine).sort().join('\n') === invoiceItems.map(invoiceLine).sort().join('\n');
