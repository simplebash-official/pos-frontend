import React, { useState, type ReactNode } from 'react';
import { Alert, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { getErrorMessage } from '@/shared/lib/error';
import { t } from '@/shared/i18n/t';

export interface RemoveWithReasonModalProps {
  opened: boolean;
  /** The window's title, such as "Delete expense EXP-000001". */
  title: string;
  /** What is being deleted: who, how much. */
  summary: string;
  /** What deleting does, in plain words. */
  consequence: string;
  confirmLabel: string;
  /** `false` while something the person must see first has not loaded. */
  canConfirm: boolean;
  /** Pass `false` while a window opened from this one is up, so Escape closes only that one. */
  closeOnEscape: boolean;
  zIndex: number;
  /** Shown between what deleting does and the reason. */
  children?: ReactNode;
  /** Deletes it with the reason; a thrown error is shown in the window, which stays open. */
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}

/** Asks why something is being deleted, then deletes it. The reason is kept with who and when. */
export const RemoveWithReasonModal: React.FC<RemoveWithReasonModalProps> = ({
  opened,
  title,
  summary,
  consequence,
  confirmLabel,
  canConfirm,
  closeOnEscape,
  zIndex,
  children,
  onConfirm,
  onClose,
}) => {
  const isMobile = useIsMobile();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleClose = () => {
    setReason('');
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) {
      setError(t('Please say why this is being deleted.'));
      return;
    }
    setPending(true);
    try {
      await onConfirm(reason.trim());
      handleClose();
    } catch (err) {
      setError(getErrorMessage(err, t('It could not be deleted. Please try again.')));
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={
        <Text fw={700} size="lg">
          {title}
        </Text>
      }
      size="md"
      centered
      fullScreen={isMobile}
      closeOnEscape={closeOnEscape}
      zIndex={zIndex}
    >
      <Stack gap="md">
        <Text fw={600}>{summary}</Text>
        <Text size="sm">{consequence}</Text>
        {/* Outside the form: a window opened from here must not submit it. */}
        {children}
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap="md">
            <TextInput
              label={t('Why is this being deleted?')}
              value={reason}
              onChange={(e) => {
                setReason(e.currentTarget.value);
                setError(null);
              }}
              maxLength={200}
              required
              autoFocus={!isMobile}
            />

            {error && (
              <Alert
                icon={<IconAlertCircle size={16} />}
                color="error"
                variant="light"
                title={t('Please check')}
              >
                {error}
              </Alert>
            )}

            <Group justify="flex-end" mt="md" gap="sm">
              <Button
                variant="default"
                mih={isMobile ? 44 : undefined}
                onClick={handleClose}
                type="button"
              >
                {t('Cancel')}
              </Button>
              <Button
                type="submit"
                color="error"
                mih={isMobile ? 44 : undefined}
                loading={pending}
                disabled={!canConfirm}
              >
                {confirmLabel}
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </Modal>
  );
};
