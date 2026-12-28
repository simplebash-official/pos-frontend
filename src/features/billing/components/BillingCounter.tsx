import { useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Button, Group, Modal, Stack, Text, rem } from '@mantine/core';
import { notify } from '@/shared/notify';
import { useOutletContext, useSearchParams } from 'react-router-dom';

import {
  useCartItems,
  useCartCustomer,
  useCartCheckout,
  useHeldCarts,
  useLoadQuotation,
  useCartSound,
} from '../hooks/useCart';
import { useCheckout, useIsFreeSale } from '../hooks/useCheckout';
import { useBillJobLink } from '../hooks/useBillJobLink';
import { usePrint } from '../hooks/usePrint';
import { BillingRegions } from './BillingRegions';
import { BillingLayoutChooser } from './BillingLayoutChooser';
import { CounterLayout } from './counter/CounterLayout';
import { CounterJobsModal } from './counter/CounterJobsModal';
import { useBillingLayout } from '../hooks/useBillingLayout';
import type { BillingLayout } from '../lib/billingLayout';
import type { BillingPane } from './BillingTabBar';
import type { CatalogMode } from './CatalogPanel';
import { CustomerPickerModal } from '@/features/customers/components/CustomerPickerModal';
import { DiscountPopover } from '@/shared/components/DiscountPopover';
import type { PaymentPanelHandle } from './PaymentPanel';
import { ApprovalFields } from '@/features/purchases/components/ApprovalFields';
import type { ApprovalState } from '@/features/purchases/lib/receiptForm';
import { costPaymentOf } from '../lib/quickAddCharge';
import { focusBarcodeScanner, focusQuickAdjustQuantity, isScanWaiting } from '../lib/focusScanner';

const APPROVAL_CODES = new Set(['DRAWER_CASH_EXCEEDED', 'PIN_NOT_SET', 'INVALID_PIN']);
const NO_APPROVAL: ApprovalState = { managerPin: '', overrideReason: '' };

const SaleDocumentPreviewModal = lazy(() =>
  import('./SaleDocumentPreviewModal').then((m) => ({
    default: m.SaleDocumentPreviewModal,
  }))
);
import type { CompleteSaleInput } from '../api/invoicesApi';
import { useCompleteSale } from '../hooks/useInvoices';
import { PAYMENT_METHODS, PaymentMethod } from '@/constants/payment';
import { playPaymentCompleteSound } from '../lib/audio';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { selectShopProfile } from '@/store/slices/settingsSlice';
import {
  saleSendingEnded,
  saleSendingStarted,
  selectActiveQuotationKey,
  selectAppliedAdvances,
  selectIsSending,
  refreshStock,
} from '@/store/slices/cartSlice';
import { staleStock } from '../lib/freshStock';
import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { getQuotationRaw } from '@/features/quotations/api/quotationsApi';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useAppShortcuts, type Shortcut } from '@/shared/hooks/useShortcuts';
import { BILLING_HEADER_HEIGHT } from '@/app/layout/constants';
import { getDeviceId } from '@/api/deviceId';
import { useCurrentSession } from '../hooks/useRegisterSession';
import { checkoutBlocker } from '../lib/checkoutBlocker';
import { effectiveHandover, isTicketLine } from '../lib/handover';
import { useAttachJobCustomer, useBillTo } from '../hooks/useBillTo';
import { queryKeys } from '@/api/queryKeys';
import { handleSessionClosingError } from '../lib/sessionClosing';
import { OpenSessionModal } from './sessions/OpenSessionModal';
import { t } from '@/shared/i18n/t';
import { getErrorMessage } from '@/shared/lib/error';
import type { ApiError } from '@/shared/types/common';
import type { Invoice } from '../types';

/**
 * The billing page. A login first picks its layout (`BillingLayoutChooser`); until then nothing of
 * the sale runs. Both layouts arrange themselves for every screen size.
 */
