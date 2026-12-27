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
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import type { SearchTerm } from '@/shared/lib/search';
import { colorVar } from '@/styles/colors';
import { useLedgerPayments } from '../../hooks/useCustomerLedger';
import { useHistoryList } from '../../hooks/useHistoryList';
import { RETURN_FIELDS, returnItemNames } from '../../lib/historySearch';
import { paymentMethodName } from '../../lib/ledgerView';
import type { Customer } from '../../types';
import { HistorySwitch } from './HistorySwitch';
import { NoMatches, PagedRows } from './PagedRows';
import { FoundIn, When } from './searchMarks';
import type { BillOpener, HistorySearch } from './types';

const TABULAR = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;

type View = 'payments' | 'advances' | 'returns';

interface RowsProps {
  customerKey: string;
  bills: BillOpener;
  search: HistorySearch;
}

const PaymentRows = ({ customerKey, bills, search }: RowsProps) => (
  <PagedRows
    list={useLedgerPayments(customerKey, search.terms)}
    search={search}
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
          title={
            <SearchHighlight text={paymentMethodName(payment.paymentMethod)} terms={search.terms} />
          }
          meta={
            <>
              <When at={payment.at} terms={search.terms} />
              <SearchHighlight
                text={` · #${payment.invoiceNumber} · ${payment.recordedBy}`}
                terms={search.terms}
              />
            </>
          }
          trailing={
            <>
              <Text size="sm" fw={700} c={paidBack ? 'warn' : 'ok'} style={TABULAR}>
                <SearchHighlight
                  text={formatMoney(Math.abs(payment.amountCents))}
                  terms={search.terms}
                />
              </Text>
              {paidBack && (
                <Text size="xs" c="dimmed">
                  <SearchHighlight text={t('Paid back')} terms={search.terms} />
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
  terms,
}: {
  note: CreditNote;
  index: number;
  bills: BillOpener;
  terms: readonly SearchTerm[];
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
      title={<SearchHighlight text={`#${note.creditNoteNumber}`} terms={terms} />}
      meta={
        <>
          <When at={note.createdAt} terms={terms} />
          <SearchHighlight
            text={` · ${invoiceNumber === undefined ? t('No bill') : `#${invoiceNumber}`}`}
            terms={terms}
          />
          <FoundIn label={t('Items')} texts={returnItemNames(note)} kind="text" terms={terms} />
        </>
      }
      trailing={
        <>
          <Text size="sm" fw={700} style={TABULAR}>
            <SearchHighlight text={formatMoney(note.returnSubtotalCents)} terms={terms} />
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

const ReturnRows = ({ customerKey, bills, search }: RowsProps) => (
  <PagedRows
    list={useHistoryList(
      queryKeys.billing.creditNotes.forCustomer(customerKey),
      (page, limit) => fetchCustomerCreditNotes(customerKey, page, limit),
      RETURN_FIELDS,
      search.terms
    )}
    search={search}
    empty={{ icon: <IconArrowBackUp size={22} />, text: t('Nothing has been returned.') }}
  >
    {(note, index) => (
      <ReturnRow key={note.id} note={note} index={index} bills={bills} terms={search.terms} />
    )}
  </PagedRows>
);

/** Money taken and handed back, advances held, and goods returned. */
export const PaymentsTab = ({
  customer,
  bills,
  search,
  onAdvanceWindowChange,
}: {
  customer: Customer;
  bills: BillOpener;
  search: HistorySearch;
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
      {view === 'payments' && (
        <PaymentRows customerKey={customer.key} bills={bills} search={search} />
      )}
      {view === 'advances' && (
        <CustomerAdvances
          customer={{ key: customer.key, name: customer.name }}
          search={{ terms: search.terms, nothingFound: <NoMatches search={search} /> }}
          onNestedWindowChange={onAdvanceWindowChange}
        />
      )}
      {view === 'returns' && (
        <ReturnRows customerKey={customer.key} bills={bills} search={search} />
      )}
    </Stack>
  );
};
