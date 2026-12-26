import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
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
import { historyTerms } from '../../lib/historySearch';
import type { Customer } from '../../types';
import { ActivityTab } from './ActivityTab';
import { BillsTab } from './BillsTab';
import { HistorySearchBox } from './HistorySearchBox';
import { JobsTab } from './JobsTab';
import { PaymentsTab } from './PaymentsTab';
import { QuotesTab } from './QuotesTab';
import type { BillOpener, HistorySearch } from './types';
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
 * is opened; a tab the person may not see is left out, so its list is never asked for. One search
 * box covers them all, and what is typed stays when the tab changes.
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
  const [text, setText] = useState('');
  const settledText = useDeferredValue(text);
  const search: HistorySearch = {
    terms: useMemo(() => historyTerms(settledText), [settledText]),
    clear: () => setText(''),
  };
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
    <AnimatedTabs<HistoryTab>
      value={tab}
      onChange={setTab}
      tabs={tabs}
      toolbar={<HistorySearchBox value={text} onChange={setText} />}
    >
      {(value) => {
        switch (value) {
          case 'activity':
            return <ActivityTab customerKey={customer.key} bills={bills} search={search} />;
          case 'bills':
            return <BillsTab customerKey={customer.key} bills={bills} search={search} />;
          case 'payments':
            return (
              <PaymentsTab
                customer={customer}
                bills={bills}
                search={search}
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
                search={search}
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
                search={search}
                onOpenWarranty={onOpenWarranty}
                onOpenClaim={onOpenClaim}
              />
            );
          case 'quotes':
            return (
              <QuotesTab customerKey={customer.key} search={search} onOpen={onOpenQuotation} />
            );
        }
      }}
    </AnimatedTabs>
  );
};
