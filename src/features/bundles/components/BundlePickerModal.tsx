import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Group,
  Loader,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  UnstyledButton,
} from '@mantine/core';
import { IconChevronRight, IconPackage, IconPackages, IconSearch } from '@tabler/icons-react';
import { cartItemFromProduct } from '@/features/billing/lib/cartItemFromProduct';
import { useCartItems } from '@/features/billing/hooks/useCart';
import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { MotionModal } from '@/shared/components/MotionModal';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { notify } from '@/shared/notify';
import { useAllBundles } from '../hooks/useBundles';
import { bundleDraftFromCart } from '../lib/bundleDraft';
import { planBundleLoad, type PlannedLine } from '../lib/planBundleLoad';
import type { Bundle } from '../types';
import { BundleFormModal } from './BundleFormModal';
import { BundleLoadStepper } from './BundleLoadStepper';

export interface BundlePickerModalProps {
  opened: boolean;
  onClose: () => void;
}

/** Adds one of the shop's bundles to the current bill, or saves the bill as a new one. */
export const BundlePickerModal = ({ opened, onClose }: BundlePickerModalProps) => {
  const isMobile = useIsMobile();
  const { data: bundles, isLoading } = useAllBundles({ enabled: opened });
  const { data: products } = useAllProducts({ enabled: opened });
  const { add, activeItems, reservedQuantityByProductPrice } = useCartItems();
  const canManage = useHasPermission(PERMISSIONS.BUNDLES_MANAGE);
  const [saving, setSaving] = useState(false);
  // The window stays until framer-motion has played the way out; only then is `onClose` called.
  const [closing, setClosing] = useState(false);
  const dismiss = () => setClosing(true);
  const draft = useMemo(() => bundleDraftFromCart(activeItems), [activeItems]);
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<Bundle | null>(null);

  const byKey = useMemo(() => new Map(products.map((p) => [p.key, p])), [products]);
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    const all = bundles === undefined ? [] : bundles;
    return term === '' ? all : all.filter((b) => b.name.toLowerCase().includes(term));
  }, [bundles, search]);

  const plan = useMemo(
    () =>
      chosen === null
        ? null
        : planBundleLoad(chosen.items, byKey, reservedQuantityByProductPrice, new Map()),
    [chosen, byKey, reservedQuantityByProductPrice]
  );

  const finish = (lines: PlannedLine[]) => {
    for (const line of lines) add(cartItemFromProduct(line.product, line.tier, line.quantity));
    notify.success({
      title: t('Bundle added'),
      message: `${chosen === null ? '' : chosen.name}: ${lines.length} ${t('items')}`,
    });
    dismiss();
  };

  const handlePick = (bundle: Bundle) => {
    const quick = planBundleLoad(bundle.items, byKey, reservedQuantityByProductPrice, new Map());
    if (quick.decisions.length === 0 && quick.skipped.length === 0) {
      for (const line of quick.lines) {
        add(cartItemFromProduct(line.product, line.tier, line.quantity));
      }
      notify.success({
        title: t('Bundle added'),
        message: `${bundle.name}: ${quick.lines.length} ${t('items')}`,
      });
      dismiss();
      return;
    }
    setChosen(bundle);
  };

  // The form takes the list's place: two stacked windows would both close on one Escape.
  if (saving) {
    return (
      <BundleFormModal
        opened={opened}
        bundle={null}
        initialItems={draft.items}
        excluded={draft.excluded}
        onClose={() => setSaving(false)}
        onSaved={onClose}
      />
    );
  }

  return (
    <MotionModal
      opened={opened && !closing}
      onClose={dismiss}
      onClosed={onClose}
      title={chosen === null ? t('Bundles') : chosen.name}
      size="lg"
    >
      {chosen !== null && plan !== null ? (
        <BundleLoadStepper
          items={chosen.items}
          productsByKey={byKey}
          reserved={reservedQuantityByProductPrice}
          decisions={plan.decisions}
          onConfirm={finish}
          onCancel={() => setChosen(null)}
        />
      ) : (
        <Stack gap="sm">
          {canManage && (
            <Stack gap={4}>
              <Button
                variant="light"
                h={44}
                leftSection={<IconPackage size={16} />}
                disabled={draft.items.length === 0}
                onClick={() => setSaving(true)}
                data-log-id="billing.save-as-bundle"
              >
                {t('Save this bill as a bundle')}
                {draft.items.length > 0 && ` · ${draft.items.length} ${t('items')}`}
              </Button>
              {draft.items.length === 0 && (
                <Text size="xs" c="dimmed">
                  {t('Nothing on this bill can go in a bundle.')}
                </Text>
              )}
            </Stack>
          )}
          <TextInput
            placeholder={t('Search bundles')}
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            data-autofocus={isMobile ? undefined : true}
            styles={{ input: { fontSize: isMobile ? 16 : undefined } }}
          />
          {isLoading && <Loader size="sm" />}
          {!isLoading && shown.length === 0 && (
            <Text size="sm" c="dimmed">
              {t('No bundles yet. A manager can make one from the Bundles page.')}
            </Text>
          )}
          {shown.map((bundle) => {
            const outOfStock = planBundleLoad(
              bundle.items,
              byKey,
              reservedQuantityByProductPrice,
              new Map()
            ).skipped.filter((item) => item.reason === 'out_of_stock').length;
            return (
              <UnstyledButton
                key={bundle.key}
                className="picker-card"
                p="sm"
                onClick={() => handlePick(bundle)}
                style={{ borderRadius: 'var(--mantine-radius-default)' }}
              >
                <Group gap="sm" wrap="nowrap">
                  <ThemeIcon variant="light" color="blue" size={44}>
                    <IconPackages size={22} />
                  </ThemeIcon>
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text fw={700}>{bundle.name}</Text>
                    <Text size="xs" fw={600} c="dimmed">
                      {bundle.items.length} {t('items')}
                      {outOfStock > 0 && (
                        <Text span inherit c="red">
                          {' '}
                          · {outOfStock} {t('out of stock')}
                        </Text>
                      )}
                    </Text>
                    <Text size="xs" c="dimmed" lineClamp={2}>
                      {bundle.items
                        .map((item) => {
                          const product = byKey.get(item.productKey);
                          return product === undefined ? t('Removed item') : product.name;
                        })
                        .join(', ')}
                    </Text>
                  </Box>
                  <IconChevronRight size={18} color="var(--text-muted)" />
                </Group>
              </UnstyledButton>
            );
          })}
        </Stack>
      )}
    </MotionModal>
  );
};
