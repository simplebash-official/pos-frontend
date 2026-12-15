import React, { useId, useMemo, useState } from 'react';
import { Alert, Button, Group, Modal, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { notify } from '@/shared/notify';
import { IconAlertCircle } from '@tabler/icons-react';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { ChosenCategoryEffect, ProfitEffectChip } from '@/shared/components/ProfitEffectChip';
import { SearchCombobox, type SearchComboboxItem } from '@/shared/components/SearchCombobox';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { getErrorMessage } from '@/shared/lib/error';
import { formatDate } from '@/shared/lib/date';
import { t } from '@/shared/i18n/t';
import { useCashCategories, usePayees } from '@/features/billing/hooks/useCashLookups';
import { getTypeLabel } from '@/features/billing/components/sessions/movement/movementTypes';
import { useCreateExpense, useExpenseDetail, useUpdateExpense } from '../hooks/useExpenses';
import {
  emptyExpenseForm,
  expenseToForm,
  toExpenseInput,
  toExpenseUpdateInput,
  validateExpense,
  validateExpenseEdit,
  type ExpenseFormState,
  type ExpensePaidFrom,
} from '../lib/expenseForm';
import { formatMoney } from '@/shared/lib/money';
import type { ExpenseRow, LedgerPaidFrom } from '../types';
import { cashHint, paidFromLabel, wrappingChoiceProps } from '../lib/expenseView';
import { needsItemDescription } from '../lib/itemDescription';
import { ExpenseNoteField, ItemDescriptionField } from './ExpenseTextFields';
import { NewExpenseCategory } from './NewExpenseCategory';

/** A name typed instead of picked; stands in for a payee in the list until it is saved. */
const TYPED_PAYEE = '__typed__';
const PAYMENT_CHOICES: LedgerPaidFrom[] = ['cash', 'bank', 'card', 'online'];

/** Starting values for a bill that is about to be paid; all can still be changed. */
export interface ExpensePrefill {
  categoryKey: string;
  itemDescription?: string;
  payeeKey?: string;
  amountCents: number;
  paidFrom: ExpensePaidFrom;
  /** `YYYY-MM-DD`. */
  date: string;
}

export interface ExpenseFormModalProps {
  opened: boolean;
  onClose: () => void;
  prefill?: ExpensePrefill;
  /** A saved expense to change instead of entering a new one. */
  editing?: ExpenseRow;
}

/**
 * Enters a cost that did not come out of the cash drawer: paid in cash someone was carrying, from
 * the bank, a card or online, or a bill still to pay. Cash from the drawer is recorded as a cash movement and shows up on the
 * Expenses page by itself, so it is never entered twice.
 */
export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({
  opened,
  onClose,
  prefill,
  editing,
}) => {
  const isMobile = useIsMobile();
  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  // The edit works from the freshly loaded bill: its version, what is paid and what is locked.
  const { data: detail } = useExpenseDetail(editing === undefined ? null : editing.key);
  const paidLabelId = useId();
  const cashHintId = useId();
  const { data: categories = [], isLoading: categoriesLoading } = useCashCategories(
    { forExpenses: true },
    opened
  );
  const { data: payees = [], isLoading: payeesLoading } = usePayees({}, opened);

  const [form, setForm] = useState<ExpenseFormState>(() => {
    if (editing !== undefined) return expenseToForm(editing);
    const blank = emptyExpenseForm(formatDate(new Date(), 'YYYY-MM-DD'));
    return prefill === undefined
      ? blank
      : {
          ...blank,
          date: prefill.date,
          categoryKey: prefill.categoryKey,
          itemDescription: prefill.itemDescription ?? '',
          payeeKey: prefill.payeeKey ?? null,
          amountCents: prefill.amountCents,
          paidFrom: prefill.paidFrom,
        };
  });
  const [error, setError] = useState<string | null>(null);
  /** The name of a category being added; `null` while none is. */
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const canCreateCategory = useHasPermission(PERMISSIONS.CASH_CATEGORIES_CREATE);

  const chosenCategory = categories.find((c) => c.key === form.categoryKey);
  const paidCents = detail?.expense.paidCents ?? 0;
  /** A payment that paid supplier bills pins the amount, category and payee. */
  const locked = detail !== undefined && detail.settledPaymentKeys.length > 0;
  const unchanged =
    editing !== undefined &&
    JSON.stringify(toExpenseUpdateInput(form, paidCents)) ===
      JSON.stringify(toExpenseUpdateInput(expenseToForm(editing), paidCents));

  const patch = (changes: Partial<ExpenseFormState>) => {
    setForm((current) => ({ ...current, ...changes }));
    setError(null);
  };

  const categoryItems: SearchComboboxItem[] = useMemo(
    () =>
      categories.map((c) => ({
        value: c.key,
        label: c.name,
        // Several kinds have an "Other"; the kind tells them apart.
        description: getTypeLabel(c.movementType),
        searchText: c.nameSi,
        trailing: <ProfitEffectChip reportGroup={c.reportGroup} />,
      })),
    [categories]
  );

  const payeeItems: SearchComboboxItem[] = useMemo(() => {
    const items: SearchComboboxItem[] = payees.map((p) => ({
      value: p.key,
      label: p.name,
      description: p.phone,
    }));
    if (form.payeeName && !form.payeeKey) {
      items.unshift({ value: TYPED_PAYEE, label: form.payeeName });
    }
    return items;
  }, [payees, form.payeeName, form.payeeKey]);

  const choiceButton = (choice: ExpensePaidFrom) => (
    <Button
      key={choice}
      type="button"
      variant={form.paidFrom === choice ? 'filled' : 'default'}
      {...wrappingChoiceProps(isMobile)}
      onClick={() => patch({ paidFrom: choice })}
      aria-pressed={form.paidFrom === choice}
    >
      {paidFromLabel(choice)}
    </Button>
  );

  const handleClose = () => {
    setForm(emptyExpenseForm(formatDate(new Date(), 'YYYY-MM-DD')));
    setError(null);
    setNewCategory(null);
    onClose();
  };

  const handleEdit = async (row: ExpenseRow) => {
    if (detail === undefined) return;
    const problem =
      newCategory === null
        ? validateExpenseEdit(form, chosenCategory, paidCents)
        : t('Finish adding the new category, or cancel it.');
    if (problem) {
      setError(problem);
      return;
    }
    try {
      await updateExpense.mutateAsync({
        key: row.key,
        version: detail.expense.version as number,
        input: toExpenseUpdateInput(form, paidCents),
      });
      notify.success({ title: t('Expense updated'), message: row.number });
      handleClose();
    } catch (err) {
      setError(getErrorMessage(err, t('The expense could not be saved. Please try again.')));
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (editing !== undefined) {
      await handleEdit(editing);
      return;
    }
    const problem =
      newCategory === null
        ? validateExpense(form, chosenCategory)
        : t('Finish adding the new category, or cancel it.');
    if (problem) {
      setError(problem);
      return;
    }
    try {
      const saved = await createExpense.mutateAsync(toExpenseInput(form));
      notify.success({
        title: t('Expense saved'),
        message: saved.expense.number,
      });
      handleClose();
    } catch (err) {
      setError(getErrorMessage(err, t('The expense could not be saved. Please try again.')));
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={
        <Text fw={700} size="lg">
          {editing === undefined ? t('Add Expense') : `${t('Edit Expense')} — ${editing.number}`}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="md">
          <Text size="xs" c="dimmed">
            {editing === undefined
              ? t(
                  'For costs paid in cash you were carrying, from the bank, a card or online, or a bill you will pay later. Cash taken from the drawer is recorded as a cash movement and appears here by itself.'
                )
              : t('Change the bill itself. Each payment is changed or deleted from the bill.')}
          </Text>
          {locked && (
            <Alert color="warn" variant="light">
              {t(
                'A payment on this bill paid supplier bills, so its amount, category and who was paid cannot change.'
              )}
            </Alert>
          )}

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput
              type="date"
              label={t('Date of the bill')}
              value={form.date}
              onChange={(e) => patch({ date: e.currentTarget.value })}
              required
            />
            <MoneyInput
              label={t('Amount')}
              valueCents={form.amountCents}
              onChangeCents={(cents) => patch({ amountCents: cents })}
              description={
                editing !== undefined && paidCents > 0
                  ? `${t('Not less than what is paid:')} ${formatMoney(paidCents)}`
                  : undefined
              }
              inputWrapperOrder={['label', 'input', 'description', 'error']}
              disabled={locked}
              required
            />
          </SimpleGrid>

          {newCategory === null ? (
            <Stack gap={6}>
              <SearchCombobox
                label={t('What is it for?')}
                placeholder={t('Type to search')}
                loading={categoriesLoading}
                items={categoryItems}
                value={form.categoryKey}
                onChange={(key) => patch({ categoryKey: key })}
                required
                disabled={locked}
                create={
                  canCreateCategory && !locked
                    ? {
                        labelFor: (typed) => `${t('Create')} "${typed}" ${t('as a new category')}`,
                        emptyLabel: t('Create a new category'),
                        requiresName: false,
                        onCreate: (typed) => {
                          setNewCategory(typed);
                          setError(null);
                        },
                      }
                    : undefined
                }
                noCreateHint={canCreateCategory ? undefined : t('To add a new one, ask a manager.')}
                emptyText={
                  canCreateCategory
                    ? t('No category matches. You can add it below.')
                    : t('No category matches.')
                }
              />
              <ChosenCategoryEffect category={chosenCategory} />
            </Stack>
          ) : (
            <NewExpenseCategory
              initialName={newCategory}
              expenseCategories={categories}
              onPicked={(categoryKey) => {
                patch({ categoryKey });
                setNewCategory(null);
              }}
              onCancel={() => {
                setNewCategory(null);
                setError(null);
              }}
            />
          )}

          <ItemDescriptionField
            value={form.itemDescription}
            onChange={(itemDescription) => patch({ itemDescription })}
            required={needsItemDescription(chosenCategory)}
          />

          <SearchCombobox
            label={t('Paid to (optional)')}
            description={t('Type a name, or pick someone you paid before.')}
            placeholder={t('Name of the person or company')}
            loading={payeesLoading}
            items={payeeItems}
            value={form.payeeKey ?? (form.payeeName ? TYPED_PAYEE : null)}
            onChange={(key) =>
              patch(
                key === null || key === TYPED_PAYEE
                  ? { payeeKey: null, payeeName: key === null ? '' : form.payeeName }
                  : { payeeKey: key, payeeName: '' }
              )
            }
            clearable
            disabled={locked}
            onTypedCommit={(typed) => patch({ payeeKey: null, payeeName: typed })}
            emptyText={t('No one saved yet. Type a name to use it.')}
            create={{
              labelFor: (typed) => `${t('Use')} "${typed}"`,
              emptyLabel: t('Type a name to use it'),
              requiresName: true,
              onCreate: (typed) => typed && patch({ payeeKey: null, payeeName: typed }),
            }}
          />

          {editing === undefined && (
            <Stack
              gap="xs"
              role="group"
              aria-labelledby={paidLabelId}
              aria-describedby={form.paidFrom === 'cash' ? cashHintId : undefined}
            >
              <Text id={paidLabelId} size="sm" fw={500}>
                {t('How was it paid?')}{' '}
                <Text span c="error">
                  *
                </Text>
              </Text>
              <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
                {PAYMENT_CHOICES.map(choiceButton)}
              </SimpleGrid>
              {choiceButton('unpaid')}
              {form.paidFrom === 'cash' && (
                <Text id={cashHintId} size="xs" c="dimmed">
                  {cashHint()}
                </Text>
              )}
            </Stack>
          )}

          {editing !== undefined && (
            <Text size="sm">
              {t('Paid so far')}: <b>{formatMoney(paidCents)}</b>
            </Text>
          )}

          {(form.paidFrom === 'unpaid' ||
            (editing !== undefined && form.amountCents > paidCents)) && (
            <TextInput
              type="date"
              label={t('Pay by (optional)')}
              description={t('It shows as overdue on the Expenses page after this date.')}
              value={form.dueDate}
              onChange={(e) => patch({ dueDate: e.currentTarget.value })}
            />
          )}

          <TextInput
            label={t('Bill or receipt number (optional)')}
            value={form.referenceNo}
            onChange={(e) => patch({ referenceNo: e.currentTarget.value })}
            maxLength={60}
          />
          <ExpenseNoteField value={form.note} onChange={(note) => patch({ note })} />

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
              loading={createExpense.isPending || updateExpense.isPending}
              disabled={editing !== undefined && (detail === undefined || unchanged)}
            >
              {editing === undefined ? t('Save Expense') : t('Save Changes')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};
