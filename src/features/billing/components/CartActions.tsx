import { t } from '@/shared/i18n/t';
import { useState, lazy, Suspense } from 'react';
import { Group, Button, Divider } from '@mantine/core';
import { IconPlayerPause, IconTrash, IconFileText } from '@tabler/icons-react';
import { useCartItems, useCartCustomer, useHeldCarts } from '../hooks/useCart';
import { useCheckout } from '../hooks/useCheckout';
import { getActionShortcut } from '@/shared/lib/shortcuts';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { focusBarcodeScanner } from '../lib/focusScanner';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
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

export interface CartActionsProps {
  /** One row with a divider before Clear, for inside the Counter's customer card. */
  inline: boolean;
}

/** What can be done with the whole bill: quote it, hold it, clear it. */
export function CartActions({ inline }: CartActionsProps) {
  const { items, itemCount, clear, completedSale } = useCartItems();
  const { data: checkout, isCurrent, discountType, discountValue } = useCheckout();
  const { customerId, customerName, customerPhone, customerAddress } = useCartCustomer();
  const { holdCurrentCart } = useHeldCarts();
  const isMobile = useIsMobile();
  const [clearDialogOpen, setClearDialogOpen] = useState(false);

  // "Quotation" turns what is in the cart into a price offer; the cart itself is left untouched.
  // Admin and Manager only (the backend refuses anyone else).
  const canQuote = useHasPermission(PERMISSIONS.QUOTATIONS_MANAGE);
  const [quotationDraft, setQuotationDraft] = useState<QuotationDraft | null>(null);
  const [createdQuotation, setCreatedQuotation] = useState<Quotation | null>(null);

  return (
    <>
      <Group gap={4} wrap={inline ? 'nowrap' : 'wrap'} style={{ flexShrink: inline ? 0 : 1 }}>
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

        {inline && <Divider orientation="vertical" my={4} />}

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
    </>
  );
}
