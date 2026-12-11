import { t } from '@/shared/i18n/t';
import { memo } from 'react';
import { ActionIcon, Box, Button, Group, Paper, ScrollArea, Text, Tooltip } from '@mantine/core';
import { IconAlertTriangle, IconBarcode, IconTag, IconTrash, IconUser } from '@tabler/icons-react';
import { AnimatePresence, motion } from 'framer-motion';
import { formatMoney } from '@/shared/lib/money';
import { AnimatedNumber, MOVE_SPRING, useMotionPresets } from '@/shared/motion';
import { BulbHelper } from '@/features/dashboard/components/BulbHelper';
import { STORAGE_KEYS } from '@/constants/storage';
import { LineWarrantyBadge } from '@/features/warranties/components/LineWarrantyControl';
import type { CartItem } from '@/store/slices/cartSlice';
import type { CalcDiscount } from '@/shared/types/discount';
import { useCartItems } from '../../hooks/useCart';
import { useCheckout } from '../../hooks/useCheckout';
import { useBillTo } from '../../hooks/useBillTo';
import { focusBarcodeScanner } from '../../lib/focusScanner';
import { isStockShort, isTicketLine } from '../../lib/cartLine';
import type { CalcLineReply } from '../../types';
import {
  LineDiscount,
  LineHandover,
  LineQuantity,
  LineSourceBadge,
  LineWarrantyButton,
} from '../cartLineParts';

/** One template for the header and every row, so the columns always line up. */
// Money columns fit Rs. 999,999.00 on one line.
const COLUMNS = '28px minmax(0, 1fr) 104px 120px 116px 128px 76px';
const RAIL: React.CSSProperties = { width: 36, height: 36 };

interface RowProps {
  item: CartItem;
  index: number;
  answer: CalcLineReply | undefined;
  isNewest: boolean;
  isCredit: boolean;
  jobOwnerName: string | undefined;
  locked: boolean;
  onUpdateQty: (id: string, qty: number) => void;
  onUpdateLineDiscount: (id: string, discount: CalcDiscount | null) => void;
  onRemove: (id: string) => void;
}

