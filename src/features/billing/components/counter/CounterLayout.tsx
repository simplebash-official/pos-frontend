import { memo, type Ref } from 'react';
import { Box, Grid, Group, Stack } from '@mantine/core';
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
  isProcessing: boolean;
  onCompleteCheckout: () => void;
  onOpenCustomerPicker: () => void;
  onOpenOrderDiscount: () => void;
  onOpenDocumentPreview: (invoice: Invoice, kind: 'invoice' | 'receipt') => void;
  onNudgeNewestQty: (delta: 1 | -1) => void;
  paymentPanelRef: Ref<PaymentPanelHandle>;
}

const FILL: React.CSSProperties = { height: '100%', minHeight: 0 };

/** The Counter billing layout (desktop only): scan bar and the bill as a table, payment on the right. */
export const CounterLayout = memo(function CounterLayout({
  isProcessing,
  onCompleteCheckout,
  onOpenCustomerPicker,
  onOpenOrderDiscount,
  onOpenDocumentPreview,
  onNudgeNewestQty,
  paymentPanelRef,
}: CounterLayoutProps) {
  const { lastRemovedItem, undoRemove, clearUndo } = useCartItems();
  return (
    <Grid h="100%" styles={{ inner: { height: '100%' } }}>
      <Grid.Col span={9} style={FILL}>
        <Stack gap="xs" h="100%" style={{ minHeight: 0 }}>
          <CounterScanBar onNudgeNewestQty={onNudgeNewestQty} />
          <Group align="flex-start" gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
            <Box style={{ flex: 1, minWidth: 0 }}>
              <CustomerStrip onOpenCustomerPicker={onOpenCustomerPicker} />
            </Box>
            <Box style={{ flexShrink: 0 }}>
              <OtherCustomerJobs />
            </Box>
            <Box pt={4} style={{ flexShrink: 0 }}>
              <CartActions />
            </Box>
          </Group>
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
      </Grid.Col>
      <Grid.Col span={3} style={FILL}>
        <PaymentPanel
          ref={paymentPanelRef}
          isProcessing={isProcessing}
          onCompleteCheckout={onCompleteCheckout}
          onOpenOrderDiscount={onOpenOrderDiscount}
          onOpenDocumentPreview={onOpenDocumentPreview}
        />
      </Grid.Col>
    </Grid>
  );
});
