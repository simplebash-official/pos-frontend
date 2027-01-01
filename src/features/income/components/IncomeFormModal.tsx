import React, { useMemo, useState } from 'react';
import { Alert, Button, Group, Modal, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { notify } from '@/shared/notify';
import { IconAlertCircle } from '@tabler/icons-react';
import { getDeviceId } from '@/api/deviceId';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { ChosenCategoryEffect, ProfitEffectChip } from '@/shared/components/ProfitEffectChip';
import { SearchCombobox, type SearchComboboxItem } from '@/shared/components/SearchCombobox';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { getErrorMessage } from '@/shared/lib/error';
import { formatDate } from '@/shared/lib/date';
import { t } from '@/shared/i18n/t';
import { SessionClosingAlert } from '@/features/billing/components/sessions/SessionClosingAlert';
import { useCashCategories, usePayees } from '@/features/billing/hooks/useCashLookups';
import {
  useCreateCashMovement,
  useCurrentSession,
} from '@/features/billing/hooks/useRegisterSession';
import { handleSessionClosingError } from '@/features/billing/lib/sessionClosing';
import { ITEM_DESCRIPTION_MAX } from '@/features/expenses/lib/itemDescription';
import { wrappingChoiceProps } from '@/features/expenses/lib/expenseView';
import { ExpenseNoteField } from '@/features/expenses/components/ExpenseTextFields';
import { formatPhone } from '@/shared/lib/phone';
import { useCreateIncome } from '../hooks/useIncome';
import {
  emptyIncomeForm,
  toIncomeSubmission,
  validateIncome,
  type IncomeFormState,
} from '../lib/incomeForm';
import type { ReceivedInto } from '../types';
import { NewIncomeCategory } from './NewIncomeCategory';

/** A name typed instead of picked; stands in for a payer in the list until it is saved. */
const TYPED_PAYEE = '__typed__';

const SOURCES: Array<{ source: ReceivedInto; label: () => string }> = [
  { source: 'drawer', label: () => t('Cash drawer') },
  { source: 'cash', label: () => t('Cash (not in the drawer)') },
  { source: 'bank', label: () => t('Bank') },
  { source: 'card', label: () => t('Card') },
  { source: 'online', label: () => t('Online') },
];

const today = () => formatDate(new Date(), 'YYYY-MM-DD');

export interface IncomeFormModalProps {
  opened: boolean;
  onClose: () => void;
}

/**
 * Enters money received that is not a sale: cash put into the drawer, cash kept outside it, or
 * money paid into the bank, onto a card or online. Drawer cash is saved as the drawer's "Add cash"
 * movement, which the Income page reads in, so it is never entered twice.
 */
export const IncomeFormModal: React.FC<IncomeFormModalProps> = ({ opened, onClose }) => {
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const createIncome = useCreateIncome();
  const createMovement = useCreateCashMovement();
  const terminalId = getDeviceId();
  const { session } = useCurrentSession(terminalId);
  const shiftClosing = session?.status === 'closing';
  const shiftOpen = session !== null && !shiftClosing;
  const canCreateCategory = useHasPermission(PERMISSIONS.CASH_CATEGORIES_MANAGE);
  const { data: categories = [], isLoading: categoriesLoading } = useCashCategories(
    { forIncome: true },
    opened
  );
  const { data: payees = [], isLoading: payeesLoading } = usePayees({}, opened);

  const [form, setForm] = useState<IncomeFormState>(() => emptyIncomeForm(today()));
  const [error, setError] = useState<string | null>(null);
  /** The name of a category being added; `null` while none is. */
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const toDrawer = form.receivedInto === 'drawer';

  const patch = (changes: Partial<IncomeFormState>) => {
    setForm((current) => ({ ...current, ...changes }));
    setError(null);
  };

  const categoryItems: SearchComboboxItem[] = useMemo(
    () =>
      categories.map((c) => ({
        value: c.key,
        label: c.name,
        searchText: c.nameSi,
        trailing: <ProfitEffectChip reportGroup={c.reportGroup} />,
      })),
    [categories]
  );

  const payeeItems: SearchComboboxItem[] = useMemo(() => {
    const items: SearchComboboxItem[] = payees.map((p) => ({
      value: p.key,
      label: p.name,
      description: p.phone && formatPhone(p.phone),
    }));
    if (form.payeeName && !form.payeeKey) {
      items.unshift({ value: TYPED_PAYEE, label: form.payeeName });
    }
    return items;
  }, [payees, form.payeeName, form.payeeKey]);

  const choose = (source: ReceivedInto) => {
    // Drawer cash is recorded today and takes no reference, so those two fields are set to match
    // rather than left holding something that would be refused.
    patch(
      source === 'drawer'
        ? { receivedInto: source, date: today(), referenceNo: '' }
        : { receivedInto: source }
    );
  };

  const handleClose = () => {
    setForm(emptyIncomeForm(today()));
    setError(null);
    setNewCategory(null);
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem =
      newCategory === null
        ? validateIncome(form, today())
        : t('Finish adding the new category, or cancel it.');
    if (problem) {
      setError(problem);
      return;
    }
    if (toDrawer && shiftClosing) {
      setError(
        t(
          'A register cash count is in progress. Cash cannot be added to the drawer until the count finishes or is cancelled.'
        )
      );
      return;
    }
    const submission = toIncomeSubmission(form, { terminalId, sessionKey: session?.key });
    try {
      const number =
        submission.kind === 'ledger'
          ? (await createIncome.mutateAsync(submission.input)).number
          : (await createMovement.mutateAsync(submission.input)).movementNumber;
      notify.success({ title: t('Income saved'), message: number });
      handleClose();
    } catch (err) {
      const closingMessage = handleSessionClosingError(err, queryClient, {
        fallbackMessage: t(
          'A register cash count is in progress. Cash cannot be added to the drawer until the count finishes or is cancelled.'
        ),
      });
      setError(
        closingMessage ??
          getErrorMessage(err, t('The income could not be saved. Please try again.'))
      );
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={
        <Text fw={700} size="lg">
          {t('Record Income')}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="md">
          <Text size="xs" c="dimmed">
            {t(
              'For money that is not a sale. Cash put into the drawer is added to your register; anything else is recorded here.'
            )}
          </Text>

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput
              type="date"
              label={t('Date received')}
              value={form.date}
              onChange={(e) => patch({ date: e.currentTarget.value })}
              disabled={toDrawer}
              required
            />
            <MoneyInput
              label={t('Amount')}
              valueCents={form.amountCents}
              onChangeCents={(cents) => patch({ amountCents: cents })}
              required
            />
          </SimpleGrid>

          {toDrawer && (
            <Text size="xs" c="dimmed" mt={-8}>
              {t('Cash put into the drawer is recorded today.')}
            </Text>
          )}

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
                create={
                  canCreateCategory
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
              <ChosenCategoryEffect category={categories.find((c) => c.key === form.categoryKey)} />
            </Stack>
          ) : (
            <NewIncomeCategory
              initialName={newCategory}
              incomeCategories={categories}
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

          <TextInput
            label={t('What exactly was it received for?')}
            placeholder={t('e.g. Old laptops sold for scrap')}
            value={form.itemDescription}
            onChange={(e) => patch({ itemDescription: e.currentTarget.value })}
            maxLength={ITEM_DESCRIPTION_MAX}
            required
          />

          <SearchCombobox
            label={t('Received from (optional)')}
            description={t('Type a name, or pick someone you received from before.')}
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
            onTypedCommit={(typed) => patch({ payeeKey: null, payeeName: typed })}
            emptyText={t('No one saved yet. Type a name to use it.')}
            create={{
              labelFor: (typed) => `${t('Use')} "${typed}"`,
              emptyLabel: t('Type a name to use it'),
              requiresName: true,
              onCreate: (typed) => typed && patch({ payeeKey: null, payeeName: typed }),
            }}
          />

          <Stack gap="xs">
            <Text size="sm" fw={500} id="income-received-into">
              {t('Where did the money go?')}
              <RequiredMark />
            </Text>
            {/* Cash twice as wide on the first row, then three equal buttons: no label has to wrap. */}
            <div
              role="group"
              aria-labelledby="income-received-into"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
                gap: 'var(--mantine-spacing-xs)',
              }}
            >
              {SOURCES.map((option) => (
                <Button
                  key={option.source}
                  type="button"
                  variant={form.receivedInto === option.source ? 'filled' : 'default'}
                  {...wrappingChoiceProps(isMobile)}
                  mih={isMobile ? 44 : 40}
                  style={{
                    gridColumn:
                      option.source === 'drawer' || option.source === 'cash' ? 'span 3' : 'span 2',
                  }}
                  onClick={() => choose(option.source)}
                  aria-pressed={form.receivedInto === option.source}
                >
                  {option.label()}
                </Button>
              ))}
            </div>
            {form.receivedInto === 'cash' && (
              <Text size="xs" c="dimmed">
                {t(
                  'Cash you received and kept outside the drawer. Your drawer, bank, card and online balances do not change.'
                )}
              </Text>
            )}
            {toDrawer &&
              (shiftClosing ? (
                <SessionClosingAlert
                  message={t(
                    'A register cash count is in progress. Cash cannot be added to the drawer until the count finishes or is cancelled.'
                  )}
                />
              ) : (
                <Text size="xs" c="dimmed">
                  {shiftOpen
                    ? t('The cash is added to the open shift now.')
                    : t('No shift is open, so the cash is added to the drawer between shifts.')}
                </Text>
              ))}
          </Stack>

          <TextInput
            label={t('Reference number (optional)')}
            value={form.referenceNo}
            onChange={(e) => patch({ referenceNo: e.currentTarget.value })}
            disabled={toDrawer}
            maxLength={60}
          />
          {toDrawer && (
            <Text size="xs" c="dimmed" mt={-8}>
              {t('Cash put into the drawer takes no reference number.')}
            </Text>
          )}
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
              loading={createIncome.isPending || createMovement.isPending}
            >
              {t('Save Income')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};
