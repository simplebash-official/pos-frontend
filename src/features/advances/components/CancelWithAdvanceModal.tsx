import { useState } from 'react';
import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { formatMoney } from '@/shared/calculations/currency';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { useJobAdvances } from '../hooks/useAdvances';
import { heldTotal, isHeld } from '../lib/advanceView';
import { AdvanceList } from './AdvanceList';
import { AdvanceReceiptModal } from './AdvanceReceiptModal';
import { SettleAdvanceModal, type SettleAdvanceTarget } from './SettleAdvanceModal';
import type { Advance } from '../types';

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
  const [settling, setSettling] = useState<SettleAdvanceTarget | null>(null);
  const [receipt, setReceipt] = useState<Advance | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const held = advances.data === undefined ? [] : advances.data.advances.filter(isHeld);

  return (
    <>
      <Modal
        opened={jobKey !== null}
        onClose={onClose}
        closeOnEscape={!menuOpen}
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
          <AdvanceList
            advances={held}
            terms={[]}
            onReceipt={setReceipt}
            onSettle={setSettling}
            onMenuChange={setMenuOpen}
          />
          <Text size="xs" c="dimmed">
            {t('Money you leave held stays with the customer and can pay a later bill.')}
          </Text>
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
      {receipt !== null && (
        <AdvanceReceiptModal advance={receipt} onClose={() => setReceipt(null)} />
      )}
      <SettleAdvanceModal target={settling} onClose={() => setSettling(null)} />
    </>
  );
};
