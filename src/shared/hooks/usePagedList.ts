import { useMemo } from 'react';
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';

/** How many rows a paged list asks for at a time. */
const PAGE_SIZE = 20;

export interface PagedList<Row> {
  /** Every row loaded so far; `undefined` until the first page arrives. */
  rows: Row[] | undefined;
  /** The first page, or the next one, could not be loaded. */
  isError: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
  retry: () => void;
}

/** A server list read a page at a time, for lists that grow with a "Show more" button. */
export const usePagedList = <Row>(
  queryKey: QueryKey,
  fetchPage: (page: number, limit: number) => Promise<{ items: Row[]; total: number }>
): PagedList<Row> => {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      pages.length * PAGE_SIZE < last.total ? pages.length + 1 : undefined,
  });
  const rows = useMemo(() => query.data?.pages.flatMap((page) => page.items), [query.data]);

  return {
    rows,
    isError: query.isError,
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
    retry: () => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch()),
  };
};
