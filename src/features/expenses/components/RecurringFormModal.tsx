import React, { useId, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Group,
  Modal,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  rem,
} from '@mantine/core';
import { notify } from '@/shared/notify';
import { IconAlertCircle } from '@tabler/icons-react';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { ChosenCategoryEffect, ProfitEffectChip } from '@/shared/components/ProfitEffectChip';
import { SearchCombobox, type SearchComboboxItem } from '@/shared/components/SearchCombobox';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { getErrorMessage } from '@/shared/lib/error';
import { t } from '@/shared/i18n/t';
import { useCashCategories, usePayees } from '@/features/billing/hooks/useCashLookups';
import { savedPayeeType } from '@/features/billing/lib/savedPayee';
import { getTypeLabel } from '@/features/billing/components/sessions/movement/movementTypes';
import { formatPhone } from '@/shared/lib/phone';
import { useCreateRecurringExpense, useUpdateRecurringExpense } from '../hooks/useRecurring';
import { cashHint, paidFromLabel, wrappingChoiceProps } from '../lib/expenseView';
import { fromTemplate, validateRecurring, type RecurringFormState } from '../lib/recurringForm';
import { needsItemDescription } from '../lib/itemDescription';
import { ExpenseNoteField, ItemDescriptionField } from './ExpenseTextFields';
import type { RecurringExpense } from '../types';

const PAID_FROM_CHOICES: RecurringExpense['paidFrom'][] = [
  'drawer',
  'cash',
  'bank',
  'card',
  'online',
];

export interface RecurringFormModalProps {
  opened: boolean;
  onClose: () => void;
  /** The bill being changed; leave out to add a new one. */
  editing?: RecurringExpense;
}

/** Adds a regular bill (rent, electricity...) or changes one. The what and who of a bill cannot change. */
export const RecurringFormModal: React.FC<RecurringFormModalProps> = ({
  opened,
  onClose,
  editing,
}) => {
  const isMobile = useIsMobile();
  const create = useCreateRecurringExpense();
  const update = useUpdateRecurringExpense();
  const paidLabelId = useId();
  const cashHintId = useId();
  const { data: categories = [], isLoading: categoriesLoading } = useCashCategories(
    { forExpenses: true },
    opened
  );
  const { data: payees = [], isLoading: payeesLoading } = usePayees({}, opened);
  const [form, setForm] = useState<RecurringFormState>(() => fromTemplate(editing));
  const [error, setError] = useState<string | null>(null);

  const chosenCategory = categories.find((c) => c.key === form.categoryKey);
  const payeeType = savedPayeeType(chosenCategory?.movementType);

  const patch = (changes: Partial<RecurringFormState>) => {
    setForm((current) => ({ ...current, ...changes }));
    setError(null);
  };

  const categoryItems: SearchComboboxItem[] = useMemo(
    () =>
      categories.map((c) => ({
        value: c.key,
        label: c.name,
        description: getTypeLabel(c.movementType),
        searchText: c.nameSi,
        trailing: <ProfitEffectChip reportGroup={c.reportGroup} />,
      })),
    [categories]
  );
  const payeeItems: SearchComboboxItem[] = useMemo(
    () =>
      payees
        .filter((p) => payeeType === undefined || p.payeeType === payeeType)
        .map((p) => ({
          value: p.key,
          label: p.name,
          description: p.phone && formatPhone(p.phone),
        })),
    [payees, payeeType]
  );

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = validateRecurring(form, chosenCategory);
    if (problem) {
      setError(problem);
      return;
    }
    const schedule = {
      amountCents: form.amountCents,
      dueDay: form.dueDay as number,
      remindDaysBefore: form.remindDaysBefore as number,
      paidFrom: form.paidFrom as RecurringExpense['paidFrom'],
    };
    const itemDescription = form.itemDescription.trim();
    const note = form.note.trim();
    try {
      if (editing) {
        // Sent even when empty, so that emptying a box clears it.
        await update.mutateAsync({
          key: editing.key,
          input: { ...schedule, itemDescription, note },
        });
      } else {
        await create.mutateAsync({
          ...schedule,
          itemDescription: itemDescription || undefined,
          note: note || undefined,
          categoryKey: form.categoryKey as string,
          payeeKey: form.payeeKey ?? undefined,
        });
      }
      notify.success({ title: t('Regular bill saved'), message: '' });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, t('The regular bill could not be saved. Please try again.')));
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          {editing ? t('Change Regular Bill') : t('Add Regular Bill')}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
    >
      <form onSubmit={submit} noValidate>
        <Stack gap="md">
          <Text size="xs" c="dimmed">
            {t(
              'A bill you pay every month, like shop rent or electricity. You will get a reminder before it falls due.'
            )}
          </Text>
          <Stack gap={6}>
            <SearchCombobox
              label={t('What is it for?')}
              placeholder={t('Type to search')}
              loading={categoriesLoading}
              items={categoryItems}
              value={form.categoryKey}
              onChange={(key) => patch({ categoryKey: key, payeeKey: null })}
              disabled={editing !== undefined}
              required
              emptyText={t('No category matches.')}
            />
            <ChosenCategoryEffect category={chosenCategory} />
          </Stack>
          <ItemDescriptionField
            value={form.itemDescription}
            onChange={(value) => patch({ itemDescription: value })}
            required={needsItemDescription(chosenCategory)}
          />
          <SearchCombobox
            label={t('Paid to (optional)')}
            placeholder={t('Type to search')}
            loading={payeesLoading}
            items={payeeItems}
            value={form.payeeKey}
            onChange={(key) => patch({ payeeKey: key })}
            disabled={editing !== undefined}
            clearable
            emptyText={t('No one saved yet.')}
          />
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <MoneyInput
              label={t('Usual amount')}
              valueCents={form.amountCents}
              onChangeCents={(cents) => patch({ amountCents: cents })}
              required
            />
            <NumberInput
              label={t('Due on day of month')}
              value={form.dueDay}
              onChange={(v) => patch({ dueDay: typeof v === 'number' ? v : '' })}
              min={1}
              max={31}
              allowDecimal={false}
              required
              styles={isMobile ? { input: { minHeight: rem(44) } } : undefined}
            />
            <NumberInput
              label={t('Remind me days before')}
              value={form.remindDaysBefore}
              onChange={(v) => patch({ remindDaysBefore: typeof v === 'number' ? v : '' })}
              min={0}
              max={30}
              allowDecimal={false}
              required
              styles={isMobile ? { input: { minHeight: rem(44) } } : undefined}
            />
          </SimpleGrid>
          <Stack
            gap="xs"
            role="group"
            aria-labelledby={paidLabelId}
            aria-describedby={form.paidFrom === 'cash' ? cashHintId : undefined}
          >
            <Text id={paidLabelId} size="sm" fw={500}>
              {t('Usually paid from')}
              <RequiredMark />
            </Text>
            <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="xs">
              {PAID_FROM_CHOICES.map((choice) => (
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
              ))}
            </SimpleGrid>
            {form.paidFrom === 'cash' && (
              <Text id={cashHintId} size="xs" c="dimmed">
                {cashHint()}
              </Text>
            )}
          </Stack>
          <ExpenseNoteField value={form.note} onChange={(value) => patch({ note: value })} />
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
            <Button variant="default" onClick={onClose} type="button">
              {t('Cancel')}
            </Button>
            <Button type="submit" color="brand" loading={create.isPending || update.isPending}>
              {t('Save Regular Bill')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};
