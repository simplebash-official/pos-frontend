import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Center, Loader } from '@mantine/core';
import { IconAlertTriangle, IconEdit, IconUser } from '@tabler/icons-react';
import { queryKeys } from '@/api/queryKeys';
import { fetchInvoiceById } from '@/features/billing/api/invoicesApi';
import { useCustomerJobs } from '@/features/customer-jobs/hooks/useCustomerJobs';
import { InvoiceDetailDrawer } from '@/features/invoices/components/InvoiceDetailDrawer';
import { JobReceiptModal } from '@/features/job-receipts/components/JobReceiptModal';
import type { JobSlipTarget } from '@/features/job-receipts/types';
import type { Quotation } from '@/features/quotations';
import { QuotationPreviewModal } from '@/features/quotations/components/QuotationPreviewModal';
import { WarrantyDetailDrawer } from '@/features/warranties';
import { ClaimDetailDrawer } from '@/features/warranties/components/ClaimDetailDrawer';
import {
  DrawerFooter,
  DrawerGrid,
  DrawerMain,
  FooterDelete,
  RichDrawer,
} from '@/shared/components/drawer';
import { t } from '@/shared/i18n/t';
import {
  closesTo,
  PanelPlaceProvider,
  usePanelAddress,
  usePanelPlace,
  type PanelBack,
} from '@/shared/panelTrail';
import { ROUTES } from '@/constants/routes';
import { getErrorMessage } from '@/shared/lib/error';
import { notify } from '@/shared/notify';
import { useCustomer, useLedgerSummary } from '../hooks/useCustomerLedger';
import { CUSTOMER_KEY_PARAM } from '../lib/customerLink';
import type { Customer } from '../types';
import { CustomerHistory } from './detail/CustomerHistory';
import { CustomerKpis } from './detail/CustomerKpis';
import { CustomerProfile } from './detail/CustomerProfile';

/** The one window open over the drawer. */
type TopWindow =
  | { kind: 'bill'; invoiceKey: string; pay: boolean }
  | { kind: 'warranty'; key: string }
  | { kind: 'claim'; key: string }
  | { kind: 'quotation'; quotation: Quotation }
  | { kind: 'slip'; target: JobSlipTarget };

type Loaded =
  { kind: 'loading' } | { kind: 'failed'; message: string } | { kind: 'ready'; customer: Customer };

const invoiceQuery = (invoiceKey: string) => ({
  queryKey: queryKeys.billing.invoiceDetail(invoiceKey),
  queryFn: () => fetchInvoiceById(invoiceKey),
  staleTime: 0,
});

export interface CustomerDetailDrawerProps {
  /** The customer to show; `null` while closed. */
  customerKey: string | null;
  onClose: () => void;
  /** Where the person came from; `null` when the customer was opened from a page. */
  back: PanelBack | null;
  /** Editing and deleting, on the Customers page only. */
  manage?: { onEdit: (customer: Customer) => void; onDelete: (customer: Customer) => void };
}

/**
 * One customer in full: what they bought, owe and paid, their jobs, warranties and quotations.
 * Whatever a row shows opens over this drawer, and closing it comes back here.
 */
