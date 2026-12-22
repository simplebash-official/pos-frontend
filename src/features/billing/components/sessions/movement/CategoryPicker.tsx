import { useMemo, useState } from 'react';
import { Badge, Checkbox, Group, Stack, Text, rem } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { ProfitEffectChip, StockCategoryNote } from '@/shared/components/ProfitEffectChip';
import { SearchCombobox } from '@/shared/components/SearchCombobox';
import { getErrorMessage } from '@/shared/lib/error';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { useCreateCashCategory, useSimilarCashCategories } from '../../../hooks/useCashLookups';
import type { CashCategory, CashMovementType } from '../../../types';
import { ChoiceCard, ChoiceGroup } from '@/shared/components/ChoiceCard';
import { CATEGORY_NAME_MAX, NewCategoryDraft } from './NewCategoryDraft';

/** How many of the shop's most used categories get a one-tap chip. */
const CHIP_COUNT = 5;
const NAME_MIN = 2;

export interface CategoryChoice {
  categoryKey: string | null;
  /** Set only when the shop chose to use a new name once instead of saving it. */
  customLabel: string;
}

export interface CategoryPickerProps {
  movementType: CashMovementType;
  /** The type's categories, best first, as the server ranks them. */
  categories: CashCategory[];
  loading: boolean;
  value: CategoryChoice;
  onChange: (choice: CategoryChoice) => void;
  /** Whether this person may add a category for this kind of payment. */
  canCreate: boolean;
  /** Called after a category is chosen by creating it, so the form can move on to the amount. */
  onCreated: () => void;
  error?: string | null;
}

/**
 * Picks what a cash movement is for. The shop's five most used categories are one tap; "More"
 * opens the full searchable list, whose pinned footer adds a new category on the spot. A new
 * name is confirmed inline: warned when it looks like an existing one, and either saved for
 * next time or used just this once (filed under the kind's "Other" with the name as a label).
 */
export const CategoryPicker = ({
  movementType,
  categories,
  loading,
  value,
  onChange,
  canCreate,
  onCreated,
  error,
}: CategoryPickerProps) => {
  const isMobile = useIsMobile();
  const [showMore, setShowMore] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [saveForFuture, setSaveForFuture] = useState(true);
  const [draftError, setDraftError] = useState<string | null>(null);
  const createCategory = useCreateCashCategory();

  const trimmed = (draftName ?? '').trim();
  const similar = useSimilarCashCategories(movementType, draftName === null ? '' : trimmed);
  const other = categories.find((c) => c.isSystem && c.name === 'Other');
  const chosen = categories.find((c) => c.key === value.categoryKey);

  const chips = useMemo(() => {
    const top = categories.slice(0, CHIP_COUNT);
    return chosen && !top.some((c) => c.key === chosen.key) ? [...top, chosen] : top;
  }, [categories, chosen]);

  const select = (key: string) => {
    onChange({ categoryKey: key, customLabel: '' });
    setShowMore(false);
  };

  const openDraft = (typed: string) => {
    setDraftName(typed);
    setSaveForFuture(true);
    setDraftError(null);
  };

  const closeDraft = () => {
    setDraftName(null);
    setDraftError(null);
  };

  const saveDraft = async () => {
    if (trimmed.length < NAME_MIN || trimmed.length > CATEGORY_NAME_MAX) {
      setDraftError(t('A category name needs 2 to 40 letters.'));
      return;
    }
    if (!saveForFuture && other) {
      onChange({ categoryKey: other.key, customLabel: trimmed });
      closeDraft();
      setShowMore(false);
      return;
    }
    try {
      const created = await createCategory.mutateAsync({ movementType, name: trimmed });
      onChange({ categoryKey: created.key, customLabel: '' });
      closeDraft();
      setShowMore(false);
      onCreated();
    } catch (err) {
      setDraftError(getErrorMessage(err));
    }
  };

  return (
    <Stack gap="xs">
      <ChoiceGroup label={t('Pick one')}>
        <Group gap="xs" data-testid="category-chips">
          {chips.map((c) => {
            const selected = c.key === value.categoryKey;
            const label =
              selected && value.customLabel ? `${c.name}: ${value.customLabel}` : c.name;
            return (
              <div key={c.key} style={{ flex: isMobile ? '1 1 100%' : '0 1 auto' }}>
                <ChoiceCard
                  label={label}
                  selected={selected}
                  allowed
                  tall={isMobile}
                  onSelect={() => select(c.key)}
                  footer={<ProfitEffectChip reportGroup={c.reportGroup} />}
                  trailing={
                    c.reviewStatus === 'needs_review' ? (
                      <Badge size="xs" variant="light" ml={6}>
                        {t('New')}
                      </Badge>
                    ) : undefined
                  }
                />
              </div>
            );
          })}
          <button
            type="button"
            className="choice-card choice-more"
            style={{ width: isMobile ? '100%' : 'auto', minHeight: isMobile ? rem(56) : rem(44) }}
            onClick={() => setShowMore((open) => !open)}
            aria-expanded={showMore}
          >
            <IconPlus size={16} aria-hidden />
            <Text size="sm" fw={600} component="span">
              {t('More')}
            </Text>
          </button>
        </Group>
      </ChoiceGroup>

      {chosen?.reportGroup === 'purchases' && <StockCategoryNote />}

      {showMore && draftName === null && (
        <SearchCombobox
          label={t('Find a category')}
          placeholder={t('Type to search')}
          loading={loading}
          items={categories.map((c) => ({
            value: c.key,
            label: c.name,
            searchText: c.nameSi,
            trailing: <ProfitEffectChip reportGroup={c.reportGroup} />,
          }))}
          value={value.categoryKey}
          onChange={(key) => key && select(key)}
          create={
            canCreate
              ? {
                  labelFor: (typed) => `${t('Create')} "${typed}" ${t('as a new category')}`,
                  emptyLabel: t('Create a new category'),
                  requiresName: false,
                  onCreate: openDraft,
                }
              : undefined
          }
          noCreateHint={canCreate ? undefined : t('To add a new one, ask a manager.')}
          emptyText={t('No category matches. You can add it below.')}
          autoFocus={!isMobile}
        />
      )}

      {draftName !== null && (
        <NewCategoryDraft
          name={draftName}
          onNameChange={(name) => {
            setDraftName(name);
            setDraftError(null);
          }}
          error={draftError}
          similar={similar.data ?? []}
          onUseExisting={(category) => {
            select(category.key);
            closeDraft();
          }}
          onCancel={closeDraft}
          onConfirm={() => void saveDraft()}
          saving={createCategory.isPending}
        >
          {other && (
            <Checkbox
              label={t('Save for future use')}
              description={
                saveForFuture
                  ? t('It will be in the list next time.')
                  : t('It is used for this payment only.')
              }
              checked={saveForFuture}
              onChange={(e) => setSaveForFuture(e.currentTarget.checked)}
            />
          )}
        </NewCategoryDraft>
      )}

      {error && (
        <Text size="xs" c="error">
          {error}
        </Text>
      )}
    </Stack>
  );
};
