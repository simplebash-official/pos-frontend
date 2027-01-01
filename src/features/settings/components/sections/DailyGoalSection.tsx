import { useEffect, useState } from 'react';
import { Button, Group, Skeleton, Stack, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { fetchDashboardDay } from '@/features/dashboard/api/dashboardApi';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { notify } from '@/shared/notify';
import { useShopProfile } from '../../hooks/useShopProfile';
import { useSaveDailyGoal } from '../../hooks/useSaveDailyGoal';
import { SectionShell } from '../SectionShell';

export interface DailyGoalSectionProps {
  onDirtyChange: (dirty: boolean) => void;
}

const Form = ({
  savedCents,
  suggestedCents,
  onDirtyChange,
}: {
  /** The goal stored now; `null` when the shop has none. */
  savedCents: number | null;
  suggestedCents: number | null;
  onDirtyChange: (dirty: boolean) => void;
}) => {
  const save = useSaveDailyGoal();
  const [cents, setCents] = useState(savedCents === null ? 0 : savedCents);
  const dirty = cents !== (savedCents === null ? 0 : savedCents);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const saveGoal = async (goalCents: number) => {
    await save.mutateAsync(goalCents);
    notify.success({
      title: t('Settings Saved'),
      message: goalCents === 0 ? t('The daily goal was removed.') : t('The daily goal is saved.'),
    });
  };

  return (
    <SectionShell
      title={t('Daily Sales Goal')}
      description={t(
        'One amount to aim for each day. The dashboard shows how close the day is, and celebrates when it is reached.'
      )}
      isDirty={dirty && cents > 0}
      saving={save.isPending}
      onSave={() => void saveGoal(cents)}
      onCancel={() => setCents(savedCents === null ? 0 : savedCents)}
    >
      <Stack gap="md" maw={420}>
        <MoneyInput
          label={t('Sales goal for each day')}
          required
          valueCents={cents}
          onChangeCents={setCents}
        />
        {suggestedCents !== null && (
          <Group gap="sm" wrap="wrap">
            <Text size="sm" c="dimmed">
              {t('Your usual sales on this day of the week:')} <b>{formatMoney(suggestedCents)}</b>
            </Text>
            <Button variant="light" size="sm" onClick={() => setCents(suggestedCents)}>
              {t('Use this amount')}
            </Button>
          </Group>
        )}
        {savedCents !== null && (
          <Group>
            <Button
              variant="default"
              color="error"
              loading={save.isPending}
              onClick={() => void saveGoal(0)}
            >
              {t('Remove the goal')}
            </Button>
          </Group>
        )}
      </Stack>
    </SectionShell>
  );
};

/** Settings → Daily Sales Goal (Admin): the same goal the dashboard's ring follows. */
export const DailyGoalSection = ({ onDirtyChange }: DailyGoalSectionProps) => {
  const { shopProfile } = useShopProfile();
  const day = useQuery({
    queryKey: queryKeys.reports.dashboardDay(),
    queryFn: fetchDashboardDay,
  });
  if (shopProfile === null || day.data === undefined) {
    return <Skeleton h={220} />;
  }
  return (
    <Form
      key={`${shopProfile.version}`}
      savedCents={shopProfile.dailySalesGoalCents}
      suggestedCents={day.data.suggestedGoalCents}
      onDirtyChange={onDirtyChange}
    />
  );
};
