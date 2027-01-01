import { useState } from 'react';
import { Alert, Skeleton, Stack, Text, rem } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { HeldAdvances, heldTotal, isHeld, useJobAdvances } from '@/features/advances';
import { DrawerBoxError } from '@/shared/components/drawer';
import { RemoveWithReasonModal } from '@/shared/components/RemoveWithReasonModal';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { notify } from '@/shared/notify';
import { useDeleteJob } from '../hooks/useDeleteJob';
import type { Job } from '../types';

export interface DeleteJobModalProps {
  job: Job;
  onClose: () => void;
  /** Called once the job is deleted. */
  onDeleted: () => void;
}

/**
 * Deletes a job after asking why. Deleting never touches money, so an advance the job still holds
 * is shown first, to pay back, keep, or leave held for the customer's next bill.
 */
export const DeleteJobModal = ({ job, onClose, onDeleted }: DeleteJobModalProps) => {
  const { ticketNumber, customerName, id, kind } = job.job;
  const remove = useDeleteJob();
  const advances = useJobAdvances(id);
  const [nestedOpen, setNestedOpen] = useState(false);
  const held = advances.data === undefined ? [] : advances.data.advances.filter(isHeld);

  return (
    <RemoveWithReasonModal
      opened
      title={`${t('Delete Job')} — ${ticketNumber}`}
      summary={`${ticketNumber} · ${customerName}`}
      consequence={t(
        'Delete a job that should not be here, such as a mistake or a double entry. If the customer changed their mind, cancel it instead. Who deleted it, when and why are kept in the Deleted list.'
      )}
      confirmLabel={held.length === 0 ? t('Delete Job') : t('Delete Job, Keep Money Held')}
      canConfirm={advances.data !== undefined}
      closeOnEscape={!nestedOpen}
      zIndex={400}
      onClose={onClose}
      onConfirm={async (reason) => {
        await remove.mutateAsync({ job, input: { reason, heldAdvanceCents: heldTotal(held) } });
        notify.success({ title: t('Job deleted'), message: ticketNumber });
        onDeleted();
      }}
    >
      <Stack gap="md">
        {kind.kind === 'warranty_rework' && (
          <Text size="sm">
            {`${t('Its warranty claim is free again, so a new rework job can be opened from it')}: ${kind.claimNumber}`}
          </Text>
        )}
        {advances.data === undefined &&
          (advances.isError ? (
            <div className="drawer-box">
              <DrawerBoxError
                message={t('Could not load the advances')}
                error={advances.error}
                retrying={advances.isFetching}
                onRetry={() => void advances.refetch()}
              />
            </div>
          ) : (
            <Skeleton h={rem(36)} aria-busy="true" />
          ))}
        {held.length > 0 && (
          <Alert color="warn" variant="light" icon={<IconAlertTriangle size={16} />}>
            {t('The customer paid')} {formatMoney(heldTotal(held))}{' '}
            {t('in advance. Deleting the job does not give it back. Choose what happens to it.')}
          </Alert>
        )}
        <HeldAdvances held={held} onNestedWindowChange={setNestedOpen} />
      </Stack>
    </RemoveWithReasonModal>
  );
};
