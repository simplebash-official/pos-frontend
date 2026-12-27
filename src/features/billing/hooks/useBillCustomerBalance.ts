import { useLedgerSummary } from '@/features/customers/hooks/useCustomerLedger';
import { useAppSelector } from '@/store/hooks';
import { selectCustomerInfo } from '@/store/slices/cartSlice';

/**
 * What the customer on the bill already owes, from their ledger: 0 for a walk-in, `undefined`
 * while it is not known (still loading, or it could not be read).
 */
export const useBillCustomerBalance = (): number | undefined => {
  const { id } = useAppSelector(selectCustomerInfo);
  const summary = useLedgerSummary(id);
  if (id === null) return 0;
  return summary.isSuccess ? summary.data.balanceDueCents : undefined;
};
