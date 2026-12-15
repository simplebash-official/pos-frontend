import { Paper } from '@mantine/core';
import { IconBoxMultiple, IconPackage } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { FilterTabs, type FilterTab } from '@/shared/components/FilterTabs';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { ACCENT } from '@/styles/colors';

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
  const tabs: FilterTab<InventorySection>[] = [
    { value: 'items', label: t('Items'), count: undefined, icon: IconPackage, tone: 'brand' },
    {
      value: 'bundles',
      label: t('Bundles'),
      count: undefined,
      icon: IconBoxMultiple,
      tone: ACCENT.everything,
    },
  ];
  return (
    <Paper
      p={0}
      withBorder
      mb="md"
      style={{
        backgroundColor: 'var(--bg-card)',
        overflow: 'hidden',
        width: isMobile ? '100%' : 'fit-content',
      }}
    >
      <FilterTabs
        tabs={tabs}
        value={active}
        onChange={(section) => navigate(PATHS[section])}
        ariaLabel={t('Items and bundles')}
        layoutId="inventory-section-highlight"
        divider={false}
      />
    </Paper>
  );
};
