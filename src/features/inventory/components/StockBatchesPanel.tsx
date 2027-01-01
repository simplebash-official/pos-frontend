import { t } from '@/shared/i18n/t';
import { useState } from 'react';
import {
  Box,
  Button,
  Collapse,
  Group,
  Loader,
  MultiSelect,
  Center,
  NumberInput,
  Paper,
  Progress,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { notify } from '@/shared/notify';
import {
  IconCheck,
  IconPackageExport,
  IconPencil,
  IconPlus,
  IconTruckDelivery,
  IconX,
} from '@tabler/icons-react';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { PriceInput } from '@/shared/components/PriceInput';
import { IconAction } from '@/shared/components/drawer';
import { tierColor } from '../lib/tierColors';
import { formatMoney } from '@/shared/lib/money';
import { formatDate } from '@/shared/lib/date';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useIsAdmin } from '@/shared/hooks/usePermissions';
import { useProductSerials } from '../hooks/useProductSerials';
import { useAdjustStock, useProductBatches, useUpdateStockBatch } from '../hooks/useProducts';
import { SerialNumberFields } from './SerialNumberFields';
import type { BatchSource, Product, StockBatch } from '../types';

const SOURCE_LABELS: Record<BatchSource, string> = {
  purchase: 'Bought from supplier',
  opening: 'Starting stock',
  import: 'Imported',
  adjustment: 'Added by hand',
};

export interface StockBatchesPanelProps {
  product: Product;
  /** Called with the refreshed product after stock changes. */
  onProductChange: (product: Product) => void;
  /** Admin only: jumps to the supplier intake form (a delivery with its own cost, price and supplier). */
  onReceiveFromSupplier?: () => void;
}

/**
 * A product's deliveries (stock batches), newest first, as one divided list:
 * when each came in, how many are left (with a bar), what it cost (Admin only)
 * and what it sells for. The price of a delivery can be changed here, units can
 * be taken out of one delivery, and new stock can be added as its own delivery
 * with its own price. An item that tracks serial numbers asks which units go
 * out or come in. The forms open inline under the row they belong to.
 */
