import type { PaginatedResponse } from '@/shared/types/common';

/** How many pages are asked for at the same time. */
const PAGES_AT_ONCE = 4;

/**
 * Every backend list endpoint caps its page size (100-200 items depending on
 * the module), so a single request cannot return "everything" once a shop's
 * data grows past that cap. This loops a paginated fetch until every page
 * has been collected, for hooks that need the complete current dataset up
 * front — the same guarantee the (now removed) Dexie mirror gave for free.
 * The first page says how many there are; the rest come a few at a time.
 */
export const fetchAllPages = async <T>(
  fetchPage: (page: number) => Promise<PaginatedResponse<T>>
): Promise<T[]> => {
  const first = await fetchPage(1);
  const items = [...first.items];
  for (let start = 2; start <= first.totalPages; start += PAGES_AT_ONCE) {
    const count = Math.min(PAGES_AT_ONCE, first.totalPages - start + 1);
    const pages = await Promise.all(
      Array.from({ length: count }, (_, index) => fetchPage(start + index))
    );
    for (const page of pages) items.push(...page.items);
  }
  return items;
};
