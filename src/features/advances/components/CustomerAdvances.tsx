import { t } from '@/shared/i18n/t';
import { useCustomerAdvances } from '../hooks/useAdvances';
import { AdvancePanel, type AdvanceSearch } from './AdvancePanel';
import type { AdvanceCustomer } from './TakeAdvanceModal';

export interface CustomerAdvancesProps {
  customer: AdvanceCustomer;
  /** Told when a window of this card opens or closes, so a drawer around it ignores Escape. */
  onNestedWindowChange: (open: boolean) => void;
  search: AdvanceSearch;
}

/** Every advance a customer has paid, with what the shop still holds for them. */
export const CustomerAdvances = ({
  customer,
  onNestedWindowChange,
  search,
}: CustomerAdvancesProps) => {
  const advances = useCustomerAdvances(customer.key);
  const list = advances.data === undefined ? undefined : advances.data.advances;
  return (
    <AdvancePanel
      title={t('Advance paid')}
      heldLabel={t('Held for this customer')}
      advances={list}
      loading={advances.isLoading}
      customer={customer}
      canTake
      onNestedWindowChange={onNestedWindowChange}
      search={search}
    />
  );
};
