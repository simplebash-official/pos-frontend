/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PagedList } from '@/shared/hooks/usePagedList';
import { tokenizeQuery, type SearchField, type SearchTerm } from '@/shared/lib/search';
import { useHistoryList } from '../useHistoryList';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FIELDS: readonly SearchField<string>[] = [{ get: (row) => row, weight: 1, kind: 'text' }];
const NONE: readonly SearchTerm[] = [];
const names = (count: number) => Array.from({ length: count }, (_, i) => `row ${i + 1}`);

describe('useHistoryList', () => {
  let root: Root;
  let client: QueryClient;
  let list: PagedList<string>;
  let rows: string[];
  const fetchPage = vi.fn();

  const Probe = ({ terms }: { terms: readonly SearchTerm[] }) => {
    list = useHistoryList(['probe'], fetchPage, FIELDS, terms);
    return null;
  };
  const show = (terms: readonly SearchTerm[]) =>
    act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <Probe terms={terms} />
        </QueryClientProvider>
      );
    });
  const until = (check: () => void) => act(async () => void (await vi.waitFor(check)));

  beforeEach(() => {
    vi.resetAllMocks();
    fetchPage.mockImplementation(async (page: number, limit: number) => ({
      items: rows.slice((page - 1) * limit, page * limit),
      total: rows.length,
    }));
    client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
    root = createRoot(document.createElement('div'));
  });
  afterEach(() => act(() => root.unmount()));

  it('asks for nothing more when the whole list is here', async () => {
    rows = names(12);
    await show(NONE);
    await until(() => expect(list.rows).toHaveLength(12));
    await show(tokenizeQuery('row 1'));
    expect(list.rows).toEqual(['row 1', 'row 10', 'row 11', 'row 12']);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('loads a longer list to its end once, then goes back to pages', async () => {
    rows = names(450);
    await show(NONE);
    await until(() => expect(list.rows).toHaveLength(20));
    const terms = tokenizeQuery('449');
    await show(terms);
    await until(() => expect(list.rows).toEqual(['row 449']));
    expect(list.hasMore).toBe(false);
    expect(fetchPage.mock.calls).toEqual([
      [1, 20],
      [1, 200],
      [2, 200],
      [3, 200],
    ]);
    await show(tokenizeQuery('450'));
    expect(list.rows).toEqual(['row 450']);
    expect(fetchPage).toHaveBeenCalledTimes(4);

    await show(NONE);
    expect(list.rows).toHaveLength(20);
    expect(list.hasMore).toBe(true);
  });

  it('has no rows, not zero rows, until the end has loaded or failed', async () => {
    rows = names(25);
    await show(NONE);
    await until(() => expect(list.rows).toHaveLength(20));
    fetchPage.mockRejectedValueOnce(new Error('down'));
    const terms = tokenizeQuery('nowhere');
    await show(terms);
    await until(() => expect(list.isError).toBe(true));
    expect(list.rows).toBeUndefined();
    await act(async () => list.retry());
    await until(() => expect(list.rows).toEqual([]));
    expect(list.isError).toBe(false);
  });

  it('refreshes the whole list with the rest', async () => {
    rows = names(25);
    await show(NONE);
    await until(() => expect(list.rows).toHaveLength(20));
    const terms = tokenizeQuery('new');
    await show(terms);
    await until(() => expect(list.rows).toEqual([]));
    rows = ['new sale', ...rows];
    await act(async () => client.invalidateQueries({ queryKey: ['probe'] }));
    await until(() => expect(list.rows).toEqual(['new sale']));
  });
});
