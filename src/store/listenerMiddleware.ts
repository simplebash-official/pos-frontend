import { createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import { STORAGE_KEYS } from '@/constants';
import { t } from '@/shared/i18n/t';
import { notify } from '@/shared/notify';
import { forgetActiveBill, loadActiveBill, saveActiveBill } from '@/store/activeBill';
import { loginSuccess, logout, setUser, type AuthUser } from '@/store/slices/authSlice';
import {
  billSnapshot,
  hasUnpaidBill,
  reloadHeldCarts,
  restoreActiveBill,
  type CartState,
} from '@/store/slices/cartSlice';
import { setColorScheme } from '@/store/slices/themeSlice';

export const listenerMiddleware = createListenerMiddleware();

listenerMiddleware.startListening({
  actionCreator: setColorScheme,
  effect: (action) => {
    localStorage.setItem(STORAGE_KEYS.COLOR_SCHEME, action.payload);
  },
});

/** The parts of the store these listeners read (`RootState` would make the types circular). */
interface BillState {
  cart: CartState;
  auth: { user: AuthUser | null };
}

/** Keeps the bill on the counter through a reload or a crash, until it is paid or cleared. */
listenerMiddleware.startListening({
  predicate: (_action, current, previous) =>
    (current as BillState).cart !== (previous as BillState).cart,
  effect: (_action, api) => {
    const { cart, auth } = api.getState() as BillState;
    if (auth.user === null) return;
    if (hasUnpaidBill(cart)) saveActiveBill(auth.user.id, billSnapshot(cart));
    else forgetActiveBill();
  },
});

listenerMiddleware.startListening({
  matcher: isAnyOf(setUser, loginSuccess),
  effect: (_action, api) => {
    const { user } = (api.getState() as BillState).auth;
    const bill = user && loadActiveBill(user.id);
    if (bill) api.dispatch(restoreActiveBill(bill));
  },
});

listenerMiddleware.startListening({ actionCreator: logout, effect: forgetActiveBill });

/** Held sales live only in this browser, so the person must know when one was not saved. */
listenerMiddleware.startListening({
  predicate: (action, current, previous) =>
    !reloadHeldCarts.match(action) &&
    (current as BillState).cart.heldCarts !== (previous as BillState).cart.heldCarts,
  effect: (_action, api) => {
    const { heldCarts } = (api.getState() as BillState).cart;
    try {
      localStorage.setItem(STORAGE_KEYS.HELD_CARTS, JSON.stringify(heldCarts));
    } catch {
      notify.warning({
        title: t('Held sales could not be saved'),
        message: t('They will be lost if you close or reload the app. Finish them first.'),
      });
    }
  },
});