export const StockBatchesPanel = ({
  product,
  onProductChange,
  onReceiveFromSupplier,
}: StockBatchesPanelProps) => {
  const isMobile = useIsMobile();
  const isAdmin = useIsAdmin();
  const { data: batches, isLoading } = useProductBatches(product.key);
  const updateBatch = useUpdateStockBatch();
  const adjustStock = useAdjustStock();

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editPriceCents, setEditPriceCents] = useState<number | null>(null);
  const [takeOutKey, setTakeOutKey] = useState<string | null>(null);
  const [takeOutQty, setTakeOutQty] = useState<number | string>('');
  const [takeOutReason, setTakeOutReason] = useState('');
  const [takeOutSerials, setTakeOutSerials] = useState<string[]>([]);
  const { data: inStockSerials } = useProductSerials(product.key, 'in_stock', {
    enabled: product.isSerialized && takeOutKey !== null,
  });
  const [stockInOpen, setStockInOpen] = useState(false);
  const [stockInQty, setStockInQty] = useState<number | string>('');
  const [stockInCostCents, setStockInCostCents] = useState(0);
  const [stockInPriceCents, setStockInPriceCents] = useState<number | null>(null);
  const [stockInReason, setStockInReason] = useState('');
  const [stockInSerials, setStockInSerials] = useState<string[]>([]);

  const startEdit = (batch: StockBatch) => {
    setEditingKey(batch.key);
    setEditPriceCents(batch.sellingPriceCents);
  };

  const savePrice = (batch: StockBatch) => {
    if (editPriceCents === null) return;
    updateBatch.mutate(
      { batchKey: batch.key, input: { sellingPriceCents: editPriceCents } },
      {
        onSuccess: () => {
          setEditingKey(null);
          notify.success({
            title: t('Price updated'),
            message: `${t('These units now sell for')} ${formatMoney(editPriceCents)}`,
          });
        },
      }
    );
  };

  const resetTakeOut = () => {
    setTakeOutKey(null);
    setTakeOutQty('');
    setTakeOutReason('');
    setTakeOutSerials([]);
  };

  const serialsIn = (batch: StockBatch): string[] =>
    (inStockSerials ?? [])
      .filter((serial) => serial.batchKey === batch.key)
      .map((serial) => serial.serialNumber);

  /** Each unit of a serial-tracked item is named, unless it is one that never had a number. */
  const unitsNamed = (batch: StockBatch): boolean => {
    if (!product.isSerialized) return true;
    if (inStockSerials === undefined) return false;
    const quantity = Number(takeOutQty);
    if (takeOutSerials.length > quantity) return false;
    const serialsLeft = serialsIn(batch).length - takeOutSerials.length;
    return takeOutSerials.length === quantity || serialsLeft <= batch.remainingQuantity - quantity;
  };

  const canTakeOut = (batch: StockBatch): boolean =>
    Number(takeOutQty) >= 1 &&
    Number(takeOutQty) <= batch.remainingQuantity &&
    takeOutReason.trim().length > 0 &&
    unitsNamed(batch);

  const takeOut = (batch: StockBatch) => {
    if (!canTakeOut(batch)) return;
    adjustStock.mutate(
      {
        productKey: product.id,
        adjustment: {
          direction: 'out',
          delta: Number(takeOutQty),
          reason: takeOutReason.trim(),
          batchKey: batch.key,
          serialNumbers: takeOutSerials,
        },
      },
      {
        onSuccess: (updated) => {
          onProductChange(updated);
          resetTakeOut();
        },
      }
    );
  };

  const resetStockIn = () => {
    setStockInOpen(false);
    setStockInQty('');
    setStockInCostCents(0);
    setStockInPriceCents(null);
    setStockInReason('');
    setStockInSerials([]);
  };

  /** One serial box per unit, keeping what was typed. */
  const changeStockInQty = (value: number | string) => {
    setStockInQty(value);
    if (!product.isSerialized) return;
    setStockInSerials((typed) =>
      Array.from({ length: Number(value) }, (_, index) =>
        index < typed.length ? typed[index] : ''
      )
    );
  };

  const canStockIn =
    Number(stockInQty) >= 1 &&
    stockInPriceCents !== null &&
    stockInReason.trim().length > 0 &&
    stockInSerials.every((serial) => serial.trim().length > 0);

  const stockIn = () => {
    if (!canStockIn || stockInPriceCents === null) return;
    adjustStock.mutate(
      {
        productKey: product.id,
        adjustment: {
          direction: 'in',
          delta: Number(stockInQty),
          reason: stockInReason.trim(),
          unitCostCents: stockInCostCents,
          sellingPriceCents: stockInPriceCents,
          serialNumbers: stockInSerials.map((serial) => serial.trim()),
        },
      },
      {
        onSuccess: (updated) => {
          onProductChange(updated);
          resetStockIn();
        },
      }
    );
  };

  const fieldSize = isMobile ? 'md' : 'sm';
  const rows = batches ?? [];

  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        {t(
          'Each delivery keeps its own cost and selling price. Sales take the oldest stock first.'
        )}
      </Text>

      {isLoading ? (
        <Center py="sm">
          <Loader size="sm" />
        </Center>
      ) : rows.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t('No stock has been received for this item yet.')}
        </Text>
      ) : (
        <Stack gap={0}>
          {rows.map((batch, index) => (
            <Box
              key={batch.key}
              py="sm"
              style={{ borderTop: index === 0 ? undefined : '1px solid var(--border)' }}
            >
              <Group justify="space-between" wrap="wrap" align="flex-start" gap="xs">
                <Stack gap={4} style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <Text size="sm" fw={700}>
                    {batch.remainingQuantity} {t('left')}
                    <Text span size="xs" c="dimmed" fw={500}>
                      {' '}
                      {t('of')} {batch.receivedQuantity}
                    </Text>
                  </Text>
                  <Progress
                    value={
                      batch.receivedQuantity > 0
                        ? (batch.remainingQuantity / batch.receivedQuantity) * 100
                        : 0
                    }
                    size="xs"
                    color={tierColor(product.priceTiers, batch.sellingPriceCents)}
                    aria-hidden
                  />
                  <Text size="xs" c="dimmed">
                    {formatDate(batch.receivedAt)} · {t(SOURCE_LABELS[batch.source])}
                    {isAdmin && batch.unitCostCents !== undefined && (
                      <span style={{ whiteSpace: 'nowrap' }}>
                        {' · '}
                        {t('Cost')} {formatMoney(batch.unitCostCents)}
                      </span>
                    )}
                  </Text>
                </Stack>

                <Group gap={6} wrap="nowrap" align="center">
                  <Text
                    fw={800}
                    size="sm"
                    c={tierColor(product.priceTiers, batch.sellingPriceCents)}
                    mr={4}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {formatMoney(batch.sellingPriceCents)}
                  </Text>
                  <IconAction
                    kind="edit"
                    label={t('Change price')}
                    icon={<IconPencil size={16} />}
                    onClick={() => {
                      resetTakeOut();
                      startEdit(batch);
                    }}
                  />
                  {batch.remainingQuantity > 0 && (
                    <IconAction
                      kind="danger"
                      label={t('Take stock out')}
                      icon={<IconPackageExport size={16} />}
                      onClick={() => {
                        setEditingKey(null);
                        setTakeOutKey(batch.key);
                      }}
                    />
                  )}
                </Group>
              </Group>

              <Collapse expanded={editingKey === batch.key}>
                <Group gap={6} wrap="nowrap" align="flex-end" pt="xs">
                  <PriceInput
                    valueCents={editPriceCents}
                    onChangeCents={setEditPriceCents}
                    size={fieldSize}
                    label={t('New selling price')}
                    required
                    style={{ flex: 1 }}
                    aria-label={t('New selling price')}
                  />
                  <IconAction
                    kind="edit"
                    label={t('Save price')}
                    icon={<IconCheck size={16} />}
                    onClick={() => savePrice(batch)}
                    loading={updateBatch.isPending}
                    disabled={editPriceCents === null}
                  />
                  <IconAction
                    kind="neutral"
                    label={t('Cancel')}
                    icon={<IconX size={16} />}
                    onClick={() => setEditingKey(null)}
                  />
                </Group>
              </Collapse>

              <Collapse expanded={takeOutKey === batch.key}>
                <Stack gap={6} pt="xs">
                  <NumberInput
                    label={t('How many to take out')}
                    required
                    min={1}
                    max={batch.remainingQuantity}
                    allowDecimal={false}
                    value={takeOutQty}
                    onChange={setTakeOutQty}
                    size={fieldSize}
                  />
                  {product.isSerialized && (
                    <MultiSelect
                      label={t('Serial numbers taken out')}
                      required
                      placeholder={t('Pick each unit')}
                      data={serialsIn(batch)}
                      value={takeOutSerials}
                      onChange={setTakeOutSerials}
                      searchable
                      size={fieldSize}
                    />
                  )}
                  <TextInput
                    label={t('Reason')}
                    required
                    placeholder={t('e.g. Damaged, Stock count correction')}
                    value={takeOutReason}
                    onChange={(e) => setTakeOutReason(e.currentTarget.value)}
                    size={fieldSize}
                  />
                  <Group justify="flex-end" gap="sm">
                    <Button variant="default" size="xs" onClick={resetTakeOut}>
                      {t('Cancel')}
                    </Button>
                    <Button
                      size="xs"
                      color="error"
                      onClick={() => takeOut(batch)}
                      loading={adjustStock.isPending}
                      disabled={!canTakeOut(batch)}
                    >
                      {t('Take out')}
                    </Button>
                  </Group>
                </Stack>
              </Collapse>
            </Box>
          ))}
        </Stack>
      )}

      <Collapse expanded={stockInOpen}>
        <Paper p="sm" withBorder>
          <Stack gap={6}>
            <NumberInput
              label={t('Units to add')}
              required
              min={1}
              allowDecimal={false}
              value={stockInQty}
              onChange={changeStockInQty}
              size={fieldSize}
            />
            <Group gap="xs" grow align="flex-start" wrap="nowrap">
              <MoneyInput
                label={t('Cost each')}
                valueCents={stockInCostCents}
                onChangeCents={setStockInCostCents}
                size={fieldSize}
              />
              <PriceInput
                label={t('Selling Price each')}
                required
                valueCents={stockInPriceCents}
                onChangeCents={setStockInPriceCents}
                size={fieldSize}
              />
            </Group>
            {stockInSerials.length > 0 && (
              <SerialNumberFields
                serialNumbers={stockInSerials}
                onChange={setStockInSerials}
                size={fieldSize}
              />
            )}
            <TextInput
              label={t('Reason')}
              required
              placeholder={t('e.g. Found in store room')}
              value={stockInReason}
              onChange={(e) => setStockInReason(e.currentTarget.value)}
              size={fieldSize}
            />
            <Group justify="flex-end" gap="sm">
              <Button variant="default" size="xs" onClick={resetStockIn}>
                {t('Cancel')}
              </Button>
              <Button
                size="xs"
                color="brand"
                onClick={stockIn}
                loading={adjustStock.isPending}
                disabled={!canStockIn}
              >
                {t('Add Stock')}
              </Button>
            </Group>
          </Stack>
        </Paper>
      </Collapse>

      {!stockInOpen && (
        <Group grow gap="xs">
          {onReceiveFromSupplier !== undefined && (
            <Button
              variant="filled"
              color="brand"
              size={fieldSize}
              leftSection={<IconTruckDelivery size={16} />}
              onClick={onReceiveFromSupplier}
            >
              {t('Receive from supplier')}
            </Button>
          )}
          <Button
            variant="light"
            size={fieldSize}
            leftSection={<IconPlus size={16} />}
            onClick={() => setStockInOpen(true)}
          >
            {t('Add stock by hand')}
          </Button>
        </Group>
      )}
    </Stack>
  );
};
