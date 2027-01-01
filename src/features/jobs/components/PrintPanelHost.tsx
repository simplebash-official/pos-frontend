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
import { fetchPrintJob } from '@/features/print-jobs/api/printJobsApi';
import { PrintJobDrawer } from '@/features/print-jobs/components/PrintJobDrawer';
import { useCreatePrintJob, useUpdatePrintJob } from '@/features/print-jobs/hooks/usePrintJobs';
import type { PrintJob, PrintJobInput } from '@/features/print-jobs/types';
import { useJobDetail } from '../hooks/useJobDetail';
import { DeleteJobModal } from './DeleteJobModal';

interface PrintPanelHostProps {
  panel: JobPanelState;
  onPanelChange: (panel: JobPanelState) => void;
  back: PanelBack | null;
  /** The print job as the list shows it, if it is on the page. */
  listed: PrintJob | undefined;
}

/**
 * Everything around the print job side panel that the Jobs list does not own: saving, the slip the
 * customer gets, the invoice preview and the hand-off to billing.
 */
export const PrintPanelHost = ({ panel, onPanelChange, back, listed }: PrintPanelHostProps) => {
  const navigate = useNavigate();
  const [invoiceToPrint, setInvoiceToPrint] = useState<Invoice | null>(null);
  const canPrintReceipt = useHasPermission(PERMISSIONS.PRINT_JOBS_WRITE);
  const canDelete = useHasPermission(PERMISSIONS.JOBS_DELETE);
  const [deleting, setDeleting] = useState(false);
  const slips = useJobSlips(panel.open && panel.mode === 'create', canPrintReceipt);
  const openJob = useJobDetail(panel.key, fetchPrintJob, listed);

  const createMutation = useCreatePrintJob();
  const updateMutation = useUpdatePrintJob();

  const handleFormSubmit = async (
    values: PrintJobInput,
    advance: AdvancePaymentInput | null,
    version: number | null
  ) => {
    if (panel.mode === 'edit' && openJob !== null && version !== null) {
      const updatedJob = await updateMutation.mutateAsync({
        printJobKey: openJob.id,
        version,
        input: values,
      });
      notify.success({
        title: 'Print Order Updated',
        message: `Updated order ${updatedJob.ticketNumber || openJob.ticketNumber}`,
      });
    } else {
      const created = await createMutation.mutateAsync({ ...values, advance });
      const newJob = created.job;
      const advanceNote =
        created.advance === null ? '' : `. Advance ${created.advance.advanceNumber} saved`;
      notify.success({
        title: 'Print Order Created',
        message: `Saved order ${newJob.ticketNumber} successfully${advanceNote}`,
      });
      // The customer gets a slip for what they handed in, once the form is left.
      slips.saved(newJob);
    }
  };

  return (
    <>
      <PrintJobDrawer
        panel={panel}
        onPanelChange={onPanelChange}
        back={back}
        job={openJob}
        onSubmit={handleFormSubmit}
        loading={createMutation.isPending || updateMutation.isPending}
        savedTickets={slips.savedTickets}
        onJobSlip={canPrintReceipt ? (job) => slips.print(job) : null}
        onPrintInvoice={setInvoiceToPrint}
        onBill={(job) => navigate(`${ROUTES.BILLING}?billPrint=${job.id}`)}
        onDelete={canDelete ? () => setDeleting(true) : null}
        closeOnEscape={slips.target === null && invoiceToPrint === null && !deleting}
      />
      {deleting && openJob !== null && (
        <DeleteJobModal
          job={{ kind: 'print', job: openJob }}
          onClose={() => setDeleting(false)}
          onDeleted={() => onPanelChange(closePanel(panel))}
        />
      )}
      <JobReceiptModal target={slips.target} onClose={slips.close} />
      <TicketInvoicePreview invoice={invoiceToPrint} onClose={() => setInvoiceToPrint(null)} />
    </>
  );
};
