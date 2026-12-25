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
import { usePagedList } from '@/shared/hooks/usePagedList';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import { HistorySwitch } from './HistorySwitch';
import { PagedRows } from './PagedRows';

type View = 'warranties' | 'claims';

const ICON_STYLE = { color: 'var(--text-muted)', flexShrink: 0 } as const;

const WarrantyRows = ({
  customerKey,
  onOpen,
}: {
  customerKey: string;
  onOpen: (warrantyKey: string) => void;
}) => (
  <PagedRows
    list={usePagedList(queryKeys.warranties.forCustomer(customerKey), (page, limit) =>
      fetchCustomerWarranties(customerKey, page, limit)
    )}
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
        title={warranty.itemName}
        meta={`${warranty.serialNumber === undefined ? `#${warranty.invoiceNumber}` : warranty.serialNumber} · ${validUntil(warranty)}`}
        trailing={<WarrantyStateDot state={warranty.state} size="xs" />}
        onOpen={() => onOpen(warranty.key)}
      />
    )}
  </PagedRows>
);

const ClaimRows = ({
  customerKey,
  onOpen,
}: {
  customerKey: string;
  onOpen: (claimKey: string) => void;
}) => (
  <PagedRows
    list={usePagedList(queryKeys.warrantyClaims.forCustomer(customerKey), (page, limit) =>
      fetchCustomerClaims(customerKey, page, limit)
    )}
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
        title={claim.itemName}
        meta={`#${claim.claimNumber} · ${formatDate(claim.createdAt)}`}
        trailing={<ClaimStatusDot status={claim.status} size="xs" />}
        onOpen={() => onOpen(claim.key)}
      />
    )}
  </PagedRows>
);

/** What is still covered, and what the customer brought back under cover. */
export const WarrantyTab = ({
  customerKey,
  onOpenWarranty,
  onOpenClaim,
}: {
  customerKey: string;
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
        <WarrantyRows customerKey={customerKey} onOpen={onOpenWarranty} />
      ) : (
        <ClaimRows customerKey={customerKey} onOpen={onOpenClaim} />
      )}
    </Stack>
  );
};
