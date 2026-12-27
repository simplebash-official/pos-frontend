import React, { useState } from 'react';
import { Alert, Button, Group, Modal, Select, Stack, Text, TextInput } from '@mantine/core';
import { notify } from '@/shared/notify';
import { IconAlertCircle } from '@tabler/icons-react';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { getErrorMessage } from '@/shared/lib/error';
import type { ApiError } from '@/shared/types/common';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { t } from '@/shared/i18n/t';
import {
  useAddExpensePayment,
  useExpenseDetail,
  useUpdateExpensePayment,
} from '../hooks/useExpenses';
import {
  emptyPaymentForm,
  paymentToForm,
  toPaymentInput,
  validatePayment,
  validatePaymentEdit,
  type PaymentFormState,
} from '../lib/expenseForm';
import { cashHint, paidFromLabel } from '../lib/expenseView';
import type { ExpensePayment, ExpenseRow, LedgerPaidFrom } from '../types';
import { ExpenseNoteField } from './ExpenseTextFields';
import { PaidMonthQuestion } from './PaidMonthQuestion';

const PAYMENT_CHOICES: LedgerPaidFrom[] = ['cash', 'bank', 'card', 'online'];

export interface ExpensePaymentModalProps {
  /** The bill being paid; the window is closed while this is `null`. */
  expense: ExpenseRow | null;
  onClose: () => void;
  /** A saved payment to change instead of recording a new one. */
  editing?: ExpensePayment;
}