export const BillingCounter = () => {
  const [layout, setLayout] = useBillingLayout();
  if (layout === undefined) {
    return (
      <Box
        className="billing-root"
        style={{
          ['--billing-header-h' as string]: rem(BILLING_HEADER_HEIGHT),
          width: '100%',
          overflow: 'hidden',
          backgroundColor: 'var(--billing-canvas)',
          padding: rem(8),
        }}
      >
        <BillingLayoutChooser onSelect={setLayout} />
      </Box>
    );
  }
  return <BillingScreen layout={layout} />;
};

const BillingScreen = ({ layout }: { layout: BillingLayout }) => {
  const queryClient = useQueryClient();
  const completeSaleMutation = useCompleteSale();
  const authUser = useAppSelector(selectAuthUser);
  const shopProfile = useAppSelector(selectShopProfile);
  const outletContext = useOutletContext<{
    setHeldDrawerOpen?: (open: boolean) => void;
    setShortcutsOpen?: (open: boolean) => void;
  }>();

  const { items, updateQty, remove } = useCartItems();
  const { customerId, customerName, customerPhone, customerAddress, attachCustomer } =
    useCartCustomer();
  const billTo = useBillTo();
  useAttachJobCustomer(billTo);
  // Every figure on this screen is the server's answer for the cart as it stands.
  const { data: checkout, isCurrent, discountType, discountValue, setDiscount } = useCheckout();
  const isFreeSale = useIsFreeSale();
  const appliedAdvances = useAppSelector(selectAppliedAdvances);
  const {
    paymentMethod,
    splitPayments,
    isCredit,
    creditDepositCents,
    creditDepositMethod,
    documentSelection,
    dueDate,
    cardRef,
    onlineRef,
    onlineNote,
    notes,
    changePaymentMethod,
    markSaleCompleted,
    startNextSale,
    completedSale,
  } = useCartCheckout();
  const { soundEnabled } = useCartSound();
  const { holdCurrentCart } = useHeldCarts();

  const { preview, openDocumentPreview, closeDocumentPreview } = usePrint();

  const isMobile = useIsMobile();

  // Which region is on screen below desktop tier
  const [activePane, setActivePane] = useState<BillingPane>('catalog');

  // Which mode CatalogPanel is showing: the product catalog, or the repair/print jobs list.
  const [catalogMode, setCatalogMode] = useState<CatalogMode>('goods');

  // Modals state
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [orderDiscountOpen, setOrderDiscountOpen] = useState(false);
  // F4 on the Counter layout opens the jobs window; the classic layout switches its catalog instead.
  const [jobsOpen, setJobsOpen] = useState(false);
  const terminalId = getDeviceId();
  const { session: activeSession } = useCurrentSession(terminalId);
  const [openSessionModalOpen, setOpenSessionModalOpen] = useState(false);

  // Stable references so CatalogPanel/CartPanel (both React.memo'd) don't re-render just because
  // BillingCounter re-rendered for an unrelated reason (e.g. a Notes/Card-Ref keystroke).
  const openCustomerPicker = useCallback(() => setCustomerModalOpen(true), []);
  const openOrderDiscount = useCallback(() => setOrderDiscountOpen(true), []);
  const openJobs = useCallback(() => setJobsOpen(true), []);

  // Processing & Last completed invoice state
  const isProcessing = useAppSelector(selectIsSending);
  // Set when the drawer refuses a charge's cost without a manager's approval.
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [approval, setApproval] = useState<ApprovalState>(NO_APPROVAL);
  const [approvalProblem, setApprovalProblem] = useState('');
  const closeApproval = useCallback(() => {
    setApprovalRequired(false);
    setApproval(NO_APPROVAL);
    setApprovalProblem('');
  }, []);
  const [lastCompletedInvoice, setLastCompletedInvoice] = useState<Invoice | null>(null);

  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const fillQuotationKey = searchParams.get('fillQuotation');
  const { data: allProducts, error: productsError } = useAllProducts();
  const loadQuotation = useLoadQuotation();
  const activeQuotationKey = useAppSelector(selectActiveQuotationKey);

  // A finished sale has already taken its own units, so its lines keep the figure they had.
  const hasOpenBill = !completedSale && !isProcessing;
  useEffect(() => {
    if (!hasOpenBill) return;
    const stale = staleStock(items, allProducts);
    if (Object.keys(stale).length > 0) dispatch(refreshStock(stale));
  }, [hasOpenBill, items, allProducts, dispatch]);

  useEffect(() => {
    if (!fillQuotationKey) return;
    const clearParam = () =>
      setSearchParams(
        (params) => {
          params.delete('fillQuotation');
          return params;
        },
        { replace: true }
      );
    const showFailure = (error: unknown) => {
      notify.error({ title: t('Failed to load quotation'), message: getErrorMessage(error) });
      clearParam();
    };
    if (allProducts === undefined) {
      // Without the products every line would look out of stock, so wait for them.
      if (productsError) showFailure(productsError);
      return;
    }
    let isCancelled = false;
    getQuotationRaw(fillQuotationKey)
      .then((quotation) => {
        if (isCancelled) return;
        if (loadQuotation({ quotation, catalogProducts: allProducts })) {
          notify.info({
            title: t('Quotation Loaded'),
            message: `${quotation.quotationNumber} · ${t('It is marked as used when this sale is completed.')}`,
          });
        }
        clearParam();
      })
      .catch((error: unknown) => {
        if (!isCancelled) showFailure(error);
      });
    return () => {
      isCancelled = true;
    };
  }, [fillQuotationKey, allProducts, productsError, loadQuotation, setSearchParams]);

  useBillJobLink();

  // Lets F2 run PaymentPanel's own guardrailed primary-action path (see the F2 shortcut below)
  // instead of jumping straight to checkout and bypassing the credit-limit confirmation.
  const paymentPanelRef = useRef<PaymentPanelHandle>(null);

  // Complete Payment Action (F2)
  const handleCompleteCheckout = useCallback(async () => {
    if (items.length === 0 || isProcessing) return;
    // The sale is sent with the server's figures for this exact cart, so wait for them.
    if (checkout === undefined || !isCurrent) return;

    if (activeSession?.status === 'closing') {
      notify.warning({
        title: t('Cash Count In Progress'),
        message: activeSession.closingCashierNameSnapshot
          ? `${activeSession.closingCashierNameSnapshot} ${t('is counting the drawer. Finish or cancel the close count before completing sales.')}`
          : t(
              'Drawer cash count is in progress. Finish or cancel the close count before completing sales.'
            ),
      });
      return;
    }

    if (
      !activeSession ||
      (activeSession.status !== 'open' && activeSession.status !== 'reopened')
    ) {
      notify.error({
        title: t('Register Shift Required'),
        message: t('Please open a register session before completing sales.'),
      });
      setOpenSessionModalOpen(true);
      return;
    }

    // Advances that pay the whole bill take no card or other money.
    const advanceCoversAll =
      checkout.payment.advanceCents > 0 && checkout.payment.payableCents === 0;

    const blocker = checkoutBlocker({
      items,
      checkout,
      billToBlocked: billTo.blocked,
      paymentMethod,
      isCredit,
      cardRef,
      splitPayments,
      creditDepositMethod,
      dueDate,
    });
    if (blocker !== null) {
      // The payment panel says what is missing.
      setActivePane('pay');
      return;
    }

    dispatch(saleSendingStarted());
    try {
      const cashierName = authUser?.name || 'Store Cashier';

      const hasCustomer = Boolean(customerId || customerName || customerPhone || customerAddress);

      // Single call: the backend atomically creates the invoice, records
      // payment(s), decrements retail stock, marks any repair/print-job
      // lines delivered, and updates the customer's balance — see
      // `billing::service::sale::complete_sale`'s D4 fail-forward design.
      const payload: CompleteSaleInput = {
        sessionKey: activeSession.key,
        staff: { cashierName },
        customer: hasCustomer
          ? {
              customerKey: customerId || undefined,
              customerName: customerName || undefined,
              customerPhone: customerPhone || undefined,
              customerAddress: customerAddress || undefined,
            }
          : undefined,
        items: items.map((i, index) => {
          const sourceType = i.sourceType || 'retail';
          const productKey = sourceType === 'retail' ? i.productKey : undefined;
          const sourceTicketKey =
            sourceType === 'repair' || sourceType === 'print' ? i.productId : undefined;
          const isResolved = Boolean(productKey || sourceTicketKey);

          return {
            productKey,
            // A product line's unit price is the price tier it was added at.
            sellingPriceCents: productKey ? i.unitPriceCents : undefined,
            sourceTicketKey,
            quantity: i.quantity,
            discountCents: checkout.items[index].discountCents,
            sourceType,
            serialNumbers: i.serialNumbers,
            warrantyOverride: productKey ? i.warrantyOverride : undefined,
            // A paid sale hands over now unless told otherwise; a credit sale cannot be completed
            // while a ticket line is unchosen (the payment panel blocks it).
            handover: sourceTicketKey ? (effectiveHandover(i, isCredit) ?? undefined) : undefined,
            confirmedJobCustomerKey: billTo.confirmedKeyOfLine(i.id),
            unitCostCents: i.chargeCost?.unitCostCents,
            costPayment:
              i.chargeCost === undefined ? undefined : costPaymentOf(i.chargeCost, terminalId),
            ...(isResolved
              ? {}
              : {
                  name: i.name,
                  sku: i.sku,
                  unitPriceCents: i.unitPriceCents,
                  totalCents: checkout.items[index].totalCents,
                  sourceTicketNumber: i.sourceTicketNumber,
                  assignedEmployeeName: i.assignedEmployeeName,
                }),
          };
        }),
        pricingAdjustments:
          discountType && discountValue > 0 ? { discountType, discountValue } : undefined,
        // A free sale sends no money at all, whatever was typed before it became free.
        payment: isFreeSale
          ? { paymentMethod: PAYMENT_METHODS.CASH, isCredit: false, advances: [] }
          : advanceCoversAll
            ? { paymentMethod: 'advance', isCredit: false, advances: appliedAdvances }
            : {
                // A credit sale is paid by what is handed over now, not by the pay-now button last used.
                paymentMethod: isCredit ? creditDepositMethod : paymentMethod,
                advances: appliedAdvances,
                isCredit,
                amountReceivedCents: checkout.payment.amountReceivedCents,
                depositMethod: isCredit && creditDepositCents > 0 ? creditDepositMethod : undefined,
                splitPayments:
                  !isCredit && paymentMethod === PAYMENT_METHODS.SPLIT
                    ? splitPayments.map((sp) => ({
                        method: sp.method,
                        amountCents: sp.amountCents,
                        cardLast4: sp.cardLast4,
                        reference: sp.reference,
                      }))
                    : undefined,
                cardLast4: cardRef || undefined,
                cardRef: cardRef || undefined,
                onlineRef: onlineRef || undefined,
                onlineNote: onlineNote || undefined,
                dueDate: isCredit && dueDate !== null ? dueDate : undefined,
              },
        expectedTotalCents: checkout.totalCents,
        notes,
        quotationKey: activeQuotationKey || undefined,
        costApproval: approvalRequired
          ? {
              managerPin: approval.managerPin,
              overrideReason: approval.overrideReason.trim() || undefined,
            }
          : undefined,
        shopProfileSnapshot: shopProfile ?? undefined,
        warrantyTermsSnapshot: shopProfile?.defaultWarrantyText ?? '',
        documentSelection,
      };

      const { invoice, changeDueCents, warnings } = await completeSaleMutation.mutateAsync(payload);
      closeApproval();

      if (warnings.length > 0) {
        notify.warning({
          title: t('Sale saved, but please check'),
          message: warnings.join(' '),
        });
      }

      // A job kept in the shop is not handed back by this sale: say so, so it is not forgotten.
      const keptInShop = items
        .filter((i) => isTicketLine(i) && effectiveHandover(i, isCredit) === 'later')
        .map((i) => i.sourceTicketNumber ?? i.name);
      if (keptInShop.length > 0) {
        notify.info({
          title: t('Kept in the shop'),
          message: `${keptInShop.join(', ')}: ${t('billed, still in the shop. Press "Customer collected it" on the job when they take it.')}`,
        });
      }

      // Play chime sound
      playPaymentCompleteSound(soundEnabled);

      // Preview-first: nothing auto-prints. Open the full-screen document preview so the
      // cashier reviews the invoice/receipt and prints from there themselves.
      if (documentSelection === 'invoice' || documentSelection === 'both') {
        openDocumentPreview(invoice, 'invoice');
      } else if (documentSelection === 'receipt') {
        openDocumentPreview(invoice, 'receipt');
      }

      setLastCompletedInvoice(invoice);

      // Mark sale completed (transforms PaymentPanel in-place to Confirmation Card, keeps cart visible)
      markSaleCompleted(invoice, changeDueCents);

      // On mobile tab layouts, remain on pay pane to view confirmation card
      if (isMobile) {
        setActivePane('pay');
      }
    } catch (err) {
      const closingMessage = handleSessionClosingError(err, queryClient, {
        fallbackMessage: t(
          'Drawer cash count is in progress. Finish or cancel the close count before completing sales.'
        ),
      });
      if (closingMessage !== null) {
        return;
      }
      const apiErr = err as ApiError;
      if (apiErr?.code !== undefined && APPROVAL_CODES.has(apiErr.code)) {
        // Nothing was sold: ask for the approval and send the sale again.
        setApprovalRequired(true);
        setApprovalProblem(apiErr.message);
        return;
      }
      if (apiErr?.code === 'TICKET_OTHER_CUSTOMER') {
        // The job moved to another customer since it was read: read it again so the card asks.
        void queryClient.invalidateQueries({ queryKey: queryKeys.repairs.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.printJobs.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
      }
      if (apiErr?.code === 'SALE_TOTAL_CHANGED') {
        // A job was re-priced after it was added: read the jobs again so adding it takes the new price.
        void queryClient.invalidateQueries({ queryKey: queryKeys.repairs.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.printJobs.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
        notify.error({
          title: t('The total has changed, nothing was charged'),
          message: t(
            'Something on this bill has a new price. Remove the job and add it again, then tell the customer the new total.'
          ),
          autoClose: false,
        });
        return;
      }
      const isNotFound = apiErr?.statusCode === 404;
      notify.error({
        title: isNotFound ? t('Item No Longer Available') : t('The sale was not completed'),
        message: isNotFound
          ? apiErr.message ||
            t(
              'A product, job or customer in this sale no longer exists. Check the bill and try again.'
            )
          : apiErr?.message || t('Please check the bill and try again.'),
      });
    } finally {
      dispatch(saleSendingEnded());
    }
  }, [
    dispatch,
    items,
    isProcessing,
    customerId,
    customerName,
    customerPhone,
    customerAddress,
    discountType,
    discountValue,
    checkout,
    isCurrent,
    paymentMethod,
    cardRef,
    onlineRef,
    onlineNote,
    splitPayments,
    isCredit,
    isFreeSale,
    appliedAdvances,
    creditDepositCents,
    creditDepositMethod,
    dueDate,
    documentSelection,
    notes,
    activeQuotationKey,
    soundEnabled,
    authUser,
    shopProfile,
    completeSaleMutation,
    openDocumentPreview,
    markSaleCompleted,
    isMobile,
    activeSession,
    queryClient,
    billTo,
    terminalId,
    approvalRequired,
    approval,
    closeApproval,
  ]);

  // Global Cashier Focus & Hotkeys
  const focusScanBar = useCallback((force = false) => {
    focusBarcodeScanner(force);
  }, []);

  const handleQuickAdjustQuantity = useCallback(() => {
    if (completedSale || items.length === 0) return;
    const newestItem = items[0];
    if (
      newestItem.sourceType === 'repair' ||
      newestItem.sourceType === 'print' ||
      (newestItem.serialNumbers && newestItem.serialNumbers.length > 0)
    ) {
      return;
    }
    focusQuickAdjustQuantity();
  }, [completedSale, items]);

  const handleToggleLastItemQty = useCallback(
    (delta: number) => {
      if (completedSale || items.length === 0) return;
      const newest = items[0];
      const isService = newest.sourceType === 'repair' || newest.sourceType === 'print';
      const isSerialized = Boolean(newest.serialNumbers && newest.serialNumbers.length > 0);
      if (isService || isSerialized) return;

      const newQty = newest.quantity + delta;
      if (newQty >= 1) {
        updateQty(newest.id, newQty);
      }
    },
    [completedSale, items, updateQty]
  );

  // Permanently force focus back to scan input on mount, window focus, modal close
  useEffect(() => {
    if (!isMobile) {
      focusScanBar();
    }
  }, [isMobile, focusScanBar]);

  useEffect(() => {
    if (isMobile) return;
    const onWindowFocus = () => {
      focusScanBar();
    };
    window.addEventListener('focus', onWindowFocus);
    return () => window.removeEventListener('focus', onWindowFocus);
  }, [isMobile, focusScanBar]);

  useEffect(() => {
    if (
      !customerModalOpen &&
      !orderDiscountOpen &&
      !jobsOpen &&
      !approvalRequired &&
      !preview &&
      !isMobile
    ) {
      focusScanBar();
    }
  }, [
    customerModalOpen,
    orderDiscountOpen,
    jobsOpen,
    approvalRequired,
    preview,
    isMobile,
    focusScanBar,
  ]);

  const handleBillingPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isMobile) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '.mantine-Modal-root, .mantine-Drawer-root, [role="dialog"], input, textarea, [contenteditable="true"]'
        )
      ) {
        return;
      }

      setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)
        ) {
          return;
        }
        focusScanBar();
      }, 50);
    },
    [isMobile, focusScanBar]
  );

  const postSaleShortcuts: Shortcut[] = completedSale
    ? (() => {
        const docSel = completedSale.invoice.documentSelection;
        const isInvoiceMode = docSel === 'invoice' || docSel === 'both';

        const shortcuts: Shortcut[] = [
          {
            key: 'Enter',
            ignoreInput: true,
            preventDefault: false,
            handler: (e) => {
              // A scan ends with Enter: let it through, adding it starts the next sale by itself.
              if (isScanWaiting()) return;
              e.preventDefault();
              startNextSale();
              setActivePane('catalog');
            },
          },
          // The scan box normally has the focus, so the letters below work only outside it.
          {
            key: 'N',
            handler: () => {
              startNextSale();
              setActivePane('catalog');
            },
          },
          {
            key: 'R',
            handler: () => openDocumentPreview(completedSale.invoice, 'receipt'),
          },
          {
            key: 'I',
            handler: () => openDocumentPreview(completedSale.invoice, 'invoice'),
          },
        ];

        if (isInvoiceMode) {
          shortcuts.push({
            key: 'P',
            handler: () => openDocumentPreview(completedSale.invoice, 'invoice'),
          });
        }

        return shortcuts;
      })()
    : [];

  useAppShortcuts([
    { key: ['F1', 'Escape'], ignoreInput: true, handler: () => focusScanBar(true) },
    { key: ['F8', 'Alt+Q'], ignoreInput: true, handler: handleQuickAdjustQuantity },
    {
      key: ['F2', 'Mod+Enter', 'Ctrl+Enter'],
      ignoreInput: true,
      handler: () => {
        if (completedSale) return;
        // Route through PaymentPanel's own primary-action path so the credit-limit
        // guardrail applies the same way it does for a click. When the panel isn't on screen
        // (tablet/mobile off the pay pane) show it, so nothing is paid unseen.
        if (paymentPanelRef.current) {
          paymentPanelRef.current.triggerPrimaryAction();
        } else {
          setActivePane('pay');
        }
      },
    },
    { key: ['F3', 'Alt+A'], ignoreInput: true, handler: () => setCustomerModalOpen(true) },
    {
      key: ['F4', 'Alt+J'],
      ignoreInput: true,
      handler: () => (layout === 'counter' ? setJobsOpen(true) : setCatalogMode('jobs')),
    },
    {
      key: ['Mod+G', 'Alt+G', 'Ctrl+G'],
      ignoreInput: true,
      handler: () => setCatalogMode('goods'),
    },
    {
      key: ['F6', 'Alt+M'],
      ignoreInput: true,
      handler: () => {
        const methods: PaymentMethod[] = [
          PAYMENT_METHODS.CASH,
          PAYMENT_METHODS.CARD,
          PAYMENT_METHODS.SPLIT,
        ];
        const nextIdx = (methods.indexOf(paymentMethod) + 1) % methods.length;
        changePaymentMethod(methods[nextIdx]);
      },
    },
    {
      key: ['Mod+D', 'Alt+D', 'Ctrl+D'],
      ignoreInput: true,
      handler: () => setOrderDiscountOpen(true),
    },
    // On macOS, 'Cmd+H' belongs to the system (Hide App), so Alt+H is the one to teach.
    {
      key: ['Alt+H', 'Ctrl+H'],
      ignoreInput: true,
      handler: () => holdCurrentCart(),
    },
    {
      key: ['Ctrl+Shift+H', 'Mod+Shift+H', 'Alt+Shift+H'],
      ignoreInput: true,
      handler: () => outletContext.setHeldDrawerOpen?.(true),
    },
    {
      key: ['Mod+P', 'Alt+P', 'Ctrl+P'],
      ignoreInput: true,
      handler: () => {
        const targetInv = completedSale?.invoice || lastCompletedInvoice;
        if (targetInv) {
          openDocumentPreview(targetInv, 'receipt');
        } else {
          notify.warning({
            title: t('Preview Last Receipt'),
            message: t('No previous invoice found to preview'),
          });
        }
      },
    },
    {
      key: ['Mod+Shift+P', 'Ctrl+Shift+P', 'Alt+Shift+P'],
      ignoreInput: true,
      handler: () => {
        const targetInv = completedSale?.invoice || lastCompletedInvoice;
        if (targetInv) {
          openDocumentPreview(targetInv, 'invoice');
        } else {
          notify.warning({
            title: t('Preview Last Invoice'),
            message: t('No previous invoice found to preview'),
          });
        }
      },
    },
    {
      key: ['?', 'Mod+/', 'Ctrl+/'],
      ignoreInput: true,
      handler: () => outletContext.setShortcutsOpen?.(true),
    },
    { key: ['ArrowUp', '+'], handler: () => handleToggleLastItemQty(1) },
    { key: ['ArrowDown', '-'], handler: () => handleToggleLastItemQty(-1) },
    {
      key: ['Delete', 'Backspace'],
      handler: () => {
        if (completedSale || items.length === 0) return;
        remove(items[0].id);
      },
    },
    ...postSaleShortcuts,
  ]);

  return (
    <Box
      className="billing-root"
      onPointerUp={handleBillingPointerUp}
      style={{
        ['--billing-header-h' as string]: rem(BILLING_HEADER_HEIGHT),
        width: '100%',
        overflow: 'hidden',
        position: 'relative',
        backgroundColor: 'var(--billing-canvas)',
        padding: isMobile ? rem(4) : rem(8),
      }}
    >
      <Modal
        opened={approvalRequired}
        onClose={closeApproval}
        title={
          <Text fw={700} size="lg">
            {t('Paying from the drawer')}
          </Text>
        }
        size="sm"
        centered
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleCompleteCheckout();
          }}
        >
          <Stack gap="sm">
            <Text size="sm" c="error">
              {approvalProblem}
            </Text>
            <ApprovalFields approval={approval} onChange={setApproval} isMobile={isMobile} />
            <Group justify="flex-end" gap="sm">
              <Button variant="default" onClick={closeApproval}>
                {t('Cancel')}
              </Button>
              <Button type="submit" loading={isProcessing}>
                {t('Complete sale')}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
      {layout === 'counter' ? (
        <CounterLayout
          activePane={activePane}
          onChangePane={setActivePane}
          onOpenJobs={openJobs}
          isProcessing={isProcessing}
          onCompleteCheckout={handleCompleteCheckout}
          onOpenCustomerPicker={openCustomerPicker}
          onOpenOrderDiscount={openOrderDiscount}
          onOpenDocumentPreview={openDocumentPreview}
          onNudgeNewestQty={handleToggleLastItemQty}
          paymentPanelRef={paymentPanelRef}
        />
      ) : (
        <BillingRegions
          activePane={activePane}
          onChangePane={setActivePane}
          isProcessing={isProcessing}
          onCompleteCheckout={handleCompleteCheckout}
          catalogMode={catalogMode}
          onCatalogModeChange={setCatalogMode}
          onOpenCustomerPicker={openCustomerPicker}
          onOpenOrderDiscount={openOrderDiscount}
          onOpenDocumentPreview={openDocumentPreview}
          paymentPanelRef={paymentPanelRef}
        />
      )}

      {/* Modals */}
      {layout === 'counter' && (
        <CounterJobsModal opened={jobsOpen} onClose={() => setJobsOpen(false)} />
      )}
      <CustomerPickerModal
        opened={customerModalOpen}
        onClose={() => {
          setCustomerModalOpen(false);
          focusScanBar(true);
        }}
        selectedCustomerId={customerId}
        onSelectCustomer={(cust) => {
          if (cust) {
            attachCustomer(cust.key, cust.name, cust.primaryPhone, cust.address);
          } else {
            attachCustomer(null, null);
          }
          // Picking someone while a job is on the bill answers "who is this bill for?".
          if (billTo.status !== 'none') billTo.keepPayer();
          focusScanBar(true);
        }}
      />

      <DiscountPopover
        opened={orderDiscountOpen}
        onClose={() => {
          setOrderDiscountOpen(false);
          focusScanBar(true);
        }}
        targetName="Entire Order"
        originalCents={checkout === undefined ? null : checkout.subtotalCents}
        currentDiscount={
          discountType === null ? null : { type: discountType, value: discountValue }
        }
        onApplyDiscount={(discount) => {
          if (discount === null) setDiscount(null, 0);
          else setDiscount(discount.type, discount.value);
          focusScanBar(true);
        }}
      >
        <span />
      </DiscountPopover>

      <Suspense fallback={null}>
        {preview && (
          <SaleDocumentPreviewModal
            opened={!!preview}
            onClose={() => {
              closeDocumentPreview();
              focusScanBar(true);
            }}
            subject={preview?.invoice ? { kind: 'invoice', invoice: preview.invoice } : null}
            documentKind={preview?.kind ?? null}
          />
        )}
      </Suspense>

      <OpenSessionModal
        opened={openSessionModalOpen}
        onClose={() => setOpenSessionModalOpen(false)}
        terminalId={terminalId}
      />
    </Box>
  );
};
