import { useMemo } from 'react';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import { usePagedList, type PagedList } from '@/shared/hooks/usePagedList';
import { fetchAllPages } from '@/shared/lib/fetchAllPages';
import {
  buildSearchIndex,
  filterIndex,
  type SearchField,
  type SearchTerm,
} from '@/shared/lib/search';

/** The most rows the server gives in one page. */
const WHOLE_LIST_PAGE = 200;

/**
 * One list of a customer's history. With nothing to look for it loads a page at a time. While
 * searching it holds the rows that match, in their own order, out of the whole list: a list with
 * pages still to come is first loaded to its end, so "no match" is never said too early.
 */
export const useHistoryList = <Row>(
  queryKey: QueryKey,
  fetchPage: (page: number, limit: number) => Promise<{ items: Row[]; total: number }>,
  fields: readonly SearchField<Row>[],
  terms: readonly SearchTerm[]
): PagedList<Row> => {
  const paged = usePagedList(queryKey, fetchPage);
  const isSearching = terms.length > 0;
  const needsWhole = isSearching && paged.hasMore;
  const whole = useQuery({
    queryKey: [...queryKey, 'whole'],
    queryFn: () =>
      fetchAllPages(async (page) => {
        const { items, total } = await fetchPage(page, WHOLE_LIST_PAGE);
        return {
          items,
          total,
          page,
          pageSize: WHOLE_LIST_PAGE,
          totalPages: Math.ceil(total / WHOLE_LIST_PAGE),
        };
      }),
    enabled: needsWhole,
  });

  const rows = needsWhole ? whole.data : paged.rows;
  const index = useMemo(
    () => (isSearching && rows !== undefined ? buildSearchIndex(rows, fields) : undefined),
    [isSearching, rows, fields]
  );
  const found = useMemo(
    () => (index === undefined ? undefined : filterIndex(index, terms)),
    [index, terms]
  );

  if (!isSearching) return paged;
  return {
    rows: found,
    isError: needsWhole ? whole.isError : paged.isError,
    hasMore: false,
    isLoadingMore: false,
    loadMore: paged.loadMore,
    retry: needsWhole ? () => void whole.refetch() : paged.retry,
  };
};
