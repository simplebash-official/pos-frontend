import React, { useEffect } from 'react';
import { notify } from '@/shared/notify';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { t } from '@/shared/i18n/t';
import { RemoveWithReasonModal } from '@/shared/components/RemoveWithReasonModal';
import { ReverseMovementModal } from '@/features/billing/components/sessions/ReverseMovementModal';
import { useCashMovement } from '@/features/billing/hooks/useRegisterSession';
import { useDeleteExpense, useDeleteExpensePayment, useExpenseDetail } from '../hooks/useExpenses';
import type { ExpensePayment, ExpenseRow } from '../types';

export interface DeleteExpenseProps {
  expense: ExpenseRow;
  onClose: () => void;
  /** Called once the expense is deleted. */
  onDeleted: (expense: ExpenseRow) => void;
}

/** Deletes a whole expense and its payments, after asking why. */
export const DeleteExpenseModal: React.FC<DeleteExpenseProps> = ({
  expense,
  onClose,
  onDeleted,
}) => {
  const remove = useDeleteExpense();
  // The newest version, so a change made a moment ago does not turn the delete away.
  const { data: detail } = useExpenseDetail(expense.key);
  const settled = detail !== undefined && detail.settledPaymentKeys.length > 0;
  return (
    <RemoveWithReasonModal
      opened
      title={`${t('Delete Expense')} — ${expense.number}`}
      summary={`${expense.categoryName} · ${formatMoney(expense.amountCents)}`}
      consequence={
        settled
          ? t(
              'A payment on this bill paid supplier bills, so it cannot be deleted. Reverse that payment from the supplier first.'
            )
          : t(
              'The expense and its payments leave every list, report and account balance. Who deleted it, when and why are kept, and the number is not used again.'
            )
      }
      confirmLabel={t('Delete Expense')}
      canConfirm
      closeOnEscape
      zIndex={400}
      onClose={onClose}
      onConfirm={async (reason) => {
        if (detail === undefined) throw new Error(t('Still loading. Please try again.'));
        await remove.mutateAsync({
          key: expense.key,
          version: detail.expense.version as number,
          input: { reason },
        });
        notify.success({ title: t('Expense deleted'), message: expense.number });
        onDeleted(expense);
      }}
    />
  );
};

export interface DeletePaymentProps {
  expense: ExpenseRow;
  payment: ExpensePayment;
  onClose: () => void;
}

/** Deletes one payment; the bill is owed again by that amount. */
export const DeletePaymentModal: React.FC<DeletePaymentProps> = ({ expense, payment, onClose }) => {
  const remove = useDeleteExpensePayment();
  const { data: detail } = useExpenseDetail(expense.key);
  const fresh = detail?.payments.find((p) => p.key === payment.key);
  return (
    <RemoveWithReasonModal
      opened
      title={`${t('Delete Payment')} — ${expense.number}`}
      summary={`${formatMoney(payment.amountCents)} · ${formatDate(payment.paidOn)}`}
      consequence={t(
        'The payment leaves every report and account balance, and the bill is owed again by this amount. Who deleted it, when and why are kept.'
      )}
      confirmLabel={t('Delete Payment')}
      canConfirm
      closeOnEscape
      zIndex={400}
      onClose={onClose}
      onConfirm={async (reason) => {
        if (fresh === undefined) throw new Error(t('Still loading. Please try again.'));
        await remove.mutateAsync({
          key: expense.key,
          paymentKey: fresh.key,
          version: fresh.version,
          input: { reason },
        });
        notify.success({ title: t('Payment deleted'), message: expense.number });
      }}
    />
  );
};

export interface ReverseEntryProps {
  /** The drawer row: its key is the cash movement's key. */
  expense: ExpenseRow;
  onClose: () => void;
  /** Called once the movement shows as reversed, so the row behind it can be let go. */
  onReversed: () => void;
}

/** Reverses the cash movement behind a drawer row, through the same window the drawer uses. */
export const ReverseEntryModal: React.FC<ReverseEntryProps> = ({
  expense,
  onClose,
  onReversed,
}) => {
  const { data: movement } = useCashMovement(expense.key);
  const reversed = movement?.reversedByKey !== undefined;
  useEffect(() => {
    if (reversed) onReversed();
  }, [reversed, onReversed]);
  return <ReverseMovementModal movement={movement ?? null} onClose={onClose} />;
};
