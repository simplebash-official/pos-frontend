import React, { useMemo, useState } from 'react';
import { methodLabel } from '@/features/advances';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  Divider,
  Group,
  Pagination,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  ThemeIcon,
  UnstyledButton,
  rem,
} from '@mantine/core';
import {
  IconActivity,
  IconArrowBackUp,
  IconArrowDownRight,
  IconArrowUpRight,
  IconAlertCircle,
  IconPrinter,
  IconSearch,
  IconBuildingBank,
  IconCalendar,
  IconCash,
  IconCashRegister,
  IconChevronRight,
  IconClock,
  IconClockPlay,
  IconCoins,
  IconCreditCard,
  IconFileText,
  IconHistory,
  IconReceipt,
  IconRefresh,
  IconScale,
  IconUser,
  IconWallet,
} from '@tabler/icons-react';
import {
  AnimatedTabs,
  CopyIconButton,
  DrawerAfter,
  DrawerCard,
  DrawerFooter,
  DrawerGrid,
  DrawerHero,
  DrawerMain,
  DrawerRail,
  Figure,
  InfoRow,
  KpiStrip,
  KpiTile,
  RichDrawer,
} from '@/shared/components/drawer';
import { useCashMovementList, useSessionDetail, useZReport } from '../../hooks/useRegisterSession';
import { useCashCount } from '../../hooks/useCashCount';
import { useSessionInvoices } from '../../hooks/useInvoices';
import { InvoiceDetailDrawer } from '@/features/invoices/components/InvoiceDetailDrawer';
import { getInvoiceStatusMeta } from '@/features/invoices/lib/invoiceStatus';
import type { Invoice } from '@/features/billing/types';
import { useAppSelector } from '@/store/hooks';
import { selectUserPermissions, selectUserRole } from '@/store/slices/authSlice';
import type { SettingsState } from '@/store/slices/settingsSlice';
import { useShopProfile } from '@/features/settings';
import { PERMISSIONS } from '@/constants/permissions';
import { USER_ROLES } from '@/constants/roles';
import { formatMoney } from '@/shared/lib/money';
import { sumCashMovements, sumRegisterSales } from '@/shared/calculations';
import { formatDateTime } from '@/shared/lib/date';
import { t } from '@/shared/i18n/t';
import { closesTo } from '@/shared/panelTrail';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { ReceiptsAction } from '@/features/attachments/components/ReceiptsAction';
import { ReverseMovementModal } from './ReverseMovementModal';
import { ZReportModal } from './ZReportModal';
import { ReopenSessionModal } from './ReopenSessionModal';
import { ConvertVarianceModal } from './ConvertVarianceModal';
import type { CashMovement, RegisterSession } from '../../types';
import { getDirectionLook, getTypeLabel } from './movement/movementTypes';
import { filterMovements, kindsPresent, type KindFilter } from './movement/movementLog';
import { printCashMovementVoucher } from './sessionPrint';
import { ACCENT, colorVar } from '@/styles/colors';

export interface RegisterSessionDetailDrawerProps {
  opened: boolean;
  onClose: () => void;
  session: RegisterSession | null;
  onRefresh?: () => void;
}

type ShiftTab = 'overview' | 'invoices' | 'movements' | 'audit';

const getStatusBadge = (status: RegisterSession['status']) => {
  switch (status) {
    case 'open':
      return {
        label: t('Open Shift'),
        color: 'ok',
        icon: <IconClockPlay size={14} />,
      };
    case 'closing':
      return {
        label: t('Closing'),
        color: 'warn',
        icon: <IconClock size={14} />,
      };
    case 'closed':
      return {
        label: t('Closed'),
        color: 'idle',
        icon: <IconHistory size={14} />,
      };
    case 'reopened':
      return {
        label: t('Reopened'),
        color: ACCENT.reopened,
        icon: <IconRefresh size={14} />,
      };
    default:
      return {
        label: String(status),
        color: 'idle',
        icon: null,
      };
  }
};

const formatShiftDuration = (openedAt: string, closedAt?: string | null) => {
  const start = new Date(openedAt).getTime();
  const end = closedAt ? new Date(closedAt).getTime() : Date.now();
  if (isNaN(start) || isNaN(end) || end < start) return '-';
  const diffMinutes = Math.max(1, Math.round((end - start) / (1000 * 60)));
  if (diffMinutes < 60) {
    return `${diffMinutes} ${diffMinutes === 1 ? 'min' : 'mins'}`;
  }
  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
};

/** The saved count of notes and coins, one row each, with the server's subtotals. */
const DenominationRows: React.FC<{ counts: Record<string, number> }> = ({ counts }) => {
  const count = useCashCount(counts);
  if (count.data === undefined) {
    return (
      <Table.Tr>
        <Table.Td colSpan={3}>
          <Text size="xs" c="dimmed">
            {count.error === null
              ? t('Working out the figures...')
              : t('Could not work out the figures. Check the connection and try again.')}
          </Text>
        </Table.Td>
      </Table.Tr>
    );
  }
  return (
    <>
      {count.data.lines
        .filter((row) => row.id in counts)
        .map((row) => (
          <Table.Tr key={row.id}>
            <Table.Td>
              <Text size="xs" fw={600}>
                {formatMoney(row.valueCents)}
              </Text>
            </Table.Td>
            <Table.Td ta="right" style={{ fontVariantNumeric: 'tabular-nums' }}>
              <Text size="xs">{row.count}</Text>
            </Table.Td>
            <Table.Td ta="right" style={{ fontVariantNumeric: 'tabular-nums' }}>
              <Text size="xs" fw={700}>
                {formatMoney(row.subtotalCents)}
              </Text>
            </Table.Td>
          </Table.Tr>
        ))}
    </>
  );
};

