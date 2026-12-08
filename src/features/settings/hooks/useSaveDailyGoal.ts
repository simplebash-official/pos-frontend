import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { t } from '@/shared/i18n/t';
import { notify } from '@/shared/notify';
import { updateShopProfileApi } from '../api/settingsApi';

/**
 * Saves the shop's daily sales goal (`0` removes it) and refreshes everything that shows it: the
 * shop profile and the dashboard's day.
 */
export const useSaveDailyGoal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (goalCents: number) => updateShopProfileApi({ dailySalesGoalCents: goalCents }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.settings.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.reports.dashboardDay() }),
      ]);
    },
    onError: () =>
      notify.error({
        title: t('The goal was not saved'),
        message: t('Please check the connection and try again.'),
      }),
  });
};
