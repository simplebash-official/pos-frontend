import { useEffect, useState, type ReactNode } from 'react';
import { Box, Button, Skeleton, Text, rem } from '@mantine/core';
import { IconPlus, IconWallet } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import { DrawerCard } from '@/shared/components/drawer/DrawerCard';
import { formatMoney } from '@/shared/calculations/currency';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { buildSearchIndex, filterIndex, type SearchTerm } from '@/shared/lib/search';
import { ADVANCE_FIELDS } from '../lib/advanceSearch';
import { heldTotal, spentParts } from '../lib/advanceView';
import type { Advance, AdvanceJob } from '../types';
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
  advances: readonly Advance[] | undefined;
  loading: boolean;
  customer: AdvanceCustomer;
  /** The job a new advance is for; omitted on the customer's own page. */
  job?: AdvanceJob;
  /** False once nothing more can be taken, e.g. a billed or cancelled job. */
  canTake: boolean;
  /** Names the large figure: what the shop holds for this job or this customer. */
  heldLabel: string;
  /** Told when one of this card's windows opens or closes (a drawer around it ignores Escape). */
  onNestedWindowChange?: (open: boolean) => void;
  /** Hides the advances that do not match; the totals always cover them all. */
  search?: AdvanceSearch;
}

/**
 * Advances paid by a customer: received, used and held, each one timed, with the buttons the
 * person may use. Used on a job and on the customer's page.
 */
export const AdvancePanel = ({
  title,
  advances,
  loading,
  customer,
  job,
  canTake,
  heldLabel,
  onNestedWindowChange,
  search,
}: AdvancePanelProps) => {
  const isMobile = useIsMobile();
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

  const list = advances === undefined ? [] : advances;
  const terms = search === undefined ? [] : search.terms;
  const shown = filterIndex(buildSearchIndex(list, ADVANCE_FIELDS), terms);
  const received = list.reduce((sum, a) => sum + a.amountCents, 0);

  return (
    <>
      <DrawerCard
        label={title}
        icon={<IconWallet size={14} />}
        action={
          mayReceive && canTake ? (
            <Button
              size="compact-sm"
              variant="light"
              h={isMobile ? 44 : undefined}
              leftSection={<IconPlus size={14} />}
              onClick={() => setTaking(true)}
              data-log-id="advances.open-take"
            >
              {t('Take advance')}
            </Button>
          ) : undefined
        }
      >
        {loading ? (
          <Skeleton height={48} />
        ) : list.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t('No money has been paid in advance yet.')}
          </Text>
        ) : (
          <>
            <Box>
              <Text
                size="xs"
                fw={700}
                c="dimmed"
                tt="uppercase"
                style={{ letterSpacing: '0.05em' }}
              >
                {heldLabel}
              </Text>
              <Text
                fz={rem(28)}
                fw={800}
                lh={1.2}
                c="brand"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatMoney(heldTotal(list))}
              </Text>
              <Text size="xs" c="dimmed">
                {[{ label: t('Received'), cents: received }, ...spentParts(list)]
                  .map((part) => `${part.label} ${formatMoney(part.cents)}`)
                  .join(' · ')}
              </Text>
            </Box>
            {search !== undefined && shown.length === 0 ? (
              search.nothingFound
            ) : (
              <AdvanceList
                advances={shown}
                terms={terms}
                onReceipt={setReceipt}
                onSettle={setSettling}
                onMenuChange={setMenuOpen}
              />
            )}
          </>
        )}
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
