import { t } from '@/shared/i18n/t';
import { useState, useRef, useEffect, useCallback, memo, lazy, Suspense } from 'react';
import {
  Paper,
  Group,
  Text,
  Button,
  Stack,
  Badge,
  ActionIcon,
  ScrollArea,
  Box,
  ThemeIcon,
} from '@mantine/core';
import {
  IconShoppingCart,
  IconPlayerPause,
  IconTrash,
  IconUser,
  IconPlus,
  IconChevronUp,
  IconChevronDown,
  IconArrowRight,
  IconFileText,
} from '@tabler/icons-react';

import { useCartItems, useCartCustomer, useHeldCarts } from '../hooks/useCart';
import { useCheckout } from '../hooks/useCheckout';
import { useBillTo } from '../hooks/useBillTo';
import { BillToCard } from './BillToCard';
import { OtherCustomerJobs } from './OtherCustomerJobs';
import { CartLineItem } from './CartLineItem';
import { UndoRemoveBanner } from './UndoRemoveBanner';
import { formatMoney } from '@/shared/lib/money';
import { getActionShortcut } from '@/shared/lib/shortcuts';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { focusBarcodeScanner } from '../lib/focusScanner';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { SaveCartAsBundleButton } from '@/features/bundles';
import { draftFromCart, type QuotationDraft } from '@/features/quotations/lib/quotationForm';
import type { Quotation } from '@/features/quotations/types';

// Loaded only when someone with the quotations permission actually opens one.
const QuotationFormModal = lazy(() =>
  import('@/features/quotations/components/QuotationFormModal').then((m) => ({
    default: m.QuotationFormModal,
  }))
);
const QuotationPreviewModal = lazy(() =>
  import('@/features/quotations/components/QuotationPreviewModal').then((m) => ({
    default: m.QuotationPreviewModal,
  }))
);

export interface CartPanelProps {
  onOpenCustomerPicker: () => void;
  /** Move on to the payment region. Only surfaced on the tab-switched mobile layout. */
  onRequestPayment: () => void;
}

