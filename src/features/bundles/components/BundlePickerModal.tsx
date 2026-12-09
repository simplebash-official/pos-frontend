import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import { Box, Loader, Modal, Paper, Stack, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { cartItemFromProduct } from '@/features/billing/lib/cartItemFromProduct';
import { useCartItems } from '@/features/billing/hooks/useCart';
import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { notify } from '@/shared/notify';
import { useAllBundles } from '../hooks/useBundles';
import { planBundleLoad, type PlannedLine } from '../lib/planBundleLoad';
import type { Bundle } from '../types';
import { BundleLoadStepper } from './BundleLoadStepper';

export interface BundlePickerModalProps {
  opened: boolean;
  onClose: () => void;
}

/** Lists the shop's bundles and adds the chosen one to the current bill. */
export const BundlePickerModal = ({ opened, onClose }: BundlePickerModalProps) => {
  const isMobile = useIsMobile();
  const { data: bundles, isLoading } = useAllBundles({ enabled: opened });
  const { data: products } = useAllProducts({ enabled: opened });
  const { add, reservedQuantityByProductPrice } = useCartItems();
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
    setChosen(null);
    onClose();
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
      onClose();
      return;
    }
    setChosen(bundle);
  };

  const close = () => {
    setChosen(null);
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={close}
      title={
        <Text fw={700} size="lg">
          {chosen === null ? t('Add a bundle') : chosen.name}
        </Text>
      }
      size="md"
      centered
      fullScreen={isMobile}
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
          <TextInput
            placeholder={t('Search bundles')}
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            styles={{ input: { fontSize: isMobile ? 16 : undefined } }}
          />
          {isLoading && <Loader size="sm" />}
          {!isLoading && shown.length === 0 && (
            <Text size="sm" c="dimmed">
              {t('No bundles yet. A manager can make one from the Bundles page.')}
            </Text>
          )}
          {shown.map((bundle) => (
            <UnstyledButton key={bundle.key} onClick={() => handlePick(bundle)}>
              <Paper p="sm" withBorder style={{ minHeight: isMobile ? 44 : undefined }}>
                <Box>
                  <Text fw={600}>{bundle.name}</Text>
                  <Text size="xs" c="dimmed" lineClamp={1}>
                    {bundle.items.length} {t('items')} ·{' '}
                    {bundle.items
                      .map((item) => {
                        const product = byKey.get(item.productKey);
                        return product === undefined ? t('Removed item') : product.name;
                      })
                      .join(', ')}
                  </Text>
                </Box>
              </Paper>
            </UnstyledButton>
          ))}
        </Stack>
      )}
    </Modal>
  );
};
