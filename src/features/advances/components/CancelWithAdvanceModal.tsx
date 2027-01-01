import { useState } from 'react';
import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { formatMoney } from '@/shared/calculations/currency';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { useJobAdvances } from '../hooks/useAdvances';
import { heldTotal, isHeld } from '../lib/advanceView';
import { HeldAdvances } from './HeldAdvances';

export interface CancelWithAdvanceModalProps {
  /** The job being cancelled; `null` while closed. */
  jobKey: string | null;
  /** Cancel the job and leave any money still held with the customer. */
  onCancelJob: () => void;
  onClose: () => void;
}

/**
 * Shown when a job that holds a customer's advance is being cancelled. Cancelling never touches
 * money, so the person chooses for each advance: pay it back, keep it for the shop, or leave it
 * held for the customer's next bill.
 */
export const CancelWithAdvanceModal = ({
  jobKey,
  onCancelJob,
  onClose,
}: CancelWithAdvanceModalProps) => {
  const isMobile = useIsMobile();
  const advances = useJobAdvances(jobKey);
  const [nestedOpen, setNestedOpen] = useState(false);
  const held = advances.data === undefined ? [] : advances.data.advances.filter(isHeld);

  return (
    <Modal
      opened={jobKey !== null}
      onClose={onClose}
      closeOnEscape={!nestedOpen}
      title={
        <Text fw={700} size="lg">
          {t('This job has money held')}
        </Text>
      }
      size="md"
      centered
      fullScreen={isMobile}
      zIndex={400}
    >
      <Stack gap="md">
        <Alert color="warn" variant="light" icon={<IconAlertTriangle size={16} />}>
          {t('The customer paid')} {formatMoney(heldTotal(held))}{' '}
          {t('in advance. Cancelling the job does not give it back. Choose what happens to it.')}
        </Alert>
        <HeldAdvances held={held} onNestedWindowChange={setNestedOpen} />
        <Group justify="flex-end" mt="md" gap="sm">
          <Button variant="default" onClick={onClose} h={isMobile ? 44 : undefined}>
            {t('Back')}
          </Button>
          <Button
            color="error"
            h={isMobile ? 44 : undefined}
            onClick={onCancelJob}
            data-log-id="advances.cancel-job"
          >
            {held.length === 0 ? t('Cancel the Job') : t('Cancel the Job, Keep Money Held')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
