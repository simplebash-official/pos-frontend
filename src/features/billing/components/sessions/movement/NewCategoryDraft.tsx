import type { ReactNode } from 'react';
import { Button, Group, Paper, Stack, Text, TextInput } from '@mantine/core';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import type { CashCategory } from '../../../types';

export const CATEGORY_NAME_MAX = 40;

export interface NewCategoryDraftProps {
  name: string;
  onNameChange: (name: string) => void;
  error: string | null;
  /** Categories the shop already has with a close name. */
  similar: CashCategory[];
  /** Picking one of those drops the draft. */
  onUseExisting: (category: CashCategory) => void;
  onCancel: () => void;
  onConfirm: () => void;
  saving: boolean;
  /** What else this form asks about the new category, shown above the buttons. */
  children?: ReactNode;
}

/**
 * The inline confirmation of a new cash category: its name, a warning when it looks like an
 * existing one, and whatever else the form needs to know. Enter confirms the category and
 * never submits the form around it.
 */
export const NewCategoryDraft = ({
  name,
  onNameChange,
  error,
  similar,
  onUseExisting,
  onCancel,
  onConfirm,
  saving,
  children,
}: NewCategoryDraftProps) => {
  const isMobile = useIsMobile();
  return (
    <Paper withBorder p="sm" data-testid="new-category-confirm">
      <Stack gap="sm">
        <TextInput
          label={t('Name of the new category')}
          required
          value={name}
          onChange={(e) => onNameChange(e.currentTarget.value)}
          maxLength={CATEGORY_NAME_MAX}
          error={error}
          autoFocus={!isMobile}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onConfirm();
            }
          }}
        />

        {similar.length > 0 && (
          <Stack gap={4}>
            <Text size="xs" c="dimmed">
              {t('This looks like one you already have:')}
            </Text>
            <Group gap="xs">
              {similar.map((c) => (
                <Button
                  key={c.key}
                  size="xs"
                  variant="light"
                  h={isMobile ? 44 : undefined}
                  onClick={() => onUseExisting(c)}
                >
                  {t('Use')} {c.name}
                </Button>
              ))}
            </Group>
          </Stack>
        )}

        {children}

        <Group justify="flex-end" gap="sm">
          <Button
            variant="default"
            h={isMobile ? 44 : undefined}
            onClick={onCancel}
            disabled={saving}
          >
            {t('Cancel')}
          </Button>
          <Button h={isMobile ? 44 : undefined} onClick={onConfirm} loading={saving}>
            {t('Use this category')}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
};
