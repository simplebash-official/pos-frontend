import { isTicketLine } from '@/features/billing/lib/handover';
import { useInvoiceBalance } from '@/features/billing/hooks/useInvoiceBalance';
import { t } from '@/shared/i18n/t';
import {
  PanelPlaceProvider,
  usePanelAddress,
  usePanelPlace,
  type PanelBack,
} from '@/shared/panelTrail';
import { useCallback, useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Group, Stack, Text } from '@mantine/core';
import {
  IconActivity,
  IconBan,
  IconCalendarDue,
  IconCalendarPlus,
  IconCash,
  IconClock,
  IconCopy,
  IconFileInvoice,
  IconFileText,
  IconPackage,
  IconPrinter,
  IconReceipt,
  IconShieldCheck,
  IconSquareCheck,
  IconWallet,
} from '@tabler/icons-react';
import { notify } from '@/shared/notify';
import type { Invoice, CreditNote } from '@/features/billing/types';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatMoney, fromCents, toCents } from '@/shared/lib/money';
import { describeInvoiceUnits } from '@/shared/calculations';
import { formatDate, formatDateTime } from '@/shared/lib/date';
import { getPrintLogsForInvoice } from '../api/printLogStore';
import { getInvoiceStatusMeta, getOverdueMeta } from '../lib/invoiceStatus';
import { useInvoicePayments, useRecordPayment } from '@/features/billing/hooks/usePayments';
import { useInvoiceCreditNotes } from '@/features/billing/hooks/useCreditNotes';
import { useVoidInvoice, useCloseInvoice } from '@/features/billing/hooks/useInvoices';
import { useCurrentSession } from '@/features/billing/hooks/useRegisterSession';
import { handleSessionClosingError } from '@/features/billing/lib/sessionClosing';
import { getDeviceId } from '@/api/deviceId';
import { getErrorMessage } from '@/shared/lib/error';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useIsAdmin } from '@/shared/hooks/usePermissions';
import {
  AnimatedTabs,
  DrawerAfter,
  DrawerCard,
  DrawerFooter,
  DrawerGrid,
  DrawerHero,
  DrawerMain,
  DrawerRail,
  Figure,
  IconAction,
  InfoRow,
  KpiStrip,
  KpiTile,
  RichDrawer,
} from '@/shared/components/drawer';
import { CustomerLink } from '@/features/customers/components/CustomerLink';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { InvoiceClaimsCard, useClaims, type ClaimRefund } from '@/features/warranties';
import { InvoiceCreditNotesCard } from './InvoiceCreditNotesCard';
import { InvoiceItemsPanel } from './InvoiceItemsPanel';
import { InvoicePaymentModal } from './InvoicePaymentModal';
import { InvoicePaymentsPanel } from './InvoicePaymentsPanel';
import { InvoiceVoidModal } from './InvoiceVoidModal';
import { ResolveCreditNoteModal } from './ResolveCreditNoteModal';
import { ACCENT } from '@/styles/colors';
import { formatPhone } from '@/shared/lib/phone';

const SaleDocumentPreviewModal = lazy(() =>
  import('@/features/billing/components/SaleDocumentPreviewModal').then((m) => ({
    default: m.SaleDocumentPreviewModal,
  }))
);
const CreditNoteModal = lazy(() =>
  import('./CreditNoteModal').then((m) => ({
    default: m.CreditNoteModal,
  }))
);

type InvoiceTab = 'items' | 'payments' | 'activity';

export interface InvoiceDetailDrawerProps {
  opened: boolean;
  onClose: () => void;
  /** Where the person came from; `null` when the invoice was opened from the list. */
  back: PanelBack | null;
  invoice: Invoice | null;
  onRefresh?: () => void;
  /** Open the Record Payment modal as soon as the drawer shows (deep link). */
  openPaymentModalOnMount?: boolean;
  /** Refund this warranty claim (open the credit-note window for it) once it loads (deep link). */
  refundClaimOnMount?: string;
  /** The customer's own drawer is already open underneath, so their name is plain text. */
  hideCustomerLink?: boolean;
  /** Custom z-index when stacking drawers (e.g. nested invoice inspection over session drawer). */
  zIndex?: number;
}

