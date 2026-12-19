import { Badge } from '@mantine/core';
import { PERMISSIONS } from '@/constants/permissions';
import { formatMoney } from '@/shared/calculations/currency';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import { useCustomerAdvances } from '../hooks/useAdvances';
import { heldTotal } from '../lib/advanceView';

/** "Held Rs X": what the shop keeps for this customer from advances; nothing when none. */
export const HeldAdvanceChip = ({ customerKey }: { customerKey: string | null }) => {
  const mayView = useHasPermission(PERMISSIONS.ADVANCES_VIEW);
  const advances = useCustomerAdvances(mayView ? customerKey : null);
  if (advances.data === undefined) return null;
  const held = heldTotal(advances.data.advances);
  if (held <= 0) return null;
  return (
    <Badge size="xs" color="ok" variant="light" radius="xl" fw={600} style={{ flexShrink: 0 }}>
      {t('Held')} {formatMoney(held)}
    </Badge>
  );
};
