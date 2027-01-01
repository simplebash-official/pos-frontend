import { useState } from 'react';
import { Button, Text } from '@mantine/core';
import { IconArrowRight, IconEdit, IconPlus, IconTool } from '@tabler/icons-react';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DrawerFooter, RichDrawer } from '@/shared/components/drawer';
import { t } from '@/shared/i18n/t';
import {
  PanelPlaceProvider,
  usePanelAddress,
  usePanelPlace,
  type PanelBack,
} from '@/shared/panelTrail';
import { ROUTES } from '@/constants/routes';
import { formatMoney } from '@/shared/lib/money';
import { closePanel, editPanel, viewPanel, type JobPanelState } from '@/shared/lib/jobPanelState';
import type { AdvancePaymentInput } from '@/features/advances';
import type { Invoice } from '@/features/billing/types';
import { useRepairEditor } from '../hooks/useRepairEditor';
import type { RepairJob, RepairJobInput } from '../types';
import { REPAIR_FORM_ID, RepairEditForm } from './RepairEditForm';
import { RepairDetailFooter, RepairDetailView } from './RepairDetailView';

export interface RepairDrawerProps {
  panel: JobPanelState;
  onPanelChange: (panel: JobPanelState) => void;
  /** Where the person came from; `null` when the job was opened from the list. */
  back: PanelBack | null;
  /** The job the panel is about; `null` while a new ticket is being made. */
  job: RepairJob | null;
  /** Saves the form: a new ticket when `job` is `null`, otherwise a change to `job`. */
  onSubmit: (
    values: RepairJobInput,
    advance: AdvancePaymentInput | null,
    version: number | null
  ) => Promise<void>;
  loading: boolean;
  /** Tickets saved since the new-job form was opened. */
  savedTickets: readonly string[];
  /** `null` when this person may not print job slips. */
  onJobSlip: ((job: RepairJob) => void) | null;
  /** Opens the preview of the invoice that billed the job. */
  onPrintInvoice: (invoice: Invoice) => void;
  onBill: (job: RepairJob) => void;
  /** `null` when this person may not delete jobs. */
  onDelete: ((job: RepairJob) => void) | null;
  /** Pass `false` while a window opened over this panel is up, so Escape closes only that window. */
  closeOnEscape: boolean;
}

/**
 * The side panel for repair jobs: a job's details, the form to change it, or an empty form for a
 * new ticket, all in one place so nothing opens over it.
 */
