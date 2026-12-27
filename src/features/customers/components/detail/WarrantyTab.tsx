import { useState } from 'react';
import { Stack } from '@mantine/core';
import { IconClipboardCheck, IconShieldCheck } from '@tabler/icons-react';
import { queryKeys } from '@/api/queryKeys';
import { validUntil } from '@/features/warranties';
import { fetchCustomerClaims } from '@/features/warranties/api/claimsApi';
import { fetchCustomerWarranties } from '@/features/warranties/api/warrantiesApi';
import {
  ClaimStatusDot,
  WarrantyStateDot,
} from '@/features/warranties/components/WarrantyStateDot';
import { ListRow } from '@/shared/components/drawer';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import { useHistoryList } from '../../hooks/useHistoryList';
import { CLAIM_FIELDS, WARRANTY_FIELDS } from '../../lib/historySearch';
import { HistorySwitch } from './HistorySwitch';
import { PagedRows } from './PagedRows';
import { FoundIn } from './searchMarks';
import type { HistorySearch } from './types';

type View = 'warranties' | 'claims';

const ICON_STYLE = { color: 'var(--text-muted)', flexShrink: 0 } as const;

const WarrantyRows = ({
  customerKey,
  search,
  onOpen,
}: {
  customerKey: string;
  search: HistorySearch;
  onOpen: (warrantyKey: string) => void;
}) => (
  <PagedRows
    list={useHistoryList(
      queryKeys.warranties.forCustomer(customerKey),
      (page, limit) => fetchCustomerWarranties(customerKey, page, limit),
      WARRANTY_FIELDS,
      search.terms
    )}
    search={search}
    empty={{
      icon: <IconShieldCheck size={22} />,
      text: t('This customer has no warranties yet.'),
    }}
  >
    {(warranty, index) => (
      <ListRow
        key={warranty.key}
        index={index}
        first={index === 0}
        icon={<IconShieldCheck size={20} style={ICON_STYLE} />}
        title={<SearchHighlight text={warranty.itemName} terms={search.terms} />}
        meta={
          <>
            <SearchHighlight
              text={`${warranty.serialNumber === undefined ? `#${warranty.invoiceNumber}` : warranty.serialNumber} · ${validUntil(warranty)}`}
              terms={search.terms}
            />
            <FoundIn
              label={t('Warranty')}
              texts={[warranty.warrantyNumber]}
              kind="sequence"
              terms={search.terms}
            />
            {warranty.serialNumber !== undefined && (
              <FoundIn
                label={t('Bill')}
                texts={[warranty.invoiceNumber]}
                kind="sequence"
                terms={search.terms}
              />
            )}
          </>
        }
        trailing={<WarrantyStateDot state={warranty.state} size="xs" />}
        onOpen={() => onOpen(warranty.key)}
      />
    )}
  </PagedRows>
);

const ClaimRows = ({
  customerKey,
  search,
  onOpen,
}: {
  customerKey: string;
  search: HistorySearch;
  onOpen: (claimKey: string) => void;
}) => (
  <PagedRows
    list={useHistoryList(
      queryKeys.warrantyClaims.forCustomer(customerKey),
      (page, limit) => fetchCustomerClaims(customerKey, page, limit),
      CLAIM_FIELDS,
      search.terms
    )}
    search={search}
    empty={{
      icon: <IconClipboardCheck size={22} />,
      text: t('This customer has made no claims.'),
    }}
  >
    {(claim, index) => (
      <ListRow
        key={claim.key}
        index={index}
        first={index === 0}
        icon={<IconClipboardCheck size={20} style={ICON_STYLE} />}
        title={<SearchHighlight text={claim.itemName} terms={search.terms} />}
        meta={
          <>
            <SearchHighlight
              text={`#${claim.claimNumber} · ${formatDate(claim.createdAt)}`}
              terms={search.terms}
            />
            {claim.serialNumber !== undefined && (
              <FoundIn
                label={t('Serial number')}
                texts={[claim.serialNumber]}
                kind="text"
                terms={search.terms}
              />
            )}
            <FoundIn
              label={t('Bill')}
              texts={[claim.invoiceNumber]}
              kind="sequence"
              terms={search.terms}
            />
          </>
        }
        trailing={<ClaimStatusDot status={claim.status} size="xs" />}
        onOpen={() => onOpen(claim.key)}
      />
    )}
  </PagedRows>
);

/** What is still covered, and what the customer brought back under cover. */
export const WarrantyTab = ({
  customerKey,
  search,
  onOpenWarranty,
  onOpenClaim,
}: {
  customerKey: string;
  search: HistorySearch;
  onOpenWarranty: (warrantyKey: string) => void;
  onOpenClaim: (claimKey: string) => void;
}) => {
  const [view, setView] = useState<View>('warranties');
  return (
    <Stack gap="xs">
      <HistorySwitch<View>
        label={t('Warranties or claims')}
        value={view}
        onChange={setView}
        options={[
          { value: 'warranties', label: t('Warranties') },
          { value: 'claims', label: t('Claims') },
        ]}
      />
      {view === 'warranties' ? (
        <WarrantyRows customerKey={customerKey} search={search} onOpen={onOpenWarranty} />
      ) : (
        <ClaimRows customerKey={customerKey} search={search} onOpen={onOpenClaim} />
      )}
    </Stack>
  );
};