/** Everything the drawer decides from the invoice itself, computed in one place. */
const describeInvoice = (inv: Invoice) => {
  const { totalReturnedUnits, isFullyReturned, isPartiallyReturned } = describeInvoiceUnits(
    inv.items
  );
  const isCreditPending = inv.status === 'pending' || inv.status === 'partially_paid';
  const canClose = inv.status === 'paid' && !inv.hasCreditNotes;
  // Mirrors the backend's own guard (`void_invoice` refuses when the
  // invoice's payment records no longer match exactly what the
  // original sale created): any credit note against it means a
  // refund payment was recorded, and any payment on a credit
  // invoice beyond "none yet" means an installment was recorded —
  // either way, voiding can't safely reverse that automatically.
  const hasExtraPayments = inv.hasCreditNotes || (inv.isCredit && inv.status !== 'pending');
  const isAlreadyFinal = inv.status === 'voided' || inv.status === 'closed';
  const canVoid = !isAlreadyFinal && !hasExtraPayments;
  const voidBlockedReason =
    !isAlreadyFinal && hasExtraPayments
      ? inv.hasCreditNotes
        ? t(
            'This invoice has a return or refund recorded against it, so it can no longer be voided directly.'
          )
        : t(
            'This invoice has payment installments recorded against it, so it can no longer be voided directly.'
          )
      : null;
  return {
    totalReturnedUnits,
    isFullyReturned,
    isPartiallyReturned,
    isCreditPending,
    canClose,
    canVoid,
    voidBlockedReason,
    statusMeta: getInvoiceStatusMeta(inv),
    overdueMeta: getOverdueMeta(inv),
  };
};

