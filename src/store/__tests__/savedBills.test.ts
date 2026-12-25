// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { STORAGE_KEYS } from '@/constants/storage';
import { notify } from '@/shared/notify';
// First, as in the app: the translations the listeners use read the store.
import '../index';
import { listenerMiddleware } from '../listenerMiddleware';
import authReducer, { logout, setUser, type AuthUser } from '../slices/authSlice';
import cartReducer, {
  addItem,
  clearCart,
  completeSaleSuccess,
  parkCart,
  reloadHeldCarts,
  saleSendingStarted,
  setCustomer,
  setNotes,
  type CartItem,
} from '../slices/cartSlice';

const platform = vi.hoisted(() => ({ tauri: false }));
vi.mock('@/shared/lib/runtime', async (original) => ({
  ...(await original<object>()),
  isTauri: () => platform.tauri,
}));
vi.mock('@/shared/notify', () => ({ notify: { warning: vi.fn() } }));

const ann: AuthUser = { id: 'usr_ann', username: 'ann', name: 'Ann', role: 'staff' };
const bob: AuthUser = { id: 'usr_bob', username: 'bob', name: 'Bob', role: 'staff' };
const item = (id: string): CartItem => ({
  id,
  productId: `prod-${id}`,
  name: id,
  unitPriceCents: 1_000,
  quantity: 1,
  discount: null,
});

/** A page load: the state starts empty, only browser storage is left from before. */
const openApp = (user?: AuthUser) => {
  const store = configureStore({
    reducer: { cart: cartReducer, auth: authReducer },
    middleware: (defaults) => defaults().prepend(listenerMiddleware.middleware),
  });
  if (user) store.dispatch(setUser(user));
  return store;
};
const names = (store: ReturnType<typeof openApp>) =>
  store.getState().cart.items.map((line) => line.name);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  platform.tauri = false;
  vi.mocked(notify.warning).mockClear();
});

describe('an unfinished bill', () => {
  it('comes back after a reload, with its customer and notes', () => {
    const before = openApp(ann);
    before.dispatch(addItem(item('cable')));
    before.dispatch(setCustomer({ id: 'cust_1', name: 'Nimal', phone: '0770000000' }));
    before.dispatch(setNotes('gift'));

    const after = openApp(ann);
    expect(names(after)).toEqual(['cable']);
    expect(after.getState().cart).toMatchObject({
      customerId: 'cust_1',
      customerName: 'Nimal',
      notes: 'gift',
      completedSale: null,
    });
  });

  it('stays in its own browser tab on the website, and on the computer in the desktop app', () => {
    openApp(ann).dispatch(addItem(item('web')));
    expect(sessionStorage.getItem(STORAGE_KEYS.ACTIVE_CART)).toContain('web');
    expect(localStorage.getItem(STORAGE_KEYS.ACTIVE_CART)).toBeNull();

    sessionStorage.clear();
    platform.tauri = true;
    openApp(ann).dispatch(addItem(item('desktop')));
    expect(localStorage.getItem(STORAGE_KEYS.ACTIVE_CART)).toContain('desktop');
  });

  it('is never shown to someone else', () => {
    openApp(ann).dispatch(addItem(item('cable')));
    expect(names(openApp(bob))).toEqual([]);
  });

  it('is forgotten on sign-out, when cleared and once paid', () => {
    const endings = [
      logout(),
      clearCart(),
      completeSaleSuccess({ invoice: {} as never, changeDueCents: 0 }),
    ];
    for (const ending of endings) {
      const store = openApp(ann);
      store.dispatch(addItem(item('cable')));
      store.dispatch(ending);
      expect(names(openApp(ann))).toEqual([]);
    }
  });

  it('does not replace what is already on the counter', () => {
    openApp(ann).dispatch(addItem(item('old')));
    const store = openApp();
    store.dispatch(addItem(item('new')));
    store.dispatch(setUser(ann));
    expect(names(store)).toEqual(['new']);
  });

  it('ignores a saved bill it cannot read', () => {
    sessionStorage.setItem(STORAGE_KEYS.ACTIVE_CART, '{broken');
    expect(names(openApp(ann))).toEqual([]);
  });
});

describe('held sales', () => {
  it('shows the ones another tab has saved, also while a sale is being sent', () => {
    const here = openApp(ann);
    here.dispatch(addItem(item('mine')));
    here.dispatch(saleSendingStarted());
    const there = openApp(ann);
    there.dispatch(clearCart());
    there.dispatch(addItem(item('held there')));
    there.dispatch(parkCart());

    here.dispatch(reloadHeldCarts());
    expect(here.getState().cart.heldCarts.map((held) => held.label)).toEqual(['held there']);
    expect(names(here)).toEqual(['mine']);
  });

  it('says so when a held sale could not be saved', () => {
    const store = openApp(ann);
    store.dispatch(addItem(item('cable')));
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    store.dispatch(parkCart());
    full.mockRestore();

    expect(store.getState().cart.heldCarts).toHaveLength(1);
    expect(notify.warning).toHaveBeenCalledTimes(1);
  });
});
