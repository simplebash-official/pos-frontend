import { Alert, Checkbox, Stack, Text } from '@mantine/core';
import { t } from '@/shared/i18n/t';

export interface PaidMonthQuestionProps {
  /** The server's words on what is already paid for the month. */
  message: string;
  /** Whether the person said this is another payment. */
  confirmed: boolean;
  onConfirmedChange: (confirmed: boolean) => void;
}

/** Asked after the server found the month of a saved rent or bill already paid elsewhere. */
export const PaidMonthQuestion = ({
  message,
  confirmed,
  onConfirmedChange,
}: PaidMonthQuestionProps) => (
  <Alert color="warn" variant="light" title={t('This month is already paid')}>
    <Stack gap="xs">
      <Text size="sm">{message}</Text>
      <Checkbox
        label={t('This is another payment')}
        checked={confirmed}
        onChange={(e) => onConfirmedChange(e.currentTarget.checked)}
      />
    </Stack>
  </Alert>
);
