import { t } from '@/shared/i18n/t';
import { useState, useEffect, useRef, useMemo, forwardRef, useImperativeHandle, memo } from 'react';
import {
  Paper,
  Stack,
  Group,
  Text,
  Divider,
  Button,
  TextInput,
  Textarea,
  Switch,
  Tooltip,
  ActionIcon,
  Box,
  SimpleGrid,
  UnstyledButton,
  Badge,
  ThemeIcon,
  Skeleton,
  Alert,
  rem,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconCash,
  IconCreditCard,
  IconWorld,
  IconArrowsSplit,
  IconPlus,
  IconTrash,
  IconFileText,
  IconTag,
  IconAlertCircle,
  IconAlertTriangle,
  IconCalendar,
  IconX,
  IconCheck,
  IconPrinter,
  IconLock,
} from '@tabler/icons-react';

import { getDeviceId } from '@/api/deviceId';
import { useCurrentSession } from '../hooks/useRegisterSession';
import { OpenSessionModal } from './sessions/OpenSessionModal';
import { SessionClosingAlert } from './sessions/SessionClosingAlert';

import { useCartItems, useCartCustomer, useCartCheckout } from '../hooks/useCart';
import { WarrantySummarySection } from '@/features/warranties/components/WarrantySummarySection';
import { useCheckout } from '../hooks/useCheckout';
import { useAppSelector } from '@/store/hooks';
import { selectPrintSettings } from '@/store/slices/settingsSlice';
import { formatMoney, fromCents } from '@/shared/lib/money';
import { AnimatedNumber, SPRING } from '@/shared/motion';
import { motion } from 'framer-motion';
import { getActionShortcut } from '@/shared/lib/shortcuts';
import { AmountInput } from '@/shared/components/AmountInput';
import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { PAYMENT_METHODS, PaymentMethod } from '@/constants/payment';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { handoverBlockers } from '../lib/handover';
import { useBillTo } from '../hooks/useBillTo';
import { getSaleHeroPresentation, isOnAccountSale } from '../lib/saleHeroPresentation';
import { useInvoiceBalance } from '../hooks/useInvoiceBalance';
import type { CalcCheckoutReply, Invoice, SplitPaymentDetail } from '../types';

export interface PaymentPanelProps {
  isProcessing: boolean;
  onCompleteCheckout: () => void;
  onOpenOrderDiscount?: () => void;
  onOpenDocumentPreview: (invoice: Invoice, kind: 'invoice' | 'receipt') => void;
}

export interface PaymentPanelHandle {
  /** Runs the exact same path as clicking the primary action button, including the credit guardrail. */
  triggerPrimaryAction: () => void;
}

interface PaymentPanelBodyProps extends PaymentPanelProps {
  /** The server's answer for the cart and its payment as they stand. */
  checkout: CalcCheckoutReply;
  /** False while a newer answer is on its way; the sale cannot be completed meanwhile. */
  isCurrent: boolean;
}

/**
 * Every figure here (totals, discount, change, short by, split, credit, quick buttons) is the
 * server's answer. Until the first answer arrives, or if the server cannot be reached, there is
 * nothing to pay with, so the panel says so instead of showing guessed numbers.
 */
export const PaymentPanel = memo(
  forwardRef<PaymentPanelHandle, PaymentPanelProps>(function PaymentPanel(props, ref) {
    const { data: checkout, isCurrent, error } = useCheckout();
    if (checkout === undefined) {
      return (
        <Stack p="md" gap="xs" align="center" justify="center" h="100%">
          <Text
            size="sm"
            c={error === null ? 'dimmed' : 'red'}
            role={error === null ? undefined : 'alert'}
          >
            {error === null
              ? t('Working out the figures...')
              : t('Could not work out the figures. Check the connection and try again.')}
          </Text>
        </Stack>
      );
    }
    return <PaymentPanelBody {...props} ref={ref} checkout={checkout} isCurrent={isCurrent} />;
  })
);

