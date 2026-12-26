import { Text } from '@mantine/core';
import {
  IconArrowBackUp,
  IconCash,
  IconFileInvoice,
  IconHistory,
  type Icon,
} from '@tabler/icons-react';
import { ListRow } from '@/shared/components/drawer';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import type { SearchTerm } from '@/shared/lib/search';
import { colorVar } from '@/styles/colors';
import { useLedgerActivity } from '../../hooks/useCustomerLedger';
import {
  activityName,
  activityStanding,
  cashBackWord,
  paymentMethodName,
  signedMoney,
} from '../../lib/ledgerView';
import type { LedgerActivity } from '../../types';
import { PagedRows } from './PagedRows';
import { FoundIn, When } from './searchMarks';
import type { BillOpener, HistorySearch } from './types';

const TABULAR = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;

const ICONS: Record<LedgerActivity['kind'], { icon: Icon; color: string }> = {
  bill: { icon: IconFileInvoice, color: 'brand' },
  payment: { icon: IconCash, color: 'ok' },
  return: { icon: IconArrowBackUp, color: 'warn' },
};

/** The small line: when, on which bill, and the money that changed hands with a return. */
const Details = ({ row, terms }: { row: LedgerActivity; terms: readonly SearchTerm[] }) => {
  const parts: string[] = [];
  if (row.kind !== 'bill') parts.push(`#${row.invoiceNumber}`);
  if (row.paymentMethod !== undefined) parts.push(paymentMethodName(row.paymentMethod));
  if (row.cashBackCents !== undefined && row.cashBackCents !== 0) {
    parts.push(`${formatMoney(Math.abs(row.cashBackCents))} ${cashBackWord(row)}`);
  }
  return (
    <>
      <When at={row.at} terms={terms} />
      <SearchHighlight text={parts.map((part) => ` · ${part}`).join('')} terms={terms} />
      <FoundIn label={t('Items')} texts={row.itemNames} kind="text" terms={terms} />
    </>
  );
};

const title = (row: LedgerActivity): string => {
  switch (row.kind) {
    case 'bill':
      return `${activityName(row)} #${row.invoiceNumber}`;
    case 'payment':
      return activityName(row);
    case 'return':
      return `${activityName(row)} #${row.creditNoteNumber}`;
  }
};

const Change = ({ row, terms }: { row: LedgerActivity; terms: readonly SearchTerm[] }) => {
  const standing = activityStanding(row);
  if (standing !== null) {
    return (
      <>
        <Text
          size="sm"
          fw={700}
          c={row.isVoided ? 'dimmed' : undefined}
          td={row.isVoided ? 'line-through' : undefined}
          style={TABULAR}
        >
          <SearchHighlight text={formatMoney(row.amountCents)} terms={terms} />
        </Text>
        <Text size="xs" c="dimmed">
          <SearchHighlight text={standing} terms={terms} />
        </Text>
      </>
    );
  }
  return (
    <>
      <Text size="sm" fw={700} c={row.effectCents > 0 ? 'warn' : 'ok'} style={TABULAR}>
        <SearchHighlight text={signedMoney(row.effectCents)} terms={terms} />
      </Text>
      <Text size="xs" c="dimmed" style={TABULAR}>
        {t('Balance')} <SearchHighlight text={formatMoney(row.balanceAfterCents)} terms={terms} />
      </Text>
    </>
  );
};

/** Bills, payments and returns, newest first, with what the customer owed after each. */
export const ActivityTab = ({
  customerKey,
  bills,
  search,
}: {
  customerKey: string;
  bills: BillOpener;
  search: HistorySearch;
}) => (
  <PagedRows
    list={useLedgerActivity(customerKey, search.terms)}
    search={search}
    empty={{ icon: <IconHistory size={22} />, text: t('Nothing has been bought yet.') }}
  >
    {(row, index) => {
      const { icon: RowIcon, color } = ICONS[row.kind];
      return (
        <ListRow
          key={row.key}
          index={index}
          first={index === 0}
          icon={<RowIcon size={20} style={{ color: colorVar(color, 'filled'), flexShrink: 0 }} />}
          title={<SearchHighlight text={title(row)} terms={search.terms} />}
          meta={<Details row={row} terms={search.terms} />}
          trailing={<Change row={row} terms={search.terms} />}
          opening={bills.openingRow === row.key}
          onOpen={() => bills.openBill(row.key, row.invoiceKey, 'view')}
        />
      );
    }}
  </PagedRows>
);
