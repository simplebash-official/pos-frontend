import { Box, Divider, Group, Stack, Text } from '@mantine/core';
import {
  IconAddressBook,
  IconCalendarPlus,
  IconClock,
  IconMail,
  IconMapPin,
  IconNotes,
  IconUser,
} from '@tabler/icons-react';
import {
  CopyIconButton,
  DrawerAfter,
  DrawerCard,
  DrawerHero,
  DrawerRail,
  InfoRow,
} from '@/shared/components/drawer';
import { PhoneDisplay } from '@/shared/components/PhoneDisplay';
import { t } from '@/shared/i18n/t';
import { formatDateTime } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { balanceLook } from '../../lib/ledgerView';
import type { Customer, LedgerSummary } from '../../types';

/** Unpaid bills in words; nothing while the figures are on their way or when nothing is owed. */
const BalanceNote = ({ summary }: { summary: LedgerSummary }) => {
  const look = balanceLook(summary);
  return (
    <>
      <Text size="sm" fw={700} c={look.color}>
        {formatMoney(summary.balanceDueCents)} {t('to pay')}
      </Text>
      <Text size="xs" c="dimmed">
        {summary.unpaidBillCount === 1
          ? t('1 unpaid bill')
          : `${summary.unpaidBillCount} ${t('unpaid bills')}`}{' '}
        · {look.hint}
      </Text>
    </>
  );
};

/** Who the customer is: name, balance, notes, how to reach them. */
export const CustomerProfile = ({
  customer,
  summary,
}: {
  customer: Customer;
  summary: LedgerSummary | undefined;
}) => {
  const owes = summary !== undefined && summary.balanceDueCents > 0;
  return (
    <DrawerRail>
      <DrawerHero
        accent="brand"
        icon={<IconUser size={32} />}
        title={customer.name}
        subtitle={
          <>
            {customer.contactPerson ? (
              <div>
                {t('Primary Contact:')}{' '}
                <Text component="span" fw={600} c="var(--text-primary)" inherit>
                  {customer.contactPerson}
                </Text>
              </div>
            ) : null}
            {customer.tags.length > 0 ? <div>{customer.tags.join(' · ')}</div> : null}
          </>
        }
      >
        {owes ? <BalanceNote summary={summary} /> : undefined}
      </DrawerHero>

      {customer.notes ? (
        <DrawerAfter>
          <DrawerCard label={t('Notes')} icon={<IconNotes size={14} />}>
            <Text size="sm" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {customer.notes}
            </Text>
          </DrawerCard>
        </DrawerAfter>
      ) : null}

      <DrawerAfter>
        <DrawerCard label={t('Contact & Address')} icon={<IconAddressBook size={14} />}>
          <Stack gap="sm">
            <Box>
              <Text size="xs" c="dimmed" fw={500} mb={4}>
                {t('Contact Numbers')}
              </Text>
              <PhoneDisplay
                primaryPhone={customer.primaryPhone}
                secondaryPhone={customer.secondaryPhone}
                layout="stack"
              />
            </Box>
            {customer.address ? (
              <>
                <Divider />
                <InfoRow icon={<IconMapPin size={16} />} label={t('Address')} stacked>
                  {customer.address}
                </InfoRow>
              </>
            ) : null}
            {customer.email ? (
              <>
                <Divider />
                <InfoRow icon={<IconMail size={16} />} label={t('Email Address')} stacked>
                  <Group gap={2} wrap="nowrap" justify="flex-start">
                    <span style={{ minWidth: 0, wordBreak: 'break-all' }}>{customer.email}</span>
                    <CopyIconButton value={customer.email} label={t('Copy email')} />
                  </Group>
                </InfoRow>
              </>
            ) : null}
          </Stack>
        </DrawerCard>
      </DrawerAfter>

      <DrawerAfter>
        <DrawerCard label={t('Details')} icon={<IconClock size={14} />}>
          <Stack gap="xs">
            <InfoRow icon={<IconCalendarPlus size={16} />} label={t('Registered On')}>
              {formatDateTime(customer.createdAt)}
            </InfoRow>
            <InfoRow icon={<IconClock size={16} />} label={t('Last Updated')}>
              {formatDateTime(customer.updatedAt)}
            </InfoRow>
          </Stack>
        </DrawerCard>
      </DrawerAfter>
    </DrawerRail>
  );
};