export const InvoiceDetailDrawer = ({
  opened,
  onClose,
  back,
  invoice,
  onRefresh,
  openPaymentModalOnMount = false,
  refundClaimOnMount,
  hideCustomerLink = false,
  zIndex,
}: InvoiceDetailDrawerProps) => {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const address = usePanelAddress(ROUTES.INVOICES);
  const place = usePanelPlace(
    invoice === null
      ? null
      : { to: address('invoiceKey', invoice.id), name: invoice.invoiceNumber },
    back
  );
  const [refundClaim, setRefundClaim] = useState<ClaimRefund | null>(null);
  const [claimWindowOpen, setClaimWindowOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<InvoiceTab>('items');

  // Document preview modal state ('receipt' | 'invoice' | null)
  const [previewDocumentKind, setPreviewDocumentKind] = useState<'invoice' | 'receipt' | null>(
    null
  );
  const [previewCreditNote, setPreviewCreditNote] = useState<CreditNote | null>(null);
  const [resolvingCreditNote, setResolvingCreditNote] = useState<CreditNote | null>(null);

  // Credit Note Modal State
  const [creditNoteModalOpen, setCreditNoteModalOpen] = useState(false);

  // Payment Record Modal State
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [payAmountRupees, setPayAmountRupees] = useState<number | ''>('');
  const [payMethod, setPayMethod] = useState<string>('cash');
  const [payNotes, setPayNotes] = useState('');
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);
  const [paymentClosingError, setPaymentClosingError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const { session } = useCurrentSession(getDeviceId());
  const isClosingSession = session?.status === 'closing';

  // Void Modal State
  const [voidModalOpen, setVoidModalOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const { data: payments } = useInvoicePayments(invoice?.id);
  const { data: invoiceCreditNotes } = useInvoiceCreditNotes(invoice?.id);
  const { data: invoiceClaims } = useClaims(
    invoice?.id ? { status: 'all', invoiceKey: invoice.id } : null
  );
  const claimCount = invoiceClaims?.total ?? invoiceClaims?.items.length ?? 0;
  const recordPaymentMutation = useRecordPayment();
  const voidInvoiceMutation = useVoidInvoice();
  const closeInvoiceMutation = useCloseInvoice();
  const isAdmin = useIsAdmin();

  // What is still owed, worked out by the server (total less payments less returns).
  const balance = useInvoiceBalance(invoice ? invoice.id : '', Boolean(invoice));
  const remainingCents = balance.data === undefined ? 0 : balance.data.balanceDueCents;

  // Deep link (a claim decided as a refund): the claim card that starts the refund lives on the
  // Activity tab, and only the open tab is mounted.
  useEffect(() => {
    if (opened && refundClaimOnMount !== undefined) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveTab('activity');
    }
  }, [opened, refundClaimOnMount]);

  const handleClose = () => {
    setActiveTab('items');
    onClose();
  };

  const handleCopyInvoiceNumber = () => {
    if (!invoice) return;
    navigator.clipboard.writeText(invoice.invoiceNumber);
    notify.success({
      title: t('Copied'),
      message: `${t('Invoice')} #${invoice.invoiceNumber}`,
    });
  };

  /** Starts every payment afresh, so nothing typed for another bill is carried over. */
  const openPayment = useCallback((dueCents: number) => {
    setPaymentClosingError(null);
    setPayAmountRupees(fromCents(dueCents));
    setPayMethod('cash');
    setPayNotes('');
    setPaymentModalOpen(true);
  }, []);

  // Deep link ("Take payment"): open the payment modal once the drawer is showing a payable
  // invoice and what is left to pay on it is known, once each time the drawer is opened.
  const paymentLinkUsed = useRef(false);
  const payable = invoice?.status === 'pending' || invoice?.status === 'partially_paid';
  useEffect(() => {
    if (!opened) {
      paymentLinkUsed.current = false;
      return;
    }
    if (!openPaymentModalOnMount || !payable || !balance.isCurrent || paymentLinkUsed.current) {
      return;
    }
    paymentLinkUsed.current = true;
    openPayment(remainingCents);
  }, [opened, openPaymentModalOnMount, payable, balance.isCurrent, remainingCents, openPayment]);

  const handleRecordPayment = async () => {
    if (!invoice) return;
    const cents = typeof payAmountRupees === 'number' ? toCents(payAmountRupees) : 0;
    if (cents <= 0) return;

    setIsSubmittingPay(true);
    try {
      await recordPaymentMutation.mutateAsync({
        invoiceKey: invoice.id,
        input: {
          amountCents: cents,
          paymentMethod: payMethod,
          notes: payNotes || undefined,
        },
      });

      notify.success({
        title: t('Payment Recorded'),
        message: `${formatMoney(cents)} · ${t('Customer balance updated.')}`,
      });
      setPaymentClosingError(null);
      setPaymentModalOpen(false);
      setPayNotes('');
      onRefresh?.();
      handleClose();
    } catch (err) {
      const closingMessage = handleSessionClosingError(err, queryClient, {
        fallbackMessage: t(
          'Drawer cash count is in progress. Finish or cancel the close count before recording invoice payments.'
        ),
      });
      if (closingMessage !== null) {
        setPaymentClosingError(closingMessage);
        return;
      }
      notify.error({
        title: t('Payment Error'),
        message: getErrorMessage(err, t('Failed to record payment')),
      });
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const handleVoidInvoice = async () => {
    if (!invoice || !voidReason.trim()) return;
    setIsVoiding(true);
    try {
      await voidInvoiceMutation.mutateAsync({
        invoiceKey: invoice.id,
        reason: voidReason.trim(),
      });
      notify.info({
        title: t('Invoice Voided'),
        message: `#${invoice.invoiceNumber} · ${t('Its stock and payments were put back.')}`,
      });
      setVoidModalOpen(false);
      setVoidReason('');
      onRefresh?.();
      handleClose();
    } catch (err) {
      notify.error({
        title: t('Could Not Void Invoice'),
        message: getErrorMessage(err),
      });
    } finally {
      setIsVoiding(false);
    }
  };

  const handleCloseInvoice = async () => {
    if (!invoice) return;
    setIsClosing(true);
    try {
      await closeInvoiceMutation.mutateAsync({ invoiceKey: invoice.id });
      notify.info({
        title: t('Invoice Closed'),
        message: `${t('Invoice')} #${invoice.invoiceNumber}`,
      });
      onRefresh?.();
      handleClose();
    } catch {
      notify.error({
        title: t('Could Not Close Invoice'),
        message: t('This invoice may still have an open credit note against it.'),
      });
    } finally {
      setIsClosing(false);
    }
  };

  // Escape closes only the window on top.
  const windowOpen =
    claimWindowOpen ||
    creditNoteModalOpen ||
    paymentModalOpen ||
    voidModalOpen ||
    previewDocumentKind !== null ||
    previewCreditNote !== null ||
    resolvingCreditNote !== null;

  return (
    <PanelPlaceProvider value={place}>
      <RichDrawer
        data={invoice}
        opened={opened}
        onClose={handleClose}
        back={back}
        width="xwide"
        zIndex={zIndex ?? 300}
        closeOnEscape={!windowOpen}
        title={{
          icon: <IconFileInvoice size={20} />,
          text: `${t('Invoice #')}${invoice?.invoiceNumber ?? ''}`,
          subtitle: t('Sale Details, Payments & Returns'),
        }}
        footer={(inv) => {
          const d = describeInvoice(inv);
          return (
            <DrawerFooter
              start={
                isAdmin && d.canVoid ? (
                  <Button
                    variant="light"
                    color="error"
                    size="sm"
                    leftSection={<IconBan size={16} />}
                    onClick={() => setVoidModalOpen(true)}
                  >
                    {t('Void Invoice')}
                  </Button>
                ) : undefined
              }
            >
              {isMobile ? (
                <IconAction
                  kind="neutral"
                  label={t('Copy Invoice #')}
                  icon={<IconCopy size={16} />}
                  onClick={handleCopyInvoiceNumber}
                />
              ) : (
                <Button
                  variant="subtle"
                  color="brand"
                  size="sm"
                  leftSection={<IconCopy size={16} />}
                  onClick={handleCopyInvoiceNumber}
                >
                  {t('Copy Invoice #')}
                </Button>
              )}
              {isAdmin && d.canClose && (
                <Button
                  variant="light"
                  color={ACCENT.units}
                  size="sm"
                  leftSection={<IconSquareCheck size={16} />}
                  loading={isClosing}
                  onClick={handleCloseInvoice}
                >
                  {t('Close Invoice')}
                </Button>
              )}
              <Button variant="default" size="sm" onClick={handleClose}>
                {t('Close')}
              </Button>
              {d.isCreditPending && (
                <Button
                  variant="filled"
                  color="brand"
                  size="sm"
                  leftSection={<IconCash size={16} />}
                  disabled={!balance.isCurrent}
                  onClick={() => openPayment(remainingCents)}
                >
                  {t('Record Payment')}
                </Button>
              )}
            </DrawerFooter>
          );
        }}
      >
        {(inv) => {
          const d = describeInvoice(inv);

          // Print history — index 0 is newest (LocalStorageStore.add uses unshift)
          const logs = getPrintLogsForInvoice(inv.invoiceNumber);
          const lastLog = logs.length > 0 ? logs[0] : null;

          const heroStatus = d.overdueMeta
            ? {
                color: d.overdueMeta.color,
                label: `${d.statusMeta.label} · ${d.overdueMeta.label}`,
              }
            : { color: d.statusMeta.color, label: d.statusMeta.label };

          const tabs: {
            value: InvoiceTab;
            label: string;
            icon: React.ReactNode;
            count?: number;
          }[] = [
            {
              value: 'items',
              label: t('Items'),
              icon: <IconPackage size={16} />,
              count: inv.items.length,
            },
            ...(payments.length > 0
              ? [
                  {
                    value: 'payments' as const,
                    label: t('Payments'),
                    icon: <IconCash size={16} />,
                    count: payments.length,
                  },
                ]
              : []),
            {
              value: 'activity',
              label: t('Activity'),
              icon: <IconActivity size={16} />,
              count: claimCount + (invoiceCreditNotes?.length ?? 0) || undefined,
            },
          ];
          // A credit invoice with no payments has no Payments tab, so fall back if it was selected.
          const tab: InvoiceTab = tabs.some((x) => x.value === activeTab) ? activeTab : 'items';

          return (
            <DrawerGrid>
              <KpiStrip>
                <KpiTile
                  icon={<IconCash size={16} />}
                  color="brand"
                  label={t('Grand Total')}
                  info={t('The full amount of this bill, after discounts.')}
                >
                  <Figure value={formatBillAmount(inv.totalCents)} color="brand" />
                </KpiTile>
                <KpiTile
                  icon={<IconWallet size={16} />}
                  color={d.isCreditPending ? 'error' : inv.changeDueCents ? 'ok' : 'idle'}
                  label={
                    d.isCreditPending
                      ? t('Balance Due')
                      : inv.changeDueCents
                        ? t('Change Due')
                        : t('Payment')
                  }
                  info={
                    d.isCreditPending
                      ? t('What the customer still has to pay on this bill.')
                      : inv.changeDueCents
                        ? t('The change given back to the customer.')
                        : t('How the customer paid this bill.')
                  }
                >
                  <Figure
                    value={
                      d.isCreditPending
                        ? balance.data === undefined
                          ? '—'
                          : formatMoney(remainingCents)
                        : inv.changeDueCents
                          ? formatMoney(inv.changeDueCents)
                          : inv.totalCents === 0
                            ? t('Free')
                            : inv.paymentMethod.toUpperCase()
                    }
                    color={d.isCreditPending ? 'error' : inv.changeDueCents ? 'ok' : 'idle'}
                  />
                </KpiTile>
                <KpiTile
                  icon={<IconPackage size={16} />}
                  color="ok"
                  label={t('Items')}
                  info={t('How many different items are on this bill.')}
                >
                  <Figure value={String(inv.items.length)} color="ok" />
                </KpiTile>
              </KpiStrip>

              <DrawerRail>
                <DrawerHero
                  accent={heroStatus.color}
                  icon={<IconFileInvoice size={32} />}
                  eyebrow={`#${inv.invoiceNumber}`}
                  status={heroStatus}
                  title={
                    inv.customerName ? (
                      <CustomerLink
                        customerKey={hideCustomerLink ? undefined : inv.customerId}
                        name={inv.customerName}
                      />
                    ) : (
                      t('Walk-in Guest')
                    )
                  }
                  subtitle={
                    <>
                      {inv.customerPhone ? <div>{formatPhone(inv.customerPhone)}</div> : null}
                      {inv.customerAddress ? <div>{inv.customerAddress}</div> : null}
                      {inv.hasCreditNotes || claimCount > 0 ? (
                        <Group gap={6} mt={4} wrap="wrap">
                          {inv.hasCreditNotes && (
                            <Badge size="xs" color="warn" variant="light">
                              {inv.creditNoteCount}{' '}
                              {inv.creditNoteCount === 1 ? t('Return') : t('Returns')}
                              {d.isFullyReturned
                                ? ` · ${t('Fully Returned')}`
                                : d.isPartiallyReturned
                                  ? ` (${d.totalReturnedUnits})`
                                  : ''}
                            </Badge>
                          )}
                          {claimCount > 0 && (
                            <Badge
                              size="xs"
                              color="brand"
                              variant="light"
                              leftSection={<IconShieldCheck size={10} />}
                              style={{ cursor: 'pointer' }}
                              onClick={() =>
                                navigate(`${ROUTES.WARRANTIES}?view=claims&invoiceKey=${inv.id}`)
                              }
                            >
                              {claimCount} {claimCount === 1 ? t('Claim') : t('Claims')}
                            </Badge>
                          )}
                        </Group>
                      ) : null}
                    </>
                  }
                >
                  <Group justify="space-between" wrap="wrap" gap="xs">
                    <Text size="xs" c="dimmed">
                      {t('Issued')} {formatDateTime(inv.createdAt)}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {t('Cashier:')} {inv.cashierName || 'Cashier'}
                    </Text>
                  </Group>
                </DrawerHero>

                <DrawerAfter>
                  <DrawerCard label={t('Payment')} icon={<IconWallet size={14} />}>
                    <Stack gap="xs">
                      {inv.totalCents === 0 ? (
                        <Text size="sm">{t('No payment is needed.')}</Text>
                      ) : (
                        <>
                          <InfoRow icon={<IconCash size={16} />} label={t('Payment Method')}>
                            {inv.paymentMethod.toUpperCase()}
                            {inv.paymentMethod === 'card' && (inv.cardLast4 || inv.cardRef)
                              ? ` (•••• ${inv.cardLast4 || inv.cardRef})`
                              : ''}
                          </InfoRow>
                          {inv.paymentMethod === 'split' &&
                            inv.splitPayments &&
                            inv.splitPayments.map((sp, idx) => (
                              <InfoRow
                                key={sp.id || idx}
                                icon={<IconWallet size={16} />}
                                label={`${sp.method.toUpperCase()}${
                                  sp.method === 'card' && (sp.cardLast4 || sp.reference)
                                    ? ` (•••• ${sp.cardLast4 || sp.reference})`
                                    : ''
                                }`}
                              >
                                {formatMoney(sp.amountCents)}
                              </InfoRow>
                            ))}
                          {d.isCreditPending && inv.dueDate !== undefined && (
                            <InfoRow icon={<IconCalendarDue size={16} />} label={t('Due date')}>
                              {formatDate(inv.dueDate)}
                            </InfoRow>
                          )}
                          {inv.amountReceivedCents ? (
                            <InfoRow icon={<IconWallet size={16} />} label={t('Amount Received')}>
                              {formatMoney(inv.amountReceivedCents)}
                            </InfoRow>
                          ) : null}
                          {inv.changeDueCents ? (
                            <InfoRow icon={<IconWallet size={16} />} label={t('Change Due')}>
                              <Text span inherit c="ok">
                                {formatMoney(inv.changeDueCents)}
                              </Text>
                            </InfoRow>
                          ) : null}
                        </>
                      )}
                      {isAdmin && d.voidBlockedReason ? (
                        <Text size="xs" c="dimmed">
                          {d.voidBlockedReason}
                        </Text>
                      ) : null}
                    </Stack>
                  </DrawerCard>
                </DrawerAfter>

                <DrawerAfter>
                  <DrawerCard label={t('Documents')} icon={<IconFileText size={14} />}>
                    <Group grow preventGrowOverflow={false} gap="sm">
                      <Button
                        variant="light"
                        color="brand"
                        leftSection={<IconReceipt size={16} />}
                        onClick={() => setPreviewDocumentKind('receipt')}
                      >
                        {t('Show Receipt')}
                      </Button>
                      <Button
                        variant="light"
                        color="brand"
                        leftSection={<IconFileText size={16} />}
                        onClick={() => setPreviewDocumentKind('invoice')}
                      >
                        {t('Show Invoice')}
                      </Button>
                    </Group>
                  </DrawerCard>
                </DrawerAfter>

                <DrawerAfter>
                  <DrawerCard label={t('Details')} icon={<IconClock size={14} />}>
                    <Stack gap="xs">
                      <InfoRow icon={<IconCalendarPlus size={16} />} label={t('Issued On')}>
                        {formatDateTime(inv.createdAt)}
                      </InfoRow>
                      {lastLog && (
                        <InfoRow icon={<IconPrinter size={16} />} label={t('Last Printed')}>
                          {formatDateTime(lastLog.printedAt)}
                        </InfoRow>
                      )}
                    </Stack>
                  </DrawerCard>
                </DrawerAfter>
              </DrawerRail>

              <DrawerMain>
                <AnimatedTabs<InvoiceTab> value={tab} onChange={setActiveTab} tabs={tabs}>
                  {(value) => {
                    if (value === 'items') {
                      return (
                        <InvoiceItemsPanel
                          key={inv.id}
                          invoice={inv}
                          onNestedWindowChange={setClaimWindowOpen}
                        />
                      );
                    }
                    if (value === 'payments') {
                      return (
                        <InvoicePaymentsPanel payments={payments} remainingCents={remainingCents} />
                      );
                    }
                    return (
                      <Stack gap="md">
                        <InvoiceClaimsCard
                          invoiceKey={inv.id}
                          refundOnLoad={refundClaimOnMount}
                          onRefund={(refund) => {
                            setRefundClaim(refund);
                            setCreditNoteModalOpen(true);
                          }}
                          onOpen={(claimKey) =>
                            navigate(`${ROUTES.WARRANTIES}?view=claims&claim=${claimKey}`, {
                              state: place,
                            })
                          }
                        />
                        <InvoiceCreditNotesCard
                          creditNotes={invoiceCreditNotes}
                          isFullyReturned={d.isFullyReturned}
                          onPreview={setPreviewCreditNote}
                          onResolve={setResolvingCreditNote}
                          onProcessReturn={() => setCreditNoteModalOpen(true)}
                        />
                        <Stack gap="xs">
                          <Text size="sm" fw={700}>
                            {t('Print History')}
                          </Text>
                          {logs.length === 0 ? (
                            <Text size="xs" c="dimmed">
                              {t('No print logs recorded yet.')}
                            </Text>
                          ) : (
                            <Text size="xs" c="dimmed">
                              {t('Printed')} {logs.length}
                              {t('× · Last printed')}{' '}
                              {lastLog ? formatDateTime(lastLog.printedAt) : 'N/A'} (
                              {lastLog?.format})
                            </Text>
                          )}
                        </Stack>
                      </Stack>
                    );
                  }}
                </AnimatedTabs>
              </DrawerMain>
            </DrawerGrid>
          );
        }}
      </RichDrawer>

      <Suspense fallback={null}>
        {/* Credit Note (Return & Exchange) Modal */}
        {creditNoteModalOpen && (
          <CreditNoteModal
            opened={creditNoteModalOpen}
            onClose={() => {
              setCreditNoteModalOpen(false);
              setRefundClaim(null);
            }}
            invoice={invoice}
            warrantyClaim={refundClaim}
            onCreditNoteSuccess={() => {
              onRefresh?.();
            }}
          />
        )}

        {/* Sale Document Preview Modal (shows Receipt or Invoice in PdfCanvasViewer) */}
        {previewDocumentKind !== null && (
          <SaleDocumentPreviewModal
            opened={previewDocumentKind !== null}
            onClose={() => {
              setPreviewDocumentKind(null);
              onRefresh?.();
            }}
            subject={invoice ? { kind: 'invoice', invoice } : null}
            documentKind={previewDocumentKind}
          />
        )}

        {/* Inspect and resolve a credit note whose units were held back */}
        {resolvingCreditNote !== null && (
          <ResolveCreditNoteModal
            creditNote={resolvingCreditNote}
            onClose={() => setResolvingCreditNote(null)}
          />
        )}

        {/* Credit Note Document Preview */}
        {previewCreditNote !== null && (
          <SaleDocumentPreviewModal
            opened={previewCreditNote !== null}
            onClose={() => setPreviewCreditNote(null)}
            subject={
              previewCreditNote ? { kind: 'creditNote', creditNote: previewCreditNote } : null
            }
            documentKind="credit-note"
          />
        )}
      </Suspense>

      <InvoicePaymentModal
        opened={paymentModalOpen}
        onClose={() => {
          setPaymentModalOpen(false);
          setPaymentClosingError(null);
        }}
        invoiceNumber={invoice?.invoiceNumber}
        amountRupees={payAmountRupees}
        onAmountChange={setPayAmountRupees}
        method={payMethod}
        onMethodChange={(nextMethod) => {
          setPayMethod(nextMethod);
          setPaymentClosingError(null);
        }}
        notes={payNotes}
        onNotesChange={setPayNotes}
        submitting={isSubmittingPay}
        onConfirm={handleRecordPayment}
        fullScreen={isMobile}
        shiftClosing={isClosingSession}
        closingCashierName={session?.closingCashierNameSnapshot}
        closingError={paymentClosingError}
      />

      <InvoiceVoidModal
        opened={voidModalOpen}
        onClose={() => setVoidModalOpen(false)}
        invoiceNumber={invoice?.invoiceNumber}
        hasJobs={invoice !== null && invoice.items.some(isTicketLine)}
        hasChargeCost={
          invoice !== null &&
          invoice.items.some(
            (item) =>
              item.sourceType === 'charge' &&
              item.unitCostCents !== undefined &&
              item.unitCostCents > 0
          )
        }
        reason={voidReason}
        onReasonChange={setVoidReason}
        voiding={isVoiding}
        onConfirm={handleVoidInvoice}
      />
    </PanelPlaceProvider>
  );
};
