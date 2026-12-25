import { STORAGE_KEYS } from '@/constants/storage';
import { isTauri } from '@/shared/lib/runtime';
import type { BillSnapshot } from '@/store/slices/cartSlice';

interface SavedBill {
  userId: string;
  bill: BillSnapshot;
}

/**
 * The website keeps the bill with its browser tab, so two tabs never overwrite each other. The
 * desktop app has one window, and its bill must also outlive closing it.
 */
const storage = (): Storage => (isTauri() ? localStorage : sessionStorage);

/** Keeps the unfinished bill for this person; with storage blocked or full it is just not kept. */
export const saveActiveBill = (userId: string, bill: BillSnapshot): void => {
  try {
    storage().setItem(
      STORAGE_KEYS.ACTIVE_CART,
      JSON.stringify({ userId, bill } satisfies SavedBill)
    );
  } catch {
    // The sale itself goes on; only a reload would lose the bill, as before.
  }
};

export const forgetActiveBill = (): void => {
  try {
    storage().removeItem(STORAGE_KEYS.ACTIVE_CART);
  } catch {
    // Blocked storage never held one.
  }
};

/** The bill this person left unfinished; never someone else's. */
export const loadActiveBill = (userId: string): BillSnapshot | null => {
  try {
    const raw = storage().getItem(STORAGE_KEYS.ACTIVE_CART);
    if (raw === null) return null;
    const saved = JSON.parse(raw) as SavedBill;
    return saved.userId === userId ? saved.bill : null;
  } catch {
    return null;
  }
};
