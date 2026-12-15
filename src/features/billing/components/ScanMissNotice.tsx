import { t } from '@/shared/i18n/t';
import { Group, Text, Anchor } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';

export interface ScanMissNoticeProps {
  /** What was scanned or typed and matched nothing. */
  term: string;
  /** Offer quick add; `null` when this person may not use it. */
  quickAdd: { asItem: boolean; open: (term: string) => void } | null;
  /** Show the products whose names match the text instead. */
  onSearch: () => void;
}

/** The red "No product found" line under a scan box, with what to do next. */
export function ScanMissNotice({ term, quickAdd, onSearch }: ScanMissNoticeProps) {
  return (
    <Group gap={4} mt={4} px="xs" align="center">
      <IconAlertTriangle size={14} color="var(--mantine-color-error-text)" />
      <Text size="xs" c="error" fw={600}>
        {t('No product found for "')}
        {term}".
      </Text>
      <Anchor size="xs" c="brand" underline="always" onClick={onSearch}>
        {t('Search manually')}
      </Anchor>
      {quickAdd !== null && (
        <Anchor
          size="xs"
          c="brand"
          underline="always"
          data-log-id="billing.quick-add-from-miss"
          onClick={() => quickAdd.open(term)}
        >
          {quickAdd.asItem ? t('Add as new item') : t('Add as a charge')}
        </Anchor>
      )}
    </Group>
  );
}
