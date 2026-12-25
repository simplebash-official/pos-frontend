import { Text } from '@mantine/core';
import {
  IconArrowBackUp,
  IconCash,
  IconFileInvoice,
  IconHistory,
  type Icon,
} from '@tabler/icons-react';
import { ListRow } from '@/shared/components/drawer';
import { t } from '@/shared/i18n/t';
import { formatDateTime } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { colorVar } from '@/styles/colors';
import { useLedgerActivity } from '../../hooks/useCustomerLedger';
import { paymentMethodName, signedMoney } from '../../lib/ledgerView';
import type { LedgerActivity } from '../../types';
import { PagedRows } from './PagedRows';
import type { BillOpener } from './types';

const TABULAR = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;

const ICONS: Record<LedgerActivity['kind'], { icon: Icon; color: string }> = {
  bill: { icon: IconFileInvoice, color: 'brand' },
  payment: { icon: IconCash, color: 'ok' },
  return: { icon: IconArrowBackUp, color: 'warn' },
};

const title = (row: LedgerActivity): string => {
  switch (row.kind) {
    case 'bill':
      return `${t('Bill')} #${row.invoiceNumber}`;
    case 'payment':
      return row.amountCents < 0 ? t('Money paid back') : t('Payment');
    case 'return':
      return `${t('Return')} #${row.creditNoteNumber}`;
  }
};

/** The small line: when, on which bill, and the money that changed hands with a return. */
const details = (row: LedgerActivity): string => {
  const parts = [formatDateTime(row.at)];
  if (row.kind !== 'bill') parts.push(`#${row.invoiceNumber}`);
  if (row.paymentMethod !== undefined) parts.push(paymentMethodName(row.paymentMethod));
  if (row.cashBackCents !== undefined && row.cashBackCents !== 0) {
    parts.push(
      `${formatMoney(Math.abs(row.cashBackCents))} ${row.cashBackCents > 0 ? t('paid back') : t('paid extra')}`
    );
  }
  return parts.join(' · ');
};

const Change = ({ row }: { row: LedgerActivity }) => {
  if (row.isVoided) {
    return (
      <>
        <Text size="sm" fw={700} c="dimmed" td="line-through" style={TABULAR}>
          {formatMoney(row.amountCents)}
        </Text>
        <Text size="xs" c="dimmed">
          {t('Voided')}
        </Text>
      </>
    );
  }
  if (!row.isCredit) {
    return (
      <>
        <Text size="sm" fw={700} style={TABULAR}>
          {formatMoney(row.amountCents)}
        </Text>
        <Text size="xs" c="dimmed">
          {row.kind === 'bill' ? t('Paid at the counter') : t('Counter sale')}
        </Text>
      </>
    );
  }
  return (
    <>
      <Text size="sm" fw={700} c={row.effectCents > 0 ? 'warn' : 'ok'} style={TABULAR}>
        {signedMoney(row.effectCents)}
      </Text>
      <Text size="xs" c="dimmed" style={TABULAR}>
        {t('Balance')} {formatMoney(row.balanceAfterCents)}
      </Text>
    </>
  );
};

/** Bills, payments and returns, newest first, with what the customer owed after each. */
export const ActivityTab = ({ customerKey, bills }: { customerKey: string; bills: BillOpener }) => (
  <PagedRows
    list={useLedgerActivity(customerKey)}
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
          title={title(row)}
          meta={details(row)}
          trailing={<Change row={row} />}
          opening={bills.openingRow === row.key}
          onOpen={() => bills.openBill(row.key, row.invoiceKey, 'view')}
        />
      );
    }}
  </PagedRows>
);
