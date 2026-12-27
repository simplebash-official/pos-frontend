import { Alert, Checkbox, Stack, Text } from '@mantine/core';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import type { PeriodStatus } from '../../../types';

export interface PaidMonthNoticeProps {
  /** What is already recorded for the month. */
  status: PeriodStatus;
  /** Whether the person said this is another payment. */
  confirmed: boolean;
  onConfirmedChange: (confirmed: boolean) => void;
}

/** Says what is already paid for a rent or bill's month, and asks before it is paid again. */
export const PaidMonthNotice = ({ status, confirmed, onConfirmedChange }: PaidMonthNoticeProps) => {
  if (status.paidCents <= 0) return null;
  const last = status.payments[status.payments.length - 1];
  return (
    <Alert
      color={status.alreadyPaid ? 'warn' : 'brand'}
      variant="light"
      title={status.alreadyPaid ? t('This month is already paid') : t('Part of this month is paid')}
    >
      <Stack gap="xs">
        <Text size="sm">
          {status.expectedCents !== undefined
            ? `${formatMoney(status.paidCents)} ${t('of')} ${formatMoney(status.expectedCents)} ${t('paid')}`
            : `${formatMoney(status.paidCents)} ${t('already recorded')}`}
          {last !== undefined && ` · ${t('last')} ${last.number}, ${formatDate(last.date)}`}
        </Text>
        {status.alreadyPaid && (
          <Checkbox
            label={t('This is another payment')}
            checked={confirmed}
            onChange={(e) => onConfirmedChange(e.currentTarget.checked)}
          />
        )}
      </Stack>
    </Alert>
  );
};
