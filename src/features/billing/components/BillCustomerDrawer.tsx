import { lazy, Suspense } from 'react';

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

/** The bill's customer in full, over the bill. */
export const BillCustomerDrawer = ({ customerKey, opened, onClose }: BillCustomerDrawerProps) => (
  <Suspense fallback={null}>
    <CustomerDetailDrawer customerKey={opened ? customerKey : null} onClose={onClose} back={null} />
  </Suspense>
);
