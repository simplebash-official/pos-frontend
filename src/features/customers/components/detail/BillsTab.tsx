import { useState } from 'react';
import { Button, Group, Stack, Text } from '@mantine/core';
import { IconCash, IconFileInvoice, IconPackage } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import { ListRow, StatusDot } from '@/shared/components/drawer';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import type { SearchTerm } from '@/shared/lib/search';
import { colorVar } from '@/styles/colors';
import { useLedgerBills, useLedgerItems } from '../../hooks/useCustomerLedger';
import { billDate, billStatus } from '../../lib/ledgerView';
import type { LedgerBill, LedgerBillView } from '../../types';
import { HistorySwitch } from './HistorySwitch';
import { PagedRows } from './PagedRows';
import { FoundIn } from './searchMarks';
import type { BillOpener, HistorySearch } from './types';

const TABULAR = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;

type View = LedgerBillView | 'items';

const BillAmount = ({ bill, terms }: { bill: LedgerBill; terms: readonly SearchTerm[] }) =>
  bill.balanceDueCents > 0 ? (
    <>
      <Text size="sm" fw={700} c={bill.isOverdue ? 'error' : 'warn'} style={TABULAR}>
        <SearchHighlight text={formatMoney(bill.balanceDueCents)} terms={terms} />
      </Text>
      <Text size="xs" c="dimmed" style={TABULAR}>
        {t('of')} <SearchHighlight text={formatMoney(bill.totalCents)} terms={terms} />
      </Text>
    </>
  ) : (
    <Text
      size="sm"
      fw={700}
      c={bill.status === 'voided' ? 'dimmed' : undefined}
      td={bill.status === 'voided' ? 'line-through' : undefined}
      style={TABULAR}
    >
      <SearchHighlight text={formatBillAmount(bill.totalCents)} terms={terms} />
    </Text>
  );

const BillRows = ({
  customerKey,
  view,
  bills,
  search,
  onSearchAll,
}: {
  customerKey: string;
  view: LedgerBillView;
  bills: BillOpener;
  search: HistorySearch;
  /** Looks for the same words among every bill, paid ones too. */
  onSearchAll: () => void;
}) => {
  const isMobile = useIsMobile();
  const mayTakePayment = useHasPermission(PERMISSIONS.BILLING_WRITE);
  return (
    <PagedRows
      list={useLedgerBills(customerKey, view, search.terms)}
      search={search}
      wider={view === 'unpaid' ? { label: t('Search all bills'), onClick: onSearchAll } : undefined}
      empty={{
        icon: <IconFileInvoice size={22} />,
        text: view === 'unpaid' ? t('Every bill is paid.') : t('No bills for this customer yet.'),
      }}
    >
      {(bill, index) => {
        const status = billStatus(bill);
        const isUnpaid = bill.balanceDueCents > 0;
        return (
          <ListRow
            key={bill.invoiceKey}
            index={index}
            first={index === 0}
            icon={
              <IconFileInvoice
                size={20}
                style={{ color: colorVar(status.color, 'filled'), flexShrink: 0 }}
              />
            }
            title={<SearchHighlight text={`#${bill.invoiceNumber}`} terms={search.terms} />}
            meta={
              <>
                <Group gap="0 6px">
                  <StatusDot {...status} />
                  <span>
                    <SearchHighlight text={billDate(bill)} terms={search.terms} />
                  </span>
                </Group>
                <FoundIn
                  label={t('Items')}
                  texts={bill.itemNames}
                  kind="text"
                  terms={search.terms}
                />
              </>
            }
            trailing={<BillAmount bill={bill} terms={search.terms} />}
            opening={bills.openingRow === bill.invoiceKey}
            onOpen={() => bills.openBill(bill.invoiceKey, bill.invoiceKey, 'view')}
            action={
              isUnpaid && mayTakePayment ? (
                <Button
                  size="xs"
                  variant="light"
                  h={isMobile ? 44 : undefined}
                  mb={isMobile ? 'xs' : undefined}
                  leftSection={<IconCash size={14} />}
                  aria-label={`${t('Take payment')} #${bill.invoiceNumber}`}
                  onClick={() => bills.openBill(bill.invoiceKey, bill.invoiceKey, 'pay')}
                  data-log-id="customers.take-payment"
                >
                  {t('Take payment')}
                </Button>
              ) : undefined
            }
          />
        );
      }}
    </PagedRows>
  );
};

const ItemRows = ({
  customerKey,
  bills,
  search,
}: {
  customerKey: string;
  bills: BillOpener;
  search: HistorySearch;
}) => (
  <PagedRows
    list={useLedgerItems(customerKey, search.terms)}
    search={search}
    empty={{ icon: <IconPackage size={22} />, text: t('Nothing has been bought yet.') }}
  >
    {(item, index) => {
      const rowKey = item.productKey === undefined ? `name:${item.name}` : item.productKey;
      return (
        <ListRow
          key={rowKey}
          index={index}
          first={index === 0}
          icon={<IconPackage size={20} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
          title={<SearchHighlight text={item.name} terms={search.terms} />}
          meta={
            <>
              {t('Last bought')}{' '}
              <SearchHighlight
                text={`${formatDate(item.lastBoughtAt)} · #${item.lastInvoiceNumber}`}
                terms={search.terms}
              />
            </>
          }
          trailing={
            <>
              <Text size="sm" fw={700} style={TABULAR}>
                × {item.quantity}
              </Text>
              <Text size="xs" c="dimmed" style={TABULAR}>
                <SearchHighlight
                  text={formatBillAmount(item.lastUnitPriceCents)}
                  terms={search.terms}
                />{' '}
                {t('each')}
              </Text>
            </>
          }
          opening={bills.openingRow === rowKey}
          onOpen={() => bills.openBill(rowKey, item.lastInvoiceKey, 'view')}
        />
      );
    }}
  </PagedRows>
);

/** What is still to pay, every bill, and everything the customer bought and kept. */
export const BillsTab = ({
  customerKey,
  bills,
  search,
}: {
  customerKey: string;
  bills: BillOpener;
  search: HistorySearch;
}) => {
  const [view, setView] = useState<View>('unpaid');
  return (
    <Stack gap="xs">
      <HistorySwitch<View>
        label={t('Which bills')}
        value={view}
        onChange={setView}
        options={[
          { value: 'unpaid', label: t('Unpaid') },
          { value: 'all', label: t('All') },
          { value: 'items', label: t('Items bought') },
        ]}
      />
      {view === 'items' ? (
        <ItemRows customerKey={customerKey} bills={bills} search={search} />
      ) : (
        <BillRows
          key={view}
          customerKey={customerKey}
          view={view}
          bills={bills}
          search={search}
          onSearchAll={() => setView('all')}
        />
      )}
    </Stack>
  );
};
