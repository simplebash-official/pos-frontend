import { STORAGE_KEYS } from '@/constants';
import { HEADER_IDEMPOTENCY_KEY, REQUEST_TIMEOUT_MS } from '@/offline/constants';
import { createIdempotencyKey } from '@/shared/lib/id';
import type { ApiError } from '@/shared/types/common';
import { apiClient } from './client';

/**
 * Writes that must never happen twice: any entry that moves money or stock.
 *
 * Each attempt gets one `Idempotency-Key`, kept with the exact request until the server gives a
 * definite answer. When the reply is lost the caller's promise stays pending (so the screen stays
 * locked) and `UnconfirmedWriteWindow` asks the person to check again, which repeats the same
 * request under the same key: the server answers with what it already did, or does it now.
 */
export type WriteKind =
  | 'sale'
  | 'payment'
  | 'cash_movement'
  | 'cash_reversal'
  | 'credit_note'
  | 'expense'
  | 'expense_payment'
  | 'supplier_payment'
  | 'income'
  | 'advance_received'
  | 'advance_change'
  | 'job_advance'
  | 'stock_receipt'
  | 'supplier_credit'
  | 'staff_recovery'
  | 'stock_adjustment'
  | 'new_item'
  | 'stock_import';

interface Attempt {
  key: string;
  kind: WriteKind;
  url: string;
  /** Absent for a POST. */
  method?: 'patch';
  /** `null` once reloaded, when the request held a manager PIN: a PIN is never stored. */
  body: unknown;
  startedAt: number;
}

interface OpenAttempt extends Attempt {
  /** Absent for an attempt brought back after a reload: nobody is waiting for it any more. */
  waiting?: { resolve: (reply: unknown) => void; reject: (error: unknown) => void };
  checking: boolean;
}

export interface UnconfirmedWrite {
  kind: WriteKind;
  startedAt: number;
  checking: boolean;
  /** `false` when it can only be looked up by hand (its request was not kept, or is too old). */
  canCheck: boolean;
}

export type CheckResult = { kind: WriteKind; restored: boolean } & (
  | { outcome: 'saved'; reply: unknown }
  | { outcome: 'refused'; error: ApiError }
  | { outcome: 'unconfirmed' }
);

/** The server forgets a key after 7 days; a day less, so a resend can never miss it. */
const RESEND_LIMIT_MS = 6 * 24 * 60 * 60 * 1000;
/** After this long the first request has ended, in whichever tab or run of the app sent it. */
const FIRST_REQUEST_OVER_MS = REQUEST_TIMEOUT_MS + 2_000;

let owner: string | null = null;
let open: OpenAttempt[] = [];
let snapshot: UnconfirmedWrite | null = null;
const listeners = new Set<() => void>();

const publish = () => {
  const first = open[0];
  snapshot =
    first === undefined
      ? null
      : {
          kind: first.kind,
          startedAt: first.startedAt,
          checking: first.checking,
          canCheck: first.body !== null && Date.now() - first.startedAt < RESEND_LIMIT_MS,
        };
  listeners.forEach((listener) => listener());
};

export const subscribeUnconfirmedWrite = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getUnconfirmedWrite = () => snapshot;

const storageKey = (userId: string) => `${STORAGE_KEYS.UNCONFIRMED_WRITES_PREFIX}:${userId}`;

const readStored = (userId: string): Attempt[] => {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    return raw === null ? [] : (JSON.parse(raw) as Attempt[]);
  } catch {
    return [];
  }
};

const writeStored = (userId: string, attempts: Attempt[]) => {
  try {
    if (attempts.length === 0) localStorage.removeItem(storageKey(userId));
    else localStorage.setItem(storageKey(userId), JSON.stringify(attempts));
  } catch (error) {
    // Storage is full or blocked: the attempt is still held in memory, only a reload would lose it.
    console.warn('An unconfirmed write could not be stored:', error);
  }
};

const holdsPin = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  Object.entries(value).some(([name, inner]) =>
    /pin$/i.test(name) ? inner !== undefined && inner !== null : holdsPin(inner)
  );

const remember = (userId: string, attempt: Attempt) =>
  writeStored(userId, [
    ...readStored(userId),
    { ...attempt, body: holdsPin(attempt.body) ? null : attempt.body },
  ]);

const forget = (userId: string, key: string) =>
  writeStored(
    userId,
    readStored(userId).filter((attempt) => attempt.key !== key)
  );

