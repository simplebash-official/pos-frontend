import { Button, Stack, Text } from '@mantine/core';
import { t } from '@/shared/i18n/t';
import { getErrorMessage } from '@/shared/lib/error';

export interface DrawerBoxErrorProps {
  /** What could not be loaded, in plain words. */
  message: string;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}

/** A row of a `.drawer-box` whose data could not be read: why, and a way to try again. */
export const DrawerBoxError = ({ message, error, retrying, onRetry }: DrawerBoxErrorProps) => (
  <div className="drawer-box-row" role="alert">
    <Stack gap="xs" align="flex-start">
      <Text size="sm" c="error">
        {`${message}: ${getErrorMessage(error)}`}
      </Text>
      <Button variant="default" size="xs" loading={retrying} onClick={onRetry}>
        {t('Try again')}
      </Button>
    </Stack>
  </div>
);
