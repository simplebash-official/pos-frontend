import { t } from '@/shared/i18n/t';
import { useJobAdvances } from '../hooks/useAdvances';
import type { AdvanceJob } from '../types';
import { AdvancePanel } from './AdvancePanel';
import type { AdvanceCustomer } from './TakeAdvanceModal';

export interface JobAdvancesProps {
  customer: AdvanceCustomer;
  job: AdvanceJob;
  /** False once the job is billed, handed back or cancelled. */
  open: boolean;
  /** Told when a window of this card opens or closes, so a drawer around it ignores Escape. */
  onNestedWindowChange: (open: boolean) => void;
}

/** The "Advance paid" card of a repair or print job, read from the advances ledger. */
export const JobAdvances = ({ customer, job, open, onNestedWindowChange }: JobAdvancesProps) => {
  const advances = useJobAdvances(job.key);
  return (
    <AdvancePanel
      title={t('Advance paid')}
      heldLabel={t('Held for this job')}
      advances={advances.data === undefined ? undefined : advances.data.advances}
      loading={advances.isLoading}
      customer={customer}
      job={job}
      canTake={open}
      onNestedWindowChange={onNestedWindowChange}
    />
  );
};