const send = <T>({ url, method, body, key }: Attempt) => {
  const options = { headers: { [HEADER_IDEMPOTENCY_KEY]: key } };
  return method === 'patch'
    ? apiClient.patch<T>(url, body, options)
    : apiClient.post<T>(url, body, options);
};

/** No answer, or one that says nothing about whether the write happened. */
const saysNothing = (error: ApiError) =>
  error.statusCode === 0 ||
  error.statusCode === 502 ||
  error.statusCode === 503 ||
  error.statusCode === 504 ||
  error.code === 'IDEMPOTENCY_IN_PROGRESS';

/** Being turned away before the server looked the key up says nothing about the first request. */
const turnedAway = (error: ApiError) =>
  error.statusCode === 401 || error.code === 'ACCOUNT_SUSPENDED';

/** Sends a write that must not happen twice. Settles only on a definite answer. */
const sendOnce = async <T>(request: Omit<Attempt, 'key' | 'startedAt'>): Promise<T> => {
  const attempt: Attempt = { ...request, key: createIdempotencyKey(), startedAt: Date.now() };
  const sentBy = owner;
  // Nobody is signed in to a window that could ask, so the caller gets every error itself.
  if (sentBy === null) return send<T>(attempt);

  remember(sentBy, attempt);
  try {
    const reply = await send<T>(attempt);
    forget(sentBy, attempt.key);
    return reply;
  } catch (thrown) {
    const error = thrown as ApiError;
    if (!saysNothing(error)) {
      forget(sentBy, attempt.key);
      throw error;
    }
    return new Promise<T>((resolve, reject) => {
      // Signed out meanwhile: the stored attempt is shown when this person is back.
      if (owner !== sentBy) return;
      open.push({
        ...attempt,
        checking: false,
        waiting: { resolve: resolve as (reply: unknown) => void, reject },
      });
      publish();
    });
  }
};

export const postOnce = <T>(kind: WriteKind, url: string, body: unknown): Promise<T> =>
  sendOnce<T>({ kind, url, body });

export const patchOnce = <T>(kind: WriteKind, url: string, body: unknown): Promise<T> =>
  sendOnce<T>({ kind, url, method: 'patch', body });

const close = (attempt: OpenAttempt) => {
  if (owner !== null) forget(owner, attempt.key);
  open = open.filter((other) => other !== attempt);
  publish();
};

/** Repeats the first unconfirmed request, unchanged and under its own key. */
export const checkAgain = async (): Promise<CheckResult | null> => {
  const attempt = open[0];
  if (attempt === undefined || attempt.checking || !snapshot?.canCheck) return null;
  const about = { kind: attempt.kind, restored: attempt.waiting === undefined };
  attempt.checking = true;
  publish();
  try {
    const reply = await send<unknown>(attempt);
    close(attempt);
    attempt.waiting?.resolve(reply);
    return { ...about, outcome: 'saved', reply };
  } catch (thrown) {
    const error = thrown as ApiError;
    attempt.checking = false;
    if (saysNothing(error) || turnedAway(error)) {
      publish();
      return { ...about, outcome: 'unconfirmed' };
    }
    close(attempt);
    attempt.waiting?.reject(error);
    return { ...about, outcome: 'refused', error };
  }
};

/** The person will look for it themselves; `message` is what the waiting screen shows for it. */
export const stopChecking = (message: string) => {
  const attempt = open[0];
  if (attempt === undefined) return;
  close(attempt);
  attempt.waiting?.reject({ statusCode: 0, code: 'WRITE_UNCONFIRMED', message } as ApiError);
};

const restore = (userId: string, key: string) => {
  if (owner !== userId || open.some((attempt) => attempt.key === key)) return;
  // Read again: another tab may have had its answer meanwhile.
  const attempt = readStored(userId).find((stored) => stored.key === key);
  if (attempt === undefined) return;
  open.push({ ...attempt, checking: false });
  publish();
};

/** Says who is signed in, and brings back what they left unconfirmed. */
export const openWriteDesk = (userId: string) => {
  if (owner === userId) return;
  closeWriteDesk();
  owner = userId;
  for (const { key, startedAt } of readStored(userId)) {
    const wait = Math.max(0, startedAt + FIRST_REQUEST_OVER_MS - Date.now());
    setTimeout(() => restore(userId, key), wait);
  }
};

/** Signed out: their attempts stay stored for when they are back. */
export const closeWriteDesk = () => {
  owner = null;
  open = [];
  publish();
};
