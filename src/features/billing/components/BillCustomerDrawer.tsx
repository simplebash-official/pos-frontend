import { lazy, Suspense, useEffect } from 'react';
import { useCustomer } from '@/features/customers/hooks/useCustomerLedger';
import { useCartCustomer } from '../hooks/useCart';

const CustomerDetailDrawer = lazy(() =>
  import('@/features/customers/components/CustomerDetailDrawer').then((m) => ({
    default: m.CustomerDetailDrawer,
  }))
);

export interface BillCustomerDrawerProps {
  /** The customer on the bill. */
  customerKey: string;
  opened: boolean;
  onClose: () => void;
}

/**
 * The bill's customer in full, over the bill. A payment taken or a return made from here changes
 * what they owe, so the balance on the bill follows.
 */
export const BillCustomerDrawer = ({ customerKey, opened, onClose }: BillCustomerDrawerProps) => {
  const { customerName, customerPhone, customerAddress, customerBalanceCents, attachCustomer } =
    useCartCustomer();
  const { data: customer } = useCustomer(customerKey);
  const balanceCents = customer?.outstandingBalanceCents;

  useEffect(() => {
    if (balanceCents === undefined || balanceCents === customerBalanceCents) return;
    attachCustomer(customerKey, customerName, customerPhone, customerAddress, balanceCents);
  }, [
    attachCustomer,
    balanceCents,
    customerAddress,
    customerBalanceCents,
    customerKey,
    customerName,
    customerPhone,
  ]);

  return (
    <Suspense fallback={null}>
      <CustomerDetailDrawer customerKey={opened ? customerKey : null} onClose={onClose} />
    </Suspense>
  );
};
