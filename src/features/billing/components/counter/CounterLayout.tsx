import { memo, useCallback, type Ref } from 'react';
import { Box, Stack } from '@mantine/core';
import { useLayoutTier } from '@/shared/hooks/useResponsive';
import { BillingSummaryStrip, BillingTabBar, type BillingPane } from '../BillingTabBar';
import { useCartItems } from '../../hooks/useCart';
import { focusBarcodeScanner } from '../../lib/focusScanner';
import { CartActions } from '../CartActions';
import { CustomerStrip } from '../CustomerStrip';
import { OtherCustomerJobs } from '../OtherCustomerJobs';
import { UndoRemoveBanner } from '../UndoRemoveBanner';
import { PaymentPanel, type PaymentPanelHandle } from '../PaymentPanel';
import type { Invoice } from '../../types';
import { CounterScanBar } from './CounterScanBar';
import { CounterCartTable } from './CounterCartTable';

export interface CounterLayoutProps {
  /** Which pane a phone shows; anything but `pay` is the bill. */
  activePane: BillingPane;
  onChangePane: (pane: BillingPane) => void;
  onOpenJobs: () => void;
  isProcessing: boolean;
  onCompleteCheckout: () => void;
  onOpenCustomerPicker: () => void;
  onOpenOrderDiscount: () => void;
  onOpenDocumentPreview: (invoice: Invoice, kind: 'invoice' | 'receipt') => void;
  onNudgeNewestQty: (delta: 1 | -1) => void;
  paymentPanelRef: Ref<PaymentPanelHandle>;
}

/**
 * The Counter billing layout: scan bar and the bill as a table, payment beside it. A phone shows one
 * of the two at a time, switched by the bottom tab bar.
 */
export const CounterLayout = memo(function CounterLayout({
  activePane,
  onChangePane,
  onOpenJobs,
  isProcessing,
  onCompleteCheckout,
  onOpenCustomerPicker,
  onOpenOrderDiscount,
  onOpenDocumentPreview,
  onNudgeNewestQty,
  paymentPanelRef,
}: CounterLayoutProps) {
  const { lastRemovedItem, undoRemove, clearUndo } = useCartItems();
  const isMobile = useLayoutTier() === 'mobile';
  const openBill = useCallback(() => onChangePane('cart'), [onChangePane]);

  const bill = (
    <Stack gap="xs" h="100%" className="counter-bill-pane" style={{ minHeight: 0 }}>
      <CounterScanBar onNudgeNewestQty={onNudgeNewestQty} onOpenJobs={onOpenJobs} />
      <Box style={{ flexShrink: 0 }}>
        <CustomerStrip
          onOpenCustomerPicker={onOpenCustomerPicker}
          billActions={
            <>
              <OtherCustomerJobs />
              <CartActions inline />
            </>
          }
        />
      </Box>
      {lastRemovedItem && (
        <UndoRemoveBanner
          itemName={lastRemovedItem.item.name}
          onUndo={() => {
            undoRemove();
            focusBarcodeScanner(true);
          }}
          onDismiss={clearUndo}
          durationMs={4000}
        />
      )}
      <CounterCartTable />
    </Stack>
  );
  const payment = (
    <PaymentPanel
      ref={paymentPanelRef}
      isProcessing={isProcessing}
      onCompleteCheckout={onCompleteCheckout}
      onOpenOrderDiscount={onOpenOrderDiscount}
      onOpenDocumentPreview={onOpenDocumentPreview}
    />
  );

  if (isMobile) {
    const showPay = activePane === 'pay';
    return (
      <Box h="100%" style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <Box style={{ flex: 1, minHeight: 0 }}>{showPay ? payment : bill}</Box>
        <BillingSummaryStrip onOpenCart={openBill} />
        <BillingTabBar
          panes={['cart', 'pay']}
          active={showPay ? 'pay' : 'cart'}
          onChange={onChangePane}
        />
      </Box>
    );
  }

  return (
    <div className="billing-counter">
      <Box style={{ minHeight: 0, minWidth: 0 }}>{bill}</Box>
      <Box style={{ minHeight: 0, minWidth: 0 }}>{payment}</Box>
    </div>
  );
});
