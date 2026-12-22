import { useNavigate } from 'react-router-dom';
import { Alert, Button, Stack, Text } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { ROUTES } from '@/constants/routes';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';

/** Why cash or card money cannot be taken right now, and the way to fix it. */
export const AdvanceShiftAlert = ({ shiftCounting }: { shiftCounting: boolean }) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  return (
    <Alert
      color="warn"
      variant="light"
      icon={<IconLock size={16} />}
      title={shiftCounting ? t('A cash count is in progress') : t('Open a shift first')}
    >
      <Stack gap="xs" align="flex-start">
        <Text size="sm">
          {shiftCounting
            ? t('Cash and card advances can be taken once the count finishes.')
            : t('Cash and card money goes into the drawer, so a shift must be open.')}
        </Text>
        {!shiftCounting && (
          <Button
            type="button"
            size="compact-sm"
            variant="light"
            h={isMobile ? 44 : 36}
            onClick={() => navigate(ROUTES.SHIFTS)}
          >
            {t('Open a shift')}
          </Button>
        )}
      </Stack>
    </Alert>
  );
};
