import { Badge } from '@mantine/core';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { useBillCustomerBalance } from '../hooks/useBillCustomerBalance';

/** What the bill's customer already owes; nothing while that is zero or not known. */
export const OwesBadge = () => {
  const balanceCents = useBillCustomerBalance();
  if (balanceCents === undefined || balanceCents === 0) return null;
  return (
    <Badge size="xs" color="error" variant="light" radius="xl" fw={600} style={{ flexShrink: 0 }}>
      {t('Owes')} {formatMoney(balanceCents)}
    </Badge>
  );
};
