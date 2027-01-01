import { useMemo } from 'react';
import { Button, Group, Stack, Text } from '@mantine/core';
import {
  IconBoxMultiple,
  IconCalendarPlus,
  IconCheck,
  IconClock,
  IconEdit,
  IconInfoCircle,
  IconPackage,
  IconStack2,
} from '@tabler/icons-react';
import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { stockStatus } from '@/features/inventory/lib/stockStatus';
import type { Product } from '@/features/inventory/types';
import {
  DrawerAfter,
  DrawerCard,
  DrawerFooter,
  DrawerGrid,
  DrawerHero,
  DrawerMain,
  DrawerRail,
  Figure,
  FooterDelete,
  IconTile,
  InfoRow,
  KpiStrip,
  KpiTile,
  ListRow,
  RichDrawer,
} from '@/shared/components/drawer';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { formatDateTime } from '@/shared/lib/date';
import type { Bundle } from '../types';
import { ACCENT } from '@/styles/colors';

const STOCK_VIEW = {
  out: { color: 'error', label: 'Out of stock' },
  low: { color: 'warn', label: 'Low stock' },
  ok: { color: 'ok', label: 'In stock' },
} as const;

/** Whether the shop holds enough of a product for the bundle's quantity. A service has no stock. */
const isReady = (product: Product | undefined, quantity: number): boolean =>
  product !== undefined && (product.isService || product.stockQuantity >= quantity);

export interface BundleDetailDrawerProps {
  /** The bundle shown; the drawer is closed while this is `null`. */
  bundle: Bundle | null;
  onClose: () => void;
  onEdit: (bundle: Bundle) => void;
  onDelete: (bundle: Bundle) => void;
  /** `false` while a window opened from the drawer is up, so Escape closes only that window. */
  closeOnEscape: boolean;
}

/** What is in one bundle, with Edit and Delete in the footer. */
export const BundleDetailDrawer = ({
  bundle,
  onClose,
  onEdit,
  onDelete,
  closeOnEscape,
}: BundleDetailDrawerProps) => {
  const isMobile = useIsMobile();
  const { data: products } = useAllProducts({ enabled: bundle !== null });
  const byKey = useMemo(() => new Map(products.map((p) => [p.key, p])), [products]);
  const buttonHeight = isMobile ? 44 : undefined;

  return (
    <RichDrawer
      data={bundle}
      opened={bundle !== null}
      onClose={onClose}
      back={null}
      width="wide"
      slide
      closeOnEscape={closeOnEscape}
      title={{
        icon: <IconBoxMultiple size={20} />,
        text: t('Bundle Specifications'),
        subtitle: t('What goes on the bill when you load it'),
      }}
      footer={(row) => (
        <DrawerFooter
          start={
            <FooterDelete
              label={t('Delete')}
              hint={t('Delete this bundle')}
              onClick={() => onDelete(row)}
            />
          }
        >
          <Button variant="default" size="sm" h={buttonHeight} onClick={onClose}>
            {t('Close')}
          </Button>
          <Button
            variant="filled"
            color="brand"
            size="sm"
            h={buttonHeight}
            leftSection={<IconEdit size={16} />}
            onClick={() => onEdit(row)}
          >
            {t('Edit Bundle')}
          </Button>
        </DrawerFooter>
      )}
    >
      {(row) => {
        const units = row.items.reduce((sum, item) => sum + item.quantity, 0);
        const ready = row.items.filter((item) =>
          isReady(byKey.get(item.productKey), item.quantity)
        ).length;
        const missing = row.items.some((item) => !byKey.has(item.productKey));
        const allReady = ready === row.items.length;
        const status = missing
          ? { color: 'error', label: t('Has items that are no longer available') }
          : allReady
            ? { color: 'ok', label: t('Ready to load') }
            : { color: 'warn', label: t('Some items are short') };
        return (
          <DrawerGrid>
            <KpiStrip>
              <KpiTile
                icon={<IconPackage size={16} />}
                color="brand"
                label={t('Items')}
                info={t('How many different items are in this bundle.')}
              >
                <Figure value={String(row.items.length)} color="brand" />
              </KpiTile>
              <KpiTile
                icon={<IconStack2 size={16} />}
                color={ACCENT.units}
                label={t('Units')}
                info={t('How many pieces are in this bundle, counting every item.')}
              >
                <Figure value={String(units)} color={ACCENT.units} />
              </KpiTile>
              <KpiTile
                icon={<IconCheck size={16} />}
                color={status.color}
                label={t('In stock now')}
                info={t('How many of the items have enough stock to sell this bundle now.')}
              >
                <Figure value={`${ready} / ${row.items.length}`} color={status.color} />
              </KpiTile>
            </KpiStrip>

            <DrawerRail>
              <DrawerHero
                accent={ACCENT.units}
                icon={<IconBoxMultiple size={32} />}
                status={status}
                title={row.name}
                subtitle={`${row.items.length} ${t('items')} · ${units} ${t('units')}`}
              />
              <DrawerAfter>
                <DrawerCard label={t('Details')} icon={<IconInfoCircle size={14} />}>
                  <Stack gap="xs">
                    <InfoRow icon={<IconCalendarPlus size={16} />} label={t('Created')}>
                      {formatDateTime(row.createdAt)}
                    </InfoRow>
                    <InfoRow icon={<IconClock size={16} />} label={t('Last Updated')}>
                      {formatDateTime(row.updatedAt)}
                    </InfoRow>
                  </Stack>
                </DrawerCard>
              </DrawerAfter>
            </DrawerRail>

            <DrawerMain>
              <DrawerCard label={t('Items in this bundle')} icon={<IconPackage size={14} />}>
                {row.items.map((item, index) => {
                  const product = byKey.get(item.productKey);
                  const view =
                    product === undefined
                      ? null
                      : product.isService
                        ? { color: 'brand', label: 'Service' }
                        : STOCK_VIEW[stockStatus(product.stockQuantity, product.minStockThreshold)];
                  return (
                    <ListRow
                      key={item.productKey}
                      index={index}
                      first={index === 0}
                      icon={
                        <IconTile color={view === null ? 'error' : view.color} size={32}>
                          <IconPackage size={16} />
                        </IconTile>
                      }
                      title={product === undefined ? t('No longer available') : product.name}
                      meta={
                        product === undefined || view === null ? undefined : (
                          <Group gap={6} wrap="nowrap">
                            <Text span size="xs" fw={600} c={view.color}>
                              {t(view.label)}
                            </Text>
                            {!product.isService && (
                              <Text span size="xs" c="dimmed">
                                {`· ${product.stockQuantity} ${t('left')}`}
                              </Text>
                            )}
                          </Group>
                        )
                      }
                      trailing={
                        <Text size="sm" fw={700}>
                          {`× ${item.quantity}`}
                        </Text>
                      }
                    />
                  );
                })}
              </DrawerCard>
            </DrawerMain>
          </DrawerGrid>
        );
      }}
    </RichDrawer>
  );
};
