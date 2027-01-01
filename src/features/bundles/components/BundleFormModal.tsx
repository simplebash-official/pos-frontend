import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
  rem,
} from '@mantine/core';
import { IconAlertCircle, IconTrash } from '@tabler/icons-react';
import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { QuantityInput } from '@/shared/components/QuantityInput';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { getErrorMessage } from '@/shared/lib/error';
import { useCreateBundle, useReplaceBundle } from '../hooks/useBundles';
import type { ExcludedLine } from '../lib/bundleDraft';
import type { Bundle, BundleItem } from '../types';

const MAX_ITEMS = 100;
const MAX_QUANTITY = 10000;
const MAX_NAME = 100;

export interface BundleFormModalProps {
  opened: boolean;
  onClose: () => void;
  /** The bundle being changed; `null` makes a new one. */
  bundle: Bundle | null;
  /** Products to start with (saving the cart as a bundle); ignored when changing one. */
  initialItems: BundleItem[];
  /** Cart lines that could not go in, so the person is told why. */
  excluded: ExcludedLine[];
  onSaved: (bundle: Bundle) => void;
  /** Above a drawer the window was opened from; leave out when nothing sits under it. */
  zIndex?: number;
}

interface Row {
  productKey: string;
  quantity: number | '';
}

const excludedText = (line: ExcludedLine) =>
  line.reason === 'serial'
    ? `${line.name}: ${t('has a serial number for each unit, so it cannot be in a bundle.')}`
    : `${line.name}: ${t('is not a stock item, so it cannot be in a bundle.')}`;

/** Makes or changes a bundle: a name and the products with how many of each. */
export const BundleFormModal = ({
  opened,
  onClose,
  bundle,
  initialItems,
  excluded,
  onSaved,
  zIndex,
}: BundleFormModalProps) => {
  const isMobile = useIsMobile();
  const { data: products } = useAllProducts();
  const create = useCreateBundle();
  const replace = useReplaceBundle();
  const [name, setName] = useState(bundle === null ? '' : bundle.name);
  const [rows, setRows] = useState<Row[]>(() =>
    (bundle === null ? initialItems : bundle.items).map((item) => ({ ...item }))
  );
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const saving = create.isPending || replace.isPending;

  const byKey = useMemo(() => new Map(products.map((p) => [p.key, p])), [products]);
  const options = useMemo(() => {
    const used = new Set(rows.map((row) => row.productKey));
    return products
      .filter((p) => !p.isSerialized && !used.has(p.key))
      .map((p) => ({ value: p.key, label: p.name }));
  }, [products, rows]);

  const problem = (): string | null => {
    if (name.trim() === '') return t('Give the bundle a name.');
    if (rows.length === 0) return t('Add at least one item.');
    if (rows.some((row) => !byKey.has(row.productKey))) {
      return t('Remove the items that are no longer available.');
    }
    if (rows.some((row) => typeof row.quantity !== 'number' || row.quantity < 1)) {
      return t('Every item needs a quantity of 1 or more.');
    }
    return null;
  };

  const handleSave = async () => {
    const found = problem();
    if (found !== null) {
      setError(found);
      return;
    }
    const input = {
      name: name.trim(),
      items: rows.map((row) => ({ productKey: row.productKey, quantity: Number(row.quantity) })),
    };
    try {
      const saved =
        bundle === null
          ? await create.mutateAsync(input)
          : await replace.mutateAsync({ bundle, input });
      onSaved(saved);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          {bundle === null ? t('New bundle') : `${t('Edit')}: ${bundle.name}`}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
      zIndex={zIndex}
    >
      <Stack gap="md">
        <TextInput
          label={t('Bundle name')}
          required
          placeholder={t('For example: New shop starter pack')}
          value={name}
          maxLength={MAX_NAME}
          onChange={(e) => setName(e.currentTarget.value)}
          styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
          data-autofocus={isMobile ? undefined : true}
        />

        {excluded.length > 0 && (
          <Alert color="warn" icon={<IconAlertCircle size={18} />}>
            <Stack gap={2}>
              {excluded.map((line, index) => (
                <Text key={`${line.name}-${index}`} size="sm">
                  {excludedText(line)}
                </Text>
              ))}
            </Stack>
          </Alert>
        )}

        <Stack gap="xs">
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.05em' }}>
            {t('Items')}
          </Text>
          {rows.length === 0 && (
            <Text size="sm" c="dimmed">
              {t('Search below and add each item you want in this bundle.')}
            </Text>
          )}
          {rows.map((row) => {
            const product = byKey.get(row.productKey);
            return (
              <Group key={row.productKey} wrap="nowrap" gap="sm">
                <Text
                  size="sm"
                  fw={product === undefined ? 400 : 600}
                  c={product === undefined ? 'error' : undefined}
                  style={{ flex: 1, minWidth: 0 }}
                  lineClamp={2}
                >
                  {product === undefined ? t('No longer available') : product.name}
                </Text>
                <QuantityInput
                  value={row.quantity}
                  min={1}
                  max={MAX_QUANTITY}
                  size={isMobile ? 'md' : 'sm'}
                  aria-label={t('Quantity')}
                  onChange={(quantity) =>
                    setRows((all) =>
                      all.map((r) => (r.productKey === row.productKey ? { ...r, quantity } : r))
                    )
                  }
                  style={{ width: rem(140) }}
                />
                <ActionIcon
                  variant="light"
                  color="error"
                  size={isMobile ? 44 : 32}
                  aria-label={t('Remove this item')}
                  onClick={() =>
                    setRows((all) => all.filter((r) => r.productKey !== row.productKey))
                  }
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            );
          })}
          {rows.length < MAX_ITEMS && (
            <Select
              placeholder={t('Search for an item to add')}
              data={options}
              searchable
              searchValue={search}
              onSearchChange={setSearch}
              value={null}
              onChange={(value) => {
                if (value === null) return;
                setRows((all) => [...all, { productKey: value, quantity: 1 }]);
                setSearch('');
                setError(null);
              }}
              nothingFoundMessage={t('No item found')}
              styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
            />
          )}
          <Text size="xs" c="dimmed">
            {t('Items with a serial number for each unit cannot be added.')}
          </Text>
        </Stack>

        {error !== null && (
          <Text size="sm" c="error" role="alert">
            {error}
          </Text>
        )}

        <Group justify="flex-end" mt="md" gap="sm">
          <Button variant="default" onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button color="brand" onClick={handleSave} loading={saving}>
            {bundle === null ? t('Create Bundle') : t('Save Changes')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
