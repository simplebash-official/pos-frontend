import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import { Button } from '@mantine/core';
import { IconPackage } from '@tabler/icons-react';
import { useCartItems } from '@/features/billing/hooks/useCart';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { bundleDraftFromCart } from '../lib/bundleDraft';
import { BundleFormModal } from './BundleFormModal';

/** Saves what is in the cart as a new bundle. Admin and Manager only. */
export const SaveCartAsBundleButton = () => {
  const canManage = useHasPermission(PERMISSIONS.BUNDLES_MANAGE);
  const { activeItems } = useCartItems();
  const [opened, setOpened] = useState(false);
  const draft = useMemo(() => bundleDraftFromCart(activeItems), [activeItems]);
  if (!canManage) return null;
  return (
    <>
      <Button
        size="xs"
        variant="light"
        color="blue"
        leftSection={<IconPackage size={14} />}
        disabled={draft.items.length === 0}
        onClick={() => setOpened(true)}
        style={{ height: 30, paddingLeft: 10, paddingRight: 10, fontWeight: 600 }}
        data-log-id="billing.save-as-bundle"
      >
        {t('Save as bundle')}
      </Button>
      {opened && (
        <BundleFormModal
          opened
          bundle={null}
          initialItems={draft.items}
          excluded={draft.excluded}
          onClose={() => setOpened(false)}
          onSaved={() => setOpened(false)}
        />
      )}
    </>
  );
};
