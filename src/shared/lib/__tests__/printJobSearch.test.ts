import { describe, expect, it } from 'vitest';
import type { PrintJob } from '@/features/print-jobs';
import { buildSearchIndex, searchIndex, tokenizeQuery } from '../search';
import { PRINT_JOB_SEARCH_FIELDS } from '../searchFields';

const job = (id: string, jobType: PrintJob['jobType']): PrintJob => ({
  id,
  ticketNumber: `PRN-00000${id}`,
  customerKey: 'cus_nimal',
  customerName: 'Nimal Perera',
  customerPhone: '0771234567',
  jobType,
  quantity: 1,
  status: 'received',
  kind: { kind: 'standard' },
  items: [],
  frames: [],
  priceCents: 0,
  costCents: 0,
  version: 1,
  createdAt: '2026-12-03T05:00:00Z',
});

const JOBS = [job('1', 'photo-copy'), job('2', 'print-out'), job('3', 'photo-framing')];

const found = (query: string) =>
  searchIndex(buildSearchIndex(JOBS, PRINT_JOB_SEARCH_FIELDS), tokenizeQuery(query), null).map(
    (hit) => hit.jobType
  );

describe('searching print jobs by type', () => {
  it('finds an order by the name the shop reads', () => {
    expect(found('photo copy')).toEqual(['photo-copy']);
    expect(found('print outs')).toEqual(['print-out']);
    expect(found('framing')).toEqual(['photo-framing']);
  });
});