const CounterRow = memo(function CounterRow({
  item,
  index,
  answer,
  isNewest,
  isCredit,
  jobOwnerName,
  locked,
  onUpdateQty,
  onUpdateLineDiscount,
  onRemove,
}: RowProps) {
  const short = isStockShort(item);
  const hasDiscount = item.discount !== null;
  return (
    <Box
      role="row"
      className={isNewest ? 'cart-line-flash' : undefined}
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: COLUMNS,
        alignItems: 'center',
        columnGap: 12,
        padding: '10px 12px',
        borderBottom: '1px solid var(--border)',
        background: short ? 'var(--status-error-bg)' : undefined,
      }}
    >
      <Text role="cell" size="sm" c="dimmed" ff="monospace" ta="right">
        {index + 1}
      </Text>

      <Box role="cell" style={{ minWidth: 0 }}>
        <Group gap={6} wrap="wrap" style={{ rowGap: 2 }}>
          <Text fw={600} size="sm" lineClamp={2} title={item.name} c={short ? 'red.7' : undefined}>
            {item.name}
          </Text>
          {short && (
            <Tooltip label={t('Out of Stock')}>
              <IconAlertTriangle
                size={14}
                color="var(--mantine-color-red-6)"
                style={{ flexShrink: 0 }}
                aria-label={t('Out of Stock')}
              />
            </Tooltip>
          )}
          <LineSourceBadge item={item} />
        </Group>
        <Group gap={8} wrap="wrap" mt={2}>
          {item.sku && (
            <Text size="xs" c="dimmed" ff="monospace">
              {item.sku}
            </Text>
          )}
          {item.serialNumbers !== undefined && item.serialNumbers.length > 0 && (
            <Group gap={4} wrap="nowrap">
              <IconBarcode size={12} color="var(--text-muted)" />
              <Text size="xs" c="dimmed" ff="monospace" truncate>
                {item.serialNumbers.join(', ')}
              </Text>
            </Group>
          )}
          {item.assignedEmployeeName && (
            <Text size="xs" c="orange.7" fw={600}>
              {t('· Tech:')} {item.assignedEmployeeName}
            </Text>
          )}
          {jobOwnerName !== undefined && (
            <Group gap={4} wrap="nowrap">
              <IconUser size={12} />
              <Text size="xs" c="dimmed">{`${t('Job of')} ${jobOwnerName}`}</Text>
            </Group>
          )}
          {(item.sourceType || 'retail') === 'retail' && item.warranty !== undefined && (
            <LineWarrantyBadge warranty={item.warranty} override={item.warrantyOverride} />
          )}
        </Group>
      </Box>

      <Box role="cell" style={{ display: 'flex', justifyContent: 'center' }}>
        <LineQuantity item={item} isNewest={isNewest} size="xs" onUpdateQty={onUpdateQty} />
      </Box>

      <Text role="cell" size="sm" ff="monospace" ta="right" style={{ whiteSpace: 'nowrap' }}>
        {formatMoney(item.unitPriceCents)}
      </Text>

      <Box role="cell" style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <LineDiscount
          item={item}
          lineGrossCents={answer === undefined ? null : answer.grossCents}
          onUpdateLineDiscount={onUpdateLineDiscount}
        >
          {(open) => (
            <Button
              size="compact-xs"
              variant={hasDiscount ? 'light' : 'subtle'}
              color={hasDiscount ? 'red' : 'gray'}
              leftSection={<IconTag size={12} />}
              onClick={open}
              aria-label={t('Line discount')}
              style={{ fontFamily: hasDiscount ? 'monospace' : undefined }}
            >
              {hasDiscount && answer !== undefined
                ? `-${formatMoney(answer.discountCents)}`
                : t('Add')}
            </Button>
          )}
        </LineDiscount>
      </Box>

      <Box role="cell" style={{ textAlign: 'right' }}>
        {hasDiscount && answer !== undefined && (
          <Text size="xs" c="dimmed" td="line-through" ff="monospace">
            {formatMoney(answer.grossCents)}
          </Text>
        )}
        <Text size="sm" fw={800} ff="monospace" style={{ whiteSpace: 'nowrap' }}>
          {answer === undefined ? '' : formatMoney(answer.totalCents)}
        </Text>
      </Box>

      <Group role="cell" gap={4} justify="flex-end" wrap="nowrap">
        <LineWarrantyButton item={item} style={RAIL} />
        <Tooltip label={t('Remove Line (Delete)')}>
          <ActionIcon
            variant="light"
            color="red"
            style={RAIL}
            onClick={() => onRemove(item.id)}
            aria-label={t('Remove line')}
          >
            <IconTrash size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>

      {/* Under the whole row, so it keeps its width however narrow the item column gets. */}
      {isTicketLine(item) && (
        <Box style={{ gridColumn: '2 / -1', marginTop: 6, maxWidth: 420 }}>
          <LineHandover item={item} isCredit={isCredit} locked={locked} />
        </Box>
      )}
    </Box>
  );
});

/** The shop helper keeps the empty bill company, unless it was hidden on the dashboard. */
function EmptyBill() {
  const hidden = localStorage.getItem(STORAGE_KEYS.DASHBOARD_HELPER_HIDDEN) === 'true';
  return (
    <Box
      p="md"
      style={{
        flex: 1,
        minHeight: 0,
        overflow: 'hidden',
        containerType: 'size',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
      }}
    >
      {hidden ? (
        <IconBarcode size={44} color="var(--text-muted)" style={{ opacity: 0.4 }} />
      ) : (
        <BulbHelper mood="idle" cheer={false} width="clamp(90px, 38cqh, 220px)" />
      )}
      {/* Grows with the table, like the helper above it. */}
      <Text c="dimmed" fw={600} mt="md" style={{ fontSize: 'clamp(15px, 3.4cqh, 24px)' }}>
        {t('Scan an item, or press F4 for jobs ready to bill.')}
      </Text>
    </Box>
  );
}

