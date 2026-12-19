import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/calculations/currency';
import { Text } from '@mantine/core';
import { useCustomerAdvances } from '../hooks/useAdvances';
import { heldTotal } from '../lib/advanceView';
import { AdvancePanel } from './AdvancePanel';
import type { AdvanceCustomer } from './TakeAdvanceModal';

export interface CustomerAdvancesProps {
  customer: AdvanceCustomer;
  /** Told when a window of this card opens or closes, so a drawer around it ignores Escape. */
  onNestedWindowChange: (open: boolean) => void;
}

/** Every advance a customer has paid, with what the shop still holds for them. */
export const CustomerAdvances = ({ customer, onNestedWindowChange }: CustomerAdvancesProps) => {
  const advances = useCustomerAdvances(customer.key);
  const list = advances.data === undefined ? undefined : advances.data.advances;
  return (
    <AdvancePanel
      title={t('Advance paid')}
      advances={list}
      loading={advances.isLoading}
      customer={customer}
      canTake
      summary={
        list === undefined ? undefined : (
          <Text size="sm">
            {t('Held for this customer:')} <b>{formatMoney(heldTotal(list))}</b>
          </Text>
        )
      }
      onNestedWindowChange={onNestedWindowChange}
    />
  );
};
