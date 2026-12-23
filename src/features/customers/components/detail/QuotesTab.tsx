import { Text } from '@mantine/core';
import { IconFileDescription } from '@tabler/icons-react';
import { queryKeys } from '@/api/queryKeys';
import { fetchQuotations } from '@/features/quotations/api/quotationsApi';
import { quotationStatusMeta } from '@/features/quotations/lib/quotationStatus';
import type { Quotation } from '@/features/quotations';
import { ListRow, StatusDot } from '@/shared/components/drawer';
import { usePagedList } from '@/shared/hooks/usePagedList';
import { t } from '@/shared/i18n/t';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatDate } from '@/shared/lib/date';
import { PagedRows } from './PagedRows';

/** The quotations made for the customer, newest first. */
export const QuotesTab = ({
  customerKey,
  onOpen,
}: {
  customerKey: string;
  onOpen: (quotation: Quotation) => void;
}) => (
  <PagedRows
    list={usePagedList(queryKeys.quotations.forCustomer(customerKey), async (page, limit) => {
      const { quotations, total } = await fetchQuotations({ customerKey, page, limit });
      return { items: quotations, total };
    })}
    empty={{
      icon: <IconFileDescription size={22} />,
      text: t('No quotations for this customer.'),
    }}
  >
    {(quotation, index) => (
      <ListRow
        key={quotation.key}
        index={index}
        first={index === 0}
        icon={
          <IconFileDescription size={20} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        }
        title={`#${quotation.quotationNumber}`}
        meta={`${formatDate(quotation.createdAt)} · ${t('Valid until')} ${formatDate(quotation.validUntil)}`}
        trailing={
          <>
            <Text
              size="sm"
              fw={700}
              style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
            >
              {formatBillAmount(quotation.totalCents)}
            </Text>
            <StatusDot {...quotationStatusMeta(quotation)} />
          </>
        }
        onOpen={() => onOpen(quotation)}
      />
    )}
  </PagedRows>
);
