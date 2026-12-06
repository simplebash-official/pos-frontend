import React from 'react';
import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import type { AttachmentOwner } from '../types';
import { ReceiptPhotosPanel } from './ReceiptPhotosPanel';

export interface ReceiptPhotosModalProps {
  ownerKind: AttachmentOwner;
  ownerKey: string;
  /** The window title, e.g. "Receipts — VCH-0042". */
  title: string;
  /** Shown while the record has no photos. */
  emptyText: string;
  /** Whether this person may add a photo to this kind of record. */
  canAdd: boolean;
  onClose: () => void;
}

/** The photos of one record (receipts, a claimed item) in a window, with a button to take or pick another. */
export const ReceiptPhotosModal: React.FC<ReceiptPhotosModalProps> = ({
  ownerKind,
  ownerKey,
  title,
  emptyText,
  canAdd,
  onClose,
}) => {
  const isMobile = useIsMobile();
  return (
    <Modal
      opened
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          {title}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
    >
      <Stack gap="md">
        <ReceiptPhotosPanel
          ownerKind={ownerKind}
          ownerKey={ownerKey}
          emptyText={emptyText}
          canAdd={canAdd}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t('Close')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
