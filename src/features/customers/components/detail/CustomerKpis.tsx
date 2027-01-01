import { Skeleton } from '@mantine/core';
import { IconScale, IconShoppingBag, IconTools, IconWallet } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import type { useCustomerJobs } from '@/features/customer-jobs/hooks/useCustomerJobs';
import { heldTotal, useCustomerAdvances } from '@/features/advances';
import { Figure, KpiStrip, KpiTile } from '@/shared/components/drawer';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import type { useLedgerSummary } from '../../hooks/useCustomerLedger';
import { balanceLook } from '../../lib/ledgerView';
import type { Customer } from '../../types';

/** A figure that has not arrived: a placeholder while it is on its way, words when it failed. */
const Waiting = ({ failed }: { failed: boolean }) =>
  failed ? (
    <Figure value={t('Could not load')} color="idle" />
  ) : (
    <Skeleton height={26} width={90} mt={2} />
  );

const AdvanceTile = ({ customerKey }: { customerKey: string }) => {
  const advances = useCustomerAdvances(customerKey);
  return (
    <KpiTile
      icon={<IconWallet size={16} />}
      color="ok"
      label={t('Advance held')}
      info={t('Money this customer paid in advance. It is kept for their next bill.')}
    >
      {advances.data === undefined ? (
        <Waiting failed={advances.isError} />
      ) : (
        <Figure value={formatMoney(heldTotal(advances.data.advances))} color="ok" />
      )}
    </KpiTile>
  );
};

export interface CustomerKpisProps {
  customer: Customer;
  summary: ReturnType<typeof useLedgerSummary>;
  jobs: ReturnType<typeof useCustomerJobs>;
}

/** The customer in four figures: bought, owed, held in advance, and jobs still in the shop. */
export const CustomerKpis = ({ customer, summary, jobs }: CustomerKpisProps) => {
  const canViewAdvances = useHasPermission(PERMISSIONS.ADVANCES_VIEW);
  const balance = summary.data === undefined ? null : balanceLook(summary.data);
  return (
    <KpiStrip>
      <KpiTile
        icon={<IconShoppingBag size={16} />}
        color="brand"
        label={t('Purchases')}
        info={t('Everything this customer has bought from the shop so far.')}
      >
        <Figure value={formatMoney(customer.totalPurchasesCents)} color="brand" />
      </KpiTile>
      <KpiTile
        icon={<IconScale size={16} />}
        color={balance === null ? 'idle' : balance.color}
        label={t('Balance due')}
        info={t(
          'What this customer still has to pay on their bills. It turns red when a bill is overdue.'
        )}
      >
        {summary.data === undefined || balance === null ? (
          <Waiting failed={summary.isError} />
        ) : (
          <Figure value={formatMoney(summary.data.balanceDueCents)} color={balance.color} />
        )}
      </KpiTile>
      {canViewAdvances && <AdvanceTile customerKey={customer.key} />}
      <KpiTile
        icon={<IconTools size={16} />}
        color="idle"
        label={t('Open jobs')}
        info={t('Repairs and print jobs of this customer that are still in the shop.')}
      >
        {jobs.jobs === undefined ? (
          <Waiting failed={jobs.isError} />
        ) : (
          <Figure value={String(jobs.jobs.filter((job) => job.isOpen).length)} color="idle" />
        )}
      </KpiTile>
    </KpiStrip>
  );
};