/** Pays a bill, or part of it, in cash, from the bank, a card or online, and shows what was paid before. */
export const ExpensePaymentModal: React.FC<ExpensePaymentModalProps> = ({
  expense,
  onClose,
  editing,
}) => {
  const isMobile = useIsMobile();
  const addPayment = useAddExpensePayment();
  const updatePayment = useUpdateExpensePayment();
  const { data: detail } = useExpenseDetail(expense === null ? null : expense.key);
  const [form, setForm] = useState<PaymentFormState>(() =>
    editing === undefined
      ? emptyPaymentForm(formatDate(new Date(), 'YYYY-MM-DD'))
      : paymentToForm(editing)
  );
  const [error, setError] = useState<string | null>(null);
  /** What the server said when the bill's month was already paid; `null` until it asks. */
  const [paidMonth, setPaidMonth] = useState<string | null>(null);

  const patch = (changes: Partial<PaymentFormState>) => {
    // An answer given for other figures does not count for these.
    setForm((current) => ({ ...current, ...changes, confirmDuplicate: false }));
    setPaidMonth(null);
    setError(null);
  };

  const handleClose = () => {
    setForm(emptyPaymentForm(formatDate(new Date(), 'YYYY-MM-DD')));
    setPaidMonth(null);
    setError(null);
    onClose();
  };

  // What is still owed comes from the freshly loaded bill, so a payment made a moment ago counts.
  const current = detail === undefined ? expense : detail.expense;
  // The newest copy of the payment being edited: its version, and whether it paid supplier bills.
  const fresh = detail?.payments.find((p) => p.key === editing?.key);
  const settled =
    editing !== undefined && detail?.settledPaymentKeys.includes(editing.key) === true;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (expense === null || current === null) return;
    if (editing !== undefined) {
      if (fresh === undefined) return;
      // The most this payment can be: the bill less every other payment.
      const problem = validatePaymentEdit(form, current.balanceCents + fresh.amountCents);
      if (problem) {
        setError(problem);
        return;
      }
      try {
        await updatePayment.mutateAsync({
          key: expense.key,
          paymentKey: fresh.key,
          version: fresh.version,
          input: toPaymentInput(form),
        });
        notify.success({ title: t('Payment updated'), message: expense.number });
        handleClose();
      } catch (err) {
        setError(getErrorMessage(err, t('The payment could not be saved. Please try again.')));
      }
      return;
    }
    const problem = validatePayment(form, current.balanceCents);
    if (problem) {
      setError(problem);
      return;
    }
    try {
      const saved = await addPayment.mutateAsync({ key: expense.key, input: toPaymentInput(form) });
      notify.success({
        title: t('Payment saved'),
        message: saved.expense.balanceCents === 0 ? t('This bill is now paid.') : expense.number,
      });
      handleClose();
    } catch (err) {
      if ((err as Partial<ApiError>).code === 'PERIOD_ALREADY_PAID') {
        setPaidMonth(getErrorMessage(err));
        return;
      }
      setError(getErrorMessage(err, t('The payment could not be saved. Please try again.')));
    }
  };

  return (
    <Modal
      opened={expense !== null}
      onClose={handleClose}
      title={
        <Text fw={700} size="lg">
          {expense === null
            ? ''
            : `${editing === undefined ? t('Pay Bill') : t('Edit Payment')} — ${expense.number}`}
        </Text>
      }
      size="md"
      centered
      fullScreen={isMobile}
    >
      {expense !== null && current !== null && (
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap="md">
            <Stack gap={2}>
              <Text fw={600}>
                {expense.categoryName}
                {expense.payeeName ? ` · ${expense.payeeName}` : ''}
              </Text>
              {expense.itemDescription && (
                <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
                  {expense.itemDescription}
                </Text>
              )}
              <Group gap="lg">
                <Text size="sm" c="dimmed">
                  {t('Bill')}: {formatMoney(current.amountCents)}
                </Text>
                <Text size="sm" c="dimmed">
                  {t('Paid')}: {formatMoney(current.paidCents)}
                </Text>
                <Text size="sm" fw={700}>
                  {t('Still owed')}: {formatMoney(current.balanceCents)}
                </Text>
              </Group>
            </Stack>

            {editing === undefined && detail !== undefined && detail.payments.length > 0 && (
              <Stack gap={4}>
                <Text
                  size="xs"
                  fw={700}
                  c="dimmed"
                  tt="uppercase"
                  style={{ letterSpacing: '0.05em' }}
                >
                  {t('Paid so far')}
                </Text>
                {detail.payments.map((p) => (
                  <Group key={p.key} justify="space-between" gap="sm" wrap="nowrap">
                    <Text size="sm">
                      {formatDate(p.paidOn)} · {paidFromLabel(p.paidFrom)}
                    </Text>
                    <Text size="sm" fw={600} style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatMoney(p.amountCents)}
                    </Text>
                  </Group>
                ))}
              </Stack>
            )}

            <Stack gap="xs">
              <MoneyInput
                label={t('Amount you are paying')}
                valueCents={form.amountCents}
                onChangeCents={(cents) => patch({ amountCents: cents })}
                description={
                  settled
                    ? t('This payment paid supplier bills, so its amount cannot change.')
                    : undefined
                }
                disabled={settled}
                required
              />
              {editing === undefined && (
                <Group>
                  <Button
                    size="xs"
                    variant="default"
                    h={isMobile ? 44 : undefined}
                    onClick={() => patch({ amountCents: current.balanceCents })}
                  >
                    {t('Pay everything that is owed')}
                  </Button>
                </Group>
              )}
            </Stack>

            <Select
              label={t('Paid from')}
              placeholder={t('Choose')}
              data={PAYMENT_CHOICES.map((a) => ({ value: a, label: paidFromLabel(a) }))}
              description={form.paidFrom === 'cash' ? cashHint() : undefined}
              inputWrapperOrder={['label', 'input', 'description', 'error']}
              value={form.paidFrom}
              onChange={(value) => patch({ paidFrom: value as LedgerPaidFrom | null })}
              allowDeselect={false}
              required
            />
            <TextInput
              type="date"
              label={t('Date paid')}
              value={form.paidOn}
              onChange={(e) => patch({ paidOn: e.currentTarget.value })}
              required
            />

            <TextInput
              label={t('Reference (optional)')}
              value={form.referenceNo}
              onChange={(e) => patch({ referenceNo: e.currentTarget.value })}
              maxLength={60}
            />
            <ExpenseNoteField value={form.note} onChange={(note) => patch({ note })} />

            {paidMonth !== null && (
              <PaidMonthQuestion
                message={paidMonth}
                confirmed={form.confirmDuplicate}
                onConfirmedChange={(confirmDuplicate) =>
                  setForm((current) => ({ ...current, confirmDuplicate }))
                }
              />
            )}

            {error && (
              <Alert
                icon={<IconAlertCircle size={16} />}
                color="error"
                variant="light"
                title={t('Please check')}
              >
                {error}
              </Alert>
            )}

            <Group justify="flex-end" mt="md" gap="sm">
              <Button variant="default" onClick={handleClose} type="button">
                {t('Cancel')}
              </Button>
              <Button
                type="submit"
                color="brand"
                loading={addPayment.isPending || updatePayment.isPending}
                disabled={editing !== undefined && fresh === undefined}
              >
                {editing === undefined ? t('Record Payment') : t('Save Changes')}
              </Button>
            </Group>
          </Stack>
        </form>
      )}
    </Modal>
  );
};
