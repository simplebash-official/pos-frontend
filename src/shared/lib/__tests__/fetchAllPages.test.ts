import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages } from '../fetchAllPages';

const pageOf = (page: number, totalPages: number) => ({
  items: [page],
  total: totalPages,
  page,
  pageSize: 1,
  totalPages,
});

describe('fetchAllPages', () => {
  it('collects every page in order, whichever answers first', async () => {
    const fetchPage = vi.fn(async (page: number) => {
      await new Promise((resolve) => setTimeout(resolve, 12 - page));
      return pageOf(page, 7);
    });
    await expect(fetchAllPages(fetchPage)).resolves.toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(fetchPage).toHaveBeenCalledTimes(7);
  });

  it('asks for several pages at once, but never more than four', async () => {
    let open = 0;
    let most = 0;
    await fetchAllPages(async (page: number) => {
      open += 1;
      most = Math.max(most, open);
      await new Promise((resolve) => setTimeout(resolve, 1));
      open -= 1;
      return pageOf(page, 12);
    });
    expect(most).toBe(4);
  });

  it('asks once when there is one page or none, and passes a failure on', async () => {
    const one = vi.fn(async (page: number) => pageOf(page, 1));
    await expect(fetchAllPages(one)).resolves.toEqual([1]);
    expect(one).toHaveBeenCalledTimes(1);
    await expect(
      fetchAllPages(async (page: number) => {
        if (page === 3) throw new Error('lost');
        return pageOf(page, 4);
      })
    ).rejects.toThrow('lost');
  });
});