export const CartPanel = memo(function CartPanel({
  onOpenCustomerPicker,
  onRequestPayment,
}: CartPanelProps) {
  const {
    items,
    itemCount,
    totalUnitCount,
    lastRemovedItem,
    updateQty,
    updateLineDisc,
    remove,
    undoRemove,
    clearUndo,
    clear,
    isCredit,
    completedSale,
  } = useCartItems();
  const { data: checkout, isCurrent, discountType, discountValue } = useCheckout();
  // A row's figures are looked up by its id, so an answer to an earlier cart (before a line was
  // added or moved) still lands on the right row; a line it does not know yet shows nothing.
  const lineAnswers = new Map(
    (checkout === undefined ? [] : checkout.items).map((l) => [l.key, l])
  );
  const {
    customerId,
    customerName,
    customerPhone,
    customerAddress,
    customerBalanceCents,
    attachCustomer,
  } = useCartCustomer();
  const { holdCurrentCart } = useHeldCarts();
  const billTo = useBillTo();
  /** The job owner's name on a line billed to someone else. */
  const otherOwnerName = (lineId: string) => {
    const owner = billTo.ownerOfLine(lineId);
    return owner === undefined || billTo.stateOf(owner.key) === 'same' ? undefined : owner.name;
  };

  const isMobile = useIsMobile();
  const [clearDialogOpen, setClearDialogOpen] = useState(false);

  // "Quotation" turns what is in the cart into a price offer; the cart itself is left untouched.
  // Admin and Manager only (the backend refuses anyone else).
  const canQuote = useHasPermission(PERMISSIONS.QUOTATIONS_MANAGE);
  const [quotationDraft, setQuotationDraft] = useState<QuotationDraft | null>(null);
  const [createdQuotation, setCreatedQuotation] = useState<Quotation | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState({
    hasScroll: false,
    canScrollUp: false,
    canScrollDown: false,
  });

  const updateScrollState = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const hasScroll = scrollHeight > clientHeight + 2;
    const canScrollUp = scrollTop > 2;
    const canScrollDown = scrollTop + clientHeight < scrollHeight - 2;

    setScrollState((prev) => {
      if (
        prev.hasScroll === hasScroll &&
        prev.canScrollUp === canScrollUp &&
        prev.canScrollDown === canScrollDown
      ) {
        return prev;
      }
      return { hasScroll, canScrollUp, canScrollDown };
    });
  }, []);

  const isCartEmpty = items.length === 0;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    updateScrollState();

    const handleScroll = () => {
      updateScrollState();
    };

    el.addEventListener('scroll', handleScroll, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
    });

    resizeObserver.observe(el);
    if (el.firstElementChild) {
      resizeObserver.observe(el.firstElementChild);
    }

    return () => {
      el.removeEventListener('scroll', handleScroll);
      resizeObserver.disconnect();
    };
    // The observer already watches the viewport and its first child directly, so in-place content
    // changes (quantity/discount edits) are caught live. The only reason to re-attach is the
    // empty <-> non-empty transition, which swaps which element is `firstElementChild`.
  }, [updateScrollState, isCartEmpty]);

  const scrollByAmount = (amount: number) => {
    if (viewportRef.current) {
      viewportRef.current.scrollBy({ top: amount, behavior: 'smooth' });
    }
  };

  const sourceBreakdown = checkout === undefined ? null : checkout.sourceBreakdown;
  const hasMixedSources =
    sourceBreakdown !== null &&
    [
      sourceBreakdown.retailCents > 0,
      sourceBreakdown.repairsCents > 0,
      sourceBreakdown.printCents > 0,
      sourceBreakdown.chargesCents > 0,
    ].filter(Boolean).length > 1;

  return (
    <Paper
      p="xs"
      withBorder
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-card)',
        opacity: completedSale ? 0.75 : 1,
        pointerEvents: completedSale ? 'none' : 'auto',
        transition: 'opacity 0.2s ease',
      }}
    >
      {/* 1. Cart Header Bar */}
      <Group
        justify="space-between"
        align="center"
        pb="xs"
        wrap={isMobile ? 'wrap' : 'nowrap'}
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <Group gap={6} align="center" wrap="nowrap" style={{ minWidth: 0, flexShrink: 1 }}>
          <Text fw={700} size="sm" style={{ whiteSpace: 'nowrap' }}>
            {t('Current Sale')}
          </Text>
          {completedSale ? (
            <Badge
              size="sm"
              color="green"
              variant="filled"
              style={{ fontWeight: 800, letterSpacing: '0.04em' }}
            >
              {t('COMPLETED')}
            </Badge>
          ) : (
            !isMobile && (
              <Badge
                size="sm"
                color="blue"
                variant="filled"
                tt="none"
                style={{ whiteSpace: 'nowrap', flexShrink: 0, fontWeight: 700 }}
              >
                {itemCount} {itemCount !== 1 ? t('items') : t('item')}
                {totalUnitCount !== itemCount &&
                  ` · ${totalUnitCount} ${totalUnitCount !== 1 ? t('units') : t('unit')}`}
              </Badge>
            )
          )}
          {isCredit && !completedSale && (
            <Badge
              size="xs"
              color="amber"
              variant="filled"
              style={{ fontWeight: 800, whiteSpace: 'nowrap' }}
            >
              {t('CREDIT')}
            </Badge>
          )}
        </Group>

        <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
          {canQuote && (
            <Button
              size="xs"
              variant="light"
              color="blue"
              leftSection={<IconFileText size={14} />}
              disabled={
                items.length === 0 || Boolean(completedSale) || checkout === undefined || !isCurrent
              }
              onClick={() =>
                checkout !== undefined &&
                setQuotationDraft(
                  draftFromCart({
                    items,
                    lineDiscountsCents: checkout.items.map((line) => line.discountCents),
                    customerId,
                    customerName,
                    customerPhone,
                    customerAddress,
                    discountType,
                    discountValue,
                  })
                )
              }
              style={{
                height: 30,
                paddingLeft: 10,
                paddingRight: 10,
                fontWeight: 600,
              }}
              data-log-id="billing.start-quotation"
            >
              {t('Quotation')}
            </Button>
          )}

          <SaveCartAsBundleButton />

          <Button
            size="xs"
            variant="light"
            color="orange"
            leftSection={<IconPlayerPause size={14} />}
            disabled={items.length === 0 || Boolean(completedSale)}
            onClick={() => holdCurrentCart()}
            style={{
              height: 30,
              paddingLeft: 10,
              paddingRight: 10,
              fontWeight: 600,
            }}
          >
            {isMobile
              ? t('Hold')
              : `${t('Hold')} (${getActionShortcut('holdSale').formattedPrimary})`}
          </Button>

          <Button
            size="xs"
            variant="light"
            color="red"
            leftSection={<IconTrash size={14} />}
            disabled={items.length === 0 || Boolean(completedSale)}
            onClick={() => setClearDialogOpen(true)}
            style={{
              height: 30,
              paddingLeft: 10,
              paddingRight: 10,
              fontWeight: 600,
            }}
          >
            {t('Clear')}
          </Button>
        </Group>
      </Group>

      {/* 2. Customer Strip (Always present directly below header). With several job owners and
          other jobs listed it scrolls by itself, so the bill's lines always keep room. */}
      <Box py="xs" style={{ flexShrink: 0, maxHeight: '50%', overflowY: 'auto' }}>
        {billTo.status !== 'none' ? (
          <BillToCard billTo={billTo} onOpenCustomerPicker={onOpenCustomerPicker} />
        ) : customerName ? (
          <Paper p="xs" withBorder style={{ backgroundColor: 'var(--mantine-color-body)' }}>
            <Group justify="space-between" align="center" wrap="nowrap">
              <Group gap="xs" wrap="nowrap" align="center" style={{ minWidth: 0, flex: 1 }}>
                <ThemeIcon size={36} color="blue" variant="light" style={{ flexShrink: 0 }}>
                  <IconUser size={18} />
                </ThemeIcon>
                <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
                  <Group gap="xs" align="center" wrap="nowrap">
                    <Text size="sm" fw={700} lineClamp={1}>
                      {customerName}
                    </Text>
                    {customerBalanceCents > 0 && (
                      <Badge
                        size="xs"
                        color="red"
                        variant="light"
                        radius="xl"
                        fw={600}
                        style={{ flexShrink: 0 }}
                      >
                        {t('Bal:')} {formatMoney(customerBalanceCents)}
                      </Badge>
                    )}
                  </Group>
                  {customerPhone && (
                    <Text size="xs" c="dimmed" lineClamp={1}>
                      {customerPhone}
                    </Text>
                  )}
                </Stack>
              </Group>

              <Group gap={6} wrap="nowrap" align="center" style={{ flexShrink: 0 }}>
                <Button size="xs" variant="light" color="blue" onClick={onOpenCustomerPicker}>
                  {t('Change')}
                </Button>
                <Button
                  size="xs"
                  variant="light"
                  color="red"
                  onClick={() => {
                    attachCustomer(null, null);
                    focusBarcodeScanner(true);
                  }}
                >
                  {t('Detach')}
                </Button>
              </Group>
            </Group>
          </Paper>
        ) : (
          <Paper
            p="xs"
            withBorder
            style={{
              backgroundColor: 'var(--bg-hover)',
              cursor: 'pointer',
            }}
            onClick={onOpenCustomerPicker}
          >
            <Group justify="space-between" align="center">
              <Group gap="xs">
                <IconUser size={18} color="var(--text-muted)" />
                <Text size="sm" c="dimmed">
                  {t('Walk-in customer')}
                </Text>
              </Group>
              <Button
                size="xs"
                variant="light"
                color="blue"
                leftSection={<IconPlus size={12} />}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCustomerPicker();
                }}
              >
                {isMobile
                  ? t('Attach')
                  : `${t('Attach')} (${getActionShortcut('attachCustomer').formattedPrimary})`}
              </Button>
            </Group>
          </Paper>
        )}
        <OtherCustomerJobs />
      </Box>

      {/* 3. 4-Second Line Removal Undo Banner */}
      {lastRemovedItem && (
        <Box mb="xs">
          <UndoRemoveBanner
            itemName={lastRemovedItem.item.name}
            onUndo={() => {
              undoRemove();
              focusBarcodeScanner(true);
            }}
            onDismiss={clearUndo}
            durationMs={4000}
          />
        </Box>
      )}

      {/* 4. Line Items Scrollable Region */}
      <ScrollArea
        viewportRef={viewportRef}
        style={{ flex: 1 }}
        type="never"
        styles={{
          viewport: { overflowX: 'hidden' },
        }}
      >
        {items.length === 0 ? (
          <Stack align="center" justify="center" h={isMobile ? 180 : 260} gap="xs">
            <IconShoppingCart size={44} color="var(--text-muted)" style={{ opacity: 0.4 }} />
            <Text size="sm" c="dimmed" ta="center" fw={600}>
              {isMobile
                ? 'Add an item from the catalog to start a sale'
                : 'Scan an item or press F4 to bill a repair'}
            </Text>
            <Text size="xs" c="dimmed" ta="center">
              {t('Items added will appear instantly at the top.')}
            </Text>
          </Stack>
        ) : (
          <Stack gap={6}>
            {items.map((item, index) => (
              <CartLineItem
                key={item.id}
                item={item}
                lineGrossCents={
                  lineAnswers.has(item.id) ? lineAnswers.get(item.id)!.grossCents : null
                }
                lineTotalCents={
                  lineAnswers.has(item.id) ? lineAnswers.get(item.id)!.totalCents : null
                }
                isNewest={index === 0}
                isCredit={isCredit}
                jobOwnerName={otherOwnerName(item.id)}
                handoverLocked={Boolean(completedSale)}
                onUpdateQty={updateQty}
                onUpdateLineDiscount={updateLineDisc}
                onRemove={(id) => {
                  remove(id);
                  focusBarcodeScanner(true);
                }}
              />
            ))}
          </Stack>
        )}
      </ScrollArea>

      {/* Scroll Controls — touch devices scroll the list directly, so these would only cost
          vertical space on the smallest screens. */}
      {!isMobile && items.length > 0 && scrollState.hasScroll && (
        <Group justify="center" gap="xs" mt="xs">
          <ActionIcon
            variant="light"
            color="gray"
            size="md"
            disabled={!scrollState.canScrollUp}
            onClick={() => scrollByAmount(-200)}
          >
            <IconChevronUp size={18} />
          </ActionIcon>
          <ActionIcon
            variant="light"
            color="gray"
            size="md"
            disabled={!scrollState.canScrollDown}
            onClick={() => scrollByAmount(200)}
          >
            <IconChevronDown size={18} />
          </ActionIcon>
        </Group>
      )}

      {/* 5. Mixed Cart Breakdown Footer (rendered when >1 source type present) */}
      {sourceBreakdown !== null && hasMixedSources && (
        <Box pt="xs" mt="xs" style={{ borderTop: '1px dashed var(--border-strong)' }}>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb={2} style={{ fontSize: 10 }}>
            {t('Mixed Cart Source Breakdown')}
          </Text>
          <Group gap="md">
            {sourceBreakdown.retailCents > 0 && (
              <Text size="xs" c="blue.7" fw={600}>
                {t('Retail:')} <b>{formatMoney(sourceBreakdown.retailCents)}</b>
              </Text>
            )}
            {sourceBreakdown.repairsCents > 0 && (
              <Text size="xs" c="orange.7" fw={600}>
                {t('Repairs:')} <b>{formatMoney(sourceBreakdown.repairsCents)}</b>
              </Text>
            )}
            {sourceBreakdown.printCents > 0 && (
              <Text size="xs" c="teal.7" fw={600}>
                {t('Print:')} <b>{formatMoney(sourceBreakdown.printCents)}</b>
              </Text>
            )}
            {sourceBreakdown.chargesCents > 0 && (
              <Text size="xs" c="grape.7" fw={600}>
                {t('Charges:')} <b>{formatMoney(sourceBreakdown.chargesCents)}</b>
              </Text>
            )}
          </Group>
        </Box>
      )}

      {/* 6. Mobile hand-off to the payment region. On the wider tiers payment is already on screen,
             so this button would just be a second route to a visible panel. */}
      {isMobile && items.length > 0 && (
        <Button
          fullWidth
          size="lg"
          color="blue"
          mt="xs"
          rightSection={<IconArrowRight size={18} />}
          onClick={onRequestPayment}
          style={{ height: 52, flexShrink: 0 }}
        >
          {t('Charge')} {checkout === undefined ? '' : formatMoney(checkout.totalCents)}
        </Button>
      )}

      {/* Clear Cart Confirmation Dialog */}
      <ConfirmDialog
        opened={clearDialogOpen}
        onClose={() => {
          setClearDialogOpen(false);
          focusBarcodeScanner(true);
        }}
        onConfirm={() => {
          clear();
          setClearDialogOpen(false);
          focusBarcodeScanner(true);
        }}
        title={t('Clear Billing Cart?')}
        confirmLabel={t('Clear Cart')}
        confirmColor="red"
      >
        {t('Are you sure you want to clear')} {itemCount}{' '}
        {t('items from the current billing cart?')}
      </ConfirmDialog>

      {canQuote && quotationDraft !== null && (
        <Suspense fallback={null}>
          <QuotationFormModal
            opened
            onClose={() => {
              setQuotationDraft(null);
              focusBarcodeScanner(true);
            }}
            initialDraft={quotationDraft}
            onCreated={(created) => {
              setQuotationDraft(null);
              setCreatedQuotation(created);
            }}
          />
        </Suspense>
      )}
      {canQuote && createdQuotation !== null && (
        <Suspense fallback={null}>
          <QuotationPreviewModal
            opened
            onClose={() => {
              setCreatedQuotation(null);
              focusBarcodeScanner(true);
            }}
            quotation={createdQuotation}
          />
        </Suspense>
      )}
    </Paper>
  );
});
