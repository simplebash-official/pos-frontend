import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '@/constants';
import { HEADER_IDEMPOTENCY_KEY } from '@/offline/constants';
import {
  checkAgain,
  closeWriteDesk,
  getUnconfirmedWrite,
  openWriteDesk,
  patchOnce,
  postOnce,
  stopChecking,
} from '../confirmedWrite';

const post = vi.hoisted(() => vi.fn());
const patch = vi.hoisted(() => vi.fn());
vi.mock('../client', () => ({ apiClient: { post, patch } }));

const LOST = { statusCode: 0, message: 'Network error or unreachable server.' };
const storageKey = `${STORAGE_KEYS.UNCONFIRMED_WRITES_PREFIX}:u1`;
const stored = () => JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown[];
const keyOfCall = (n: number) => post.mock.calls[n][2].headers[HEADER_IDEMPOTENCY_KEY] as string;

const sell = () => postOnce<{ data: string }>('sale', '/billing/sales', { total: 100 });
const settle = () => vi.waitFor(() => expect(getUnconfirmedWrite()?.checking).toBe(false));

beforeEach(() => {
  localStorage.clear();
  post.mockReset();
  openWriteDesk('u1');
});
afterEach(() => {
  closeWriteDesk();
  vi.useRealTimers();
});

describe('a write that must not happen twice', () => {
  it('returns the answer and keeps nothing when the server answers', async () => {
    post.mockResolvedValueOnce({ data: 'INV-1' });
    await expect(sell()).resolves.toEqual({ data: 'INV-1' });
    expect(getUnconfirmedWrite()).toBeNull();
    expect(stored()).toEqual([]);
  });

  it('saves the attempt before it is sent', async () => {
    post.mockImplementationOnce(async () => {
      expect(stored()).toHaveLength(1);
      return { data: 'INV-1' };
    });
    await sell();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('gives a real refusal straight back', async () => {
    const refused = { statusCode: 409, code: 'INSUFFICIENT_STOCK', message: 'No stock' };
    post.mockRejectedValueOnce(refused);
    await expect(sell()).rejects.toBe(refused);
    expect(stored()).toEqual([]);
  });

  it('asks again with the same key and the same request after a lost reply', async () => {
    post.mockRejectedValueOnce(LOST).mockResolvedValueOnce({ data: 'INV-1' });
    const sale = sell();
    await settle();
    expect(getUnconfirmedWrite()).toMatchObject({ kind: 'sale', canCheck: true });

    await checkAgain();
    await expect(sale).resolves.toEqual({ data: 'INV-1' });
    expect(keyOfCall(1)).toBe(keyOfCall(0));
    expect(post.mock.calls[1].slice(0, 2)).toEqual(post.mock.calls[0].slice(0, 2));
    expect(getUnconfirmedWrite()).toBeNull();
    expect(stored()).toEqual([]);
  });

  it.each([
    LOST,
    { statusCode: 409, code: 'IDEMPOTENCY_IN_PROGRESS', message: '' },
    { statusCode: 502, message: '' },
    { statusCode: 503, message: '' },
    { statusCode: 504, message: '' },
    { statusCode: 401, message: '' },
    { statusCode: 403, code: 'ACCOUNT_SUSPENDED', message: '' },
  ])('stays unconfirmed when checking again answers %o', async (answer) => {
    post.mockRejectedValueOnce(LOST).mockRejectedValueOnce(answer);
    void sell().catch(() => undefined);
    await settle();
    await checkAgain();
    expect(getUnconfirmedWrite()).toMatchObject({ checking: false, canCheck: true });
    expect(stored()).toHaveLength(1);
  });

  it('gives back a refusal found while checking again', async () => {
    const refused = { statusCode: 400, message: 'Shift is closed' };
    post.mockRejectedValueOnce(LOST).mockRejectedValueOnce(refused);
    const sale = sell();
    sale.catch(() => undefined);
    await settle();
    await checkAgain();
    await expect(sale).rejects.toBe(refused);
    expect(stored()).toEqual([]);
  });

  it('ends as unconfirmed, never as failed, when the person stops checking', async () => {
    post.mockRejectedValueOnce(LOST);
    const sale = sell();
    sale.catch(() => undefined);
    await settle();
    stopChecking('Look first');
    await expect(sale).rejects.toMatchObject({
      code: 'WRITE_UNCONFIRMED',
      message: 'Look first',
    });
    expect(getUnconfirmedWrite()).toBeNull();
    expect(stored()).toEqual([]);
  });

  it('repeats a PATCH as a PATCH under the same key, also after a reload', async () => {
    vi.useFakeTimers();
    patch.mockReset();
    patch.mockRejectedValueOnce(LOST).mockResolvedValueOnce({ data: 'ok' });
    void patchOnce('stock_adjustment', '/inventory/products/p1/stock', { delta: 2 }).catch(
      () => undefined
    );
    await vi.advanceTimersByTimeAsync(0);
    closeWriteDesk();
    openWriteDesk('u1');
    await vi.advanceTimersByTimeAsync(11_000);
    await checkAgain();
    expect(patch).toHaveBeenCalledTimes(2);
    expect(patch.mock.calls[1]).toEqual(patch.mock.calls[0]);
    expect(post).not.toHaveBeenCalled();
  });

  it('gives the error straight back when there is no window to ask in', async () => {
    closeWriteDesk();
    post.mockRejectedValueOnce(LOST);
    await expect(sell()).rejects.toBe(LOST);
  });
});

describe('after the app was closed or reloaded', () => {
  const reload = () => {
    closeWriteDesk();
    openWriteDesk('u1');
  };

  it('brings the attempt back once its first request can no longer be running', async () => {
    vi.useFakeTimers();
    post.mockRejectedValueOnce(LOST);
    void sell().catch(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    const firstKey = keyOfCall(0);
    reload();
    expect(getUnconfirmedWrite()).toBeNull();
    await vi.advanceTimersByTimeAsync(11_000);
    expect(getUnconfirmedWrite()).toMatchObject({ kind: 'sale', canCheck: true });

    post.mockResolvedValueOnce({ data: 'INV-1' });
    await expect(checkAgain()).resolves.toMatchObject({
      outcome: 'saved',
      kind: 'sale',
      restored: true,
      reply: { data: 'INV-1' },
    });
    expect(keyOfCall(1)).toBe(firstKey);
  });

  it('is not shown to another person', async () => {
    vi.useFakeTimers();
    post.mockRejectedValueOnce(LOST);
    void sell().catch(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    closeWriteDesk();
    openWriteDesk('u2');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(getUnconfirmedWrite()).toBeNull();
  });

  it('never stores a manager PIN, so it can only tell the person to look', async () => {
    vi.useFakeTimers();
    post.mockRejectedValueOnce(LOST);
    void postOnce('cash_movement', '/sessions/movements', {
      amountCents: 5,
      approval: { managerPin: '4821' },
    }).catch(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(getUnconfirmedWrite()).toMatchObject({ canCheck: true });
    expect(localStorage.getItem(storageKey)).not.toContain('4821');

    reload();
    await vi.advanceTimersByTimeAsync(11_000);
    expect(getUnconfirmedWrite()).toMatchObject({ canCheck: false });
  });

  it('does not resend an attempt older than the server remembers', async () => {
    vi.useFakeTimers();
    post.mockRejectedValueOnce(LOST);
    void sell().catch(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    closeWriteDesk();
    vi.setSystemTime(Date.now() + 7 * 24 * 60 * 60 * 1000);
    openWriteDesk('u1');
    await vi.advanceTimersByTimeAsync(0);
    expect(getUnconfirmedWrite()).toMatchObject({ canCheck: false });
  });
});