export const CustomerDetailDrawer = ({
  customerKey,
  onClose,
  back,
  manage,
}: CustomerDetailDrawerProps) => {
  const queryClient = useQueryClient();
  const query = useCustomer(customerKey);
  const summary = useLedgerSummary(customerKey);
  const jobs = useCustomerJobs(customerKey);

  const [top, setTop] = useState<TopWindow | null>(null);
  const [advanceWindowOpen, setAdvanceWindowOpen] = useState(false);
  const closeTop = () => setTop(null);

  const address = usePanelAddress(ROUTES.CUSTOMERS);
  const place = usePanelPlace(
    query.data === undefined
      ? null
      : { to: address(CUSTOMER_KEY_PARAM, query.data.key), name: query.data.name },
    back
  );
  // What opens over this drawer leads back to it.
  const backHere = closesTo(query.data === undefined ? t('Customer') : query.data.name, closeTop);

  const invoiceKey = top?.kind === 'bill' ? top.invoiceKey : null;
  const invoice = useQuery({
    ...invoiceQuery(invoiceKey === null ? '' : invoiceKey),
    enabled: invoiceKey !== null,
  });

  // The bill is fetched before its window opens, so the window never shows up empty. Only the
  // newest choice may open one: choosing another row, or closing the drawer, drops the earlier.
  const [openingRow, setOpeningRow] = useState<string | null>(null);
  const newestChoice = useRef(0);
  const openBill = async (rowKey: string, key: string, then: 'view' | 'pay') => {
    newestChoice.current += 1;
    const choice = newestChoice.current;
    setOpeningRow(rowKey);
    try {
      await queryClient.fetchQuery(invoiceQuery(key));
      if (choice === newestChoice.current) {
        setTop({ kind: 'bill', invoiceKey: key, pay: then === 'pay' });
      }
    } catch (error) {
      if (choice === newestChoice.current) {
        notify.error({ title: t('Could not open the bill'), message: getErrorMessage(error) });
      }
    } finally {
      if (choice === newestChoice.current) setOpeningRow(null);
    }
  };

  const close = () => {
    newestChoice.current += 1;
    setOpeningRow(null);
    onClose();
  };

  let data: Loaded | null = null;
  if (customerKey !== null) {
    if (query.data !== undefined) data = { kind: 'ready', customer: query.data };
    else if (query.isError) data = { kind: 'failed', message: getErrorMessage(query.error) };
    else data = { kind: 'loading' };
  }

  return (
    <PanelPlaceProvider value={place}>
      <RichDrawer<Loaded>
        data={data}
        opened={customerKey !== null}
        onClose={close}
        back={back}
        width="xwide"
        // Escape closes only the window on top.
        closeOnEscape={top === null && !advanceWindowOpen}
        title={{
          icon: <IconUser size={20} />,
          text: t('Customer'),
          subtitle: t('Bills, payments, jobs and more in one place'),
        }}
        footer={(loaded) => (
          <DrawerFooter
            start={
              loaded.kind === 'ready' && manage !== undefined ? (
                <FooterDelete
                  label={t('Delete')}
                  hint={t('Delete Customer Profile')}
                  onClick={() => manage.onDelete(loaded.customer)}
                />
              ) : undefined
            }
          >
            <Button variant="default" size="sm" onClick={close}>
              {t('Close')}
            </Button>
            {loaded.kind === 'ready' && manage !== undefined && (
              <Button
                variant="filled"
                color="brand"
                size="sm"
                leftSection={<IconEdit size={16} />}
                onClick={() => manage.onEdit(loaded.customer)}
              >
                {t('Edit Details')}
              </Button>
            )}
          </DrawerFooter>
        )}
      >
        {(loaded) => {
          if (loaded.kind === 'loading') {
            return (
              <Center py="xl">
                <Loader size="sm" />
              </Center>
            );
          }
          if (loaded.kind === 'failed') {
            return (
              <Alert
                color="error"
                icon={<IconAlertTriangle size={18} />}
                title={t('Could not load this customer')}
              >
                {loaded.message}
                <Button mt="sm" size="xs" display="block" onClick={() => void query.refetch()}>
                  {t('Try again')}
                </Button>
              </Alert>
            );
          }
          const { customer } = loaded;
          return (
            <DrawerGrid>
              <CustomerKpis customer={customer} summary={summary} jobs={jobs} />
              <CustomerProfile customer={customer} summary={summary.data} />
              <DrawerMain>
                <CustomerHistory
                  key={customer.key}
                  customer={customer}
                  jobs={jobs}
                  bills={{ openingRow, openBill }}
                  onPrintSlip={(target) => setTop({ kind: 'slip', target })}
                  onOpenWarranty={(key) => setTop({ kind: 'warranty', key })}
                  onOpenClaim={(key) => setTop({ kind: 'claim', key })}
                  onOpenQuotation={(quotation) => setTop({ kind: 'quotation', quotation })}
                  onAdvanceWindowChange={setAdvanceWindowOpen}
                />
              </DrawerMain>
            </DrawerGrid>
          );
        }}
      </RichDrawer>

      <InvoiceDetailDrawer
        opened={invoiceKey !== null}
        onClose={closeTop}
        back={backHere}
        invoice={invoiceKey === null || invoice.data === undefined ? null : invoice.data}
        openPaymentModalOnMount={top?.kind === 'bill' && top.pay}
        hideCustomerLink
      />
      <WarrantyDetailDrawer
        warrantyKey={top?.kind === 'warranty' ? top.key : null}
        onClose={closeTop}
        back={backHere}
        onOpenWarranty={(key) => setTop({ kind: 'warranty', key })}
        onOpenClaim={(key) => setTop({ kind: 'claim', key })}
      />
      <ClaimDetailDrawer
        claimKey={top?.kind === 'claim' ? top.key : null}
        onClose={closeTop}
        back={backHere}
        onOpenWarranty={(key) => setTop({ kind: 'warranty', key })}
      />
      <QuotationPreviewModal
        opened={top?.kind === 'quotation'}
        onClose={closeTop}
        quotation={top?.kind === 'quotation' ? top.quotation : null}
      />
      <JobReceiptModal target={top?.kind === 'slip' ? top.target : null} onClose={closeTop} />
    </PanelPlaceProvider>
  );
};
