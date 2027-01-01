import { useState } from 'react';
import { Alert, Button, Skeleton, Stack, Text } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { ChoiceCard, ChoiceGroup } from '@/shared/components/ChoiceCard';
import { NewCategoryDraft } from '@/features/billing/components/sessions/movement/NewCategoryDraft';
import {
  getTypeHint,
  getTypeLabel,
} from '@/features/billing/components/sessions/movement/movementTypes';
import {
  useCashCategoryKinds,
  useCreateCashCategory,
  useSimilarCashCategories,
} from '@/features/billing/hooks/useCashLookups';
import type { CashCategory, CashMovementType } from '@/features/billing/types';
import { validateCategoryName } from '@/features/settings/lib/categoryAdmin';
import { ProfitEffectChip } from '@/shared/components/ProfitEffectChip';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { getErrorMessage } from '@/shared/lib/error';
import { t } from '@/shared/i18n/t';

export interface NewExpenseCategoryProps {
  /** The name typed in the search box. */
  initialName: string;
  /** The categories an expense can be filed under, to offer a close one instead. */
  expenseCategories: CashCategory[];
  /** An existing or newly added category was picked. */
  onPicked: (categoryKey: string) => void;
  onCancel: () => void;
}

/**
 * Adds a cost category from the expense form. The kind of cost decides how it counts in
 * profit, so the person picks it themselves: nothing is chosen for them.
 */
export const NewExpenseCategory = ({
  initialName,
  expenseCategories,
  onPicked,
  onCancel,
}: NewExpenseCategoryProps) => {
  const isMobile = useIsMobile();
  const [name, setName] = useState(initialName);
  const [kind, setKind] = useState<CashMovementType | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [kindError, setKindError] = useState<string | null>(null);
  const kinds = useCashCategoryKinds();
  const similar = useSimilarCashCategories(kind, name.trim());
  const createCategory = useCreateCashCategory();

  const close = (similar.data ?? []).filter((c) =>
    expenseCategories.some((listed) => listed.key === c.key)
  );

  const confirm = async () => {
    const problem = validateCategoryName(name);
    setNameError(problem);
    setKindError(kind === null ? t('Pick what kind of cost it is.') : null);
    if (problem !== null || kind === null) return;
    try {
      const created = await createCategory.mutateAsync({ movementType: kind, name: name.trim() });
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
      <Stack gap={6}>
        <Text size="sm" fw={500}>
          {t('What kind of cost is it?')}
          <RequiredMark />
        </Text>
        {kinds.isPending ? (
          <Skeleton h={132} />
        ) : kinds.isError ? (
          <Alert color="error" icon={<IconAlertCircle size={16} />}>
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{getErrorMessage(kinds.error)}</Text>
              <Button
                variant="default"
                h={isMobile ? 44 : undefined}
                onClick={() => void kinds.refetch()}
              >
                {t('Try again')}
              </Button>
            </Stack>
          </Alert>
        ) : (
          <ChoiceGroup label={t('What kind of cost is it?')}>
            <Stack gap="xs">
              {kinds.data
                .filter((option) => option.forExpenses)
                .map((option) => (
                  <ChoiceCard
                    key={option.movementType}
                    label={getTypeLabel(option.movementType)}
                    hint={getTypeHint(option.movementType)}
                    footer={<ProfitEffectChip reportGroup={option.reportGroup} />}
                    selected={kind === option.movementType}
                    allowed
                    tall={isMobile}
                    onSelect={() => {
                      setKind(option.movementType);
                      setKindError(null);
                    }}
                  />
                ))}
            </Stack>
          </ChoiceGroup>
        )}
        {kindError !== null && (
          <Text size="xs" c="error" role="alert">
            {kindError}
          </Text>
        )}
      </Stack>
    </NewCategoryDraft>
  );
};
