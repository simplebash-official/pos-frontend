import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/api/client';
import { updatePrintJobRaw } from '@/features/print-jobs/api/printJobsApi';
import { updateRepairJobRaw } from '@/features/repairs/api/repairsApi';
import { HEADER_IF_MATCH } from '@/offline/constants';

vi.mock('@/api/client', () => ({ apiClient: { patch: vi.fn() } }));

describe('saving a change to a job', () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset().mockRejectedValue({ code: 'VERSION_CONFLICT' });
  });

  const headers = { headers: { [HEADER_IF_MATCH]: '3' } };
  const input = { status: 'ready' } as const;

  it('names the loaded version of a repair and lets a conflict through', async () => {
    await expect(updateRepairJobRaw('rep_1', 3, input)).rejects.toEqual({
      code: 'VERSION_CONFLICT',
    });
    expect(apiClient.patch).toHaveBeenCalledWith('/repairs/rep_1', input, headers);
  });

  it('names the loaded version of a print job and lets a conflict through', async () => {
    await expect(updatePrintJobRaw('prn_1', 3, input)).rejects.toEqual({
      code: 'VERSION_CONFLICT',
    });
    expect(apiClient.patch).toHaveBeenCalledWith('/print-jobs/prn_1', input, headers);
  });
});
