import { t } from '@/shared/i18n/t';
import { memo } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Paper,
  ScrollArea,
  Text,
  Tooltip,
  rem,
} from '@mantine/core';
import { IconAlertTriangle, IconBarcode, IconTag, IconTrash, IconUser } from '@tabler/icons-react';
import { AnimatePresence, motion } from 'framer-motion';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatMoney } from '@/shared/lib/money';
import { AnimatedNumber, MOVE_SPRING, useMotionPresets } from '@/shared/motion';
import { LineWarrantyBadge } from '@/features/warranties/components/LineWarrantyControl';
import type { CartItem } from '@/store/slices/cartSlice';
import type { CalcDiscount } from '@/shared/types/discount';
import { useIsMobile } from '@/shared/hooks/useResponsive';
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
import { CartJobRows } from '../CartJobRows';
import { LineChargeCost } from '../LineChargeCost';
import { ScanScene } from './ScanScene';

const RAIL: React.CSSProperties = {
  width: rem(36),
  height: rem(36),
  minWidth: rem(36),
  flexShrink: 0,
  borderRadius: 'var(--mantine-radius-default)',
};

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
  const isMobile = useIsMobile();
  const short = isStockShort(item);
  const hasDiscount = item.discount !== null;
  return (
    <Box
      role="row"
      className={isNewest ? 'counter-row cart-line-flash' : 'counter-row'}
      style={{
        position: 'relative',
        padding: rem('10px 12px'),
        borderBottom: '1px solid var(--border)',
        background: short ? 'var(--mantine-color-error-light)' : undefined,
      }}
    >
      <Text
        role="cell"
        className="counter-cell-index"
        size="sm"
        c="dimmed"
        ff="monospace"
        ta="right"
      >
        {index + 1}
      </Text>

      <Box role="cell" className="counter-cell-item">
        <Group gap={6} wrap="wrap" style={{ rowGap: 2 }}>
          <Text fw={600} size="sm" lineClamp={2} title={item.name} c={short ? 'error' : undefined}>
            {item.name}
          </Text>
          {short && (
            <Tooltip label={t('Out of Stock')}>
              <IconAlertTriangle
                size={14}
                color="var(--mantine-color-error-mark)"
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
            <Text size="xs" c="warn" fw={600}>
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
          <LineChargeCost item={item} locked={locked} />
        </Group>
      </Box>

      <Box role="cell" className="counter-cell-qty">
        <LineQuantity item={item} isNewest={isNewest} size="xs" onUpdateQty={onUpdateQty} />
      </Box>

      <Text
        role="cell"
        className="counter-cell-price"
        size="sm"
        ff="monospace"
        ta="right"
        style={{ whiteSpace: 'nowrap' }}
      >
        {formatMoney(item.unitPriceCents)}
      </Text>

      <Box role="cell" className="counter-cell-discount">
        <LineDiscount
          item={item}
          lineGrossCents={answer === undefined ? null : answer.grossCents}
          onUpdateLineDiscount={onUpdateLineDiscount}
        >
          {(open) => (
            <Button
              size="compact-xs"
              style={{
                minHeight: isMobile ? rem(44) : undefined,
                fontFamily: hasDiscount ? 'monospace' : undefined,
              }}
              variant={hasDiscount ? 'light' : 'subtle'}
              color={hasDiscount ? 'error' : 'idle'}
              leftSection={<IconTag size={12} />}
              onClick={open}
              // Nothing to take off a free item.
              disabled={item.unitPriceCents === 0}
              aria-label={t('Line discount')}
            >
              {hasDiscount && answer !== undefined
                ? `-${formatMoney(answer.discountCents)}`
                : t('Add')}
            </Button>
          )}
        </LineDiscount>
      </Box>

      <Box role="cell" className="counter-cell-total">
        {hasDiscount && answer !== undefined && (
          <Text size="xs" c="dimmed" td="line-through" ff="monospace">
            {formatMoney(answer.grossCents)}
          </Text>
        )}
        <Text size="sm" fw={800} ff="monospace" style={{ whiteSpace: 'nowrap' }}>
          {answer === undefined ? '' : formatBillAmount(answer.totalCents)}
        </Text>
      </Box>

      <Group role="cell" className="counter-cell-actions" gap={4} justify="flex-end" wrap="nowrap">
        <LineWarrantyButton item={item} style={RAIL} />
        <Tooltip label={t('Remove Line (Delete)')}>
          <ActionIcon
            variant="light"
            color="error"
            style={RAIL}
            onClick={() => onRemove(item.id)}
            aria-label={t('Remove line')}
          >
            <IconTrash size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>

      {isTicketLine(item) && <CartJobRows item={item} className="counter-cell-job-rows" />}

      {/* Under the whole row, so it keeps its width however narrow the item column gets. */}
      {isTicketLine(item) && (
        <Box className="counter-cell-handover">
          <LineHandover item={item} isCredit={isCredit} locked={locked} />
        </Box>
      )}
    </Box>
  );
});

function EmptyBill() {
  const isMobile = useIsMobile();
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
      <ScanScene />
      {/* Both lines grow with the table, like the drawing above them. */}
      <Text fw={800} mt="md" style={{ fontSize: `clamp(${rem(18)}, 4.2cqh, ${rem(30)})` }}>
        {t('Ready to scan')}
      </Text>
      <Text
        c="dimmed"
        fw={600}
        mt={4}
        style={{ fontSize: `clamp(${rem(14)}, 2.8cqh, ${rem(20)})` }}
      >
        {isMobile
          ? t('Scan or search for an item, or tap Jobs.')
          : t('Scan an item, or press F4 for jobs ready to bill.')}
      </Text>
    </Box>
  );
}

/** The Counter layout's bill: one row per line, newest on top, figures straight from the server. */
export function CounterCartTable() {
  const { items, updateQty, updateLineDisc, remove, isCredit, completedSale, isSending } =
    useCartItems();
  const isLocked = completedSale !== null || isSending;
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
    { area: 'index', label: '#', align: 'right' as const },
    { area: 'item', label: t('Item'), align: 'left' as const },
    { area: 'qty', label: t('Qty'), align: 'center' as const },
    { area: 'price', label: t('Unit price'), align: 'right' as const },
    { area: 'discount', label: t('Discount'), align: 'right' as const },
    { area: 'total', label: t('Line total'), align: 'right' as const },
    { area: 'actions', label: '', align: 'right' as const },
  ];

  return (
    <Paper
      className="billing-card counter-bill"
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
        opacity: isLocked ? 0.75 : 1,
        pointerEvents: isLocked ? 'none' : 'auto',
        transition: 'opacity 0.2s ease',
      }}
    >
      <Box
        role="row"
        className="counter-row counter-head"
        style={{
          padding: rem('8px 12px'),
          borderBottom: '1px solid var(--border-strong)',
          background: 'var(--billing-table-head)',
          flexShrink: 0,
        }}
      >
        {header.map((col, i) => (
          <Text
            key={i}
            role="columnheader"
            className={`counter-cell-${col.area}`}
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
                  locked={isLocked}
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
            <Text size="sm" c="error" fw={600} ff="monospace">
              {t('Bill discount')} -{formatMoney(checkout.orderDiscountCents)}
            </Text>
          )}
          <Text size="lg" fw={800} ff="monospace" ta="right">
            {t('Subtotal')}{' '}
            <span style={{ whiteSpace: 'nowrap' }}>
              <AnimatedNumber value={checkout.subtotalCents} format={formatMoney} />
            </span>
          </Text>
        </Group>
      )}
    </Paper>
  );
}
