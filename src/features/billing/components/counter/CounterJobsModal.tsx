import { t } from '@/shared/i18n/t';
import { Modal, Text } from '@mantine/core';
import { BillableJobList } from '../BillableJobList';

export interface CounterJobsModalProps {
  opened: boolean;
  onClose: () => void;
}

/** F4 on the Counter layout: the repair and print jobs ready to bill. Stays open to add several. */
export function CounterJobsModal({ opened, onClose }: CounterJobsModalProps) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          {t('Jobs ready to bill')}
        </Text>
      }
      size="xl"
      centered
      styles={{ body: { height: 'min(640px, 70dvh)', display: 'flex', flexDirection: 'column' } }}
    >
      <BillableJobList autoFocusSearch />
    </Modal>
  );
}
