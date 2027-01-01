import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/api/client';
import { parseJobsView } from '../../lib/jobsView';
import { fetchJobs } from '../jobsApi';

vi.mock('@/api/client', () => ({ apiClient: { get: vi.fn() } }));
const get = vi.mocked(apiClient.get);

const sentFor = async (address: string) => {
  await fetchJobs(parseJobsView(new URLSearchParams(address), true).view);
  return get.mock.lastCall?.[1]?.params;
};

describe('fetchJobs', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({ data: { jobs: [], total: 0, page: 1, limit: 25, totalPages: 0 } });
  });

  it('sends the days and the sort by the names the server knows', async () => {
    expect(
      await sentFor('created=2026-12-01..2026-12-31&due=2026-12-05..2026-12-06&sort=due-desc')
    ).toMatchObject({
      createdFrom: '2026-12-01',
      createdTo: '2026-12-31',
      dueFrom: '2026-12-05',
      dueTo: '2026-12-06',
      sortBy: 'due',
      sortDirection: 'desc',
    });
  });

  it('sends none of them when nothing is chosen', async () => {
    const params = await sentFor('');
    for (const name of ['createdFrom', 'createdTo', 'dueFrom', 'dueTo', 'sortBy', 'sortDirection'])
      expect(params?.[name]).toBeUndefined();
  });
});
