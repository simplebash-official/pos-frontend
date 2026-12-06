import { useState } from 'react';
import { Group, Text } from '@mantine/core';
import { NewCategoryDraft } from '@/features/billing/components/sessions/movement/NewCategoryDraft';
import {
  useCreateCashCategory,
  useSimilarCashCategories,
} from '@/features/billing/hooks/useCashLookups';
import type { CashCategory } from '@/features/billing/types';
import { validateCategoryName } from '@/features/settings/lib/categoryAdmin';
import { ProfitEffectChip } from '@/shared/components/ProfitEffectChip';
import { getErrorMessage } from '@/shared/lib/error';
import { t } from '@/shared/i18n/t';

export interface NewIncomeCategoryProps {
  /** The name typed in the search box. */
  initialName: string;
  /** The categories an income can be filed under, to offer a close one instead. */
  incomeCategories: CashCategory[];
  /** An existing or newly added category was picked. */
  onPicked: (categoryKey: string) => void;
  onCancel: () => void;
}

/**
 * Adds an income category from the income form. Money filed under it always adds to profit, so
 * unlike a cost there is no kind to pick: it is an "Add cash" category that counts as other income.
 */
export const NewIncomeCategory = ({
  initialName,
  incomeCategories,
  onPicked,
  onCancel,
}: NewIncomeCategoryProps) => {
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState<string | null>(null);
  const similar = useSimilarCashCategories('add_cash', name.trim());
  const createCategory = useCreateCashCategory();

  // The server matches every "Add cash" category; only those an income can use are close.
  const close = (similar.data ?? []).filter((c) =>
    incomeCategories.some((listed) => listed.key === c.key)
  );

  const confirm = async () => {
    const problem = validateCategoryName(name);
    setNameError(problem);
    if (problem !== null) return;
    try {
      const created = await createCategory.mutateAsync({
        movementType: 'add_cash',
        name: name.trim(),
        reportGroup: 'other_income',
      });
      onPicked(created.key);
    } catch (err) {
      setNameError(getErrorMessage(err));
    }
  };

  return (
    <NewCategoryDraft
      name={name}
      onNameChange={(next) => {
        setName(next);
        setNameError(null);
      }}
      error={nameError}
      similar={close}
      onUseExisting={(category) => onPicked(category.key)}
      onCancel={onCancel}
      onConfirm={() => void confirm()}
      saving={createCategory.isPending}
    >
      <Group gap="xs">
        <ProfitEffectChip reportGroup="other_income" />
        <Text size="xs" c="dimmed">
          {t('It will also be offered when you add cash to the drawer.')}
        </Text>
      </Group>
    </NewCategoryDraft>
  );
};
