import { t } from '@/shared/i18n/t';
import { NO_TRAIL, readTrail, usePanelBack, type PanelTrail } from '@/shared/panelTrail';
import { useState, useMemo, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Paper, Stack, Group, Text, Select, Badge, Button, rem } from '@mantine/core';
import {
  IconSearch,
  IconReceipt,
  IconCash,
  IconAlertCircle,
  IconChartPie,
  IconRefresh,
} from '@tabler/icons-react';
import { PageHeader } from '@/shared/components/PageHeader';
import { useInvoicePage } from '@/features/billing/hooks/useInvoices';
import { useBillingStats } from '@/features/billing/hooks/useBillingStats';
import { fetchInvoiceById, type FetchInvoicesParams } from '@/features/billing/api/invoicesApi';
import type { Invoice } from '@/features/billing/types';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatMoney } from '@/shared/lib/money';
import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { SearchHistoryInput } from '@/shared/components/SearchHistoryInput';
import { getErrorMessage } from '@/shared/lib/error';
import { notify } from '@/shared/notify';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { DataTable, type Column } from '@/shared/components/DataTable';
import { MetricCardRow } from '@/shared/components/MetricCard';
import { InvoiceDetailDrawer } from './InvoiceDetailDrawer';
import { getInvoiceStatusMeta, getOverdueMeta } from '../lib/invoiceStatus';
import { ACCENT } from '@/styles/colors';
import { formatPhone } from '@/shared/lib/phone';

const NO_INVOICES: Invoice[] = [];
const SEARCH_DEBOUNCE_MS = 300;
const DEFAULT_PAGE_SIZE = 20;

const invoiceQuery = (key: string) => ({
  queryKey: queryKeys.billing.invoiceDetail(key),
  queryFn: () => fetchInvoiceById(key),
});

const STATUS_FILTER_OPTIONS = [
  { label: 'All Status', value: 'all' },
  { label: 'Awaiting Payment', value: 'pending' },
  { label: 'Partly Paid', value: 'partially_paid' },
  { label: 'Paid', value: 'paid' },
  { label: 'Overdue', value: 'overdue' },
  { label: 'Voided', value: 'voided' },
  { label: 'Closed', value: 'closed' },
];

