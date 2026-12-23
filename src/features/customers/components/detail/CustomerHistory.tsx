import { useState, type ReactNode } from 'react';
import {
  IconCash,
  IconFileDescription,
  IconFileInvoice,
  IconHistory,
  IconShieldCheck,
  IconTools,
} from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import type { useCustomerJobs } from '@/features/customer-jobs/hooks/useCustomerJobs';
import type { JobSlipTarget } from '@/features/job-receipts/types';
import type { Quotation } from '@/features/quotations';
import { AnimatedTabs } from '@/shared/components/drawer';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import type { Customer } from '../../types';
import { ActivityTab } from './ActivityTab';
import { BillsTab } from './BillsTab';
import { JobsTab } from './JobsTab';
import { PaymentsTab } from './PaymentsTab';
import { QuotesTab } from './QuotesTab';
import type { BillOpener } from './types';
import { WarrantyTab } from './WarrantyTab';

type HistoryTab = 'activity' | 'bills' | 'payments' | 'jobs' | 'warranty' | 'quotes';

export interface CustomerHistoryProps {
  customer: Customer;
  jobs: ReturnType<typeof useCustomerJobs>;
  bills: BillOpener;
  onPrintSlip: (target: JobSlipTarget) => void;
  onOpenWarranty: (warrantyKey: string) => void;
  onOpenClaim: (claimKey: string) => void;
  onOpenQuotation: (quotation: Quotation) => void;
  onAdvanceWindowChange: (open: boolean) => void;
}

/**
 * Everything on record about a customer, one kind to a tab. Each tab asks for its own list when it
 * is opened; a tab the person may not see is left out, so its list is never asked for.
 */
export const CustomerHistory = ({
  customer,
  jobs,
  bills,
  onPrintSlip,
  onOpenWarranty,
  onOpenClaim,
  onOpenQuotation,
  onAdvanceWindowChange,
}: CustomerHistoryProps) => {
  const [tab, setTab] = useState<HistoryTab>('activity');
  const canViewWarranties = useHasPermission(PERMISSIONS.WARRANTIES_VIEW);
  const canViewQuotations = useHasPermission(PERMISSIONS.QUOTATIONS_MANAGE);
  const mayPrintSlip = {
    repair: useHasPermission(PERMISSIONS.REPAIRS_WRITE),
    print: useHasPermission(PERMISSIONS.PRINT_JOBS_WRITE),
  };

  const tabs: { value: HistoryTab; label: string; icon: ReactNode }[] = [
    { value: 'activity', label: t('Activity'), icon: <IconHistory size={16} /> },
    { value: 'bills', label: t('Bills'), icon: <IconFileInvoice size={16} /> },
    { value: 'payments', label: t('Payments'), icon: <IconCash size={16} /> },
    { value: 'jobs', label: t('Jobs'), icon: <IconTools size={16} /> },
  ];
  if (canViewWarranties) {
    tabs.push({ value: 'warranty', label: t('Warranty'), icon: <IconShieldCheck size={16} /> });
  }
  if (canViewQuotations) {
    tabs.push({ value: 'quotes', label: t('Quotes'), icon: <IconFileDescription size={16} /> });
  }

  return (
    <AnimatedTabs<HistoryTab> value={tab} onChange={setTab} tabs={tabs}>
      {(value) => {
        switch (value) {
          case 'activity':
            return <ActivityTab customerKey={customer.key} bills={bills} />;
          case 'bills':
            return <BillsTab customerKey={customer.key} bills={bills} />;
          case 'payments':
            return (
              <PaymentsTab
                customer={customer}
                bills={bills}
                onAdvanceWindowChange={onAdvanceWindowChange}
              />
            );
          case 'jobs':
            return (
              <JobsTab
                jobs={jobs.jobs}
                isError={jobs.isError}
                onRetry={jobs.retry}
                mayPrint={mayPrintSlip}
                onPrintSlip={(chosen) =>
                  onPrintSlip({
                    customerKey: customer.key,
                    customerName: customer.name,
                    jobs: chosen.map(({ id, ticketNumber }) => ({ id, ticketNumber })),
                  })
                }
              />
            );
          case 'warranty':
            return (
              <WarrantyTab
                customerKey={customer.key}
                onOpenWarranty={onOpenWarranty}
                onOpenClaim={onOpenClaim}
              />
            );
          case 'quotes':
            return <QuotesTab customerKey={customer.key} onOpen={onOpenQuotation} />;
        }
      }}
    </AnimatedTabs>
  );
};
