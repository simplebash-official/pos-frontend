import { useQuery } from '@tanstack/react-query';
import { Box, Button, Group, Skeleton, Stack, Text, rem } from '@mantine/core';
import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react';

import { queryKeys } from '@/api/queryKeys';
import { fetchPrintJobs } from '@/features/print-jobs/api/printJobsApi';
import { fetchRepairs } from '@/features/repairs/api/repairsApi';
import { BillJobRows } from '@/shared/components/ticket-items/BillJobRows';
import { t } from '@/shared/i18n/t';
import type { CartItem } from '@/store/slices/cartSlice';

/**
 * The rows under a repair or print job on the till, read live from the job so a parked bill shows
 * the job as it is now. Nothing for a job that prints as one line.
 */
export function CartJobRows({ item, className }: { item: CartItem; className?: string }) {
  const isRepair = item.sourceType === 'repair';
  const repairs = useQuery({
    queryKey: queryKeys.repairs.all,
    queryFn: () => fetchRepairs(),
    enabled: isRepair,
  });
  const printJobs = useQuery({
    queryKey: queryKeys.printJobs.all,
    queryFn: () => fetchPrintJobs(),
    enabled: !isRepair,
  });
  const query = isRepair ? repairs : printJobs;
  const job = query.data?.find((candidate) => candidate.id === item.productId);

  if (job === undefined && query.isFetching) {
    return (
      <Stack className={className} gap={6} py={4} aria-busy="true">
        <Skeleton height={rem(10)} width="70%" />
        <Skeleton height={rem(10)} width="55%" />
      </Stack>
    );
  }

  if (job === undefined && query.isError) {
    return (
      <Group className={className} gap="xs" wrap="wrap" role="alert">
        <Text size="xs" c="red">
          {t("Could not load the job's items")}
        </Text>
        <Button
          size="compact-xs"
          variant="light"
          leftSection={<IconRefresh size={12} />}
          onClick={() => void query.refetch()}
        >
          {t('Retry')}
        </Button>
      </Group>
    );
  }

  // The line was priced when it was added: rows that no longer add up to it would mislead.
  if (job === undefined || job.priceCents !== item.unitPriceCents) {
    return (
      <Group className={className} gap={6} wrap="nowrap" role="alert" c="orange.8">
        <IconAlertTriangle size={14} style={{ flexShrink: 0 }} />
        <Text size="xs" fw={600}>
          {t('This job changed. Remove it and add it again.')}
        </Text>
      </Group>
    );
  }

  if (job.billItems === undefined) return null;

  return (
    <Box className={className}>
      <BillJobRows rows={job.billItems} />
    </Box>
  );
}
