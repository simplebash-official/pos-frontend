/** Opens a bill over the drawer. `rowKey` says which row shows that it is on its way. */
export interface BillOpener {
  /** The row whose bill is being fetched; `null` when none is. */
  openingRow: string | null;
  openBill: (rowKey: string, invoiceKey: string, then: 'view' | 'pay') => void;
}
