import { t } from '@/shared/i18n/t';
import { useState, useRef, useEffect, useCallback, memo } from 'react';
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
  rem,
} from '@mantine/core';
import {
  IconShoppingCart,
  IconChevronUp,
  IconChevronDown,
  IconArrowRight,
} from '@tabler/icons-react';

import { useCartItems } from '../hooks/useCart';
import { useCheckout } from '../hooks/useCheckout';
import { useBillTo } from '../hooks/useBillTo';
import { CartLineItem } from './CartLineItem';
import { CartActions } from './CartActions';
import { CustomerStrip } from './CustomerStrip';
import { OtherCustomerJobs } from './OtherCustomerJobs';
import { UndoRemoveBanner } from './UndoRemoveBanner';
import { formatMoney } from '@/shared/lib/money';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { focusBarcodeScanner } from '../lib/focusScanner';
import { ACCENT } from '@/styles/colors';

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
    isCredit,
    completedSale,
    isSending,
  } = useCartItems();
  // Paid, or on its way: what is on the bill can no longer change.
  const isLocked = completedSale !== null || isSending;
  const { data: checkout } = useCheckout();
  // A row's figures are looked up by its id, so an answer to an earlier cart (before a line was
  // added or moved) still lands on the right row; a line it does not know yet shows nothing.
  const lineAnswers = new Map(
    (checkout === undefined ? [] : checkout.items).map((l) => [l.key, l])
  );
  const billTo = useBillTo();
  /** The job owner's name on a line billed to someone else. */
  const otherOwnerName = (lineId: string) => {
    const owner = billTo.ownerOfLine(lineId);
    return owner === undefined || billTo.stateOf(owner.key) === 'same' ? undefined : owner.name;
  };

  const isMobile = useIsMobile();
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
      className="billing-card"
      p="xs"
      withBorder
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-card)',
        opacity: isLocked ? 0.75 : 1,
        pointerEvents: isLocked ? 'none' : 'auto',
        transition: 'opacity 0.2s ease',
      }}
    >
      {/* 1. Cart Header Bar */}
      <Group
        justify="space-between"
        align="center"
        pb="xs"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <Group gap={6} align="center" wrap="nowrap" style={{ minWidth: 0, flexShrink: 1 }}>
          <Text fw={700} size="sm" style={{ whiteSpace: 'nowrap' }}>
            {t('Current Sale')}
          </Text>
          {completedSale ? (
            <Badge
              size="sm"
              color="ok"
              variant="filled"
              style={{ fontWeight: 800, letterSpacing: '0.04em' }}
            >
              {t('COMPLETED')}
            </Badge>
          ) : (
            !isMobile && (
              <Badge
                size="sm"
                color="brand"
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
              color="warn"
              variant="filled"
              style={{ fontWeight: 800, whiteSpace: 'nowrap' }}
            >
              {t('CREDIT')}
            </Badge>
          )}
        </Group>

        <CartActions inline={false} />
      </Group>

      {/* 2. Customer Strip (Always present directly below header). With several job owners it
          scrolls by itself, so the bill's lines always keep room. */}
      <Box py="xs" style={{ flexShrink: 0, maxHeight: '50%', overflowY: 'auto' }}>
        <Stack gap={6}>
          <CustomerStrip onOpenCustomerPicker={onOpenCustomerPicker} billActions={null} />
          <OtherCustomerJobs />
        </Stack>
      </Box>

      {/* 3. 4-Second Line Removal Undo Banner */}
      {lastRemovedItem && (
        <Box mb="xs">
          <UndoRemoveBanner
            item={lastRemovedItem.item}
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
                handoverLocked={isLocked}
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
            color="idle"
            size="md"
            disabled={!scrollState.canScrollUp}
            onClick={() => scrollByAmount(-200)}
          >
            <IconChevronUp size={18} />
          </ActionIcon>
          <ActionIcon
            variant="light"
            color="idle"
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
        <Box
          pt="xs"
          mt="xs"
          className="billing-breakdown"
          style={{ borderTop: '1px dashed var(--border-strong)' }}
        >
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb={2} style={{ fontSize: rem(10) }}>
            {t('Mixed Cart Source Breakdown')}
          </Text>
          <Group gap="md">
            {sourceBreakdown.retailCents > 0 && (
              <Text size="xs" c="brand" fw={600}>
                {t('Retail:')} <b>{formatMoney(sourceBreakdown.retailCents)}</b>
              </Text>
            )}
            {sourceBreakdown.repairsCents > 0 && (
              <Text size="xs" c="warn" fw={600}>
                {t('Repairs:')} <b>{formatMoney(sourceBreakdown.repairsCents)}</b>
              </Text>
            )}
            {sourceBreakdown.printCents > 0 && (
              <Text size="xs" c="ok" fw={600}>
                {t('Print:')} <b>{formatMoney(sourceBreakdown.printCents)}</b>
              </Text>
            )}
            {sourceBreakdown.chargesCents > 0 && (
              <Text size="xs" c={ACCENT.charge} fw={600}>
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
          color="brand"
          mt="xs"
          rightSection={<IconArrowRight size={18} />}
          onClick={onRequestPayment}
          style={{ height: rem(52), flexShrink: 0 }}
        >
          {checkout?.totalCents === 0
            ? t('Continue')
            : `${t('Charge')} ${checkout === undefined ? '' : formatMoney(checkout.totalCents)}`}
        </Button>
      )}
    </Paper>
  );
});
