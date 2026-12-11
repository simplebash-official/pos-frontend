import { useCallback } from 'react';
import { notify } from '@/shared/notify';
import { t } from '@/shared/i18n/t';
import { updateMyPreferencesApi } from '@/features/auth/api/authApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthUser, setUserPreferences } from '@/store/slices/authSlice';
import type { BillingLayout } from '../lib/billingLayout';

/**
 * The billing layout the logged-in account picked (`undefined` until they pick).
 * Saved on the user's record server-side, so it follows them across devices.
 */
export function useBillingLayout(): [BillingLayout | undefined, (next: BillingLayout) => void] {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const chosen = user?.preferences?.billingLayout;

  const setLayout = useCallback(
    (next: BillingLayout) => {
      dispatch(setUserPreferences({ billingLayout: next }));
      updateMyPreferencesApi({ billingLayout: next }).catch(() => {
        notify.warning({
          title: t('Layout not saved'),
          message: t(
            'Could not save your billing layout to your account. Try again from Settings.'
          ),
        });
      });
    },
    [dispatch]
  );

  return [chosen, setLayout];
}
