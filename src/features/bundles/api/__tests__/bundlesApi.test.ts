import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/api/client';
import { HEADER_IF_MATCH } from '@/offline/constants';
import { createBundle, deleteBundle, fetchBundlesPage, replaceBundle } from '../bundlesApi';

vi.mock('@/api/client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const bundle = { key: 'bnd_1', name: 'Starter', items: [], version: 3 };
const input = { name: 'Starter', items: [{ productKey: 'prod_a', quantity: 2 }] };

describe('bundles api', () => {
  beforeEach(() => vi.resetAllMocks());

  it('reads one page in the shape fetchAllPages loops over', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { bundles: [bundle], total: 1, page: 1, limit: 200, totalPages: 1 },
    });
    const page = await fetchBundlesPage(1, 200);
    expect(page).toEqual({ items: [bundle], total: 1, page: 1, pageSize: 200, totalPages: 1 });
  });

  it('creates with the typed bundle', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: bundle });
    await createBundle(input);
    expect(apiClient.post).toHaveBeenCalledWith('/bundles', input);
  });

  it('replaces and deletes with the loaded version in If-Match', async () => {
    vi.mocked(apiClient.put).mockResolvedValue({ data: bundle });
    vi.mocked(apiClient.delete).mockResolvedValue({ data: bundle });
    await replaceBundle('bnd_1', 3, input);
    await deleteBundle('bnd_1', 3);
    const headers = { headers: { [HEADER_IF_MATCH]: '3' } };
    expect(apiClient.put).toHaveBeenCalledWith('/bundles/bnd_1', input, headers);
    expect(apiClient.delete).toHaveBeenCalledWith('/bundles/bnd_1', headers);
  });

  it('lets a version conflict reach the caller', async () => {
    vi.mocked(apiClient.put).mockRejectedValue({ code: 'VERSION_CONFLICT' });
    await expect(replaceBundle('bnd_1', 1, input)).rejects.toEqual({ code: 'VERSION_CONFLICT' });
  });
});
