import { t } from '@/shared/i18n/t';
import { Modal, Text, rem } from '@mantine/core';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { BillableJobList } from '../BillableJobList';

export interface CounterJobsModalProps {
  opened: boolean;
  onClose: () => void;
}

/** The Counter layout's Jobs button (F4): the repair and print jobs ready to bill. Stays open to add several. */
export function CounterJobsModal({ opened, onClose }: CounterJobsModalProps) {
  const isMobile = useIsMobile();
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
      fullScreen={isMobile}
      styles={{
        body: {
          height: isMobile ? `calc(100dvh - ${rem(60)})` : `min(${rem(640)}, 70dvh)`,
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      <BillableJobList autoFocusSearch={!isMobile} />
    </Modal>
  );
}
