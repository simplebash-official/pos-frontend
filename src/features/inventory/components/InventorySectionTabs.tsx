import { Tabs, rem } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';

export type InventorySection = 'items' | 'bundles';

const PATHS: Record<InventorySection, string> = {
  items: ROUTES.INVENTORY,
  bundles: ROUTES.INVENTORY_BUNDLES,
};

/**
 * Switches between the items list and the bundles list. Only people who can manage bundles
 * see it; for everyone else Items & Stock is the one screen it always was.
 */
export const InventorySectionTabs = ({ active }: { active: InventorySection }) => {
  const canManageBundles = useHasPermission(PERMISSIONS.BUNDLES_MANAGE);
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  if (!canManageBundles) return null;
  const tabStyle = { minHeight: isMobile ? rem(44) : undefined };
  return (
    <Tabs
      value={active}
      onChange={(value) => {
        if (value === 'items' || value === 'bundles') navigate(PATHS[value]);
      }}
      mb="md"
    >
      <Tabs.List aria-label={t('Items and bundles')}>
        <Tabs.Tab value="items" style={tabStyle}>
          {t('Items')}
        </Tabs.Tab>
        <Tabs.Tab value="bundles" style={tabStyle}>
          {t('Bundles')}
        </Tabs.Tab>
      </Tabs.List>
    </Tabs>
  );
};
