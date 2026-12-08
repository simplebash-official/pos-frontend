import { useState } from 'react';
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconFlag } from '@tabler/icons-react';
import { useSaveDailyGoal } from '@/features/settings';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { MoneyInput } from '@/shared/components/MoneyInput';

/**
 * Shown to an Admin while the shop has no daily goal: take the suggestion worked out from the
 * last four same weekdays, or type an amount.
 */
export const GoalSetupCard = ({ suggestedGoalCents }: { suggestedGoalCents: number | null }) => {
  const save = useSaveDailyGoal();
  const [ownCents, setOwnCents] = useState(0);

  return (
    <Paper
      p="lg"
      withBorder
      h="100%"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border)',
        boxShadow: 'var(--dash-shadow)',
      }}
    >
      <Stack gap="sm" justify="center" h="100%">
        <Group gap="xs" c="var(--dash-accent-blue)">
          <IconFlag size={20} stroke={1.8} />
          <Text size="xs" fw={700} tt="uppercase" style={{ letterSpacing: '0.06em' }}>
            {t("Today's goal")}
          </Text>
        </Group>
        <Title order={3} fz="lg">
          {t('Give the day a finish line')}
        </Title>
        <Text size="sm" c="dimmed">
          {t('A daily sales goal shows how close the day is, right here every morning.')}
        </Text>
        {suggestedGoalCents !== null && (
          <Stack gap={4}>
            <Button
              size="md"
              loading={save.isPending}
              onClick={() => save.mutate(suggestedGoalCents)}
            >
              {t('Use')} {formatMoney(suggestedGoalCents)}
            </Button>
            <Text size="xs" c="dimmed" ta="center">
              {t('Your usual sales on this day of the week')}
            </Text>
          </Stack>
        )}
        <Group gap="xs" wrap="nowrap" align="flex-end">
          <MoneyInput
            label={t('Or set your own')}
            valueCents={ownCents}
            onChangeCents={setOwnCents}
            size="md"
            style={{ flex: 1, minWidth: 0 }}
          />
          <Button
            size="md"
            variant="default"
            disabled={ownCents === 0}
            loading={save.isPending}
            onClick={() => save.mutate(ownCents)}
          >
            {t('Save')}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
};
