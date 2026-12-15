import { t } from '@/shared/i18n/t';
import { memo } from 'react';
import { Paper, Group, Box, Text, ActionIcon, Tooltip, ThemeIcon, rem } from '@mantine/core';
import { IconTrash, IconAlertTriangle, IconTag, IconUser } from '@tabler/icons-react';

import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatMoney } from '@/shared/lib/money';
import { formatCentsRange } from '@/features/inventory/lib/priceTiers';
import { CartItem } from '@/store/slices/cartSlice';
import type { CalcDiscount } from '@/shared/types/discount';
import { getCategoryIconInfo } from '../lib/categoryIcons';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useIsAdmin } from '@/shared/hooks/usePermissions';
import { LineWarrantyBadge } from '@/features/warranties/components/LineWarrantyControl';
import { isStockShort, isTicketLine } from '../lib/cartLine';
import {
  LineDiscount,
  LineHandover,
  LineQuantity,
  LineSourceBadge,
  LineWarrantyButton,
} from './cartLineParts';
import { CartJobRows } from './CartJobRows';
import { LineChargeCost } from './LineChargeCost';
import { ACCENT, colorVar } from '@/styles/colors';

export interface CartLineItemProps {
  item: CartItem;
  /** Price times quantity and what the line comes to, as the server worked them out; `null` until it has answered. */
  lineGrossCents: number | null;
  lineTotalCents: number | null;
  isNewest?: boolean;
  /** Whether the sale is on credit: a repair or print job then asks what happens to it. */
  isCredit: boolean;
  /** Whose job this line is, when someone else is being billed. */
  jobOwnerName?: string;
  /** The sale is completed, so what happens to a repair or print job can no longer change. */
  handoverLocked: boolean;
  onUpdateQty: (id: string, qty: number) => void;
  onUpdateLineDiscount: (id: string, discount: CalcDiscount | null) => void;
  onRemove: (id: string) => void;
}

