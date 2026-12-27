import type { SearchTerm } from '@/shared/lib/search';

/** Opens a bill over the drawer. `rowKey` says which row shows that it is on its way. */
export interface BillOpener {
  /** The row whose bill is being fetched; `null` when none is. */
  openingRow: string | null;
  openBill: (rowKey: string, invoiceKey: string, then: 'view' | 'pay') => void;
}

/** What is being looked for in the customer's history. */
export interface HistorySearch {
  /** Empty while nothing is typed. */
  terms: readonly SearchTerm[];
  clear: () => void;
}