const PaymentPanelBody = forwardRef<PaymentPanelHandle, PaymentPanelBodyProps>(
  function PaymentPanelBody(
    { isProcessing, onCompleteCheckout, onOpenDocumentPreview, checkout, isCurrent },
    ref
  ) {
    const { items } = useCartItems();
    const { setDiscount, discountType, discountValue } = useCheckout();
    const {
      subtotalCents,
      orderDiscountCents: discountCents,
      totalCents,
      payment: paymentState,
      quickTenderCents: quickChips,
    } = checkout;
    const { splitRemainingCents } = paymentState;
    const { customerId, customerName, customerBalanceCents } = useCartCustomer();
    const billTo = useBillTo();
    const {
      paymentMethod,
      changePaymentMethod,
      splitPayments,
      changeSplitPayments,
      isCredit,
      changeIsCredit,
      creditDepositCents,
      changeCreditDepositCents,
      creditDepositMethod,
      changeCreditDepositMethod,
      cardRef,
      changeCardRef,
      onlineRef,
      changeOnlineRef,
      onlineNote,
      changeOnlineNote,
      documentSelection,
      changeDocumentSelection,
      dueDate,
      changeDueDate,
      changeTenderedAmountCents,
      notes,
      changeNotes,
      completedSale,
      startNextSale,
    } = useCartCheckout();

    const isMobile = useIsMobile();
    const heroBalance = useInvoiceBalance(
      completedSale ? completedSale.invoice.id : '',
      completedSale ? isOnAccountSale(completedSale.invoice) : false
    ).data;
    const regionPadding = isMobile ? 'var(--mantine-spacing-sm)' : 'var(--mantine-spacing-md)';

    const terminalId = getDeviceId();
    const { session: activeSession } = useCurrentSession(terminalId);
    const isClosingSession = activeSession?.status === 'closing';
    const hasActiveSession = Boolean(
      activeSession && (activeSession.status === 'open' || activeSession.status === 'reopened')
    );
    const [openSessionModalOpen, setOpenSessionModalOpen] = useState(false);

    // Collapsible Order Discount State
    const [showDiscountInput, setShowDiscountInput] = useState(false);
    const [discountMode, setDiscountMode] = useState<'percentage' | 'amount'>('percentage');
    const [discountInput, setDiscountInput] = useState<number | ''>('');
    const [hasEditedDiscount, setHasEditedDiscount] = useState(false);

    // Auto-expand discount input if discountCents > 0
    useEffect(() => {
      if (discountCents > 0) {
        setShowDiscountInput(true);
      }
    }, [discountCents]);

    // Collapsible Order Note State
    const [showNotes, setShowNotes] = useState(() => Boolean(notes));

    useEffect(() => {
      if (notes && !showNotes) {
        setShowNotes(true);
      }
    }, [notes, showNotes]);

    // Reset secondary input panels when the cart empties (cleared or a new sale started) —
    // collapses note/discount inputs and clears tendered cash.
    useEffect(() => {
      if (items.length === 0) {
        setShowNotes(false);
        setShowDiscountInput(false);
        setDiscountInput('');
        setHasEditedDiscount(false);
        setLastSyncedDiscountValue(null);
        setTenderedRupees('');
      }
    }, [items.length]);

    // Guardrail 2-step inline confirmation state
    const [confirmCreditRequired, setConfirmCreditRequired] = useState(false);
    const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // The discount as typed goes to the store; the server works out what it comes to.
    useEffect(() => {
      if (!showDiscountInput || typeof discountInput !== 'number' || discountInput <= 0) {
        setDiscount(null, 0);
        return;
      }
      if (discountMode === 'percentage') {
        setDiscount('percentage', Math.min(100, discountInput));
      } else {
        setDiscount('fixed', Math.round(discountInput * 100));
      }
    }, [showDiscountInput, discountMode, discountInput, setDiscount]);

    // A discount set elsewhere (a restored parked cart) fills the input with what was typed then.
    const [lastSyncedDiscountValue, setLastSyncedDiscountValue] = useState<number | null>(null);
    if (
      !hasEditedDiscount &&
      discountType !== null &&
      discountValue > 0 &&
      discountInput === '' &&
      discountValue !== lastSyncedDiscountValue
    ) {
      setLastSyncedDiscountValue(discountValue);
      setDiscountMode(discountType === 'percentage' ? 'percentage' : 'amount');
      setDiscountInput(discountType === 'percentage' ? discountValue : fromCents(discountValue));
    }

    // Tendered cash state in rupees
    const [tenderedRupees, setTenderedRupees] = useState<number | ''>('');
    const cashInputRef = useRef<HTMLInputElement>(null);

    const printSettings = useAppSelector(selectPrintSettings);
    const prevCustomerIdRef = useRef(customerId);

    // Reset credit confirmation on cart or mode changes
    useEffect(() => {
      setConfirmCreditRequired(false);
      if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current);
    }, [items, totalCents, customerId, isCredit]);

    // Auto-set document selection when customer is attached/detached
    useEffect(() => {
      if (customerId && !prevCustomerIdRef.current) {
        changeDocumentSelection(printSettings.defaultDocumentForAccountCustomer);
      } else if (!customerId && prevCustomerIdRef.current) {
        changeDocumentSelection(printSettings.defaultDocumentForWalkIn);
      }
      prevCustomerIdRef.current = customerId;
    }, [
      customerId,
      changeDocumentSelection,
      printSettings.defaultDocumentForAccountCustomer,
      printSettings.defaultDocumentForWalkIn,
    ]);

    // Focus cash input on payment method change to Cash, or set default total for Card
    const prevPaymentMethodRef = useRef(paymentMethod);
    useEffect(() => {
      if (
        paymentMethod === PAYMENT_METHODS.CASH &&
        prevPaymentMethodRef.current !== PAYMENT_METHODS.CASH &&
        !isCredit &&
        !completedSale
      ) {
        if (!isMobile) {
          setTimeout(() => cashInputRef.current?.focus(), 50);
        }
      } else if (
        paymentMethod === PAYMENT_METHODS.CARD &&
        prevPaymentMethodRef.current !== PAYMENT_METHODS.CARD &&
        !isCredit &&
        totalCents > 0
      ) {
        setTenderedRupees(fromCents(totalCents));
      }
      prevPaymentMethodRef.current = paymentMethod;
    }, [paymentMethod, isCredit, completedSale, totalCents, isMobile]);

    // Sync tendered amount to Redux store
    useEffect(() => {
      changeTenderedAmountCents(
        typeof tenderedRupees === 'number' ? Math.round(tenderedRupees * 100) : 0
      );
    }, [tenderedRupees, changeTenderedAmountCents]);

    // Clear tendered amount when switching to credit mode
    useEffect(() => {
      if (isCredit) {
        setTenderedRupees('');
      }
    }, [isCredit]);

    const {
      changeDueCents,
      shortByCents,
      isCashShort,
      isCardShort,
      creditPaidNowCents,
      maxCreditDepositCents,
      creditRemainderCents,
      newCustomerBalanceCents: newCreditBalanceCents,
    } = paymentState;

    // A card deposit on a credit sale needs the last 4 digits, same as a
    // pay-now card sale.
    const isCreditCardDepositMissingDigits =
      isCredit &&
      creditDepositMethod === 'card' &&
      creditPaidNowCents > 0 &&
      cardRef.trim().length !== 4;

    // Default due date calculation (30 days from now)
    const [defaultDueDate] = useState(() => new Date(Date.now() + 30 * 86400000));

    // Split payment validation
    const isSplitIncomplete =
      paymentMethod === PAYMENT_METHODS.SPLIT &&
      (splitRemainingCents !== 0 || splitPayments.length === 0);

    // Handle Split Rows
    const handleAddSplitRow = () => {
      const remaining = Math.max(0, splitRemainingCents);
      const newSplit: SplitPaymentDetail = {
        id: `sp-${Date.now()}`,
        method: PAYMENT_METHODS.CASH,
        amountCents: remaining,
      };
      changeSplitPayments([...splitPayments, newSplit]);
    };

    const handleUpdateSplitRow = (
      id: string,
      field: keyof SplitPaymentDetail,
      value: PaymentMethod | number | string | undefined
    ) => {
      const updated = splitPayments.map((sp) => (sp.id === id ? { ...sp, [field]: value } : sp));
      changeSplitPayments(updated);
    };

    const handleRemoveSplitRow = (id: string) => {
      changeSplitPayments(splitPayments.filter((sp) => sp.id !== id));
    };

    // Card validation (last 4 digits required)
    const isCardDigitsMissing =
      paymentMethod === PAYMENT_METHODS.CARD && !isCredit && cardRef.trim().length !== 4;

    const isSplitCardDigitsMissing =
      paymentMethod === PAYMENT_METHODS.SPLIT &&
      !isCredit &&
      splitPayments.some(
        (sp) =>
          sp.method === PAYMENT_METHODS.CARD && (!sp.cardLast4 || sp.cardLast4.trim().length !== 4)
      );

    // Complete button disabled logic
    const isCartEmpty = items.length === 0;
    const isRefundDue = totalCents < 0;
    const isEvenExchange = totalCents === 0 && !isCartEmpty;
    const hasOutOfStockItems = items.some(
      (item) =>
        item.sourceType === 'retail' &&
        typeof item.stockQuantity === 'number' &&
        item.quantity > item.stockQuantity
    );

    // A repair or print job on a credit sale must say whether it is handed over now or later.
    const unchosenHandovers = handoverBlockers(items, isCredit);
    const handoverPending = unchosenHandovers.length > 0;

    // A charge from a quotation or an older held cart has no cost yet.
    const chargeCostMissing = items.some(
      (item) => item.sourceType === 'charge' && item.chargeCost === undefined
    );

    const isButtonDisabled =
      hasOutOfStockItems ||
      chargeCostMissing ||
      handoverPending ||
      billTo.blocked ||
      !isCurrent ||
      !hasActiveSession ||
      isCartEmpty ||
      isProcessing ||
      isCreditCardDepositMissingDigits ||
      (totalCents > 0 && paymentMethod === PAYMENT_METHODS.CASH && isCashShort && !isCredit) ||
      (totalCents > 0 &&
        paymentMethod === PAYMENT_METHODS.CARD &&
        (isCardShort || isCardDigitsMissing) &&
        !isCredit) ||
      (totalCents > 0 &&
        paymentMethod === PAYMENT_METHODS.SPLIT &&
        (isSplitIncomplete || isSplitCardDigitsMissing) &&
        !isCredit);

    // What the button and the line under it say while the bill-to question holds payment.
    const billToLabel =
      billTo.status === 'loading'
        ? t('Checking job customers…')
        : billTo.status === 'error'
          ? t('Retry under Bill to to continue')
          : t('Choose who to bill to continue');

    // Print document options based on mode (No print first; Credit has only No print and Unpaid invoice)
    const printOptions = useMemo(() => {
      if (!isCredit) {
        return [
          { label: 'No print', value: 'none' as const },
          { label: 'Receipt', value: 'receipt' as const },
          { label: 'Paid invoice', value: 'invoice' as const },
        ];
      }
      return [
        { label: 'No print', value: 'none' as const },
        { label: 'Unpaid invoice', value: 'invoice' as const },
      ];
    }, [isCredit]);

    // Consequence helper label
    const printConsequenceText = useMemo(() => {
      if (documentSelection === 'receipt') return 'will print 80mm receipt';
      if (documentSelection === 'invoice')
        return isCredit ? 'will print A4 unpaid invoice' : 'will print A4 paid invoice';
      return 'no document will print';
    }, [documentSelection, isCredit]);

    // Handle Primary Action Click / F2
    const handlePrimaryAction = () => {
      if (isClosingSession) {
        return;
      }
      if (!hasActiveSession) {
        setOpenSessionModalOpen(true);
        return;
      }

      if (isButtonDisabled) return;

      // In-system 2-click guardrail for existing customer balance
      if (isCredit && (customerBalanceCents || 0) > 0 && !confirmCreditRequired) {
        setConfirmCreditRequired(true);
        if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current);
        resetTimeoutRef.current = setTimeout(() => {
          setConfirmCreditRequired(false);
        }, 5000);
        return;
      }

      if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current);
      setConfirmCreditRequired(false);
      onCompleteCheckout();
    };

    // Exposes the same guardrailed path the button click goes through, so keyboard
    // shortcuts (e.g. BillingCounter's F2) can't bypass the credit-limit confirmation.
    useImperativeHandle(ref, () => ({ triggerPrimaryAction: handlePrimaryAction }));

    const paymentTiles = [
      { id: PAYMENT_METHODS.CASH, label: 'Cash', icon: IconCash, disabled: false },
      {
        id: PAYMENT_METHODS.CARD,
        label: 'Card',
        icon: IconCreditCard,
        disabled: false,
      },
      {
        id: PAYMENT_METHODS.ONLINE,
        label: 'Online',
        icon: IconWorld,
        disabled: true,
        tooltip: 'Online payment integration coming soon',
      },
      { id: PAYMENT_METHODS.SPLIT, label: 'Split', icon: IconArrowsSplit, disabled: false },
    ];

    // Render Confirmation Card if sale was completed
    if (completedSale) {
      const { invoice, changeDueCents: saleChangeCents } = completedSale;
      const hero = getSaleHeroPresentation(invoice, saleChangeCents, heroBalance);
      if (hero === null) return <Skeleton h="100%" />;
      const {
        isCreditCompleted,
        isPartialCredit,
        paidNowCents,
        balanceDueCents,
        heroColor,
        heroAmountCents,
        heroCaption,
        methodLabel,
      } = hero;

      const showReprintAction =
        invoice.documentSelection === 'receipt' ||
        invoice.documentSelection === 'both' ||
        !invoice.documentSelection ||
        invoice.documentSelection === 'none';
      const showInvoiceAction =
        invoice.documentSelection === 'invoice' || invoice.documentSelection === 'both';

      return (
        <Paper
          className="billing-card"
          radius="var(--mantine-radius-default)"
          style={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--bg-card)',
            borderLeft: '1px solid var(--border)',
            overflow: 'hidden',
          }}
        >
          <Box
            className="no-scrollbar"
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: regionPadding,
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
            }}
          >
            <Stack gap="md">
              <Group justify="space-between" align="center">
                <Group gap="xs" align="center">
                  <motion.span
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING}
                    style={{ display: 'inline-flex' }}
                  >
                    <ThemeIcon size="md" radius="xl" color={heroColor} variant="filled">
                      <IconCheck size={16} stroke={3} />
                    </ThemeIcon>
                  </motion.span>
                  <Text fw={800} size="sm" tt="uppercase" style={{ letterSpacing: '0.04em' }}>
                    {isCreditCompleted ? 'Sale Recorded on Account' : 'Sale Completed'}
                  </Text>
                </Group>
                <Badge size="sm" variant="light" color="gray">
                  #{invoice.invoiceNumber}
                </Badge>
              </Group>

              <Stack gap={2} align="center" ta="center">
                <Text
                  fw={800}
                  c={heroColor}
                  style={{
                    fontSize: isMobile ? rem(32) : rem(40),
                    lineHeight: 1.1,
                    fontFamily: 'monospace',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatMoney(heroAmountCents)}
                </Text>
                <Text
                  size="xs"
                  fw={700}
                  c="dimmed"
                  tt="uppercase"
                  style={{ letterSpacing: '0.06em' }}
                >
                  {heroCaption}
                </Text>
                {isCreditCompleted && invoice.dueDate && (
                  <Text size="xs" fw={600} c="amber" mt={2}>
                    {t('Payment Due by')} {invoice.dueDate}
                  </Text>
                )}
                {isPartialCredit && (
                  <Group gap="lg" mt={4} justify="center">
                    <Text size="xs" c="dimmed">
                      {t('Paid now')}{' '}
                      <Text span fw={700} c="var(--text-primary)">
                        {formatMoney(paidNowCents)}
                      </Text>
                    </Text>
                    <Text size="xs" c="dimmed">
                      {t('Still owed')}{' '}
                      <Text span fw={700} c="amber.8">
                        {formatMoney(balanceDueCents)}
                      </Text>
                    </Text>
                    <Text size="xs" c="dimmed">
                      {t('Pay by')}{' '}
                      <Text span fw={700} c="var(--text-primary)">
                        {invoice.dueDate || t('Open-ended')}
                      </Text>
                    </Text>
                  </Group>
                )}
              </Stack>

              <SimpleGrid
                cols={2}
                spacing={0}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--mantine-radius-default)',
                  overflow: 'hidden',
                }}
              >
                <Box p="sm" style={{ borderRight: '1px solid var(--border)' }}>
                  <Text
                    size="xs"
                    fw={700}
                    c="dimmed"
                    tt="uppercase"
                    style={{ letterSpacing: '0.05em' }}
                  >
                    {t('Method')}
                  </Text>
                  <Text size="sm" fw={600} c="var(--text-primary)" mt={2}>
                    {methodLabel}
                  </Text>
                </Box>
                <Box p="sm">
                  <Text
                    size="xs"
                    fw={700}
                    c="dimmed"
                    tt="uppercase"
                    style={{ letterSpacing: '0.05em' }}
                  >
                    {t('Cashier')}
                  </Text>
                  <Text size="sm" fw={600} c="var(--text-primary)" mt={2}>
                    {invoice.cashierName}
                  </Text>
                </Box>
              </SimpleGrid>

              {invoice.customerName && (
                <Group justify="space-between" align="center">
                  <Text size="xs" c="dimmed">
                    {t('Customer')}
                  </Text>
                  <Text size="xs" fw={600} c="var(--text-primary)">
                    {invoice.customerName}
                  </Text>
                </Group>
              )}

              {invoice.splitPayments && invoice.splitPayments.length > 0 && (
                <Stack gap={2}>
                  <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                    {t('Split Breakdown')}
                  </Text>
                  {invoice.splitPayments.map((sp) => (
                    <Group key={sp.id} justify="space-between" align="center">
                      <Text size="xs" c="dimmed">
                        {sp.method.toUpperCase()}
                        {sp.method === PAYMENT_METHODS.CARD && (sp.cardLast4 || sp.reference)
                          ? ` (•••• ${sp.cardLast4 || sp.reference})`
                          : ''}
                      </Text>
                      <Text size="xs" fw={700} style={{ fontFamily: 'monospace' }}>
                        {formatMoney(sp.amountCents)}
                      </Text>
                    </Group>
                  ))}
                </Stack>
              )}
            </Stack>
          </Box>

          {/* Footer Actions on Confirmation Card */}
          <Box
            style={{
              padding: regionPadding,
              borderTop: '1px solid var(--border)',
              backgroundColor: 'var(--bg-card)',
            }}
          >
            <Stack gap="xs">
              <Group gap="xs" wrap="nowrap" align="stretch">
                <Button
                  style={{
                    flex: 1,
                    height: isMobile ? rem(54) : rem(48),
                    fontSize: rem(16),
                    fontWeight: 700,
                    borderRadius: 'var(--mantine-radius-default)',
                  }}
                  size="lg"
                  color="green"
                  leftSection={<IconPlus size={18} />}
                  onClick={() => startNextSale()}
                >
                  {t('New Sale')}
                </Button>

                {showReprintAction && (
                  <Tooltip label={t('View receipt')} disabled={isMobile}>
                    <ActionIcon
                      variant="outline"
                      color="gray"
                      size={isMobile ? 44 : 48}
                      radius="var(--mantine-radius-default)"
                      aria-label={t('View receipt')}
                      onClick={() => onOpenDocumentPreview(invoice, 'receipt')}
                    >
                      <IconPrinter size={18} />
                    </ActionIcon>
                  </Tooltip>
                )}

                {showInvoiceAction && (
                  <Tooltip label={t('View invoice')} disabled={isMobile}>
                    <ActionIcon
                      variant="outline"
                      color="gray"
                      size={isMobile ? 44 : 48}
                      radius="var(--mantine-radius-default)"
                      aria-label={t('View invoice')}
                      onClick={() => onOpenDocumentPreview(invoice, 'invoice')}
                    >
                      <IconFileText size={18} />
                    </ActionIcon>
                  </Tooltip>
                )}
              </Group>

              <Text size="xs" c="dimmed" ta="center" style={{ fontSize: rem(11) }} visibleFrom="sm">
                {t('Press')} <strong>{t('N')}</strong> {t('or')} <strong>↵</strong>{' '}
                {t('for next sale')}
                {showInvoiceAction && (
                  <>
                    {' '}
                    · <strong>{t('P')}</strong> {t('to print invoice')}
                  </>
                )}
              </Text>
            </Stack>
          </Box>
        </Paper>
      );
    }

    return (
      <Paper
        className="billing-card billing-pay"
        radius="var(--mantine-radius-default)"
        style={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'var(--bg-card)',
          borderLeft: '1px solid var(--border)',
          overflow: 'hidden',
        }}
      >
        {/* Scrollable Upper Region */}
        <Box
          className="no-scrollbar"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: regionPadding,
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          <Stack gap="xs">
            {/* 1. Subtotal Line */}
            <Group justify="space-between" align="center">
              <Text size="sm" c="dimmed">
                {t('Subtotal')}
              </Text>
              <Text size="sm" fw={700} style={{ fontFamily: 'monospace' }}>
                {formatMoney(subtotalCents)}
              </Text>
            </Group>

            {/* 2. Collapsible Order Discount Control */}
            {!showDiscountInput && discountCents === 0 ? (
              <Group justify="space-between" align="center" py={2}>
                <Text size="xs" c="dimmed">
                  {t('Order Discount')}
                </Text>
                <Button
                  size="sm"
                  variant="light"
                  color="red"
                  leftSection={<IconTag size={15} />}
                  disabled={isCartEmpty}
                  onClick={() => setShowDiscountInput(true)}
                  style={{
                    height: rem(34),
                    fontSize: rem(12),
                    fontWeight: 600,
                    paddingLeft: rem(10),
                    paddingRight: rem(10),
                  }}
                >
                  {t('+ Add discount')}
                </Button>
              </Group>
            ) : (
              <Paper
                p="xs"
                withBorder
                opacity={isCartEmpty ? 0.5 : 1}
                style={{
                  pointerEvents: isCartEmpty ? 'none' : 'auto',
                  backgroundColor: 'light-dark(var(--mantine-color-red-0), rgba(239, 68, 68, 0.1))',
                  borderColor: 'light-dark(var(--mantine-color-red-3), rgba(239, 68, 68, 0.3))',
                }}
              >
                <Stack gap="xs">
                  <Group justify="space-between" align="center">
                    <Group gap={6} align="center">
                      <IconTag size={16} color="var(--mantine-color-red-6)" />
                      <Text
                        size="xs"
                        fw={700}
                        c="red.6"
                        tt="uppercase"
                        style={{ letterSpacing: '0.04em', fontSize: rem(11) }}
                      >
                        {t('ORDER DISCOUNT')}
                      </Text>
                    </Group>

                    <Group gap={6}>
                      <SegmentedToggle
                        size="sm"
                        color="red"
                        value={discountMode}
                        onChange={(val) => {
                          const newMode = val as 'percentage' | 'amount';
                          setDiscountMode(newMode);
                          if (
                            newMode === 'percentage' &&
                            typeof discountInput === 'number' &&
                            discountInput > 100
                          ) {
                            setDiscountInput(100);
                          }
                        }}
                        data={[
                          { label: '%', value: 'percentage' },
                          { label: 'Rs.', value: 'amount' },
                        ]}
                        style={{ width: rem(100) }}
                      />
                      <ActionIcon
                        size="sm"
                        variant="subtle"
                        color="gray"
                        onClick={() => {
                          setDiscountInput('');
                          setShowDiscountInput(false);
                          setDiscount(null, 0);
                        }}
                        style={{ width: rem(32), height: rem(32) }}
                      >
                        <IconX size={15} />
                      </ActionIcon>
                    </Group>
                  </Group>

                  <Group justify="space-between" align="center">
                    <AmountInput
                      size="sm"
                      mode={discountMode}
                      onModeChange={setDiscountMode}
                      value={discountInput}
                      onChange={(v) => {
                        setHasEditedDiscount(true);
                        setDiscountInput(v);
                      }}
                      maxAmount={subtotalCents > 0 ? Math.round(subtotalCents / 100) : 0}
                      withCalculator
                      style={{ flex: 5, minWidth: rem(110) }}
                    />

                    <Text
                      size="sm"
                      fw={700}
                      c="red.7"
                      ta="right"
                      style={{ fontFamily: 'monospace', flex: 3, whiteSpace: 'nowrap' }}
                    >
                      - {formatMoney(discountCents)}
                    </Text>
                  </Group>
                </Stack>
              </Paper>
            )}

            {/* 3. Divider */}
            <Divider my={4} color="var(--border-strong)" lightHidden />

            {/* 4. Total Due Hero Section */}
            <Box
              style={{
                padding: 'var(--billing-total-pad)',
                backgroundColor: 'var(--billing-total-bg)',
                borderRadius: 'var(--mantine-radius-default)',
              }}
            >
              <Text
                size="xs"
                fw={700}
                c={
                  isRefundDue
                    ? 'var(--billing-total-refund)'
                    : isEvenExchange
                      ? 'var(--billing-total-ink)'
                      : 'var(--billing-total-label)'
                }
                tt="uppercase"
                ta="right"
                style={{ fontSize: rem(11), letterSpacing: '0.04em' }}
              >
                {isRefundDue
                  ? 'REFUND DUE TO CUSTOMER'
                  : isEvenExchange
                    ? 'EVEN EXCHANGE'
                    : 'TOTAL DUE'}
              </Text>
              <Text
                fw={800}
                ta="right"
                c={
                  isRefundDue
                    ? 'var(--billing-total-refund)'
                    : isCredit && !isEvenExchange
                      ? 'var(--billing-total-credit)'
                      : 'var(--billing-total-ink)'
                }
                className="billing-pay-total"
                style={{
                  fontFamily: 'monospace',
                  lineHeight: 1.1,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {isRefundDue
                  ? formatMoney(Math.abs(totalCents))
                  : isEvenExchange
                    ? 'Rs. 0.00'
                    : formatMoney(totalCents)}
              </Text>
            </Box>

            {/* 5. Mode Selector / Refund Banner */}
            {isRefundDue ? (
              <Paper
                p="xs"
                withBorder
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--mantine-color-orange-5)',
                }}
              >
                <Group gap="xs">
                  <IconCash size={16} color="var(--mantine-color-orange-7)" />
                  <Text size="xs" fw={700} c="orange.8" tt="uppercase">
                    {t('CUSTOMER CASHBACK / REFUND')}
                  </Text>
                </Group>
                <Text size="xs" c="dimmed" mt={2}>
                  {t(
                    'Return value exceeds replacement purchase. Choose how to payout the customer.'
                  )}
                </Text>
              </Paper>
            ) : isEvenExchange ? (
              <Paper
                p="xs"
                withBorder
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--mantine-color-blue-4)',
                }}
              >
                <Text size="xs" fw={700} c="blue.6" tt="uppercase">
                  {t('EVEN EXCHANGE')}
                </Text>
                <Text size="xs" c="dimmed" mt={2}>
                  {t('Replacement items value matches returns. No payment or refund is required.')}
                </Text>
              </Paper>
            ) : (
              <Tooltip
                label={
                  isMobile
                    ? t('Credit requires attaching a customer first')
                    : `${t('Credit requires attaching a customer first')} (${getActionShortcut('attachCustomer').formattedPrimary})`
                }
                disabled={Boolean(customerId)}
                position="top"
              >
                <Box>
                  <SegmentedToggle
                    fullWidth
                    size="md"
                    value={isCredit ? 'credit' : 'pay_now'}
                    onChange={(val) => {
                      if (val === 'credit') {
                        if (!customerId) return;
                        changeIsCredit(true);
                      } else {
                        changeIsCredit(false);
                      }
                    }}
                    data={[
                      { label: 'Pay Now', value: 'pay_now' },
                      {
                        label: 'Credit Sale',
                        value: 'credit',
                        disabled: !customerId,
                      },
                    ]}
                    color={isCredit ? 'amber' : 'blue'}
                  />
                </Box>
              </Tooltip>
            )}

            <Divider my={4} color="var(--border-strong)" />

            {/* 6. CREDIT MODE: In-System Amber Credit Banner & Due Date */}
            {isCredit && (
              <Stack gap="xs">
                <Paper
                  p="xs"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'light-dark(var(--mantine-color-amber-4), rgba(245, 159, 0, 0.4))',
                    borderWidth: 1,
                    borderStyle: 'solid',
                  }}
                >
                  <Stack gap={6}>
                    <Group justify="space-between" align="center">
                      <Group gap={6} align="center">
                        <IconAlertCircle size={15} color="var(--mantine-color-amber-7)" />
                        <Text
                          size="xs"
                          fw={700}
                          c="amber.8"
                          tt="uppercase"
                          style={{ letterSpacing: '0.04em', fontSize: rem(11) }}
                        >
                          {t('CREDIT SALE PREVIEW')}
                        </Text>
                      </Group>
                      {(customerBalanceCents || 0) > 0 && (
                        <Badge size="xs" color="amber" variant="light">
                          {t('BAL:')} {formatMoney(customerBalanceCents)}
                        </Badge>
                      )}
                    </Group>

                    <Text size="xs" c="var(--text-primary)" lh={1.4}>
                      {t('This sale will be added to')}{' '}
                      <Text span fw={700}>
                        {customerName || 'Customer'}
                      </Text>
                      {t("'s credit balance.")}
                    </Text>

                    <Group
                      justify="space-between"
                      align="center"
                      mt={2}
                      style={{
                        borderTop:
                          '1px dashed light-dark(var(--mantine-color-amber-3), rgba(245, 159, 0, 0.3))',
                        paddingTop: rem(6),
                      }}
                    >
                      <Text
                        size="xs"
                        fw={700}
                        c="dimmed"
                        tt="uppercase"
                        style={{ letterSpacing: '0.04em', fontSize: rem(10) }}
                      >
                        {t('RESULTING NEW BALANCE')}
                      </Text>
                      <Text
                        fw={800}
                        c="amber.8"
                        style={{ fontFamily: 'monospace', fontSize: rem(14) }}
                      >
                        {formatMoney(newCreditBalanceCents)}
                      </Text>
                    </Group>
                  </Stack>
                </Paper>

                {/* Amount paid now (optional deposit on the credit sale) */}
                <Stack gap={4} mt={2}>
                  <Group justify="space-between" align="center">
                    <Text
                      size="xs"
                      fw={700}
                      c="dimmed"
                      tt="uppercase"
                      style={{ fontSize: rem(11), letterSpacing: '0.05em' }}
                    >
                      {t('Amount paid now')}
                    </Text>
                    <SegmentedToggle
                      size="sm"
                      value={creditDepositMethod}
                      onChange={(val) => changeCreditDepositMethod(val as 'cash' | 'card')}
                      data={[
                        { label: t('Cash'), value: 'cash' },
                        { label: t('Card'), value: 'card' },
                      ]}
                      style={{ width: rem(130) }}
                    />
                  </Group>
                  <Text size="xs" c="dimmed" style={{ fontSize: rem(11) }}>
                    {t('Leave empty if the customer pays nothing today')}
                  </Text>

                  <AmountInput
                    size="sm"
                    mode="amount"
                    placeholder="0"
                    value={creditDepositCents > 0 ? fromCents(creditDepositCents) : ''}
                    onChange={(v) => {
                      const rupees = typeof v === 'number' ? v : 0;
                      changeCreditDepositCents(
                        Math.min(Math.round(rupees * 100), maxCreditDepositCents)
                      );
                    }}
                    maxAmount={Math.floor(maxCreditDepositCents / 100)}
                  />

                  {creditDepositMethod === 'card' && creditPaidNowCents > 0 && (
                    <TextInput
                      placeholder={t('Card Last 4 Digits (e.g. 4321)')}
                      size="sm"
                      leftSection={<IconCreditCard size={16} />}
                      maxLength={4}
                      inputMode="numeric"
                      value={cardRef}
                      error={
                        cardRef && cardRef.trim().length > 0 && cardRef.trim().length < 4
                          ? t('Please enter all 4 digits')
                          : undefined
                      }
                      onChange={(e) => {
                        const val = e.currentTarget.value.replace(/\D/g, '').slice(0, 4);
                        changeCardRef(val);
                      }}
                    />
                  )}

                  {creditPaidNowCents > 0 && (
                    <Group
                      justify="space-between"
                      align="center"
                      mt={2}
                      style={{
                        borderTop:
                          '1px dashed light-dark(var(--mantine-color-amber-3), rgba(245, 159, 0, 0.3))',
                        paddingTop: rem(6),
                      }}
                    >
                      <Text size="xs" c="dimmed">
                        {t('Paid now')} {formatMoney(creditPaidNowCents)}
                      </Text>
                      <Text size="sm" fw={800} c="amber.8" style={{ fontFamily: 'monospace' }}>
                        {t('Still owed')} {formatMoney(creditRemainderCents)}
                      </Text>
                    </Group>
                  )}
                </Stack>

                <Stack gap={4} mt={2}>
                  <Group justify="space-between" align="center">
                    <Text
                      size="xs"
                      fw={700}
                      c="dimmed"
                      tt="uppercase"
                      style={{ fontSize: rem(11), letterSpacing: '0.05em' }}
                    >
                      {t('PAYMENT DUE DATE')}
                    </Text>
                    <Button
                      size="xs"
                      variant="outline"
                      color={dueDate ? 'gray' : 'blue'}
                      leftSection={dueDate ? <IconX size={12} /> : <IconCalendar size={12} />}
                      onClick={() =>
                        changeDueDate(dueDate ? null : defaultDueDate.toISOString().split('T')[0])
                      }
                      style={{
                        height: rem(30),
                        fontSize: rem(11),
                        fontWeight: 600,
                        paddingLeft: rem(8),
                        paddingRight: rem(8),
                      }}
                    >
                      {dueDate ? 'Clear (Open-ended)' : 'Set 30-day default'}
                    </Button>
                  </Group>

                  <DateInput
                    placeholder={t('Open-ended (No due date)')}
                    size="sm"
                    value={dueDate ? new Date(dueDate) : null}
                    onChange={(d: Date | string | null) => {
                      if (!d) {
                        changeDueDate(null);
                      } else if (typeof d === 'string') {
                        changeDueDate(d);
                      } else {
                        changeDueDate(d.toISOString().split('T')[0]);
                      }
                    }}
                    popoverProps={{ width: 'target', position: 'bottom-start' }}
                    styles={{
                      input: {
                        borderRadius: 'var(--mantine-radius-default)',
                        fontFamily: 'monospace',
                      },
                      month: {
                        width: '100%',
                      },
                      calendarHeader: {
                        maxWidth: '100%',
                      },
                    }}
                  />
                </Stack>
              </Stack>
            )}

            {/* 7. PAY NOW MODE: Collapsible Payment Method & Tendered Inputs */}
            {!isCredit && (
              <Stack gap="xs">
                <Box mt={2}>
                  <Text
                    size="xs"
                    fw={700}
                    c="dimmed"
                    mb={6}
                    tt="uppercase"
                    style={{ fontSize: rem(11), letterSpacing: '0.05em' }}
                  >
                    {t('PAYMENT METHOD')}
                  </Text>
                  <SimpleGrid cols={2} spacing={isMobile ? 10 : 8}>
                    {paymentTiles.map((tile) => {
                      const Icon = tile.icon;
                      const isSelected = paymentMethod === tile.id;

                      const tileNode = (
                        <UnstyledButton
                          key={tile.id}
                          disabled={tile.disabled}
                          onClick={() =>
                            !tile.disabled && changePaymentMethod(tile.id as PaymentMethod)
                          }
                          style={{
                            height: isMobile ? rem(54) : rem(48),
                            borderRadius: 'var(--mantine-radius-default)',
                            position: 'relative',
                            border: '1px solid var(--border)',
                            backgroundColor: 'var(--bg-card)',
                            opacity: tile.disabled ? 0.45 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: tile.disabled ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {isSelected && (
                            <motion.span
                              layoutId="pay-method-pill"
                              aria-hidden
                              transition={SPRING}
                              style={{
                                position: 'absolute',
                                inset: -1,
                                borderRadius: 'var(--mantine-radius-default)',
                                border: '1.5px solid var(--mantine-color-blue-5)',
                                backgroundColor: 'var(--mantine-color-blue-light)',
                              }}
                            />
                          )}
                          <Group gap={8} align="center" style={{ position: 'relative' }}>
                            <Icon
                              size={18}
                              color={
                                isSelected ? 'var(--mantine-color-blue-6)' : 'var(--text-muted)'
                              }
                            />
                            <Text
                              size="sm"
                              fw={isSelected ? 700 : 600}
                              c={isSelected ? 'blue.7' : undefined}
                              style={{ fontSize: rem(14) }}
                            >
                              {tile.label}
                            </Text>
                          </Group>
                        </UnstyledButton>
                      );

                      return tile.disabled && tile.tooltip ? (
                        <Tooltip key={tile.id} label={tile.tooltip} position="top">
                          {tileNode}
                        </Tooltip>
                      ) : (
                        tileNode
                      );
                    })}
                  </SimpleGrid>
                </Box>

                {/* Contextual Payment Controls (Cash / Card / Online / Split) */}
                <Box mt={4}>
                  {paymentMethod === PAYMENT_METHODS.CASH && (
                    <Stack gap="xs">
                      <Text
                        size="xs"
                        fw={700}
                        c="dimmed"
                        tt="uppercase"
                        style={{ fontSize: rem(11), letterSpacing: '0.05em' }}
                      >
                        {t('Cash Received')}
                      </Text>

                      <AmountInput
                        ref={cashInputRef}
                        placeholder="0"
                        mode="amount"
                        size="lg"
                        value={tenderedRupees}
                        onChange={(val) => setTenderedRupees(val)}
                        withCalculator
                      />

                      {/* Quick Tender Exact & Round Chips */}
                      <Stack gap={6}>
                        <Button
                          size="sm"
                          variant="light"
                          color="blue"
                          radius="var(--mantine-radius-default)"
                          onClick={() => setTenderedRupees(fromCents(totalCents))}
                          className="billing-wrap-btn"
                          style={{
                            ['--wrap-btn-h' as string]: `${isMobile ? 48 : 40}px`,
                            fontWeight: 700,
                            fontSize: rem(13),
                          }}
                        >
                          {t('Exact Cash ·')} {formatMoney(totalCents)}
                        </Button>

                        {quickChips.filter((c) => c !== totalCents).length > 0 && (
                          <Box className="billing-quick-chips">
                            {quickChips
                              .filter((c) => c !== totalCents)
                              .slice(0, 3)
                              .map((chipCents) => (
                                <Button
                                  key={chipCents}
                                  size="xs"
                                  variant="outline"
                                  color="gray"
                                  radius="var(--mantine-radius-default)"
                                  onClick={() => setTenderedRupees(fromCents(chipCents))}
                                  style={{
                                    height: isMobile ? rem(44) : rem(36),
                                    fontWeight: 600,
                                    fontSize: rem(12),
                                    padding: rem('0 4px'),
                                  }}
                                >
                                  {formatMoney(chipCents)}
                                </Button>
                              ))}
                          </Box>
                        )}
                      </Stack>

                      {/* Change Due / Short By Display Row */}
                      <Group justify="space-between" align="center" py={4}>
                        <Text size="sm" fw={600} c="dimmed">
                          {isCashShort ? 'Short by' : 'Change due'}
                        </Text>
                        <Text
                          size="lg"
                          fw={800}
                          c={isCashShort ? 'amber.7' : changeDueCents > 0 ? 'green.6' : 'dimmed'}
                          style={{ fontFamily: 'monospace', fontSize: rem(18) }}
                        >
                          <AnimatedNumber
                            value={isCashShort ? shortByCents : changeDueCents}
                            format={formatMoney}
                          />
                        </Text>
                      </Group>
                    </Stack>
                  )}

                  {paymentMethod === PAYMENT_METHODS.CARD && (
                    <Stack gap="xs">
                      <Text
                        size="xs"
                        fw={700}
                        c="dimmed"
                        tt="uppercase"
                        style={{ fontSize: rem(11), letterSpacing: '0.05em' }}
                      >
                        {t('Card Amount Received')}
                      </Text>

                      <AmountInput
                        placeholder={fromCents(totalCents).toString()}
                        mode="amount"
                        size="lg"
                        value={tenderedRupees === '' ? fromCents(totalCents) : tenderedRupees}
                        onChange={(val) => setTenderedRupees(val)}
                        withCalculator
                      />

                      {/* Exact amount suggestion for Card */}
                      <Button
                        size="sm"
                        variant="light"
                        color="blue"
                        radius="var(--mantine-radius-default)"
                        onClick={() => setTenderedRupees(fromCents(totalCents))}
                        style={{
                          height: isMobile ? rem(48) : rem(40),
                          fontWeight: 700,
                          fontSize: rem(13),
                        }}
                      >
                        {t('Exact Total ·')} {formatMoney(totalCents)}
                      </Button>

                      <TextInput
                        label={t('Card Last 4 Digits')}
                        placeholder={t('e.g. 4321')}
                        size="sm"
                        leftSection={<IconCreditCard size={16} />}
                        maxLength={4}
                        inputMode="numeric"
                        value={cardRef}
                        error={
                          cardRef && cardRef.trim().length > 0 && cardRef.trim().length < 4
                            ? 'Please enter all 4 digits'
                            : undefined
                        }
                        onChange={(e) => {
                          const val = e.currentTarget.value.replace(/\D/g, '').slice(0, 4);
                          changeCardRef(val);
                        }}
                        description={t(
                          "Enter the last 4 digits on the customer's card to complete payment."
                        )}
                      />

                      {isCardShort && (
                        <Group justify="space-between" align="center" py={2}>
                          <Text size="sm" fw={600} c="dimmed">
                            {t('Short by')}
                          </Text>
                          <Text size="sm" fw={800} c="amber.7" style={{ fontFamily: 'monospace' }}>
                            {formatMoney(shortByCents)}
                          </Text>
                        </Group>
                      )}
                    </Stack>
                  )}

                  {paymentMethod === PAYMENT_METHODS.ONLINE && (
                    <Stack gap="xs">
                      <TextInput
                        label={t('Transaction Ref / Slip #')}
                        placeholder={t('e.g. TRX-987654')}
                        size="sm"
                        value={onlineRef}
                        onChange={(e) => changeOnlineRef(e.currentTarget.value)}
                      />
                      <TextInput
                        label={t('Bank / Payment App Note')}
                        placeholder={t('e.g. Commercial Bank QR')}
                        size="sm"
                        value={onlineNote}
                        onChange={(e) => changeOnlineNote(e.currentTarget.value)}
                      />
                    </Stack>
                  )}

                  {paymentMethod === PAYMENT_METHODS.SPLIT && (
                    <Stack gap="xs">
                      <Group justify="space-between">
                        <Text size="xs" fw={700} c="dimmed">
                          {t('SPLIT ALLOCATIONS')}
                        </Text>
                        <Button
                          size="xs"
                          variant="light"
                          leftSection={<IconPlus size={12} />}
                          onClick={handleAddSplitRow}
                        >
                          {t('Add Row')}
                        </Button>
                      </Group>

                      {splitPayments.map((sp) => (
                        <Paper
                          key={sp.id}
                          p="xs"
                          withBorder
                          radius="var(--mantine-radius-default)"
                          bg="var(--mantine-color-body)"
                        >
                          <Stack gap="xs">
                            <Group gap="xs" wrap={isMobile ? 'wrap' : 'nowrap'}>
                              <SegmentedToggle
                                size="xs"
                                value={sp.method}
                                onChange={(v) =>
                                  handleUpdateSplitRow(sp.id, 'method', v as PaymentMethod)
                                }
                                data={[
                                  { label: 'Cash', value: PAYMENT_METHODS.CASH },
                                  { label: 'Card', value: PAYMENT_METHODS.CARD, disabled: false },
                                  {
                                    label: 'Online',
                                    value: PAYMENT_METHODS.ONLINE,
                                    disabled: true,
                                  },
                                ]}
                                style={{ flex: 1, minWidth: 0 }}
                              />
                              <AmountInput
                                size="xs"
                                placeholder={t('Amount')}
                                mode="amount"
                                value={Math.round(sp.amountCents / 100)}
                                onChange={(v) =>
                                  handleUpdateSplitRow(
                                    sp.id,
                                    'amountCents',
                                    typeof v === 'number' ? v * 100 : 0
                                  )
                                }
                                style={{ flex: 1, minWidth: rem(110) }}
                              />
                              <ActionIcon
                                color="red"
                                variant="subtle"
                                size="xs"
                                onClick={() => handleRemoveSplitRow(sp.id)}
                                style={{ flexShrink: 0 }}
                                aria-label={t('Remove split row')}
                              >
                                <IconTrash size={14} />
                              </ActionIcon>
                            </Group>

                            {sp.method === PAYMENT_METHODS.CARD && (
                              <TextInput
                                size="xs"
                                placeholder={t('Card Last 4 Digits (e.g. 4321)')}
                                leftSection={<IconCreditCard size={14} />}
                                maxLength={4}
                                inputMode="numeric"
                                value={sp.cardLast4 || ''}
                                error={
                                  sp.cardLast4 &&
                                  sp.cardLast4.trim().length > 0 &&
                                  sp.cardLast4.trim().length < 4
                                    ? '4 digits required'
                                    : undefined
                                }
                                onChange={(e) => {
                                  const val = e.currentTarget.value.replace(/\D/g, '').slice(0, 4);
                                  handleUpdateSplitRow(sp.id, 'cardLast4', val);
                                }}
                              />
                            )}
                          </Stack>
                        </Paper>
                      ))}

                      <Group justify="space-between" align="center" py={4}>
                        <Text size="xs" fw={700} c="dimmed">
                          {t('REMAINING TO ALLOCATE')}
                        </Text>
                        <Text
                          size="sm"
                          fw={700}
                          c={splitRemainingCents === 0 ? 'green.6' : 'amber.7'}
                          style={{ fontFamily: 'monospace' }}
                        >
                          {formatMoney(splitRemainingCents)}
                        </Text>
                      </Group>
                    </Stack>
                  )}
                </Box>
              </Stack>
            )}

            {/* Warranties this sale gives, to read out to the customer */}
            <WarrantySummarySection
              lines={items.flatMap((item) => {
                const warranty = item.warrantyOverride ?? item.warranty;
                return warranty === undefined
                  ? []
                  : [
                      {
                        id: item.id,
                        name: item.name,
                        quantity: item.quantity,
                        coverage: warranty.coverage,
                      },
                    ];
              })}
            />

            {/* 8. ORDER NOTE */}
            <Box mt={4}>
              <Group justify="space-between" align="center" mb={showNotes ? 6 : 0}>
                <Group gap="xs" align="center">
                  <Text
                    size="xs"
                    fw={700}
                    c="dimmed"
                    tt="uppercase"
                    style={{ fontSize: rem(11), letterSpacing: '0.05em' }}
                  >
                    {t('Order Note')}
                  </Text>
                  {showNotes && (
                    <Text size="xs" c="dimmed" style={{ fontSize: rem(11) }}>
                      {t('Optional')}
                    </Text>
                  )}
                </Group>

                <Switch
                  size="sm"
                  color="blue"
                  checked={showNotes}
                  onChange={(e) => {
                    const checked = e.currentTarget.checked;
                    setShowNotes(checked);
                    if (!checked) {
                      changeNotes('');
                    }
                  }}
                  aria-label={t('Toggle Order Note')}
                />
              </Group>

              {showNotes && (
                <Textarea
                  placeholder={t('Add order note or customer instructions...')}
                  size="sm"
                  minRows={2}
                  maxRows={4}
                  autosize
                  value={notes || ''}
                  onChange={(e) => changeNotes(e.currentTarget.value)}
                  styles={{
                    input: {
                      fontSize: isMobile ? rem(16) : rem(13),
                      backgroundColor: 'var(--bg-card)',
                      borderRadius: 'var(--mantine-radius-default)',
                    },
                  }}
                />
              )}
            </Box>
          </Stack>
        </Box>

        {/* Sticky Action Footer */}
        <Box
          style={{
            padding: regionPadding,
            borderTop: '1px solid var(--border)',
            backgroundColor: 'var(--bg-card)',
          }}
        >
          {/* PRINT choice lives with the action button so it is never hidden below the scroll. */}
          {/* 9. PRINT / Document Selection Control */}
          <Box mb="xs">
            <Group justify="space-between" align="center" mb={6}>
              <Text
                size="xs"
                fw={700}
                c="dimmed"
                tt="uppercase"
                style={{ fontSize: rem(11), letterSpacing: '0.05em' }}
              >
                {t('PRINT')}
              </Text>
              <Text size="xs" c="dimmed" style={{ fontSize: rem(11) }}>
                {documentSelection === 'none'
                  ? 'No physical printout'
                  : documentSelection === 'receipt'
                    ? '80mm thermal receipt'
                    : isCredit
                      ? 'A4 unpaid invoice'
                      : 'A4 paid invoice'}
              </Text>
            </Group>

            <SimpleGrid cols={isCredit ? 2 : 3} spacing={8}>
              {printOptions.map((doc) => {
                const isSelected = documentSelection === doc.value;
                return (
                  <UnstyledButton
                    key={doc.value}
                    onClick={() => changeDocumentSelection(doc.value)}
                    style={{
                      height: isMobile ? rem(48) : rem(36),
                      borderRadius: 'var(--mantine-radius-default)',
                      border: isSelected
                        ? '1.5px solid var(--mantine-color-blue-5)'
                        : '1px solid var(--border)',
                      backgroundColor: isSelected
                        ? 'var(--mantine-color-blue-light)'
                        : 'var(--bg-card)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: rem('4px 4px'),
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      textAlign: 'center',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <Text
                      size="sm"
                      fw={isSelected ? 700 : 600}
                      c={isSelected ? 'blue.7' : undefined}
                      style={{ fontSize: rem(13), lineHeight: 1.2 }}
                    >
                      {doc.label}
                    </Text>
                  </UnstyledButton>
                );
              })}
            </SimpleGrid>
          </Box>

          {hasOutOfStockItems && (
            <Alert
              icon={<IconAlertTriangle size={16} />}
              color="red"
              variant="light"
              p="xs"
              mb="xs"
              title={t('Out of Stock Items')}
            >
              {t(
                'Cart contains items with insufficient stock. Convert to a quotation or adjust quantities to complete sale.'
              )}
            </Alert>
          )}

          {billTo.unanswered.length > 0 && (
            <Alert
              icon={<IconAlertTriangle size={16} />}
              color="orange"
              variant="light"
              p="xs"
              mb="xs"
              title={t('Choose who to bill')}
            >
              {`${billTo.unanswered.flatMap((owner) => owner.ticketNumbers).join(', ')}: ${t('belongs to another customer. Answer under Bill to.')}`}
            </Alert>
          )}

          {handoverPending && (
            <Alert
              icon={<IconAlertTriangle size={16} />}
              color="orange"
              variant="light"
              p="xs"
              mb="xs"
              title={t('Choose what happens to the job')}
            >
              {`${unchosenHandovers.map((item) => item.sourceTicketNumber ?? item.name).join(', ')}: ${t('choose Now or Later under Hand over.')}`}
            </Alert>
          )}

          {isClosingSession && !isCartEmpty && (
            <SessionClosingAlert
              closingCashierName={activeSession?.closingCashierNameSnapshot}
              message={t('Sales are paused until the count is finished or cancelled.')}
              mb="xs"
            />
          )}

          <Button
            fullWidth
            size="lg"
            color={
              isClosingSession && !isCartEmpty
                ? 'orange'
                : !hasActiveSession && !isCartEmpty
                  ? 'orange'
                  : hasOutOfStockItems
                    ? 'red'
                    : isRefundDue
                      ? 'orange'
                      : isEvenExchange
                        ? 'blue'
                        : isCredit
                          ? confirmCreditRequired
                            ? 'orange'
                            : 'amber'
                          : 'blue'
            }
            disabled={isClosingSession || (!hasActiveSession ? isCartEmpty : isButtonDisabled)}
            leftSection={
              (isClosingSession || !hasActiveSession) && !isCartEmpty ? (
                <IconLock size={18} />
              ) : undefined
            }
            loading={isProcessing}
            onClick={handlePrimaryAction}
            className="billing-wrap-btn"
            style={{
              ['--wrap-btn-h' as string]: `${isMobile ? 56 : 48}px`,
              fontSize: rem(16),
              fontWeight: 700,
              borderRadius: 'var(--mantine-radius-default)',
              opacity:
                isClosingSession || (!hasActiveSession ? isCartEmpty : isButtonDisabled) ? 0.6 : 1,
              transition: 'all 0.15s ease',
            }}
          >
            {isCartEmpty
              ? 'Add items to begin'
              : isClosingSession
                ? t('Cash Count In Progress')
                : !hasActiveSession
                  ? t('Open Shift to Complete Sale')
                  : hasOutOfStockItems
                    ? t('Out of Stock Items in Cart')
                    : chargeCostMissing
                      ? t('Add cost price to continue')
                      : billTo.blocked
                        ? billToLabel
                        : handoverPending
                          ? t('Choose hand over to continue')
                          : isRefundDue
                            ? `Pay Cashback of ${formatMoney(Math.abs(totalCents))}`
                            : isEvenExchange
                              ? `Complete Even Exchange`
                              : isCredit
                                ? confirmCreditRequired
                                  ? `Confirm Credit Sale · New Bal ${formatMoney(newCreditBalanceCents)}`
                                  : creditPaidNowCents > 0
                                    ? `Take ${formatMoney(creditPaidNowCents)} now · ${formatMoney(creditRemainderCents)} on account`
                                    : `Issue on Credit · ${formatMoney(totalCents)}`
                                : isCashShort || isCardShort
                                  ? `Short by ${formatMoney(shortByCents)}`
                                  : isCardDigitsMissing || isSplitCardDigitsMissing
                                    ? 'Enter Card Last 4 Digits'
                                    : `Complete · ${formatMoney(totalCents)}`}
          </Button>
          <Text
            className="billing-pay-hint"
            size="xs"
            c={isClosingSession && !isCartEmpty ? 'orange' : 'dimmed'}
            ta="center"
            mt={4}
            style={{ fontSize: rem(11) }}
          >
            {isClosingSession && !isCartEmpty
              ? t(
                  'Finish or cancel the drawer count from the shift badge in the top bar before taking new sales.'
                )
              : !hasActiveSession && !isCartEmpty
                ? t('Register shift is closed. Click to count float and open shift.')
                : hasOutOfStockItems
                  ? t(
                      'Cannot complete sale: Cart contains out-of-stock items. Adjust quantities or click Quotation.'
                    )
                  : chargeCostMissing
                    ? t('A one-time charge has no cost price. Press "Add cost price" on it.')
                    : billTo.blocked
                      ? billToLabel
                      : handoverPending
                        ? t('Choose Now or Later for each repair or print job above.')
                        : isRefundDue
                          ? `Hand ${formatMoney(Math.abs(totalCents))} cashback to customer · Press F2`
                          : isEvenExchange
                            ? 'No payment or refund required · Press F2'
                            : confirmCreditRequired
                              ? isMobile
                                ? 'Customer has existing debt. Tap again to confirm credit sale.'
                                : 'Customer has existing debt. Press F2 or click again to confirm credit sale.'
                              : isButtonDisabled
                                ? isCashShort
                                  ? 'Enter tendered cash amount to complete'
                                  : isCardDigitsMissing || isSplitCardDigitsMissing
                                    ? 'Card last 4 digits required to complete payment'
                                    : isSplitIncomplete
                                      ? 'Allocate the full total across split payments'
                                      : 'Complete disabled'
                                : `${printConsequenceText} · Press F2`}
          </Text>
        </Box>
        <OpenSessionModal
          opened={openSessionModalOpen}
          onClose={() => setOpenSessionModalOpen(false)}
          terminalId={terminalId}
        />
      </Paper>
    );
  }
);
