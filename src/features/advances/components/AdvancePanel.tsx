import { useEffect, useState, type ReactNode } from 'react';
import { Group, Skeleton, Text, UnstyledButton, rem } from '@mantine/core';
import { IconPlus, IconWallet } from '@tabler/icons-react';
import type { UseQueryResult } from '@tanstack/react-query';
import { PERMISSIONS } from '@/constants/permissions';
import { DrawerBoxError, DrawerCard } from '@/shared/components/drawer';
import { formatMoney } from '@/shared/calculations/currency';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import { buildSearchIndex, filterIndex, type SearchTerm } from '@/shared/lib/search';
import { ADVANCE_FIELDS } from '../lib/advanceSearch';
import { advanceTotal } from '../lib/advanceView';
import type { Advance, AdvanceJob, AdvanceListResponse } from '../types';
import { AdvanceList } from './AdvanceList';
import { AdvanceReceiptModal } from './AdvanceReceiptModal';
import { SettleAdvanceModal, type SettleAdvanceTarget } from './SettleAdvanceModal';
import { TakeAdvanceModal, type AdvanceCustomer } from './TakeAdvanceModal';

/** What is being looked for among the advances, and what to show when none matches. */
export interface AdvanceSearch {
  terms: readonly SearchTerm[];
  nothingFound: ReactNode;
}

export interface AdvancePanelProps {
  title: string;
  /** The read of the advances; a failed one is shown as failed, never as nothing paid. */
  query: Pick<
    UseQueryResult<AdvanceListResponse>,
    'data' | 'isError' | 'error' | 'isFetching' | 'refetch'
  >;
  customer: AdvanceCustomer;
  /** The job a new advance is for; omitted on the customer's own page. */
  job?: AdvanceJob;
  /** False once nothing more can be taken, e.g. a billed or cancelled job. */
  canTake: boolean;
  /** Names the total once some of it was used: what is held for this job or this customer. */
  heldLabel: string;
  /** Told when one of this card's windows opens or closes (a drawer around it ignores Escape). */
  onNestedWindowChange?: (open: boolean) => void;
  /** Hides the advances that do not match; the totals always cover them all. */
  search?: AdvanceSearch;
}

/** The total under the advances; the whole row takes another one when the person may. */
const TotalRow = ({
  advances,
  heldLabel,
  onTake,
}: {
  advances: readonly Advance[];
  heldLabel: string;
  /** `null` when no advance can be taken here. */
  onTake: (() => void) | null;
}) => {
  const total = advanceTotal(advances, heldLabel);
  const content = (
    <>
      <IconWallet size={18} className="advance-total-icon" />
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* A very large amount leaves no room beside it on a phone: the words go under it. */}
        <Group justify="space-between" gap={0}>
          <div>
            <Text
              fw={700}
              lh={1.3}
              style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
            >
              {formatMoney(total.cents)}
            </Text>
            <Text size="xs">{total.label}</Text>
          </div>
          {onTake !== null && (
            <span className="advance-total-action">
              <IconPlus size={16} />
              {advances.length === 0 ? t('Take advance') : t('Take more')}
            </span>
          )}
        </Group>
        {total.breakdown !== null && <Text size="xs">{total.breakdown}</Text>}
      </div>
    </>
  );
  if (onTake === null) return <div className="drawer-box-row drawer-box-tint">{content}</div>;
  return (
    <UnstyledButton
      className="drawer-box-row drawer-box-button drawer-box-tint"
      onClick={onTake}
      data-log-id="advances.open-take"
    >
      {content}
    </UnstyledButton>
  );
};

/**
 * Advances paid by a customer, one line each, with the total under them. Used on a job and on the
 * customer's page.
 */
export const AdvancePanel = ({
  title,
  query,
  customer,
  job,
  canTake,
  heldLabel,
  onNestedWindowChange,
  search,
}: AdvancePanelProps) => {
  const mayView = useHasPermission(PERMISSIONS.ADVANCES_VIEW);
  const mayReceive = useHasPermission(PERMISSIONS.ADVANCES_RECEIVE);
  const [taking, setTaking] = useState(false);
  const [receipt, setReceipt] = useState<Advance | null>(null);
  const [settling, setSettling] = useState<SettleAdvanceTarget | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);

  const windowOpen = taking || receipt !== null || settling !== null || menuOpen;
  useEffect(() => {
    if (onNestedWindowChange !== undefined) onNestedWindowChange(windowOpen);
  }, [windowOpen, onNestedWindowChange]);

  if (!mayView) return null;

  const terms = search === undefined ? [] : search.terms;
  const rows = (advances: readonly Advance[]) => {
    const shown = filterIndex(buildSearchIndex(advances, ADVANCE_FIELDS), terms);
    if (search !== undefined && advances.length > 0 && shown.length === 0) {
      return <div className="drawer-box-row">{search.nothingFound}</div>;
    }
    return (
      <AdvanceList
        advances={shown}
        terms={terms}
        startOpen={false}
        onReceipt={setReceipt}
        onSettle={setSettling}
        onMenuChange={setMenuOpen}
      />
    );
  };

  return (
    <>
      <DrawerCard label={title} icon={<IconWallet size={14} />}>
        <div className="drawer-box">
          {query.data !== undefined ? (
            <>
              {rows(query.data.advances)}
              <TotalRow
                advances={query.data.advances}
                heldLabel={heldLabel}
                onTake={mayReceive && canTake ? () => setTaking(true) : null}
              />
            </>
          ) : query.isError ? (
            <DrawerBoxError
              message={t('Could not load the advances')}
              error={query.error}
              retrying={query.isFetching}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <div className="drawer-box-row" aria-busy="true">
              <Skeleton h={rem(36)} />
            </div>
          )}
        </div>
      </DrawerCard>
      <TakeAdvanceModal
        opened={taking}
        onClose={() => setTaking(false)}
        customer={customer}
        job={job}
        onPrintReceipt={(advance) => {
          setTaking(false);
          setReceipt(advance);
        }}
      />
      {receipt !== null && (
        <AdvanceReceiptModal advance={receipt} onClose={() => setReceipt(null)} />
      )}
      <SettleAdvanceModal target={settling} onClose={() => setSettling(null)} />
    </>
  );
};
