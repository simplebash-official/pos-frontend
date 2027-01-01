import { Alert, Group, Paper, SimpleGrid, Skeleton, Stack, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { CustomerLink } from '@/features/customers/components/CustomerLink';
import { PageHeader } from '@/shared/components/PageHeader';
import { formatDate } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { t } from '@/shared/i18n/t';
import { PanelPlaceProvider, usePanelPlace } from '@/shared/panelTrail';
import { ROUTES } from '@/constants/routes';
import { useHeldAdvanceSummary } from '../hooks/useAdvances';
import type { AdvanceAgeingBucket } from '../types';

const TABULAR = { fontVariantNumeric: 'tabular-nums' } as const;

const bucketLabel = (bucket: AdvanceAgeingBucket): string =>
  bucket.toDays === undefined
    ? `${bucket.fromDays}+ ${t('days')}`
    : `${bucket.fromDays} - ${bucket.toDays} ${t('days')}`;

/** Money customers paid in advance and the shop still holds: by age and by customer. */
export const HeldAdvancesPage = () => {
  const place = usePanelPlace({ to: ROUTES.HELD_ADVANCES, name: t('Advances Held') }, null);
  const { data, isLoading, isError } = useHeldAdvanceSummary(true);

  return (
    <PanelPlaceProvider value={place}>
      <Stack gap="md">
        <PageHeader
          title={t('Advances Held')}
          description={t(
            'Money customers paid before their bill. It belongs to them until it is used on a bill, paid back or kept.'
          )}
        />
        {isError && (
          <Alert color="error" role="alert">
            {t('Could not load the advances. Check the connection and try again.')}
          </Alert>
        )}
        {isLoading || data === undefined ? (
          <Skeleton h={200} />
        ) : (
          <>
            {data.overApplied.length > 0 && (
              <Alert
                color="error"
                icon={<IconAlertTriangle size={16} />}
                title={t('Used more than was paid')}
              >
                {t(
                  'These advances were used on more bills than they held, usually because two computers used them while offline. Please check them:'
                )}{' '}
                {data.overApplied.map((a) => a.advanceNumber).join(', ')}
              </Alert>
            )}
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <Paper withBorder p="md">
                <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                  {t('Held now')}
                </Text>
                <Text size="xl" fw={800} style={TABULAR}>
                  {formatMoney(data.totalHeldCents)}
                </Text>
              </Paper>
              <Paper withBorder p="md">
                <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                  {t('Advances still holding money')}
                </Text>
                <Text size="xl" fw={800} style={TABULAR}>
                  {data.advanceCount}
                </Text>
              </Paper>
            </SimpleGrid>
            <Paper withBorder p="md">
              <Text fw={700} mb="xs">
                {t('How long it has been held')}
              </Text>
              <Stack gap={6}>
                {data.ageing.map((bucket) => (
                  <Group key={bucket.fromDays} justify="space-between" wrap="nowrap">
                    <Text size="sm">{bucketLabel(bucket)}</Text>
                    <Text size="sm" style={TABULAR}>
                      {formatMoney(bucket.heldCents)} · {bucket.advanceCount}
                    </Text>
                  </Group>
                ))}
              </Stack>
            </Paper>
            <Paper withBorder p="md">
              <Text fw={700} mb="xs">
                {t('By customer')}
              </Text>
              {data.customers.length === 0 ? (
                <Text size="sm" c="dimmed">
                  {t('No customer has money held.')}
                </Text>
              ) : (
                <Stack gap={8}>
                  {data.customers.map((c) => (
                    <Group key={c.customerKey} justify="space-between" wrap="nowrap">
                      <Stack gap={0} style={{ minWidth: 0 }}>
                        <Text size="sm" fw={600} lineClamp={1}>
                          <CustomerLink customerKey={c.customerKey} name={c.customerName} />
                        </Text>
                        <Text size="xs" c="dimmed">
                          {t('Since')} {formatDate(c.oldestReceivedAt)} · {c.advanceCount}
                        </Text>
                      </Stack>
                      <Text size="sm" fw={700} style={TABULAR}>
                        {formatMoney(c.heldCents)}
                      </Text>
                    </Group>
                  ))}
                </Stack>
              )}
            </Paper>
          </>
        )}
      </Stack>
    </PanelPlaceProvider>
  );
};
