import { Button, Input, NumberInput, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { PERMISSIONS } from '@/constants/permissions';
import { CURRENCY } from '@/constants';
import { cashHint, wrappingChoiceProps } from '@/features/expenses/lib/expenseView';
import { paidFromText } from '../lib/chargePaidFrom';
import type { ChargeCostDraft } from '../lib/quickAddCharge';
import type { ChargePaidFrom } from '../types';

const LEDGER_CHOICES: ChargePaidFrom[] = ['cash', 'bank', 'card', 'online', 'unpaid'];

export const ChargeCostInput = ({
  value,
  onChange,
  error,
  autoFocus,
}: {
  value: number | '';
  onChange: (costPrice: number | '') => void;
  error: string | undefined;
  autoFocus?: boolean;
}) => (
  <NumberInput
    label={t('Cost price each')}
    placeholder="0.00"
    min={0}
    allowNegative={false}
    decimalScale={2}
    value={value}
    onChange={(next) => onChange(typeof next === 'number' ? next : '')}
    error={error}
    inputMode="decimal"
    leftSection={
      <Text size="xs" fw={700} c="dimmed">
        {CURRENCY.symbol}
      </Text>
    }
    required
    data-autofocus={autoFocus ? true : undefined}
  />
);

/** "How did you pay?", shown once there is a cost. Choices the user may not record are disabled. */
export const ChargePaymentFields = ({
  draft,
  totalCostCents,
  onChange,
  error,
  isMobile,
}: {
  draft: ChargeCostDraft;
  totalCostCents: number;
  onChange: (changes: Partial<ChargeCostDraft>) => void;
  error: string | undefined;
  isMobile: boolean;
}) => {
  const canUseDrawer = useHasPermission(PERMISSIONS.CASH_MOVEMENTS_CREATE);
  const canAddExpense = useHasPermission(PERMISSIONS.EXPENSES_MANAGE);

  const choice = (paidFrom: ChargePaidFrom, allowed: boolean) => (
    <Button
      key={paidFrom}
      type="button"
      variant={draft.paidFrom === paidFrom ? 'filled' : 'default'}
      {...wrappingChoiceProps(isMobile)}
      disabled={!allowed}
      onClick={() => onChange({ paidFrom })}
      aria-pressed={draft.paidFrom === paidFrom}
    >
      {paidFromText(paidFrom)}
    </Button>
  );

  return (
    <Stack gap="xs">
      <Input.Wrapper
        label={`${t('How did you pay')} ${formatMoney(totalCostCents)}?`}
        error={error}
        required
      >
        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs" mt={4}>
          {choice('drawer', canUseDrawer)}
          {LEDGER_CHOICES.map((paidFrom) => choice(paidFrom, canAddExpense))}
          {choice('already_paid', true)}
        </SimpleGrid>
      </Input.Wrapper>
      {!canAddExpense && (
        <Text size="xs" c="dimmed">
          {t('Only a manager or owner can record this as an expense.')}
        </Text>
      )}
      {draft.paidFrom === 'cash' && (
        <Text size="xs" c="dimmed">
          {cashHint()}
        </Text>
      )}
      {draft.paidFrom === 'already_paid' && (
        <Text size="xs" c="dimmed">
          {t('Nothing is taken from any account. The cost only lowers your profit.')}
        </Text>
      )}
      {draft.paidFrom === 'unpaid' && (
        <TextInput
          type="date"
          label={t('Pay by (optional)')}
          value={draft.dueDate}
          onChange={(e) => onChange({ dueDate: e.currentTarget.value })}
        />
      )}
    </Stack>
  );
};
