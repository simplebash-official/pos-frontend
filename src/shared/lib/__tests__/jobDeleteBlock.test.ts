import { describe, expect, it } from 'vitest';
import { jobDeleteBlock } from '../jobDeleteBlock';

describe('jobDeleteBlock', () => {
  it('lets an unbilled job still in the shop be deleted, whatever its status', () => {
    for (const status of ['received', 'diagnosing', 'in_repair', 'ready', 'cancelled']) {
      expect(jobDeleteBlock({ status })).toBeNull();
    }
  });

  it('names the bill to void, also for a job already handed back', () => {
    const job = { status: 'delivered', billedInvoiceNumber: 'INV-000123' };
    expect(jobDeleteBlock(job)).toBe('Billed on INV-000123. Void that bill first.');
  });

  it('asks for a handed-back job to be moved back first', () => {
    expect(jobDeleteBlock({ status: 'delivered' })).toContain('Move it back to Ready first');
  });
});
