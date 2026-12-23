import { useState } from 'react';
import { Button, Group, Stack, Text } from '@mantine/core';
import { IconCash, IconFileInvoice, IconPackage } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import { ListRow, StatusDot } from '@/shared/components/drawer';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { colorVar } from '@/styles/colors';
import { useLedgerBills, useLedgerItems } from '../../hooks/useCustomerLedger';
import { billStatus } from '../../lib/ledgerView';
import type { LedgerBill, LedgerBillView } from '../../types';
import { HistorySwitch } from './HistorySwitch';
import { PagedRows } from './PagedRows';
import type { BillOpener } from './types';

const TABULAR = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;

type View = LedgerBillView | 'items';

const BillAmount = ({ bill }: { bill: LedgerBill }) =>
  bill.balanceDueCents > 0 ? (
    <>
      <Text size="sm" fw={700} c={bill.isOverdue ? 'error' : 'warn'} style={TABULAR}>
        {formatMoney(bill.balanceDueCents)}
      </Text>
      <Text size="xs" c="dimmed" style={TABULAR}>
        {t('of')} {formatMoney(bill.totalCents)}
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
      {formatBillAmount(bill.totalCents)}
    </Text>
  );

const BillRows = ({
  customerKey,
  view,
  bills,
}: {
  customerKey: string;
  view: LedgerBillView;
  bills: BillOpener;
}) => {
  const isMobile = useIsMobile();
  const mayTakePayment = useHasPermission(PERMISSIONS.BILLING_WRITE);
  return (
    <PagedRows
      list={useLedgerBills(customerKey, view)}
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
            title={`#${bill.invoiceNumber}`}
            meta={
              <Group gap="0 6px">
                <StatusDot {...status} />
                <span>
                  {isUnpaid && bill.dueDate !== undefined
                    ? `${t('Due')} ${formatDate(bill.dueDate)}`
                    : formatDate(bill.createdAt)}
                </span>
              </Group>
            }
            trailing={<BillAmount bill={bill} />}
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

const ItemRows = ({ customerKey, bills }: { customerKey: string; bills: BillOpener }) => (
  <PagedRows
    list={useLedgerItems(customerKey)}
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
          title={item.name}
          meta={`${t('Last bought')} ${formatDate(item.lastBoughtAt)} · #${item.lastInvoiceNumber}`}
          trailing={
            <>
              <Text size="sm" fw={700} style={TABULAR}>
                × {item.quantity}
              </Text>
              <Text size="xs" c="dimmed" style={TABULAR}>
                {formatBillAmount(item.lastUnitPriceCents)} {t('each')}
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
export const BillsTab = ({ customerKey, bills }: { customerKey: string; bills: BillOpener }) => {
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
        <ItemRows customerKey={customerKey} bills={bills} />
      ) : (
        <BillRows key={view} customerKey={customerKey} view={view} bills={bills} />
      )}
    </Stack>
  );
};
