import React from 'react';
import { Button, Stack } from '@mantine/core';
import {
  IconCalendarTime,
  IconCash,
  IconCoin,
  IconFileText,
  IconNote,
  IconReceipt,
  IconTag,
  IconUser,
  IconWallet,
} from '@tabler/icons-react';
import {
  DrawerCard,
  DrawerFooter,
  DrawerHero,
  InfoRow,
  RichDrawer,
} from '@/shared/components/drawer';
import { ReceiptPhotosPanel } from '@/features/attachments/components/ReceiptPhotosPanel';
import { useReceiptAccess } from '@/features/attachments/hooks/useReceiptAccess';
import { formatDate, formatDateTime } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { t } from '@/shared/i18n/t';
import { useExpenseDetail } from '../hooks/useExpenses';
import { canPay, paidFromLabel, statusLook } from '../lib/expenseView';
import type { ExpensePayment, ExpenseRow } from '../types';

export interface ExpenseDetailDrawerProps {
  /** The expense shown; the drawer is closed while this is `null`. */
  expense: ExpenseRow | null;
  onClose: () => void;
  onPay: (expense: ExpenseRow) => void;
  canManage: boolean;
  /** Pass `false` while the payment window is up, so Escape closes only that window. */
  closeOnEscape: boolean;
}

interface BodyProps {
  /** The expense as freshly loaded, so a payment made a moment ago counts. */
  current: ExpenseRow;
  payments: ExpensePayment[] | undefined;
}

/** Everything about one expense: what it was for, how it was paid, the payments so far and its receipt photos. */
const ExpenseBody: React.FC<BodyProps> = ({ current, payments }) => {
  const ownerKind = current.source === 'drawer' ? 'cash_movement' : 'expense';
  const { canView, canAdd } = useReceiptAccess(ownerKind);
  const look = statusLook(current);

  return (
    <Stack gap="md">
      <DrawerHero
        accent={look.color}
        icon={<IconReceipt size={32} />}
        eyebrow={current.number}
        status={look}
        title={current.categoryName}
        subtitle={
          current.payeeName === undefined
            ? formatDate(current.date)
            : `${formatDate(current.date)} · ${current.payeeName}`
        }
      />

      <DrawerCard label={t('Details')} icon={<IconFileText size={14} />}>
        <Stack gap="xs">
          <InfoRow icon={<IconCoin size={16} />} label={t('Amount')}>
            {formatMoney(current.amountCents)}
          </InfoRow>
          <InfoRow icon={<IconCash size={16} />} label={t('Paid')}>
            {formatMoney(current.paidCents)}
          </InfoRow>
          {current.balanceCents > 0 && (
            <InfoRow icon={<IconWallet size={16} />} label={t('Still owed')}>
              {formatMoney(current.balanceCents)}
            </InfoRow>
          )}
          {current.balanceCents > 0 && current.dueDate !== undefined && (
            <InfoRow icon={<IconCalendarTime size={16} />} label={t('Due')}>
              {formatDate(current.dueDate)}
            </InfoRow>
          )}
          <InfoRow icon={<IconWallet size={16} />} label={t('Paid from')}>
            {paidFromLabel(current.paidFrom)}
          </InfoRow>
          {current.itemDescription !== undefined && (
            <InfoRow icon={<IconTag size={16} />} label={t('What it was for')} stacked>
              {current.itemDescription}
            </InfoRow>
          )}
          {current.payeeName !== undefined && (
            <InfoRow icon={<IconUser size={16} />} label={t('Paid to')}>
              {current.payeeName}
            </InfoRow>
          )}
          {current.periodStart !== undefined && (
            <InfoRow icon={<IconCalendarTime size={16} />} label={t('Period')}>
              {formatDate(current.periodStart, 'MMM YYYY')}
            </InfoRow>
          )}
          {current.referenceNo !== undefined && (
            <InfoRow icon={<IconReceipt size={16} />} label={t('Reference')} mono>
              {current.referenceNo}
            </InfoRow>
          )}
          {current.note !== undefined && (
            <InfoRow icon={<IconNote size={16} />} label={t('Note')} stacked>
              {current.note}
            </InfoRow>
          )}
          <InfoRow icon={<IconUser size={16} />} label={t('Recorded by')}>
            {`${current.recordedByNameSnapshot} · ${formatDateTime(current.createdAt)}`}
          </InfoRow>
        </Stack>
      </DrawerCard>

      {payments !== undefined && payments.length > 0 && (
        <DrawerCard label={t('Paid so far')} icon={<IconCash size={14} />}>
          <Stack gap="xs">
            {payments.map((p) => (
              <InfoRow
                key={p.key}
                icon={<IconCash size={16} />}
                label={`${formatDate(p.paidOn)} · ${paidFromLabel(p.paidFrom)}`}
              >
                {formatMoney(p.amountCents)}
              </InfoRow>
            ))}
          </Stack>
        </DrawerCard>
      )}

      {canView && (
        <DrawerCard label={t('Receipts')} icon={<IconReceipt size={14} />}>
          <ReceiptPhotosPanel
            ownerKind={ownerKind}
            ownerKey={current.key}
            emptyText={t('No receipt photos yet.')}
            canAdd={canAdd}
          />
        </DrawerCard>
      )}
    </Stack>
  );
};

export const ExpenseDetailDrawer: React.FC<ExpenseDetailDrawerProps> = ({
  expense,
  onClose,
  onPay,
  canManage,
  closeOnEscape,
}) => {
  // Drawer rows are cash movements: they have no payments, only the row itself.
  const { data: detail } = useExpenseDetail(
    expense !== null && expense.source === 'ledger' ? expense.key : null
  );
  // While the bill loads, the list row stands in; once loaded, the loaded bill wins.
  const current = expense === null || detail === undefined ? expense : detail.expense;
  return (
    <RichDrawer
      data={current}
      opened={expense !== null}
      onClose={onClose}
      width="standard"
      closeOnEscape={closeOnEscape}
      title={{
        icon: <IconReceipt size={20} />,
        text: t('Expense'),
        subtitle: t('What was spent, how it was paid and its receipts'),
      }}
      footer={(row) => (
        <DrawerFooter>
          <Button variant="default" size="sm" onClick={onClose}>
            {t('Close')}
          </Button>
          {canManage && canPay(row) && (
            <Button size="sm" onClick={() => onPay(row)} data-log-id="expenses.pay">
              {t('Pay Bill')}
            </Button>
          )}
        </DrawerFooter>
      )}
    >
      {(row) => <ExpenseBody current={row} payments={detail?.payments} />}
    </RichDrawer>
  );
};