export const RegisterSessionDetailDrawer: React.FC<RegisterSessionDetailDrawerProps> = ({
  opened,
  onClose,
  session: initialSession,
  onRefresh,
}) => {
  const permissions = useAppSelector(selectUserPermissions);
  const role = useAppSelector(selectUserRole);
  const canManage =
    role === USER_ROLES.ADMIN ||
    role === USER_ROLES.MANAGER ||
    permissions.includes(PERMISSIONS.REGISTER_SESSIONS_MANAGE);

  // Keep live/cached detail in sync with backend
  const { session: liveSession } = useSessionDetail(opened ? initialSession?.key : undefined);
  const session = liveSession ?? initialSession;
  const { shopProfile: fetchedProfile } = useShopProfile();
  const storeProfile = useAppSelector(
    (state: { settings?: SettingsState }) => state.settings?.shopProfile ?? null
  );
  const isSharedShop = (fetchedProfile ?? storeProfile)?.allowSharedUserSessions === true;

  const [activeTab, setActiveTab] = useState<ShiftTab>('overview');
  const [zReportModalOpened, setZReportModalOpened] = useState(false);
  const [reopenModalOpened, setReopenModalOpened] = useState(false);
  const [convertModalOpened, setConvertModalOpened] = useState(false);
  const [invoicesPage, setInvoicesPage] = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [invoiceDrawerOpened, setInvoiceDrawerOpened] = useState(false);

  // Query invoices for this session (only when tab is invoices or drawer is open)
  const {
    data: invoicesData,
    isLoading: invoicesLoading,
    refetch: refetchInvoices,
  } = useSessionInvoices(
    session?.key,
    invoicesPage,
    15,
    opened && (activeTab === 'invoices' || Boolean(selectedInvoice))
  );
  const invoices: Invoice[] = useMemo(() => invoicesData?.invoices ?? [], [invoicesData?.invoices]);
  const invoicesTotal = invoicesData?.total;
  const invoicesTotalPages = invoicesData?.totalPages ?? 1;

  // Query cash movements for this session
  const { data: movementsData, isLoading: movementsLoading } = useCashMovementList(
    opened && session?.key ? { sessionKey: session.key, limit: 100 } : undefined
  );
  const canReverse = permissions.includes(PERMISSIONS.CASH_MOVEMENTS_REVERSE);
  const isMobile = useIsMobile();
  const [reversing, setReversing] = useState<CashMovement | null>(null);
  const movements: CashMovement[] = useMemo(
    () => movementsData?.movements ?? [],
    [movementsData?.movements]
  );

  // The log can be narrowed by kind and by words; the totals and the summary above it stay for the whole shift.
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [movementSearch, setMovementSearch] = useState('');
  const visibleMovements = useMemo(
    () => filterMovements(movements, { kind: kindFilter, search: movementSearch }),
    [movements, kindFilter, movementSearch]
  );
  const movementKinds = useMemo(() => kindsPresent(movements), [movements]);
  // The server's totals by kind and category (the same figures the printed Z-report carries).
  const { data: zReport } = useZReport(
    opened && activeTab === 'movements' ? session?.key : undefined
  );

  const { totalInCents: totalMovementsInCents, totalOutCents: totalMovementsOutCents } = useMemo(
    () => sumCashMovements(movements),
    [movements]
  );

  if (!session) return null;

  const statusMeta = getStatusBadge(session.status);
  const totalSales = sumRegisterSales(session);

  const expectedCash = session.expectedCashCents;
  const countedCash = session.countedCashCents;
  const variance = session.cashVarianceCents;

  // Denominations object parsing if available
  const rawDenoms = session.closingDenominations ?? session.openingDenominations;
  const denomsObj: Record<string, number> =
    rawDenoms && typeof rawDenoms === 'object' && !Array.isArray(rawDenoms)
      ? (rawDenoms as Record<string, number>)
      : {};
  const hasDenominations = Object.keys(denomsObj).length > 0;

  const tabs = [
    {
      value: 'overview' as const,
      label: t('Sales & Tenders'),
      icon: <IconWallet size={16} />,
    },
    {
      value: 'invoices' as const,
      label: t('Invoices'),
      icon: <IconReceipt size={16} />,
      count: invoicesTotal,
    },
    {
      value: 'movements' as const,
      label: t('Movements'),
      icon: <IconCoins size={16} />,
      count: movements.length,
    },
    {
      value: 'audit' as const,
      label: t('Audit & Notes'),
      icon: <IconHistory size={16} />,
    },
  ];

  const totalDrawerInflows =
    session.openingFloatCents + (session.totalCashSalesCents || 0) + (session.totalPayInCents || 0);

  const totalDrawerOutflows =
    (session.totalPayOutCents || 0) +
    (session.totalCashRefundsCents || 0) +
    (session.totalCashDropsCents || 0) +
    (session.totalOwnerWithdrawalsCents || 0);

  return (
    <>
      <RichDrawer
        data={session}
        opened={opened}
        onClose={onClose}
        back={null}
        width="wide"
        title={{
          icon: <IconCashRegister size={22} />,
          text: session.sessionNumber,
          subtitle:
            isSharedShop && session.status !== 'closed'
              ? `${t('Terminal')}: ${session.terminalId} · ${statusMeta.label} · ${t('Shared Shop Shift')}`
              : `${t('Terminal')}: ${session.terminalId} · ${statusMeta.label}`,
        }}
        footer={(s) => (
          <DrawerFooter
            start={
              <Button
                variant="filled"
                color="brand"
                size="sm"
                leftSection={<IconFileText size={16} />}
                onClick={() => setZReportModalOpened(true)}
              >
                {t('View Z-Report')}
              </Button>
            }
          >
            {canManage && s.status === 'closed' && (
              <Button
                variant="light"
                color="warn"
                size="sm"
                leftSection={<IconRefresh size={16} />}
                onClick={() => setReopenModalOpened(true)}
              >
                {t('Reopen Shift')}
              </Button>
            )}

            {canManage && s.status === 'closed' && s.cashVarianceCents !== 0 && (
              <Button
                variant="light"
                color={ACCENT.employee}
                size="sm"
                leftSection={<IconScale size={16} />}
                onClick={() => setConvertModalOpened(true)}
              >
                {t('Convert Variance')}
              </Button>
            )}

            <Button variant="default" size="sm" onClick={onClose}>
              {t('Close')}
            </Button>
          </DrawerFooter>
        )}
      >
        {(s) => (
          <DrawerGrid>
            <KpiStrip>
              <KpiTile
                icon={<IconCash size={16} />}
                color="brand"
                label={t('Total Gross Sales')}
                info={t('All sales of this shift, however they were paid.')}
              >
                <Figure value={formatMoney(totalSales)} color="brand" />
              </KpiTile>

              <KpiTile
                icon={<IconBuildingBank size={16} />}
                color="ok"
                label={t('Opening Float')}
                info={t('The cash that was in the drawer when the shift opened.')}
              >
                <Figure value={formatMoney(s.openingFloatCents)} color="ok" />
              </KpiTile>

              <KpiTile
                icon={<IconWallet size={16} />}
                color={ACCENT.sharedShift}
                label={s.status === 'closed' ? t('Counted Cash') : t('Expected Cash')}
                info={
                  s.status === 'closed'
                    ? t('The cash counted in the drawer when the shift closed.')
                    : t(
                        'The cash that should be in the drawer now, from the sales and cash movements.'
                      )
                }
              >
                <Figure
                  value={
                    s.status === 'closed' && countedCash != null
                      ? formatMoney(countedCash)
                      : formatMoney(expectedCash)
                  }
                  color={ACCENT.sharedShift}
                />
              </KpiTile>

              <KpiTile
                icon={<IconScale size={16} />}
                color={variance === 0 || variance == null ? 'ok' : variance < 0 ? 'error' : 'warn'}
                label={t('Cash Variance')}
                info={
                  variance == null
                    ? t(
                        'The difference between the counted and the expected cash. It is worked out when the shift closes.'
                      )
                    : t(
                        'The difference between the counted and the expected cash. A minus means cash is missing, a plus means there is extra.'
                      )
                }
              >
                <Figure
                  value={
                    variance == null
                      ? '-'
                      : variance === 0
                        ? t('Balanced')
                        : `${variance > 0 ? '+' : ''}${formatMoney(variance)}`
                  }
                  color={
                    variance === 0 || variance == null ? 'ok' : variance < 0 ? 'error' : 'warn'
                  }
                />
              </KpiTile>
            </KpiStrip>

            <DrawerRail>
              <DrawerHero
                accent={statusMeta.color}
                icon={<IconCashRegister size={32} />}
                eyebrow={s.sessionNumber}
                status={{
                  color: statusMeta.color,
                  label: statusMeta.label,
                }}
                title={s.cashierNameSnapshot || s.cashierId || t('Register Shift')}
                subtitle={
                  <Stack gap={4}>
                    {isSharedShop && s.status !== 'closed' && (
                      <Badge size="xs" color={ACCENT.sharedShift} variant="light" w="fit-content">
                        {t('Shared Shop Shift')}
                      </Badge>
                    )}
                    <Text size="xs" c="dimmed">
                      {t('Terminal')}: <strong>{s.terminalId}</strong>
                    </Text>
                    {(s.closingCashierNameSnapshot || s.closingCashierId) && (
                      <Text size="xs" c={s.status === 'closing' ? 'warn' : 'dimmed'}>
                        {s.status === 'closing' ? t('Counting By') : t('Closing Cashier')}:{' '}
                        <strong>{s.closingCashierNameSnapshot || s.closingCashierId}</strong>
                      </Text>
                    )}
                    <Text size="xs" c="dimmed">
                      {formatDateTime(s.openedAt)}{' '}
                      {s.closedAt ? `→ ${formatDateTime(s.closedAt)}` : `(${t('In Progress')})`} ·{' '}
                      <Text component="span" fw={600} c="var(--text-primary)" inherit>
                        {formatShiftDuration(s.openedAt, s.closedAt)}
                      </Text>
                    </Text>
                  </Stack>
                }
              >
                {s.status === 'closed' && variance !== 0 && variance != null && (
                  <Paper p="xs" withBorder style={{ backgroundColor: 'var(--bg-card)' }}>
                    <Group gap="xs" wrap="nowrap" align="flex-start">
                      <IconAlertCircle
                        size={16}
                        style={{
                          color: variance < 0 ? 'var(--mantine-color-error-text)' : 'warn',
                          flexShrink: 0,
                          marginTop: 2,
                        }}
                      />
                      <Text size="xs" c={variance < 0 ? 'error' : 'warn'}>
                        <strong>{variance < 0 ? t('Cash Shortage') : t('Cash Overage')}:</strong>{' '}
                        {formatMoney(Math.abs(variance))}.{' '}
                        {s.varianceReason
                          ? `(${s.varianceReason})`
                          : t('Requires manager reconciliation.')}
                      </Text>
                    </Group>
                  </Paper>
                )}
              </DrawerHero>

              <DrawerAfter>
                <DrawerCard
                  label={t('Shift Session Details')}
                  icon={<IconCashRegister size={14} />}
                >
                  <Stack gap="xs">
                    <InfoRow icon={<IconCashRegister size={14} />} label={t('Session Number')}>
                      <Group gap={4} wrap="nowrap" align="center">
                        <Text size="xs" fw={700} ff="monospace">
                          {s.sessionNumber}
                        </Text>
                        <CopyIconButton value={s.sessionNumber} label={t('Copy session number')} />
                      </Group>
                    </InfoRow>

                    <InfoRow icon={<IconActivity size={14} />} label={t('Terminal / Register')}>
                      {s.terminalId}
                    </InfoRow>

                    <InfoRow icon={<IconUser size={14} />} label={t('Opening Cashier')}>
                      {s.cashierNameSnapshot || s.cashierId}
                    </InfoRow>

                    <InfoRow icon={<IconClockPlay size={14} />} label={t('Opened At')}>
                      {formatDateTime(s.openedAt)}
                    </InfoRow>

                    {!s.closedAt && (s.closingCashierNameSnapshot || s.closingCashierId) && (
                      <InfoRow icon={<IconUser size={14} />} label={t('Counting By')}>
                        {s.closingCashierNameSnapshot || s.closingCashierId}
                      </InfoRow>
                    )}

                    {s.closedAt && (
                      <>
                        <InfoRow icon={<IconUser size={14} />} label={t('Closing Cashier')}>
                          {s.closingCashierNameSnapshot || s.closingCashierId || '-'}
                        </InfoRow>
                        <InfoRow icon={<IconClock size={14} />} label={t('Closed At')}>
                          {formatDateTime(s.closedAt)}
                        </InfoRow>
                      </>
                    )}

                    <InfoRow icon={<IconClock size={14} />} label={t('Shift Duration')}>
                      {formatShiftDuration(s.openedAt, s.closedAt)}
                    </InfoRow>
                  </Stack>
                </DrawerCard>
              </DrawerAfter>

              <DrawerAfter>
                <DrawerCard
                  label={t('Drawer Balance Reconciliation')}
                  icon={<IconScale size={14} />}
                >
                  <Stack gap="xs">
                    <InfoRow icon={<IconBuildingBank size={14} />} label={t('Starting Float')}>
                      +{formatMoney(s.openingFloatCents)}
                    </InfoRow>
                    <InfoRow icon={<IconCash size={14} />} label={t('Net Cash Sales')}>
                      +{formatMoney(s.totalCashSalesCents || 0)}
                    </InfoRow>
                    {(s.totalPayInCents || 0) > 0 && (
                      <InfoRow
                        icon={<IconArrowDownRight size={14} />}
                        label={t('Pay-Ins (Top-ups)')}
                      >
                        +{formatMoney(s.totalPayInCents || 0)}
                      </InfoRow>
                    )}
                    {(s.totalPayOutCents || 0) > 0 && (
                      <InfoRow
                        icon={<IconArrowUpRight size={14} />}
                        label={t('Pay-Outs (Expenses)')}
                      >
                        -{formatMoney(s.totalPayOutCents || 0)}
                      </InfoRow>
                    )}
                    {(s.totalCashRefundsCents || 0) > 0 && (
                      <InfoRow icon={<IconArrowUpRight size={14} />} label={t('Cash Refunds')}>
                        -{formatMoney(s.totalCashRefundsCents || 0)}
                      </InfoRow>
                    )}
                    {(s.totalCashDropsCents || 0) > 0 && (
                      <InfoRow
                        icon={<IconArrowUpRight size={14} />}
                        label={t('Cash Drops to Safe')}
                      >
                        -{formatMoney(s.totalCashDropsCents || 0)}
                      </InfoRow>
                    )}
                    {(s.totalOwnerWithdrawalsCents || 0) > 0 && (
                      <InfoRow icon={<IconArrowUpRight size={14} />} label={t('Owner Withdrawals')}>
                        -{formatMoney(s.totalOwnerWithdrawalsCents || 0)}
                      </InfoRow>
                    )}
                    <Divider my={4} />
                    <InfoRow icon={<IconWallet size={14} />} label={t('Expected Drawer Cash')}>
                      <Text size="xs" fw={700}>
                        {formatMoney(expectedCash)}
                      </Text>
                    </InfoRow>
                    {s.status === 'closed' && (
                      <>
                        <InfoRow icon={<IconCoins size={14} />} label={t('Counted Cash')}>
                          <Text size="xs" fw={700}>
                            {countedCash != null ? formatMoney(countedCash) : '-'}
                          </Text>
                        </InfoRow>
                        <InfoRow icon={<IconScale size={14} />} label={t('Cash Variance')}>
                          <Badge
                            variant={variance === 0 || variance == null ? 'light' : 'filled'}
                            color={
                              variance === 0 || variance == null
                                ? 'ok'
                                : variance < 0
                                  ? 'error'
                                  : 'warn'
                            }
                            size="sm"
                          >
                            {variance == null
                              ? '-'
                              : variance === 0
                                ? t('Balanced')
                                : `${variance > 0 ? '+' : ''}${formatMoney(variance)}`}
                          </Badge>
                        </InfoRow>
                      </>
                    )}
                  </Stack>
                </DrawerCard>
              </DrawerAfter>
            </DrawerRail>

            <DrawerMain>
              <AnimatedTabs
                tabs={tabs}
                value={activeTab}
                onChange={(tab) => setActiveTab(tab as ShiftTab)}
              >
                {(tab) => {
                  if (tab === 'invoices') {
                    return (
                      <Stack gap="md">
                        <DrawerCard
                          label={t('Shift Invoices')}
                          icon={<IconReceipt size={16} />}
                          action={
                            invoicesTotal !== undefined ? (
                              <Badge variant="light" color="brand" size="sm">
                                {invoicesTotal} {invoicesTotal === 1 ? t('Invoice') : t('Invoices')}
                              </Badge>
                            ) : undefined
                          }
                        >
                          {invoicesLoading && invoices.length === 0 ? (
                            <Text size="sm" c="dimmed" p="md">
                              {t('Loading invoices...')}
                            </Text>
                          ) : invoices.length === 0 ? (
                            <Stack gap="md" py="lg">
                              <Center>
                                <ThemeIcon size={52} radius="xl" variant="light" color="idle">
                                  <IconReceipt size={26} />
                                </ThemeIcon>
                              </Center>
                              <Text fw={700} size="sm" ta="center">
                                {t('No Invoices Recorded')}
                              </Text>
                              <Text size="xs" c="dimmed" maw={420} mx="auto" ta="center">
                                {t(
                                  'No sales transactions or invoices have been billed during this register shift.'
                                )}
                              </Text>
                            </Stack>
                          ) : (
                            <Stack gap="xs">
                              {invoices.map((inv) => {
                                const { color, label } = getInvoiceStatusMeta(inv);
                                return (
                                  <UnstyledButton
                                    key={inv.id || inv.invoiceNumber}
                                    data-testid="shift-invoice-row"
                                    data-invoice-number={inv.invoiceNumber}
                                    onClick={() => {
                                      setSelectedInvoice(inv);
                                      setInvoiceDrawerOpened(true);
                                    }}
                                    className="shift-invoice-row"
                                  >
                                    <Group
                                      justify="space-between"
                                      wrap="nowrap"
                                      align="center"
                                      gap="sm"
                                    >
                                      <Group
                                        wrap="nowrap"
                                        gap="sm"
                                        style={{ minWidth: 0, flex: 1 }}
                                      >
                                        <ThemeIcon
                                          size={36}
                                          radius="md"
                                          variant="light"
                                          color={color}
                                          style={{ flexShrink: 0 }}
                                        >
                                          <IconReceipt size={18} />
                                        </ThemeIcon>
                                        <Box style={{ minWidth: 0, flex: 1 }}>
                                          <Group gap="xs" wrap="nowrap" align="center">
                                            <Text
                                              size="sm"
                                              fw={700}
                                              ff="monospace"
                                              style={{ whiteSpace: 'nowrap' }}
                                            >
                                              {inv.invoiceNumber}
                                            </Text>
                                            <Badge size="xs" color={color} variant="light">
                                              {label}
                                            </Badge>
                                            {inv.paymentMethod && (
                                              <Badge
                                                size="xs"
                                                variant="outline"
                                                color="idle"
                                                tt="uppercase"
                                              >
                                                {inv.paymentMethod}
                                              </Badge>
                                            )}
                                          </Group>
                                          <Group gap={6} wrap="nowrap" align="center" mt={3}>
                                            <Text size="xs" c="dimmed" truncate maw={160}>
                                              {inv.customerName || t('Walk-in Customer')}
                                            </Text>
                                            {inv.cashierName && (
                                              <>
                                                <Text size="xs" c="dimmed">
                                                  ·
                                                </Text>
                                                <Text size="xs" c="dimmed" truncate maw={120}>
                                                  {inv.cashierName}
                                                </Text>
                                              </>
                                            )}
                                            <Text size="xs" c="dimmed">
                                              ·
                                            </Text>
                                            <Text
                                              size="xs"
                                              c="dimmed"
                                              style={{
                                                fontVariantNumeric: 'tabular-nums',
                                                whiteSpace: 'nowrap',
                                              }}
                                            >
                                              {formatDateTime(inv.createdAt)}
                                            </Text>
                                          </Group>
                                        </Box>
                                      </Group>

                                      <Group
                                        wrap="nowrap"
                                        gap="xs"
                                        align="center"
                                        style={{ flexShrink: 0 }}
                                      >
                                        <Text
                                          size="sm"
                                          fw={700}
                                          style={{ fontVariantNumeric: 'tabular-nums' }}
                                        >
                                          {formatMoney(inv.totalCents)}
                                        </Text>
                                        <IconChevronRight
                                          size={16}
                                          style={{ color: 'var(--text-secondary)' }}
                                        />
                                      </Group>
                                    </Group>
                                  </UnstyledButton>
                                );
                              })}

                              {invoicesTotalPages > 1 && (
                                <Group justify="space-between" align="center" pt="xs">
                                  <Text size="xs" c="dimmed">
                                    {t('Showing')} {(invoicesPage - 1) * 15 + 1} -{' '}
                                    {Math.min(invoicesPage * 15, invoicesTotal ?? 0)} {t('of')}{' '}
                                    {invoicesTotal}
                                  </Text>
                                  <Pagination
                                    total={invoicesTotalPages}
                                    value={invoicesPage}
                                    onChange={setInvoicesPage}
                                    size="sm"
                                  />
                                </Group>
                              )}
                            </Stack>
                          )}
                        </DrawerCard>
                      </Stack>
                    );
                  }

                  if (tab === 'movements') {
                    return (
                      <Stack gap="md">
                        {movements.length > 0 && (
                          <SimpleGrid cols={3} spacing="sm">
                            <Paper p="xs" withBorder>
                              <Text size="xs" c="dimmed">
                                {t('Total Inflows')}
                              </Text>
                              <Text size="sm" fw={700} c="ok">
                                +{formatMoney(totalMovementsInCents)}
                              </Text>
                            </Paper>
                            <Paper p="xs" withBorder>
                              <Text size="xs" c="dimmed">
                                {t('Total Outflows')}
                              </Text>
                              <Text size="sm" fw={700} c="warn">
                                -{formatMoney(totalMovementsOutCents)}
                              </Text>
                            </Paper>
                            <Paper p="xs" withBorder>
                              <Text size="xs" c="dimmed">
                                {t('Total Movements')}
                              </Text>
                              <Text size="sm" fw={700}>
                                {movements.length}
                              </Text>
                            </Paper>
                          </SimpleGrid>
                        )}

                        {zReport !== undefined && zReport.advances.length > 0 && (
                          <DrawerCard label={t('Advances taken')} icon={<IconCash size={16} />}>
                            <Stack gap={6}>
                              {zReport.advances.map((a) => (
                                <Group key={a.method} justify="space-between" wrap="nowrap">
                                  <Text size="sm">
                                    {methodLabel(a.method)} {`× ${a.count}`}
                                  </Text>
                                  <Text
                                    size="sm"
                                    fw={600}
                                    style={{ fontVariantNumeric: 'tabular-nums' }}
                                  >
                                    {formatMoney(a.receivedCents)}
                                    {a.refundedCents > 0
                                      ? ` · ${t('paid back')} ${formatMoney(a.refundedCents)}`
                                      : ''}
                                  </Text>
                                </Group>
                              ))}
                            </Stack>
                          </DrawerCard>
                        )}

                        {zReport !== undefined && zReport.movementSummary.length > 0 && (
                          <DrawerCard
                            label={t('By kind and category')}
                            icon={<IconCash size={16} />}
                          >
                            <Stack gap={6}>
                              {zReport.movementSummary.map((g) => {
                                const look = getDirectionLook(g.direction);
                                return (
                                  <Group
                                    key={`${g.movementType}-${g.categoryName}`}
                                    justify="space-between"
                                    wrap="nowrap"
                                    gap="sm"
                                  >
                                    <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
                                      <ThemeIcon size="sm" variant="light" color={look.color}>
                                        {look.icon}
                                      </ThemeIcon>
                                      <Text size="sm" truncate>
                                        {`${getTypeLabel(g.movementType)} · ${g.categoryName}`}
                                      </Text>
                                      <Text size="xs" c="dimmed">
                                        {`× ${g.count}`}
                                      </Text>
                                    </Group>
                                    <Text
                                      size="sm"
                                      fw={600}
                                      style={{
                                        fontVariantNumeric: 'tabular-nums',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {formatMoney(g.totalCents)}
                                    </Text>
                                  </Group>
                                );
                              })}
                            </Stack>
                          </DrawerCard>
                        )}

                        <DrawerCard
                          label={t('Cash Movements Log')}
                          icon={<IconCoins size={16} />}
                          action={
                            <Badge variant="light" color="brand" size="sm">
                              {movements.length} {t('Movements')}
                            </Badge>
                          }
                        >
                          {movementsLoading ? (
                            <Text size="sm" c="dimmed" p="md">
                              {t('Loading movements...')}
                            </Text>
                          ) : movements.length === 0 ? (
                            <Stack gap="md" py="lg">
                              <Center>
                                <ThemeIcon size={52} radius="xl" variant="light" color="idle">
                                  <IconCoins size={26} />
                                </ThemeIcon>
                              </Center>
                              <Text fw={700} size="sm" ta="center">
                                {t('No Cash Movements Recorded')}
                              </Text>
                              <Text size="xs" c="dimmed" maw={420} mx="auto" ta="center">
                                {t(
                                  'No petty cash expenses, supplier payouts, cash drops to safe, or owner drawings were recorded during this shift.'
                                )}
                              </Text>
                              <SimpleGrid cols={3} spacing="xs" mt="xs">
                                <Paper p="xs" withBorder ta="center">
                                  <Text size="xs" c="dimmed">
                                    {t('Pay-Ins')}
                                  </Text>
                                  <Text size="sm" fw={700} c="ok">
                                    +{formatMoney(s.totalPayInCents || 0)}
                                  </Text>
                                </Paper>
                                <Paper p="xs" withBorder ta="center">
                                  <Text size="xs" c="dimmed">
                                    {t('Pay-Outs')}
                                  </Text>
                                  <Text size="sm" fw={700} c="warn">
                                    -{formatMoney(s.totalPayOutCents || 0)}
                                  </Text>
                                </Paper>
                                <Paper p="xs" withBorder ta="center">
                                  <Text size="xs" c="dimmed">
                                    {t('Cash Drops')}
                                  </Text>
                                  <Text size="sm" fw={700} c="brand">
                                    -{formatMoney(s.totalCashDropsCents || 0)}
                                  </Text>
                                </Paper>
                              </SimpleGrid>
                            </Stack>
                          ) : (
                            <Stack gap="sm">
                              <Group gap="sm" grow={isMobile} align="flex-end">
                                <Select
                                  label={t('Kind')}
                                  value={kindFilter}
                                  onChange={(value) =>
                                    setKindFilter((value ?? 'all') as KindFilter)
                                  }
                                  allowDeselect={false}
                                  data={[
                                    { value: 'all', label: t('All kinds') },
                                    ...movementKinds.map((kind) => ({
                                      value: kind,
                                      label: getTypeLabel(kind),
                                    })),
                                  ]}
                                  comboboxProps={{ withinPortal: true }}
                                  style={{ minWidth: isMobile ? 0 : rem(200) }}
                                />
                                <TextInput
                                  label={t('Search')}
                                  placeholder={t('Voucher, category, name or note')}
                                  leftSection={<IconSearch size={16} />}
                                  value={movementSearch}
                                  onChange={(e) => setMovementSearch(e.currentTarget.value)}
                                  autoComplete="off"
                                  style={{ flex: 1, minWidth: isMobile ? 0 : rem(220) }}
                                />
                              </Group>
                              {visibleMovements.length === 0 && (
                                <Text size="sm" c="dimmed">
                                  {t(
                                    'No movement matches. Change the kind or the words you typed.'
                                  )}
                                </Text>
                              )}
                              <Table.ScrollContainer minWidth={620}>
                                <Table striped highlightOnHover verticalSpacing="xs">
                                  <Table.Thead>
                                    <Table.Tr>
                                      <Table.Th>{t('Type')}</Table.Th>
                                      <Table.Th>{t('Amount')}</Table.Th>
                                      <Table.Th>{t('By')}</Table.Th>
                                      <Table.Th>{t('For')}</Table.Th>
                                      <Table.Th>{t('Recorded At')}</Table.Th>
                                      <Table.Th />
                                      {canReverse && <Table.Th />}
                                    </Table.Tr>
                                  </Table.Thead>
                                  <Table.Tbody>
                                    {visibleMovements.map((m) => {
                                      const look = getDirectionLook(m.direction);
                                      return (
                                        <Table.Tr key={m.id || m.key}>
                                          <Table.Td>
                                            <Group gap={6} wrap="nowrap">
                                              <ThemeIcon
                                                size="sm"
                                                variant="light"
                                                color={look.color}
                                              >
                                                {look.icon}
                                              </ThemeIcon>
                                              <Text size="xs" fw={600}>
                                                {getTypeLabel(m.movementType)}
                                              </Text>
                                            </Group>
                                            {m.reversesKey && (
                                              <Text size="xs" c="dimmed">
                                                {t('Reversal')}
                                              </Text>
                                            )}
                                            {m.reversedByKey && (
                                              <Text size="xs" c="error">
                                                {t('Reversed')}
                                              </Text>
                                            )}
                                          </Table.Td>
                                          <Table.Td style={{ fontVariantNumeric: 'tabular-nums' }}>
                                            <Text
                                              fw={700}
                                              size="xs"
                                              td={m.reversedByKey ? 'line-through' : undefined}
                                              c={m.reversedByKey ? 'dimmed' : undefined}
                                            >
                                              {formatMoney(m.amountCents)}
                                            </Text>
                                          </Table.Td>
                                          <Table.Td>
                                            <Text size="xs">
                                              {m.recordedByNameSnapshot || m.recordedByUserId}
                                            </Text>
                                          </Table.Td>
                                          <Table.Td>
                                            <Text size="xs" c="dimmed">
                                              {[
                                                m.customLabel
                                                  ? `${m.categoryName}: ${m.customLabel}`
                                                  : m.categoryName,
                                                m.payeeName,
                                                m.note,
                                                m.approvalReason,
                                              ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                            </Text>
                                          </Table.Td>
                                          <Table.Td>
                                            <Text size="xs" c="dimmed">
                                              {formatDateTime(m.createdAt)}
                                            </Text>
                                          </Table.Td>
                                          <Table.Td>
                                            {m.movementType !== 'no_sale' && (
                                              <Group gap={6} wrap="nowrap">
                                                <ActionIcon
                                                  variant="light"
                                                  size={isMobile ? 44 : 32}
                                                  aria-label={`${t('Print voucher')} ${m.movementNumber}`}
                                                  onClick={() => printCashMovementVoucher(m)}
                                                  data-log-id="shifts.print-voucher"
                                                >
                                                  <IconPrinter size={16} />
                                                </ActionIcon>
                                                <ReceiptsAction
                                                  ownerKind="cash_movement"
                                                  ownerKey={m.key}
                                                  number={m.movementNumber}
                                                />
                                              </Group>
                                            )}
                                          </Table.Td>
                                          {canReverse && (
                                            <Table.Td>
                                              {!m.reversesKey &&
                                                !m.reversedByKey &&
                                                m.movementType !== 'no_sale' &&
                                                (session.status === 'open' ||
                                                  session.status === 'reopened') && (
                                                  <ActionIcon
                                                    variant="light"
                                                    color="error"
                                                    size={isMobile ? 44 : 32}
                                                    aria-label={`${t('Reverse entry')} ${m.movementNumber}`}
                                                    onClick={() => setReversing(m)}
                                                    data-log-id="shifts.reverse-movement"
                                                  >
                                                    <IconArrowBackUp size={16} />
                                                  </ActionIcon>
                                                )}
                                            </Table.Td>
                                          )}
                                        </Table.Tr>
                                      );
                                    })}
                                  </Table.Tbody>
                                </Table>
                              </Table.ScrollContainer>
                            </Stack>
                          )}
                        </DrawerCard>
                        <ReverseMovementModal
                          movement={reversing}
                          onClose={() => setReversing(null)}
                        />
                      </Stack>
                    );
                  }

                  if (tab === 'audit') {
                    return (
                      <Stack gap="md">
                        <DrawerCard
                          label={t('Shift Audit & Notes')}
                          icon={<IconHistory size={16} />}
                        >
                          <Stack gap="sm">
                            {s.openingNote ? (
                              <Paper p="sm" withBorder>
                                <Group gap="xs" mb={4}>
                                  <ThemeIcon size="sm" variant="light" color="ok">
                                    <IconClockPlay size={12} />
                                  </ThemeIcon>
                                  <Text size="xs" fw={700}>
                                    {t('Opening Note')}
                                  </Text>
                                </Group>
                                <Text size="xs" c="dimmed">
                                  {s.openingNote}
                                </Text>
                              </Paper>
                            ) : null}

                            {s.closingNote ? (
                              <Paper p="sm" withBorder>
                                <Group gap="xs" mb={4}>
                                  <ThemeIcon size="sm" variant="light" color="idle">
                                    <IconClock size={12} />
                                  </ThemeIcon>
                                  <Text size="xs" fw={700}>
                                    {t('Closing Note')}
                                  </Text>
                                </Group>
                                <Text size="xs" c="dimmed">
                                  {s.closingNote}
                                </Text>
                              </Paper>
                            ) : null}

                            {s.varianceReason ? (
                              <Paper
                                p="sm"
                                withBorder
                                style={{ borderColor: 'var(--mantine-color-error-text)' }}
                              >
                                <Group gap="xs" mb={4}>
                                  <ThemeIcon size="sm" variant="light" color="warn">
                                    <IconAlertCircle size={12} />
                                  </ThemeIcon>
                                  <Text size="xs" fw={700} c="warn">
                                    {t('Cash Discrepancy Explanation')}
                                  </Text>
                                </Group>
                                <Text size="xs" c="warn">
                                  {s.varianceReason}
                                </Text>
                              </Paper>
                            ) : null}

                            {s.reopenedAt ? (
                              <Paper
                                p="sm"
                                withBorder
                                style={{ borderColor: colorVar(ACCENT.reopened, 'filled') }}
                              >
                                <Group gap="xs" mb={4}>
                                  <ThemeIcon size="sm" variant="light" color={ACCENT.reopened}>
                                    <IconRefresh size={12} />
                                  </ThemeIcon>
                                  <Text size="xs" fw={700} c={ACCENT.reopened}>
                                    {t('Shift Reopened Event')}
                                  </Text>
                                </Group>
                                <Text size="xs" c="dimmed">
                                  {`${t('Reopened by')} ${s.reopenedByName || s.reopenedById || 'Manager'} ${t('at')} ${formatDateTime(s.reopenedAt)}`}
                                </Text>
                                {s.reopenedReason ? (
                                  <Text size="xs" fw={500} mt={4}>
                                    {t('Reason')}: {s.reopenedReason}
                                  </Text>
                                ) : null}
                              </Paper>
                            ) : null}

                            {!s.openingNote &&
                              !s.closingNote &&
                              !s.varianceReason &&
                              !s.reopenedAt && (
                                <Paper p="md" withBorder style={{ textAlign: 'center' }}>
                                  <Text size="xs" c="dimmed">
                                    {t(
                                      'No operational notes or variance audit logs were recorded for this shift.'
                                    )}
                                  </Text>
                                </Paper>
                              )}
                          </Stack>
                        </DrawerCard>

                        <DrawerCard
                          label={t('Shift Integrity Checklist')}
                          icon={<IconActivity size={16} />}
                        >
                          <Stack gap="xs">
                            <InfoRow icon={<IconActivity size={14} />} label={t('Shift Version')}>
                              <Text size="xs" fw={600} ff="monospace">
                                v{s.version}
                              </Text>
                            </InfoRow>
                            <InfoRow icon={<IconActivity size={14} />} label={t('Late Movements')}>
                              <Badge
                                size="xs"
                                variant="light"
                                color={s.hasLateMovements ? 'error' : 'ok'}
                              >
                                {s.hasLateMovements
                                  ? t('Late movements detected')
                                  : t('None (Clean)')}
                              </Badge>
                            </InfoRow>
                            <InfoRow icon={<IconCalendar size={14} />} label={t('Record Created')}>
                              {formatDateTime(s.createdAt)}
                            </InfoRow>
                            <InfoRow icon={<IconClock size={14} />} label={t('Last Updated')}>
                              {formatDateTime(s.updatedAt)}
                            </InfoRow>
                          </Stack>
                        </DrawerCard>
                      </Stack>
                    );
                  }

                  // Default: 'overview' (Sales & Tenders)
                  return (
                    <Stack gap="md">
                      <DrawerCard
                        label={t('Sales by Payment Tender')}
                        icon={<IconWallet size={16} />}
                      >
                        <Stack gap="sm">
                          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                            <Paper p="sm" withBorder>
                              <Stack gap="xs">
                                <Group gap="xs" wrap="nowrap">
                                  <ThemeIcon color="ok" variant="light" size="sm">
                                    <IconCash size={14} />
                                  </ThemeIcon>
                                  <Text size="xs" fw={600} c="dimmed">
                                    {t('Cash Sales')}
                                  </Text>
                                </Group>
                                <Text
                                  size="md"
                                  fw={800}
                                  style={{ fontVariantNumeric: 'tabular-nums' }}
                                >
                                  {formatMoney(s.totalCashSalesCents || 0)}
                                </Text>
                              </Stack>
                            </Paper>

                            <Paper p="sm" withBorder>
                              <Stack gap="xs">
                                <Group gap="xs" wrap="nowrap">
                                  <ThemeIcon color="brand" variant="light" size="sm">
                                    <IconCreditCard size={14} />
                                  </ThemeIcon>
                                  <Text size="xs" fw={600} c="dimmed">
                                    {t('Card Sales')}
                                  </Text>
                                </Group>
                                <Text
                                  size="md"
                                  fw={800}
                                  style={{ fontVariantNumeric: 'tabular-nums' }}
                                >
                                  {formatMoney(s.totalCardSalesCents || 0)}
                                </Text>
                              </Stack>
                            </Paper>

                            <Paper p="sm" withBorder>
                              <Stack gap="xs">
                                <Group gap="xs" wrap="nowrap">
                                  <ThemeIcon color={ACCENT.reopened} variant="light" size="sm">
                                    <IconBuildingBank size={14} />
                                  </ThemeIcon>
                                  <Text size="xs" fw={600} c="dimmed">
                                    {t('Online / Bank Transfer')}
                                  </Text>
                                </Group>
                                <Text
                                  size="md"
                                  fw={800}
                                  style={{ fontVariantNumeric: 'tabular-nums' }}
                                >
                                  {formatMoney(s.totalOnlineSalesCents || 0)}
                                </Text>
                              </Stack>
                            </Paper>

                            <Paper p="sm" withBorder>
                              <Stack gap="xs">
                                <Group gap="xs" wrap="nowrap">
                                  <ThemeIcon color="warn" variant="light" size="sm">
                                    <IconScale size={14} />
                                  </ThemeIcon>
                                  <Text size="xs" fw={600} c="dimmed">
                                    {t('Credit / On Account')}
                                  </Text>
                                </Group>
                                <Text
                                  size="md"
                                  fw={800}
                                  style={{ fontVariantNumeric: 'tabular-nums' }}
                                >
                                  {formatMoney(s.totalCreditSalesCents || 0)}
                                </Text>
                              </Stack>
                            </Paper>
                          </SimpleGrid>

                          {s.creditRepaymentsCents > 0 && (
                            <Group justify="space-between" align="center" px="sm">
                              <Text size="xs" c="dimmed">
                                {t('Less: credit bill repayments')}
                              </Text>
                              <Text size="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                −{formatMoney(s.creditRepaymentsCents)}
                              </Text>
                            </Group>
                          )}

                          <Paper p="sm" withBorder style={{ backgroundColor: 'var(--bg-card)' }}>
                            <Group justify="space-between" align="center">
                              <Text size="xs" fw={600} c="dimmed">
                                {t('Total Gross Sales (All Tenders)')}
                              </Text>
                              <Text
                                size="md"
                                fw={800}
                                c="brand"
                                style={{ fontVariantNumeric: 'tabular-nums' }}
                              >
                                {formatMoney(totalSales)}
                              </Text>
                            </Group>
                          </Paper>
                        </Stack>
                      </DrawerCard>

                      <DrawerCard
                        label={t('Drawer Cash Flow Dynamics')}
                        icon={<IconCoins size={16} />}
                      >
                        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
                          <Paper p="sm" withBorder>
                            <Stack gap={4}>
                              <Text size="xs" fw={600} c="dimmed">
                                {t('Total Inflows')}
                              </Text>
                              <Text
                                size="md"
                                fw={800}
                                c="ok"
                                style={{ fontVariantNumeric: 'tabular-nums' }}
                              >
                                +{formatMoney(totalDrawerInflows)}
                              </Text>
                              <Text size="xs" c="dimmed">
                                {t('Float + Cash Sales + Pay-ins')}
                              </Text>
                            </Stack>
                          </Paper>

                          <Paper p="sm" withBorder>
                            <Stack gap={4}>
                              <Text size="xs" fw={600} c="dimmed">
                                {t('Total Outflows')}
                              </Text>
                              <Text
                                size="md"
                                fw={800}
                                c="warn"
                                style={{ fontVariantNumeric: 'tabular-nums' }}
                              >
                                -{formatMoney(totalDrawerOutflows)}
                              </Text>
                              <Text size="xs" c="dimmed">
                                {t('Expenses + Refunds + Drops')}
                              </Text>
                            </Stack>
                          </Paper>

                          <Paper p="sm" withBorder>
                            <Stack gap={4}>
                              <Text size="xs" fw={600} c="dimmed">
                                {t('Net Drawer Balance')}
                              </Text>
                              <Text
                                size="md"
                                fw={800}
                                style={{ fontVariantNumeric: 'tabular-nums' }}
                              >
                                {formatMoney(expectedCash)}
                              </Text>
                              <Text size="xs" c="dimmed">
                                {t('Inflows minus Outflows')}
                              </Text>
                            </Stack>
                          </Paper>
                        </SimpleGrid>
                      </DrawerCard>

                      {hasDenominations ? (
                        <DrawerCard
                          label={t('Denomination Count Breakdown')}
                          icon={<IconCoins size={16} />}
                        >
                          <Table striped highlightOnHover verticalSpacing="xs">
                            <Table.Thead>
                              <Table.Tr>
                                <Table.Th>{t('Denomination')}</Table.Th>
                                <Table.Th ta="right">{t('Quantity')}</Table.Th>
                                <Table.Th ta="right">{t('Subtotal')}</Table.Th>
                              </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                              <DenominationRows counts={denomsObj} />
                            </Table.Tbody>
                          </Table>
                        </DrawerCard>
                      ) : (
                        <DrawerCard
                          label={t('Denomination Count Breakdown')}
                          icon={<IconCoins size={16} />}
                        >
                          <Paper
                            p="sm"
                            withBorder
                            style={{ textAlign: 'center', backgroundColor: 'var(--bg-card)' }}
                          >
                            <Text size="xs" c="dimmed">
                              {s.status === 'closed'
                                ? `${t('This shift was closed with a lump-sum counted cash total of')} ${formatMoney(s.countedCashCents ?? expectedCash)} ${t('without an itemized denomination breakdown.')}`
                                : t(
                                    'Itemized denomination breakdown will be available once counted cash is entered.'
                                  )}
                            </Text>
                          </Paper>
                        </DrawerCard>
                      )}
                    </Stack>
                  );
                }}
              </AnimatedTabs>
            </DrawerMain>
          </DrawerGrid>
        )}
      </RichDrawer>

      <ZReportModal
        opened={zReportModalOpened}
        onClose={() => setZReportModalOpened(false)}
        sessionKey={session.key}
      />

      <ReopenSessionModal
        opened={reopenModalOpened}
        onClose={() => setReopenModalOpened(false)}
        session={session}
        onSuccess={() => {
          onRefresh?.();
        }}
      />

      <ConvertVarianceModal
        opened={convertModalOpened}
        onClose={() => setConvertModalOpened(false)}
        session={session}
        onSuccess={() => {
          onRefresh?.();
        }}
      />

      <InvoiceDetailDrawer
        opened={invoiceDrawerOpened}
        onClose={() => setInvoiceDrawerOpened(false)}
        back={closesTo(session.sessionNumber, () => setInvoiceDrawerOpened(false))}
        invoice={selectedInvoice}
        zIndex={300}
        onRefresh={() => {
          void refetchInvoices();
          onRefresh?.();
        }}
      />
    </>
  );
};
