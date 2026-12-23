import { IconScale, IconShoppingBag, IconTools, IconWallet } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import type { useCustomerJobs } from '@/features/customer-jobs/hooks/useCustomerJobs';
import { heldTotal, useCustomerAdvances } from '@/features/advances';
import { Figure, KpiStrip, KpiTile } from '@/shared/components/drawer';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import type { useLedgerSummary } from '../../hooks/useCustomerLedger';
import { balanceLook } from '../../lib/ledgerView';
import type { Customer } from '../../types';

/** A figure that has not arrived, saying whether it is on its way or could not be loaded. */
const Waiting = ({ failed }: { failed: boolean }) => (
  <Figure value="—" hint={failed ? t('Could not load') : t('Loading...')} color="idle" />
);

const AdvanceTile = ({ customerKey }: { customerKey: string }) => {
  const advances = useCustomerAdvances(customerKey);
  return (
    <KpiTile icon={<IconWallet size={16} />} color="ok" label={t('Advance held')}>
      {advances.data === undefined ? (
        <Waiting failed={advances.isError} />
      ) : (
        <Figure
          value={formatMoney(heldTotal(advances.data.advances))}
          hint={t('Kept for the next bill')}
          color="ok"
        />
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
      <KpiTile icon={<IconShoppingBag size={16} />} color="brand" label={t('Purchases')}>
        <Figure
          value={formatMoney(customer.totalPurchasesCents)}
          hint={`${t('Since')} ${formatDate(customer.createdAt)}`}
          color="brand"
        />
      </KpiTile>
      <KpiTile
        icon={<IconScale size={16} />}
        color={balance === null ? 'idle' : balance.color}
        label={t('Balance due')}
      >
        {summary.data === undefined || balance === null ? (
          <Waiting failed={summary.isError} />
        ) : (
          <Figure
            value={formatMoney(summary.data.balanceDueCents)}
            hint={balance.hint}
            color={balance.color}
          />
        )}
      </KpiTile>
      {canViewAdvances && <AdvanceTile customerKey={customer.key} />}
      <KpiTile icon={<IconTools size={16} />} color="idle" label={t('Open jobs')}>
        {jobs.jobs === undefined ? (
          <Waiting failed={jobs.isError} />
        ) : (
          <Figure
            value={String(jobs.jobs.filter((job) => job.isOpen).length)}
            hint={`${jobs.jobs.length} ${t('in all')}`}
            color="idle"
          />
        )}
      </KpiTile>
    </KpiStrip>
  );
};
