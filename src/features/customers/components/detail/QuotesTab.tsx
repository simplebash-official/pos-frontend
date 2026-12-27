import { Text } from '@mantine/core';
import { IconFileDescription } from '@tabler/icons-react';
import { queryKeys } from '@/api/queryKeys';
import { fetchQuotations } from '@/features/quotations/api/quotationsApi';
import { quotationStatusMeta } from '@/features/quotations/lib/quotationStatus';
import type { Quotation } from '@/features/quotations';
import { ListRow, StatusDot } from '@/shared/components/drawer';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { t } from '@/shared/i18n/t';
import { formatBillAmount } from '@/shared/lib/billAmount';
import { formatDate } from '@/shared/lib/date';
import { useHistoryList } from '../../hooks/useHistoryList';
import { QUOTE_FIELDS } from '../../lib/historySearch';
import { PagedRows } from './PagedRows';
import { FoundIn } from './searchMarks';
import type { HistorySearch } from './types';

/** The quotations made for the customer, newest first. */
export const QuotesTab = ({
  customerKey,
  search,
  onOpen,
}: {
  customerKey: string;
  search: HistorySearch;
  onOpen: (quotation: Quotation) => void;
}) => (
  <PagedRows
    list={useHistoryList(
      queryKeys.quotations.forCustomer(customerKey),
      async (page, limit) => {
        const { quotations, total } = await fetchQuotations({ customerKey, page, limit });
        return { items: quotations, total };
      },
      QUOTE_FIELDS,
      search.terms
    )}
    search={search}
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
        title={<SearchHighlight text={`#${quotation.quotationNumber}`} terms={search.terms} />}
        meta={
          <>
            <SearchHighlight
              text={`${formatDate(quotation.createdAt)} · ${t('Valid until')} ${formatDate(quotation.validUntil)}`}
              terms={search.terms}
            />
            <FoundIn
              label={t('Items')}
              texts={quotation.items.map((item) => item.name)}
              kind="text"
              terms={search.terms}
            />
          </>
        }
        trailing={
          <>
            <Text
              size="sm"
              fw={700}
              style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
            >
              <SearchHighlight text={formatBillAmount(quotation.totalCents)} terms={search.terms} />
            </Text>
            <StatusDot {...quotationStatusMeta(quotation)} />
          </>
        }
        onOpen={() => onOpen(quotation)}
      />
    )}
  </PagedRows>
);
