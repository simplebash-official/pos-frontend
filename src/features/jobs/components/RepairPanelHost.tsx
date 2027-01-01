import type { AdvancePaymentInput } from '@/features/advances/types';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS } from '@/constants/permissions';
import { notify } from '@/shared/notify';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import type { PanelBack } from '@/shared/panelTrail';
import { closePanel, type JobPanelState } from '@/shared/lib/jobPanelState';
import { TicketInvoicePreview } from '@/features/billing/components/TicketInvoicePreview';
import type { Invoice } from '@/features/billing/types';
import { JobReceiptModal, useJobSlips } from '@/features/job-receipts';
import { fetchRepairJob } from '@/features/repairs/api/repairsApi';
import { RepairDrawer } from '@/features/repairs/components/RepairDrawer';
import { useCreateRepairJob, useUpdateRepairJob } from '@/features/repairs/hooks/useRepairs';
import type { RepairJob, RepairJobInput } from '@/features/repairs/types';
import { useJobDetail } from '../hooks/useJobDetail';
import { DeleteJobModal } from './DeleteJobModal';

interface RepairPanelHostProps {
  panel: JobPanelState;
  onPanelChange: (panel: JobPanelState) => void;
  back: PanelBack | null;
  /** The repair as the list shows it, if it is on the page. */
  listed: RepairJob | undefined;
}

/**
 * Everything around the repair side panel that the Jobs list does not own: saving, the slip the
 * customer gets, the invoice preview and the hand-off to billing.
 */
export const RepairPanelHost = ({ panel, onPanelChange, back, listed }: RepairPanelHostProps) => {
  const navigate = useNavigate();
  const [invoiceToPrint, setInvoiceToPrint] = useState<Invoice | null>(null);
  const canPrintReceipt = useHasPermission(PERMISSIONS.REPAIRS_WRITE);
  const canDelete = useHasPermission(PERMISSIONS.JOBS_DELETE);
  const [deleting, setDeleting] = useState(false);
  const slips = useJobSlips(panel.open && panel.mode === 'create', canPrintReceipt);
  const openJob = useJobDetail(panel.key, fetchRepairJob, listed);

  const createMutation = useCreateRepairJob();
  const updateMutation = useUpdateRepairJob();

  const handleFormSubmit = async (
    values: RepairJobInput,
    advance: AdvancePaymentInput | null,
    version: number | null
  ) => {
    if (panel.mode === 'edit' && openJob !== null && version !== null) {
      const updatedJob = await updateMutation.mutateAsync({
        repairKey: openJob.id,
        version,
        input: values,
      });
      notify.success({
        title: 'Repair Ticket Updated',
        message: `Updated ticket ${updatedJob.ticketNumber || openJob.ticketNumber}`,
      });
    } else {
      const created = await createMutation.mutateAsync({ ...values, advance });
      const newJob = created.job;
      const advanceNote =
        created.advance === null ? '' : `. Advance ${created.advance.advanceNumber} saved`;
      notify.success({
        title: 'Repair Ticket Created',
        message: `Registered ticket ${newJob.ticketNumber} successfully${advanceNote}`,
      });
      // The customer gets a slip for what they handed in, once the form is left.
      slips.saved(newJob);
    }
  };

  return (
    <>
      <RepairDrawer
        panel={panel}
        onPanelChange={onPanelChange}
        back={back}
        job={openJob}
        onSubmit={handleFormSubmit}
        loading={createMutation.isPending || updateMutation.isPending}
        savedTickets={slips.savedTickets}
        onJobSlip={canPrintReceipt ? (job) => slips.print(job) : null}
        onPrintInvoice={setInvoiceToPrint}
        onBill={(job) => navigate(`${ROUTES.BILLING}?billRepair=${job.id}`)}
        onDelete={canDelete ? () => setDeleting(true) : null}
        closeOnEscape={slips.target === null && invoiceToPrint === null && !deleting}
      />
      {deleting && openJob !== null && (
        <DeleteJobModal
          job={{ kind: 'repair', job: openJob }}
          onClose={() => setDeleting(false)}
          onDeleted={() => onPanelChange(closePanel(panel))}
        />
      )}
      <JobReceiptModal target={slips.target} onClose={slips.close} />
      <TicketInvoicePreview invoice={invoiceToPrint} onClose={() => setInvoiceToPrint(null)} />
    </>
  );
};