export const InvoicesList = () => {
  const queryClient = useQueryClient();
  const { data: stats, isLoading: statsLoading, staleAsOf } = useBillingStats();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [settledSearch] = useDebouncedValue(searchQuery.trim(), SEARCH_DEBOUNCE_MS);

  // Newest first, one page at a time: the server searches and filters the whole history.
  const { data, isLoading, isFetching, isError } = useInvoicePage({
    search: settledSearch || undefined,
    status: statusFilter === 'all' ? undefined : (statusFilter as FetchInvoicesParams['status']),
    paymentMethod: paymentFilter === 'all' ? undefined : paymentFilter,
    datePreset: datePreset === 'all' ? undefined : 'today',
    page,
    limit: pageSize,
  });

  // Selected invoice drawer
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [drawerOpened, setDrawerOpened] = useState(false);
  const [openPaymentOnMount, setOpenPaymentOnMount] = useState(false);
  const [refundClaimOnMount, setRefundClaimOnMount] = useState<string | undefined>(undefined);

  // Deep links: /invoices?invoiceKey=<key>&action=recordPayment from the dashboard reminders, and
  // /invoices?invoiceKey=<key>&refundClaim=<claim key> from a warranty claim decided as a refund.
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  // How the person got to this invoice from another panel.
  const [trail, setTrail] = useState<PanelTrail>(NO_TRAIL);
  const back = usePanelBack(trail);
  useEffect(() => {
    const key = searchParams.get('invoiceKey');
    if (!key) return;
    let isCancelled = false;
    const clearParams = () =>
      setSearchParams(
        (params) => {
          params.delete('invoiceKey');
          params.delete('action');
          params.delete('refundClaim');
          return params;
        },
        { replace: true }
      );
    queryClient
      .fetchQuery(invoiceQuery(key))
      .then((invoice) => {
        if (isCancelled) return;
        setSelectedInvoice(invoice);
        setTrail(readTrail(location.state));
        setOpenPaymentOnMount(searchParams.get('action') === 'recordPayment');
        const refundClaim = searchParams.get('refundClaim');
        setRefundClaimOnMount(refundClaim === null ? undefined : refundClaim);
        setDrawerOpened(true);
        clearParams();
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        notify.error({ title: t('Could not open the invoice'), message: getErrorMessage(error) });
        clearParams();
      });
    return () => {
      isCancelled = true;
    };
  }, [queryClient, searchParams, setSearchParams, location.state]);

  // The open invoice follows its own record, since it may not be on the page shown.
  const { data: freshInvoice } = useQuery({
    ...invoiceQuery(selectedInvoice?.id ?? ''),
    enabled: drawerOpened && selectedInvoice !== null,
  });
  const liveSelectedInvoice = freshInvoice ?? selectedInvoice;

  const handleRowClick = (inv: Invoice) => {
    setSelectedInvoice(inv);
    setTrail(NO_TRAIL);
    setDrawerOpened(true);
  };

  const columns: Column<Invoice>[] = useMemo(
    () => [
      {
        key: 'invoiceNumber',
        header: 'Invoice #',
        align: 'left',
        render: (inv) => (
          <Text size="xs" fw={700} style={{ fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
            {inv.invoiceNumber}
          </Text>
        ),
      },
      {
        key: 'createdAt',
        header: 'Date & Time',
        align: 'left',
        render: (inv) => (
          <Text size="xs">
            {new Date(inv.createdAt).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}{' '}
            {new Date(inv.createdAt).toLocaleTimeString('en-GB', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        ),
      },
      {
        key: 'customer',
        header: 'Customer',
        align: 'left',
        render: (inv) => (
          <div>
            <Text size="xs" fw={600}>
              {inv.customerName || 'Walk-in Customer'}
            </Text>
            {inv.customerPhone && (
              <Text size="3xs" c="dimmed">
                {formatPhone(inv.customerPhone)}
              </Text>
            )}
          </div>
        ),
      },
      {
        key: 'items',
        header: 'Items',
        align: 'center',
        render: (inv) => (
          <Badge size="xs" variant="light" color="idle">
            {inv.items.length} {t('items')}
          </Badge>
        ),
      },
      {
        key: 'paymentMethod',
        header: 'Payment Method',
        align: 'left',
        render: (inv) => (
          <Text size="xs" tt="uppercase" fw={600}>
            {inv.totalCents === 0 ? t('Free') : inv.paymentMethod}
          </Text>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        align: 'center',
        render: (inv) => {
          const { color, label } = getInvoiceStatusMeta(inv);
          const overdue = getOverdueMeta(inv);
          return (
            <Group gap={4} justify="center" wrap="nowrap">
              <Badge size="xs" color={color}>
                {label}
              </Badge>
              {overdue && (
                <Badge size="xs" color={overdue.color}>
                  {overdue.label}
                </Badge>
              )}
            </Group>
          );
        },
      },
      {
        key: 'totalCents',
        header: 'Total',
        align: 'left',
        render: (inv) => (
          <Text
            size="xs"
            fw={700}
            style={{
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {formatBillAmount(inv.totalCents)}
          </Text>
        ),
      },
    ],
    []
  );

  return (
    <>
      <Stack gap="lg">
        {/* Page Header */}
        <PageHeader
          title={t('Invoices')}
          description={t('Manage past transactions, inspect invoice details, and issue duplicates')}
          action={
            <Button
              size="xs"
              variant="light"
              leftSection={<IconRefresh size={14} />}
              loading={isFetching}
              onClick={() =>
                void queryClient.invalidateQueries({ queryKey: queryKeys.billing.all })
              }
            >
              {t('Refresh List')}
            </Button>
          }
        />

        {/* KPI Strip */}
        <MetricCardRow
          staleAsOf={staleAsOf}
          cards={[
            {
              key: 'sales',
              label: "TODAY'S SALES",
              value: formatMoney(stats?.todaySalesCents ?? 0),
              color: 'brand',
              icon: <IconCash size={20} />,
              loading: statsLoading,
              skeletonWidth: 90,
            },
            {
              key: 'count',
              label: "TODAY'S INVOICES",
              value: stats?.todayInvoiceCount ?? 0,
              color: 'ok',
              icon: <IconReceipt size={20} />,
              loading: statsLoading,
              skeletonWidth: 50,
            },
            {
              key: 'credit',
              label: 'OUTSTANDING CREDIT',
              value: formatMoney(stats?.outstandingCreditCents ?? 0),
              color: 'warn',
              icon: <IconAlertCircle size={20} />,
              loading: statsLoading,
              skeletonWidth: 110,
            },
            {
              key: 'avg',
              label: 'AVG BASKET VALUE',
              value: formatMoney(stats?.avgBasketCents ?? 0),
              color: ACCENT.everything,
              icon: <IconChartPie size={20} />,
              loading: statsLoading,
              skeletonWidth: 90,
            },
          ]}
        />

        {/* Filter Controls Bar */}
        <Paper p="sm" withBorder style={{ backgroundColor: 'var(--bg-card)' }}>
          <Group justify="space-between" wrap="wrap">
            <SearchHistoryInput
              namespace="invoices"
              placeholder={t('Search invoice #, customer name, phone, ticket #')}
              leftSection={<IconSearch size={16} />}
              value={searchQuery}
              onValueChange={(value) => {
                setSearchQuery(value);
                setPage(1);
              }}
              wrapperStyle={{ flex: 1, minWidth: rem(260) }}
              size="sm"
            />

            <Group gap="xs" wrap="wrap">
              <Select
                size="xs"
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v || 'all');
                  setPage(1);
                }}
                data={STATUS_FILTER_OPTIONS}
                style={{ width: rem(170) }}
              />

              <Select
                size="xs"
                value={paymentFilter}
                onChange={(v) => {
                  setPaymentFilter(v || 'all');
                  setPage(1);
                }}
                data={[
                  { label: 'All Payments', value: 'all' },
                  { label: 'Cash', value: 'cash' },
                  { label: 'Card', value: 'card' },
                  { label: 'Online', value: 'online' },
                  { label: 'Split', value: 'split' },
                ]}
                style={{ width: rem(130) }}
              />

              <SegmentedToggle
                size="xs"
                value={datePreset}
                onChange={(v) => {
                  setDatePreset(v);
                  setPage(1);
                }}
                data={[
                  { label: 'All Time', value: 'all' },
                  { label: 'Today', value: 'today' },
                ]}
              />
            </Group>
          </Group>
          {searchQuery.trim() !== '' && isFetching && (
            <Text size="xs" c="dimmed" mt="xs">
              {t('Searching…')}
            </Text>
          )}
        </Paper>

        {/* Data Table */}
        <DataTable<Invoice>
          data={data?.invoices ?? NO_INVOICES}
          columns={columns}
          keyExtractor={(inv) => inv.id}
          loading={isLoading}
          emptyText={
            isError ? t('Could not load invoices.') : t('No invoices found matching your filters.')
          }
          selectable={false}
          onRowClick={handleRowClick}
          clientSorting={false}
          clientPagination={false}
          page={page}
          pageSize={pageSize}
          total={data?.total}
          totalPages={data?.totalPages}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </Stack>

      {/* Drawer */}
      <InvoiceDetailDrawer
        opened={drawerOpened}
        onClose={() => {
          setDrawerOpened(false);
          setTrail(NO_TRAIL);
          setOpenPaymentOnMount(false);
          setRefundClaimOnMount(undefined);
        }}
        back={back}
        invoice={liveSelectedInvoice}
        openPaymentModalOnMount={openPaymentOnMount}
        refundClaimOnMount={refundClaimOnMount}
      />
    </>
  );
};
