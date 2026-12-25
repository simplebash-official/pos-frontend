import { useState } from 'react';
import { Stack, Text } from '@mantine/core';
import { IconArrowBackUp, IconCash } from '@tabler/icons-react';
import { queryKeys } from '@/api/queryKeys';
import { PERMISSIONS } from '@/constants/permissions';
import { CustomerAdvances } from '@/features/advances';
import { fetchCustomerCreditNotes } from '@/features/billing/api/creditNotesApi';
import type { CreditNote } from '@/features/billing/types';
import { getCreditNoteStatusMeta } from '@/features/invoices/lib/invoiceStatus';
import { ListRow, StatusDot } from '@/shared/components/drawer';
import { usePagedList } from '@/shared/hooks/usePagedList';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import { formatDateTime } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { colorVar } from '@/styles/colors';
import { useLedgerPayments } from '../../hooks/useCustomerLedger';
import { paymentMethodName } from '../../lib/ledgerView';
import type { Customer } from '../../types';
import { HistorySwitch } from './HistorySwitch';
import { PagedRows } from './PagedRows';
import type { BillOpener } from './types';

const TABULAR = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;

type View = 'payments' | 'advances' | 'returns';

const PaymentRows = ({ customerKey, bills }: { customerKey: string; bills: BillOpener }) => (
  <PagedRows
    list={useLedgerPayments(customerKey)}
    empty={{ icon: <IconCash size={22} />, text: t('No payments from this customer yet.') }}
  >
    {(payment, index) => {
      const paidBack = payment.amountCents < 0;
      return (
        <ListRow
          key={payment.key}
          index={index}
          first={index === 0}
          icon={
            <IconCash
              size={20}
              style={{ color: colorVar(paidBack ? 'warn' : 'ok', 'filled'), flexShrink: 0 }}
            />
          }
          title={paymentMethodName(payment.paymentMethod)}
          meta={`${formatDateTime(payment.at)} · #${payment.invoiceNumber} · ${payment.recordedBy}`}
          trailing={
            <>
              <Text size="sm" fw={700} c={paidBack ? 'warn' : 'ok'} style={TABULAR}>
                {formatMoney(Math.abs(payment.amountCents))}
              </Text>
              {paidBack && (
                <Text size="xs" c="dimmed">
                  {t('Paid back')}
                </Text>
              )}
            </>
          }
          opening={bills.openingRow === payment.key}
          onOpen={() => bills.openBill(payment.key, payment.invoiceKey, 'view')}
        />
      );
    }}
  </PagedRows>
);

const ReturnRow = ({
  note,
  index,
  bills,
}: {
  note: CreditNote;
  index: number;
  bills: BillOpener;
}) => {
  const status = getCreditNoteStatusMeta(note.status);
  const { invoiceId, invoiceNumber } = note;
  return (
    <ListRow
      index={index}
      first={index === 0}
      icon={
        <IconArrowBackUp size={20} style={{ color: colorVar('warn', 'filled'), flexShrink: 0 }} />
      }
      title={`#${note.creditNoteNumber}`}
      meta={
        invoiceNumber === undefined
          ? `${formatDateTime(note.createdAt)} · ${t('No bill')}`
          : `${formatDateTime(note.createdAt)} · #${invoiceNumber}`
      }
      trailing={
        <>
          <Text size="sm" fw={700} style={TABULAR}>
            {formatMoney(note.returnSubtotalCents)}
          </Text>
          <StatusDot color={status.color} label={t(status.label)} />
        </>
      }
      opening={bills.openingRow === note.id}
      onOpen={
        invoiceId === undefined ? undefined : () => bills.openBill(note.id, invoiceId, 'view')
      }
    />
  );
};

const ReturnRows = ({ customerKey, bills }: { customerKey: string; bills: BillOpener }) => (
  <PagedRows
    list={usePagedList(queryKeys.billing.creditNotes.forCustomer(customerKey), (page, limit) =>
      fetchCustomerCreditNotes(customerKey, page, limit)
    )}
    empty={{ icon: <IconArrowBackUp size={22} />, text: t('Nothing has been returned.') }}
  >
    {(note, index) => <ReturnRow key={note.id} note={note} index={index} bills={bills} />}
  </PagedRows>
);

/** Money taken and handed back, advances held, and goods returned. */
export const PaymentsTab = ({
  customer,
  bills,
  onAdvanceWindowChange,
}: {
  customer: Customer;
  bills: BillOpener;
  onAdvanceWindowChange: (open: boolean) => void;
}) => {
  const canViewAdvances = useHasPermission(PERMISSIONS.ADVANCES_VIEW);
  const [view, setView] = useState<View>('payments');
  return (
    <Stack gap="xs">
      <HistorySwitch<View>
        label={t('Which payments')}
        value={view}
        onChange={setView}
        options={[
          { value: 'payments', label: t('Payments') },
          ...(canViewAdvances ? [{ value: 'advances' as const, label: t('Advances') }] : []),
          { value: 'returns', label: t('Returns') },
        ]}
      />
      {view === 'payments' && <PaymentRows customerKey={customer.key} bills={bills} />}
      {view === 'advances' && (
        <CustomerAdvances
          customer={{ key: customer.key, name: customer.name }}
          onNestedWindowChange={onAdvanceWindowChange}
        />
      )}
      {view === 'returns' && <ReturnRows customerKey={customer.key} bills={bills} />}
    </Stack>
  );
};