export const CartLineItem = memo(function CartLineItem({
  item,
  lineGrossCents,
  lineTotalCents,
  isNewest = false,
  isCredit,
  jobOwnerName,
  handoverLocked,
  onUpdateQty,
  onUpdateLineDiscount,
  onRemove,
}: CartLineItemProps) {
  // The discount and delete rails sit right next to each other, so on touch they need to clear the
  // 44px target floor in both axes — at 40x46 a mis-tap deletes a line instead of discounting it.
  const isMobile = useIsMobile();
  const isAdmin = useIsAdmin();
  const rowMinHeight = isMobile ? 56 : 46;
  const railWidth = isMobile ? 48 : 40;

  const sourceType = item.sourceType || 'retail';
  const isServiceJob = isTicketLine(item);

  const iconInfo = getCategoryIconInfo({
    categoryLabel: item.category,
    sourceType: item.sourceType,
  });
  const CatIcon = iconInfo.Icon;
  const catColor = iconInfo.color;

  // Calculated values
  const hasLineDiscount = item.discount !== null;
  const isStockNegative = isStockShort(item);

  // Stripe color assignment
  const stripeColor = isStockNegative
    ? 'var(--mantine-color-error-mark)'
    : sourceType === 'repair'
      ? 'var(--mantine-color-warn-mark)'
      : sourceType === 'print'
        ? 'var(--mantine-color-ok-mark)'
        : sourceType === 'charge'
          ? colorVar(ACCENT.charge, 'filled')
          : colorVar(catColor, 'filled');

  return (
    <Paper
      p={0}
      withBorder
      className={isNewest ? 'billing-line cart-line-flash' : 'billing-line'}
      style={{
        borderLeft: `4px solid ${stripeColor}`,
        backgroundColor: 'var(--bg-hover)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* 1. TOP ROW: Category Icon, Product Name, SKU / Out of Stock, Discount & Delete Buttons */}
      <Box style={{ display: 'flex', alignItems: 'stretch', minHeight: rem(rowMinHeight) }}>
        {/* Left Info Area */}
        <Group gap="xs" style={{ flex: 1, minWidth: 0, padding: rem('8px 10px') }} wrap="nowrap">
          <ThemeIcon
            className="billing-line-icon"
            size={34}
            radius="var(--mantine-radius-default)"
            color={isStockNegative ? 'error' : catColor}
            variant="light"
            style={{ minWidth: rem(34), flexShrink: 0 }}
          >
            <CatIcon size={20} />
          </ThemeIcon>

          <Box style={{ flex: 1, minWidth: 0 }}>
            <Group gap={6} align="center" wrap="nowrap">
              <Text
                fw={600}
                size="sm"
                lineClamp={2}
                c={isStockNegative ? 'error' : undefined}
                style={{ flexShrink: 1, minWidth: 0 }}
                title={item.name}
              >
                {item.name}
              </Text>
              {isStockNegative && (
                <IconAlertTriangle
                  size={14}
                  color="var(--mantine-color-error-mark)"
                  style={{ flexShrink: 0 }}
                />
              )}
              <LineSourceBadge item={item} />
            </Group>

            {/* Subtitle Line: SKU, Cost, Tech & Out of Stock */}
            <Group gap={6} align="center" mt={2} wrap="nowrap" style={{ minWidth: 0 }}>
              {item.sku && (
                <Text
                  size="xs"
                  c="dimmed"
                  style={{ fontFamily: 'monospace', fontSize: rem(11), flexShrink: 0 }}
                >
                  {item.sku}
                </Text>
              )}
              {isAdmin && item.costRangeCents !== undefined && (
                <Text size="xs" c="dimmed" style={{ fontSize: rem(11), flexShrink: 0 }}>
                  {item.sku ? '· ' : ''}
                  {t('Cost')} {formatCentsRange(item.costRangeCents)}
                </Text>
              )}
              {isStockNegative && (
                <Text size="xs" c="error" fw={600} style={{ fontSize: rem(11), flexShrink: 0 }}>
                  {item.sku || (isAdmin && item.costRangeCents !== undefined) ? ' · ' : ''}
                  {t('Out of Stock')}
                </Text>
              )}
              {item.assignedEmployeeName && (
                <Text size="xs" c="warn" fw={600} style={{ fontSize: rem(10), flexShrink: 0 }}>
                  {t('· Tech:')} {item.assignedEmployeeName}
                </Text>
              )}
            </Group>
          </Box>
        </Group>

        {/* Top Right: Warranty, Discount & Delete Column Buttons */}
        <Group gap={0} align="stretch" style={{ flexShrink: 0 }}>
          {/* Warranty Column */}
          <LineWarrantyButton
            item={item}
            style={{ width: rem(railWidth), height: '100%', borderLeft: '1px solid var(--border)' }}
          />

          {/* Discount Column */}
          <LineDiscount
            item={item}
            lineGrossCents={lineGrossCents}
            onUpdateLineDiscount={onUpdateLineDiscount}
          >
            {(open) => (
              <Tooltip label={isMobile ? 'Line discount' : 'Line Discount (D)'} position="top">
                <ActionIcon
                  variant="light"
                  color={hasLineDiscount ? 'error' : 'brand'}
                  radius={0}
                  onClick={open}
                  // Nothing to take off a free item.
                  disabled={item.unitPriceCents === 0}
                  style={{
                    width: rem(railWidth),
                    height: '100%',
                    borderLeft: '1px solid var(--border)',
                  }}
                >
                  <IconTag size={16} />
                </ActionIcon>
              </Tooltip>
            )}
          </LineDiscount>

          {/* Delete Column */}
          <Tooltip label={isMobile ? 'Remove line' : 'Remove Line (Delete)'} position="top">
            <ActionIcon
              variant="light"
              color="error"
              radius={0}
              onClick={() => onRemove(item.id)}
              style={{
                width: rem(railWidth),
                height: '100%',
                borderLeft: '1px solid var(--border)',
              }}
            >
              <IconTrash size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Box>

      {isServiceJob && <CartJobRows item={item} className="cart-line-job-rows" />}

      {/* 2. HORIZONTAL DIVIDER */}
      <Box style={{ borderTop: '1px solid var(--border)' }} />

      {/* 3. BOTTOM ROW: Quantity Counter & Warranty (Left) & Price (Right) */}
      <Group justify="space-between" align="center" px="xs" py={6}>
        {/* Left: Quantity Counter & Warranty Badge */}
        <Group gap="xs" align="center" wrap="wrap" style={{ minWidth: 0 }}>
          <LineQuantity
            item={item}
            isNewest={isNewest}
            size={isMobile ? 'sm' : 'xs'}
            onUpdateQty={onUpdateQty}
          />

          {sourceType === 'retail' && item.warranty !== undefined && (
            <LineWarrantyBadge warranty={item.warranty} override={item.warrantyOverride} />
          )}
        </Group>

        {/* Right: Price Display */}
        <Group gap="xs" align="center" ml="auto" style={{ flexShrink: 0 }}>
          {!isServiceJob && item.quantity > 1 && (
            <Text size="xs" c="dimmed" style={{ fontSize: rem(11) }}>
              {formatMoney(item.unitPriceCents)} {t('each')}
            </Text>
          )}

          {hasLineDiscount && lineGrossCents !== null && (
            <Text size="xs" c="dimmed" td="line-through" style={{ fontSize: rem(11) }}>
              {formatMoney(lineGrossCents)}
            </Text>
          )}

          <Text size="sm" fw={700} style={{ fontFamily: 'monospace' }}>
            {lineTotalCents === null ? '' : formatBillAmount(lineTotalCents)}
          </Text>
        </Group>
      </Group>

      {jobOwnerName !== undefined && (
        <Group
          gap={6}
          px="xs"
          py={4}
          wrap="nowrap"
          style={{ borderTop: '1px solid var(--border)' }}
        >
          <IconUser size={12} style={{ flexShrink: 0 }} />
          <Text size="xs" c="dimmed" truncate>
            {`${t('Job of')} ${jobOwnerName}`}
          </Text>
        </Group>
      )}

      {sourceType === 'charge' && (
        <Box px="xs" py={4} style={{ borderTop: '1px solid var(--border)' }}>
          <LineChargeCost item={item} locked={handoverLocked} />
        </Box>
      )}

      <LineHandover item={item} isCredit={isCredit} locked={handoverLocked} />
    </Paper>
  );
});
