import { t } from '@/shared/i18n/t';
import { useState, type ReactNode } from 'react';
import { ActionIcon, Badge, Tooltip } from '@mantine/core';
import { IconTools, IconPrinter, IconReceipt2, IconShieldCheck } from '@tabler/icons-react';
import { QuantityInput } from '@/shared/components/QuantityInput';
import type { CartItem } from '@/store/slices/cartSlice';
import type { CalcDiscount } from '@/shared/types/discount';
import { DiscountPopover } from '@/shared/components/DiscountPopover';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { PERMISSIONS } from '@/constants/permissions';
import { useAppDispatch } from '@/store/hooks';
import { setLineHandover, setLineWarrantyOverride } from '@/store/slices/cartSlice';
import { LineWarrantyControl } from '@/features/warranties/components/LineWarrantyControl';
import { focusBarcodeScanner } from '../lib/focusScanner';
import { effectiveHandover } from '../lib/handover';
import { LineHandoverControl } from './LineHandoverControl';
import { isTicketLine } from '../lib/cartLine';
import { ACCENT } from '@/styles/colors';

/** The small tag beside a line's name for a repair, a print job or a one-time charge. */
export function LineSourceBadge({ item }: { item: CartItem }) {
  if (item.sourceType === 'repair') {
    return (
      <Badge
        size="xs"
        color="warn"
        variant="light"
        leftSection={<IconTools size={10} />}
        style={{ flexShrink: 0 }}
      >
        {t('Repair')}
      </Badge>
    );
  }
  if (item.sourceType === 'print') {
    return (
      <Badge
        size="xs"
        color="ok"
        variant="light"
        leftSection={<IconPrinter size={10} />}
        style={{ flexShrink: 0 }}
      >
        {t('Print')}
      </Badge>
    );
  }
  if (item.sourceType === 'charge') {
    return (
      <Badge
        size="xs"
        color={ACCENT.charge}
        variant="light"
        leftSection={<IconReceipt2 size={10} />}
        style={{ flexShrink: 0 }}
      >
        {t('Charge')}
      </Badge>
    );
  }
  return null;
}

export interface LineQuantityProps {
  item: CartItem;
  /** The newest line's box is the one F8 and the quick-adjust keys reach. */
  isNewest: boolean;
  size: 'xs' | 'sm';
  onUpdateQty: (id: string, qty: number) => void;
}

/** A line's quantity: locked at one for a ticket, otherwise a stepper; Enter or Esc returns to the scanner. */
export function LineQuantity({ item, isNewest, size, onUpdateQty }: LineQuantityProps) {
  if (isTicketLine(item)) {
    return (
      <Badge size="sm" variant="outline" color={item.sourceType === 'repair' ? 'warn' : 'ok'}>
        {t('1 (Locked)')}
      </Badge>
    );
  }
  return (
    <QuantityInput
      data-cart-newest-qty={isNewest ? 'true' : undefined}
      value={item.quantity}
      onChange={(val) => onUpdateQty(item.id, typeof val === 'number' ? val : 1)}
      min={1}
      size={size}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          focusBarcodeScanner(true);
        }
      }}
    />
  );
}

export interface LineDiscountProps {
  item: CartItem;
  /** Price times quantity as the server worked it out; `null` until it has answered. */
  lineGrossCents: number | null;
  onUpdateLineDiscount: (id: string, discount: CalcDiscount | null) => void;
  /** The control that opens the discount window. */
  children: (open: () => void) => ReactNode;
}

/** The line discount window around whatever control opens it. */
export function LineDiscount({
  item,
  lineGrossCents,
  onUpdateLineDiscount,
  children,
}: LineDiscountProps) {
  const [opened, setOpened] = useState(false);
  return (
    <DiscountPopover
      opened={opened}
      onClose={() => setOpened(false)}
      targetName={item.name}
      originalCents={lineGrossCents}
      currentDiscount={item.discount}
      onApplyDiscount={(discount) => onUpdateLineDiscount(item.id, discount)}
    >
      {children(() => setOpened(true))}
    </DiscountPopover>
  );
}

export interface LineWarrantyButtonProps {
  item: CartItem;
  style: React.CSSProperties;
}

/**
 * The shield button that changes a stock line's warranty for this sale; nothing for other lines or
 * for someone without permission to change warranties at the till.
 */
export function LineWarrantyButton({ item, style }: LineWarrantyButtonProps) {
  const canAdjustWarranty = useHasPermission(PERMISSIONS.WARRANTIES_ADJUST_AT_SALE);
  const dispatch = useAppDispatch();
  if ((item.sourceType || 'retail') !== 'retail' || item.warranty === undefined) return null;
  if (!canAdjustWarranty) return null;
  return (
    <LineWarrantyControl
      warranty={item.warranty}
      override={item.warrantyOverride}
      canAdjust={canAdjustWarranty}
      onOverride={(warranty) => dispatch(setLineWarrantyOverride({ id: item.id, warranty }))}
    >
      <Tooltip label={t('Line warranty')} position="top">
        <ActionIcon
          variant="light"
          color={
            item.warrantyOverride !== undefined
              ? 'ok'
              : item.warranty.coverage.kind !== 'none'
                ? 'brand'
                : 'idle'
          }
          radius={0}
          style={style}
          aria-label={t('Change the warranty for this sale')}
        >
          <IconShieldCheck size={16} />
        </ActionIcon>
      </Tooltip>
    </LineWarrantyControl>
  );
}

export interface LineHandoverProps {
  item: CartItem;
  isCredit: boolean;
  /** The sale is completed, so the choice can no longer change. */
  locked: boolean;
}

/** "Hand over: Now | Later" for a repair or print ticket; nothing for other lines. */
export function LineHandover({ item, isCredit, locked }: LineHandoverProps) {
  const dispatch = useAppDispatch();
  if (!isTicketLine(item)) return null;
  return (
    <LineHandoverControl
      value={effectiveHandover(item, isCredit)}
      ticketNumber={item.sourceTicketNumber ?? item.name}
      disabled={locked}
      onChange={(handover) => dispatch(setLineHandover({ id: item.id, handover }))}
    />
  );
}
