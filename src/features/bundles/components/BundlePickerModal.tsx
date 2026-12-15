import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Divider,
  Group,
  Loader,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
  rem,
} from '@mantine/core';
import { motion } from 'framer-motion';
import { IconChevronRight, IconPackage, IconSearch } from '@tabler/icons-react';
import { cartItemFromProduct } from '@/features/billing/lib/cartItemFromProduct';
import { useCartItems } from '@/features/billing/hooks/useCart';
import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { MotionModal } from '@/shared/components/MotionModal';
import { AutoHeight, StepSwitch } from '@/shared/motion';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { notify } from '@/shared/notify';
import { formatMoney } from '@/shared/lib/money';
import { useAllBundles } from '../hooks/useBundles';
import { bundleDraftFromCart } from '../lib/bundleDraft';
import {
  planBundleLoad,
  splitAcrossTiers,
  type BundleLoadPlan,
  type PlannedLine,
} from '../lib/planBundleLoad';
import type { Bundle } from '../types';
import { BundleFormModal } from './BundleFormModal';
import { BundleLoadStepper } from './BundleLoadStepper';

export interface BundlePickerModalProps {
  opened: boolean;
  onClose: () => void;
}

const CHIPS_SHOWN = 3;

/** What a tap would add, taking the oldest stock first where the cashier has yet to pick a price. */
const planTotalCents = (plan: BundleLoadPlan): number =>
  [
    ...plan.lines,
    ...plan.decisions.flatMap((d) => splitAcrossTiers(d.tiers, d.quantity, -1)),
  ].reduce((sum, line) => sum + line.tier.sellingPriceCents * line.quantity, 0);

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
      title={
        <motion.span
          key={chosen === null ? '' : chosen.key}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {chosen === null ? t('Bundles') : chosen.name}
        </motion.span>
      }
      size="lg"
    >
      <AutoHeight>
        <StepSwitch step={chosen === null ? 0 : 1}>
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
                data-autofocus={isMobile ? undefined : true}
                styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
              />
              {isLoading && <Loader size="sm" />}
              {!isLoading && shown.length === 0 && (
                <Text size="sm" c="dimmed" ta="center" py="md">
                  {search.trim() === ''
                    ? t('No bundles yet. A manager can make one from the Bundles page.')
                    : t('No bundles match your search.')}
                </Text>
              )}
              {shown.map((bundle) => {
                const quick = planBundleLoad(
                  bundle.items,
                  byKey,
                  reservedQuantityByProductPrice,
                  new Map()
                );
                const unavailable = new Set(
                  quick.skipped
                    .filter((item) => item.reason !== 'partly_available')
                    .map((item) => item.productKey)
                );
                const outOfStock = quick.skipped.filter(
                  (item) => item.reason === 'out_of_stock'
                ).length;
                const total = planTotalCents(quick);
                const more = bundle.items.length - CHIPS_SHOWN;
                return (
                  <UnstyledButton
                    key={bundle.key}
                    className="picker-card"
                    p="md"
                    onClick={() => handlePick(bundle)}
                    style={{ borderRadius: 'var(--mantine-radius-default)' }}
                  >
                    <Group justify="space-between" align="baseline" gap="sm" wrap="nowrap">
                      <Text fw={700} size="md" truncate>
                        {bundle.name}
                      </Text>
                      {total > 0 && (
                        <Text fw={700} size="md" ff="monospace" style={{ whiteSpace: 'nowrap' }}>
                          {quick.decisions.length > 0 && (
                            <Text span size="xs" c="dimmed">
                              {t('about')}{' '}
                            </Text>
                          )}
                          {formatMoney(total)}
                        </Text>
                      )}
                    </Group>
                    <Text size="xs" fw={600} c="dimmed">
                      {bundle.items.length} {t('items')}
                      {outOfStock > 0 && (
                        <Text span inherit c="error">
                          {' '}
                          · {outOfStock} {t('out of stock')}
                        </Text>
                      )}
                    </Text>
                    <Group justify="space-between" align="flex-end" gap="sm" mt="xs" wrap="nowrap">
                      <Group gap={6} style={{ minWidth: 0 }}>
                        {bundle.items.slice(0, CHIPS_SHOWN).map((item) => {
                          const product = byKey.get(item.productKey);
                          return (
                            <Badge
                              key={item.productKey}
                              variant={unavailable.has(item.productKey) ? 'light' : 'default'}
                              color="error"
                              tt="none"
                              fw={500}
                              maw={200}
                            >
                              {product === undefined ? t('Removed item') : product.name}
                            </Badge>
                          );
                        })}
                        {more > 0 && (
                          <Text size="xs" c="dimmed">
                            +{more} {t('more')}
                          </Text>
                        )}
                      </Group>
                      <Group gap={2} wrap="nowrap" c="brand">
                        <Text size="sm" fw={700}>
                          {t('Add')}
                        </Text>
                        <IconChevronRight size={16} />
                      </Group>
                    </Group>
                  </UnstyledButton>
                );
              })}
              {canManage && (
                <Stack gap={4}>
                  <Divider />
                  <Button
                    variant="filled"
                    className="bundle-save"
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
                    <Text size="xs" c="dimmed" ta="center">
                      {t('Nothing on this bill can go in a bundle.')}
                    </Text>
                  )}
                </Stack>
              )}
            </Stack>
          )}
        </StepSwitch>
      </AutoHeight>
    </MotionModal>
  );
};