/** The Counter layout's bill: one row per line, newest on top, figures straight from the server. */
export function CounterCartTable() {
  const { items, updateQty, updateLineDisc, remove, isCredit, completedSale } = useCartItems();
  const { data: checkout } = useCheckout();
  const billTo = useBillTo();
  const motionPresets = useMotionPresets();
  // Looked up by line id, so an answer to an earlier cart still lands on the right row.
  const answers = new Map((checkout === undefined ? [] : checkout.items).map((l) => [l.key, l]));
  const otherOwnerName = (lineId: string) => {
    const owner = billTo.ownerOfLine(lineId);
    return owner === undefined || billTo.stateOf(owner.key) === 'same' ? undefined : owner.name;
  };
  const removeLine = (id: string) => {
    remove(id);
    focusBarcodeScanner(true);
  };

  const header = [
    { label: '#', align: 'right' as const },
    { label: t('Item'), align: 'left' as const },
    { label: t('Qty'), align: 'center' as const },
    { label: t('Unit price'), align: 'right' as const },
    { label: t('Discount'), align: 'right' as const },
    { label: t('Line total'), align: 'right' as const },
    { label: '', align: 'right' as const },
  ];

  return (
    <Paper
      className="billing-card"
      withBorder
      role="table"
      aria-label={t('Current Sale')}
      style={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backgroundColor: 'var(--bg-card)',
        opacity: completedSale ? 0.75 : 1,
        pointerEvents: completedSale ? 'none' : 'auto',
        transition: 'opacity 0.2s ease',
      }}
    >
      <Box
        role="row"
        style={{
          display: 'grid',
          gridTemplateColumns: COLUMNS,
          columnGap: 12,
          padding: '8px 12px',
          borderBottom: '1px solid var(--border-strong)',
          background: 'var(--billing-table-head)',
          flexShrink: 0,
        }}
      >
        {header.map((col, i) => (
          <Text
            key={i}
            role="columnheader"
            size="xs"
            fw={700}
            c="dimmed"
            tt="uppercase"
            ta={col.align}
            style={{ letterSpacing: '0.05em' }}
          >
            {col.label}
          </Text>
        ))}
      </Box>

      {items.length === 0 ? (
        <EmptyBill />
      ) : (
        <ScrollArea
          style={{ flex: 1 }}
          type="auto"
          scrollbars="y"
          classNames={{ viewport: 'scrollarea-fluid-content' }}
        >
          <AnimatePresence initial={false}>
            {items.map((item, index) => (
              <motion.div
                key={item.id}
                layout={motionPresets.reduced ? false : 'position'}
                initial={motionPresets.reduced ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0, x: 0 }}
                exit={motionPresets.reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
                transition={motionPresets.reduced ? { duration: 0 } : MOVE_SPRING}
              >
                <CounterRow
                  item={item}
                  index={items.length - 1 - index}
                  answer={answers.get(item.id)}
                  isNewest={index === 0}
                  isCredit={isCredit}
                  jobOwnerName={otherOwnerName(item.id)}
                  locked={Boolean(completedSale)}
                  onUpdateQty={updateQty}
                  onUpdateLineDiscount={updateLineDisc}
                  onRemove={removeLine}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </ScrollArea>
      )}

      {checkout !== undefined && items.length > 0 && (
        <Group
          justify="flex-end"
          gap="xl"
          px="md"
          py={10}
          style={{ borderTop: '1px solid var(--border-strong)', flexShrink: 0 }}
        >
          <Text size="sm" c="dimmed">
            {checkout.itemCount} {checkout.itemCount !== 1 ? t('items') : t('item')}
            {checkout.totalUnitCount !== checkout.itemCount &&
              ` · ${checkout.totalUnitCount} ${checkout.totalUnitCount !== 1 ? t('units') : t('unit')}`}
          </Text>
          {checkout.orderDiscountCents > 0 && (
            <Text size="sm" c="red.7" fw={600} ff="monospace">
              {t('Bill discount')} -{formatMoney(checkout.orderDiscountCents)}
            </Text>
          )}
          <Text size="lg" fw={800} ff="monospace">
            {t('Subtotal')} <AnimatedNumber value={checkout.subtotalCents} format={formatMoney} />
          </Text>
        </Group>
      )}
    </Paper>
  );
}
