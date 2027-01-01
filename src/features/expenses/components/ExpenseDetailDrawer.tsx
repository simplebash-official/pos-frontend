import React from 'react';
import { ActionIcon, Button, Group, Stack, Text, Tooltip } from '@mantine/core';
import {
  IconCalendarTime,
  IconCash,
  IconCoin,
  IconFileText,
  IconNote,
  IconPencil,
  IconReceipt,
  IconTag,
  IconTrash,
  IconUser,
  IconWallet,
} from '@tabler/icons-react';
import {
  DrawerCard,
  DrawerFooter,
  FooterDelete,
  DrawerHero,
  InfoRow,
  RichDrawer,
} from '@/shared/components/drawer';
import { formatDate, formatDateTime } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { t } from '@/shared/i18n/t';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useExpenseDetail } from '../hooks/useExpenses';
import { canPay, paidFromLabel, statusLook } from '../lib/expenseView';
import type { ExpensePayment, ExpenseRow } from '../types';

export interface ExpenseDetailDrawerProps {
  /** The expense shown; the drawer is closed while this is `null`. */
  expense: ExpenseRow | null;
  onClose: () => void;
  onPay: (expense: ExpenseRow) => void;
  onEdit: (expense: ExpenseRow) => void;
  onDelete: (expense: ExpenseRow) => void;
  onEditPayment: (expense: ExpenseRow, payment: ExpensePayment) => void;
  onDeletePayment: (expense: ExpenseRow, payment: ExpensePayment) => void;
  /** Reverses the cash movement behind a drawer row. */
  onReverse: (expense: ExpenseRow) => void;
  canManage: boolean;
  /** Pass `false` while the payment window is up, so Escape closes only that window. */
  closeOnEscape: boolean;
}

interface BodyProps {
  /** The expense as freshly loaded, so a payment made a moment ago counts. */
  current: ExpenseRow;
  payments: ExpensePayment[] | undefined;
  /** Payments that paid supplier bills; they cannot be deleted or have their amount changed. */
  settledKeys: string[];
  /** Present when the person may change payments. */
  onEditPayment?: (payment: ExpensePayment) => void;
  onDeletePayment?: (payment: ExpensePayment) => void;
}

const SETTLED_REASON = 'This payment paid supplier bills, so it cannot be deleted.';

/** Everything about one expense: what it was for, how it was paid, the payments so far and its receipt photos. */
const ExpenseBody: React.FC<BodyProps> = ({
  current,
  payments,
  settledKeys,
  onEditPayment,
  onDeletePayment,
}) => {
  const look = statusLook(current);
  const isMobile = useIsMobile();
  const iconSize = isMobile ? 44 : 28;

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
                <Group gap={4} wrap="nowrap" justify="flex-end">
                  <Text size="sm" fw={600} style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatMoney(p.amountCents)}
                  </Text>
                  {onEditPayment !== undefined && (
                    <ActionIcon
                      variant="subtle"
                      size={iconSize}
                      aria-label={`${t('Edit payment')} ${formatDate(p.paidOn)}`}
                      onClick={() => onEditPayment(p)}
                      data-log-id="expenses.edit-payment"
                    >
                      <IconPencil size={16} />
                    </ActionIcon>
                  )}
                  {onDeletePayment !== undefined && (
                    <Tooltip
                      label={t(SETTLED_REASON)}
                      disabled={!settledKeys.includes(p.key)}
                      events={{ hover: true, focus: true, touch: true }}
                    >
                      <span>
                        <ActionIcon
                          variant="subtle"
                          color="error"
                          size={iconSize}
                          disabled={settledKeys.includes(p.key)}
                          aria-label={`${t('Delete payment')} ${formatDate(p.paidOn)}`}
                          onClick={() => onDeletePayment(p)}
                          data-log-id="expenses.delete-payment"
                        >
                          <IconTrash size={16} />
                        </ActionIcon>
                      </span>
                    </Tooltip>
                  )}
                </Group>
              </InfoRow>
            ))}
          </Stack>
        </DrawerCard>
      )}
    </Stack>
  );
};

export const ExpenseDetailDrawer: React.FC<ExpenseDetailDrawerProps> = ({
  expense,
  onClose,
  onPay,
  onEdit,
  onDelete,
  onEditPayment,
  onDeletePayment,
  onReverse,
  canManage,
  closeOnEscape,
}) => {
  const isMobile = useIsMobile();
  const canReverse = useHasPermission(PERMISSIONS.CASH_MOVEMENTS_REVERSE);
  const buttonHeight = isMobile ? 44 : undefined;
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
      back={null}
      width="standard"
      closeOnEscape={closeOnEscape}
      title={{
        icon: <IconReceipt size={20} />,
        text: t('Expense'),
        subtitle: t('What was spent and how it was paid'),
      }}
      footer={(row) => (
        <DrawerFooter
          start={
            canManage && row.source === 'ledger' ? (
              <FooterDelete
                label={t('Delete')}
                hint={t('Delete this expense and its payments')}
                onClick={() => onDelete(row)}
              />
            ) : canReverse && row.source === 'drawer' ? (
              <FooterDelete
                label={t('Reverse Entry')}
                hint={t('Reverse this cash movement (needs its shift to be open)')}
                onClick={() => onReverse(row)}
              />
            ) : undefined
          }
        >
          <Button variant="default" size="sm" h={buttonHeight} onClick={onClose}>
            {t('Close')}
          </Button>
          {canManage && row.source === 'ledger' && (
            <Button
              variant="default"
              size="sm"
              h={buttonHeight}
              leftSection={<IconPencil size={16} />}
              onClick={() => onEdit(row)}
              data-log-id="expenses.edit"
            >
              {t('Edit')}
            </Button>
          )}
          {canManage && canPay(row) && (
            <Button
              size="sm"
              h={buttonHeight}
              onClick={() => onPay(row)}
              data-log-id="expenses.pay"
            >
              {t('Pay Bill')}
            </Button>
          )}
        </DrawerFooter>
      )}
    >
      {(row) => (
        <ExpenseBody
          current={row}
          payments={detail?.payments}
          settledKeys={detail?.settledPaymentKeys ?? []}
          onEditPayment={canManage ? (payment) => onEditPayment(row, payment) : undefined}
          onDeletePayment={canManage ? (payment) => onDeletePayment(row, payment) : undefined}
        />
      )}
    </RichDrawer>
  );
};