export const RepairDrawer = ({
  panel,
  onPanelChange,
  back,
  job,
  onSubmit,
  loading,
  savedTickets,
  onJobSlip,
  onPrintInvoice,
  onBill,
  onDelete,
  closeOnEscape,
}: RepairDrawerProps) => {
  const editing = panel.open && panel.mode !== 'view';
  const [viewNested, setViewNested] = useState(false);
  const [viewUnsaved, setViewUnsaved] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<{ go: () => void } | null>(null);
  const address = usePanelAddress(ROUTES.JOBS);
  const place = usePanelPlace(
    job === null ? null : { to: address('jobKey', job.id), name: job.ticketNumber },
    back
  );

  const backToJob =
    panel.mode === 'edit' && panel.key !== null ? viewPanel(panel.key) : closePanel(panel);
  const editor = useRepairEditor({
    job: panel.mode === 'edit' ? job : null,
    active: editing,
    onSubmit,
    onSaved: () => onPanelChange(backToJob),
  });

  /** Leave the form or the job, asking first when something was typed. */
  const leaveBy = (go: () => void) => {
    if (editing ? editor.dirty : viewUnsaved) setPendingLeave({ go });
    else go();
  };
  const leave = (target: JobPanelState) => leaveBy(() => onPanelChange(target));

  const isEditing = panel.mode === 'edit';
  const title =
    panel.mode === 'view'
      ? {
          icon: <IconTool size={20} />,
          text: t('Repair Ticket'),
          subtitle: t('What came in, the work and the money'),
        }
      : panel.mode === 'edit'
        ? {
            icon: <IconEdit size={20} />,
            text: job === null ? t('Edit Ticket') : `${t('Edit Ticket')} ${job.ticketNumber}`,
            subtitle: t('Change anything, then save'),
          }
        : {
            icon: <IconPlus size={20} />,
            text: t('Create New Repair Ticket'),
            subtitle: t('Who it is for, what is wrong and what will be done'),
          };

  return (
    <PanelPlaceProvider value={place}>
      <RichDrawer
        data={panel}
        opened={panel.open}
        onClose={() => leave(closePanel(panel))}
        // While the job is being changed, Cancel is the way back to it.
        back={
          back === null || panel.mode !== 'view'
            ? null
            : { ...back, onBack: () => leaveBy(back.onBack) }
        }
        width="wide"
        closeOnEscape={closeOnEscape && !viewNested && !editor.nestedOpen && pendingLeave === null}
        title={title}
        footer={(shown) =>
          shown.mode === 'view' ? (
            job === null || job.deletion !== undefined ? null : (
              <RepairDetailFooter
                job={job}
                unsaved={viewUnsaved}
                onEdit={(target) => leave(editPanel(target.id))}
                onPrintInvoice={onPrintInvoice}
                onBill={onBill}
                onDelete={onDelete}
              />
            )
          ) : (
            <DrawerFooter
              start={
                shown.mode === 'create' && savedTickets.length > 0 ? (
                  <Text size="xs" c="dimmed" role="status">
                    {`${t('Saved this visit')}: ${savedTickets.join(', ')}`}
                  </Text>
                ) : undefined
              }
            >
              <Button
                variant="default"
                size="sm"
                disabled={loading}
                onClick={() => leave(backToJob)}
              >
                {shown.mode === 'create' && savedTickets.length > 0 && !editor.dirty
                  ? t('Done')
                  : t('Cancel')}
              </Button>
              {shown.mode === 'create' && (
                <Button
                  variant="light"
                  color="brand"
                  size="sm"
                  loading={loading}
                  onClick={() =>
                    editor.form.onSubmit(editor.addAnother, (errors) =>
                      editor.focusFirstError(Object.keys(errors))
                    )()
                  }
                >
                  {t('Save & add another')}
                </Button>
              )}
              <Button type="submit" form={REPAIR_FORM_ID} color="brand" size="sm" loading={loading}>
                {isEditing
                  ? t('Update Ticket')
                  : editor.advance.amountCents > 0
                    ? `${t('Create & take')} ${formatMoney(editor.advance.amountCents)}`
                    : t('Create Repair Ticket')}
              </Button>
              {editor.billJobId !== null && (
                <Button
                  variant="light"
                  color="brand"
                  size="sm"
                  loading={loading}
                  onClick={() =>
                    editor.form.onSubmit((values) =>
                      editor.billAfterSave(values, editor.billJobId ?? '')
                    )()
                  }
                  rightSection={<IconArrowRight size={16} />}
                >
                  {t('Update & bill')}
                </Button>
              )}
            </DrawerFooter>
          )
        }
      >
        {(shown) =>
          shown.mode === 'view' ? (
            job === null ? null : (
              <RepairDetailView
                key={job.id}
                job={job}
                onJobSlip={onJobSlip}
                onNestedWindowChange={setViewNested}
                onUnsavedChange={setViewUnsaved}
              />
            )
          ) : (
            <RepairEditForm editor={editor} job={shown.mode === 'edit' ? job : null} />
          )
        }
      </RichDrawer>

      <ConfirmDialog
        opened={pendingLeave !== null}
        onClose={() => setPendingLeave(null)}
        onConfirm={() => {
          if (pendingLeave !== null) pendingLeave.go();
          setPendingLeave(null);
        }}
        title={t('Discard unsaved changes?')}
        confirmLabel={t('Discard')}
        cancelLabel={t('Keep editing')}
        zIndex={400}
      >
        {t('What you typed on this ticket has not been saved.')}
      </ConfirmDialog>
    </PanelPlaceProvider>
  );
};
