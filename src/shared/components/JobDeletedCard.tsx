import { Stack, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { DrawerCard, InfoRow } from '@/shared/components/drawer';
import { t } from '@/shared/i18n/t';
import { formatDateTime } from '@/shared/lib/date';
import type { JobDeletion } from '@/shared/types/jobDeletion';

/** At the top of a deleted job's panel: why it was deleted, by whom and when. */
export const JobDeletedCard = ({ deletion }: { deletion: JobDeletion }) => (
  <DrawerCard label={t('Deleted')} icon={<IconTrash size={14} />}>
    <Stack gap="xs">
      <Text size="sm" c="error" fw={600} style={{ overflowWrap: 'anywhere' }}>
        {deletion.reason}
      </Text>
      <InfoRow label={t('Deleted by')}>{deletion.deletedByName}</InfoRow>
      <InfoRow label={t('Deleted on')}>{formatDateTime(deletion.deletedAt)}</InfoRow>
    </Stack>
  </DrawerCard>
);
