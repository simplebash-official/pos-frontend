import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notify } from '../notify';
import { notifyBulkDelete } from '../notifyBulkDelete';

vi.mock('../notify', () => ({
  notify: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

const kept = { id: 'a', code: 'SUPPLIER_HAS_PURCHASES', message: 'Purchases still use it.' };

describe('notifyBulkDelete', () => {
  beforeEach(() => vi.clearAllMocks());

  it('says how many were deleted', () => {
    notifyBulkDelete({ deletedCount: 3, skipped: [] });
    expect(notify.success).toHaveBeenCalledWith({ title: 'Deleted', message: 'Deleted: 3' });
  });

  it('names each reason once when some stayed', () => {
    notifyBulkDelete({ deletedCount: 1, skipped: [kept, { ...kept, id: 'b' }] });
    expect(notify.warning).toHaveBeenCalledWith({
      title: 'Some were not deleted',
      message: 'Deleted: 1. Not deleted: 2. Purchases still use it.',
    });
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('ends every reason like a sentence, so two do not run together', () => {
    const owes = { id: 'b', code: 'CUSTOMER_OWES', message: 'Nimal still owes Rs. 70.00' };
    notifyBulkDelete({ deletedCount: 1, skipped: [owes, kept] });
    expect(notify.warning).toHaveBeenCalledWith({
      title: 'Some were not deleted',
      message: 'Deleted: 1. Not deleted: 2. Nimal still owes Rs. 70.00. Purchases still use it.',
    });
  });

  it('is an error when nothing was deleted', () => {
    notifyBulkDelete({ deletedCount: 0, skipped: [kept] });
    expect(notify.error).toHaveBeenCalledTimes(1);
  });
});
