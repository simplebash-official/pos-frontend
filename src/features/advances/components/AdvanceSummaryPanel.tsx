import type { ReactNode } from 'react';
import { Box, Divider, Group, Skeleton, Stack, Text, rem } from '@mantine/core';
import { formatMoney } from '@/shared/calculations/currency';
import { t } from '@/shared/i18n/t';
import { getInitials } from '@/shared/lib/utils';
import { AnimatedNumber } from '@/shared/motion';
import { calc_advance } from '@/wasm';
import { useCustomerAdvances, useJobAdvances } from '../hooks/useAdvances';
import { heldTotal } from '../lib/advanceView';
import type { AdvanceJob, AdvanceListResponse } from '../types';

export interface AdvanceSummaryPanelProps {
  customerKey: string;
  customerName: string;
  /** `undefined` when the advance is not for a job. */
  job: AdvanceJob | undefined;
  /** What is typed in the amount box. */
  payingCents: number;
}

/** A figure the server has answered, is still fetching, or could not fetch. Never a made-up zero. */
type Known = { state: 'ready'; cents: number } | { state: 'loading' } | { state: 'failed' };

const knownHeld = (query: { data: AdvanceListResponse | undefined; isError: boolean }): Known => {
  if (query.data !== undefined) return { state: 'ready', cents: heldTotal(query.data.advances) };
  return query.isError ? { state: 'failed' } : { state: 'loading' };
};

const Pending = ({ state }: { state: 'loading' | 'failed' }) =>
  state === 'loading' ? (
    <Skeleton height={rem(14)} width={rem(80)} />
  ) : (
    <Text size="sm" c="error">
      {t('Could not load')}
    </Text>
  );

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <Group justify="space-between" wrap="nowrap" gap="sm">
    <Text size="sm" c="dimmed">
      {label}
    </Text>
    <Box style={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{children}</Box>
  </Group>
);

const Money = ({ cents }: { cents: number }) => (
  <Text size="sm" fw={600}>
    {formatMoney(cents)}
  </Text>
);

const Headline = ({ label, value }: { label: string; value: Known }) => (
  <Stack gap={rem(2)}>
    <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.05em' }}>
      {label}
    </Text>
    {value.state === 'ready' ? (
      <Text fz={rem(28)} fw={800} lh={1.2} c="brand">
        <AnimatedNumber value={value.cents} format={formatMoney} />
      </Text>
    ) : (
      <Pending state={value.state} />
    )}
  </Stack>
);

/** Who is paying and what this payment leaves behind, updated as the amount is typed. */
export const AdvanceSummaryPanel = ({
  customerKey,
  customerName,
  job,
  payingCents,
}: AdvanceSummaryPanelProps) => {
  const customerQuery = useCustomerAdvances(customerKey);
  const jobQuery = useJobAdvances(job === undefined ? null : job.key);
  const held = knownHeld(customerQuery);
  const jobPaid = knownHeld(jobQuery);
  const priced = job !== undefined && job.priceCents > 0;

  const heldReply =
    held.state === 'ready'
      ? calc_advance({ customerHeldCents: held.cents, payingCents, job: undefined })
      : undefined;
  const balance =
    priced && held.state === 'ready' && jobPaid.state === 'ready'
      ? calc_advance({
          customerHeldCents: held.cents,
          payingCents,
          job: { totalCents: job.priceCents, paidCents: jobPaid.cents },
        }).job
      : undefined;

  const heldAfter: Known =
    heldReply === undefined ? held : { state: 'ready', cents: heldReply.heldAfterCents };
  const left: Known =
    balance !== undefined
      ? { state: 'ready', cents: balance.leftCents }
      : held.state === 'failed' || jobPaid.state === 'failed'
        ? { state: 'failed' }
        : { state: 'loading' };

  return (
    <Stack
      gap="md"
      p="md"
      data-testid="advance-summary"
      style={{
        background: 'var(--bg-app)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--mantine-radius-default)',
      }}
    >
      <Group gap="sm" wrap="nowrap">
        <Box
          aria-hidden
          style={{
            width: rem(44),
            height: rem(44),
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            borderRadius: '50%',
            fontWeight: 700,
            color: 'var(--mantine-primary-color-filled)',
            background: 'var(--mantine-primary-color-light)',
          }}
        >
          {getInitials(customerName)}
        </Box>
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Text fw={700} truncate>
            {customerName}
          </Text>
          {job !== undefined && (
            <Text size="xs" c="dimmed">
              {t('For job')} {job.ticketNumber}
            </Text>
          )}
        </Stack>
      </Group>

      <Divider />

      <Stack gap="xs">
        {job === undefined ? (
          <Row label={t('Held now')}>
            {held.state === 'ready' ? <Money cents={held.cents} /> : <Pending state={held.state} />}
          </Row>
        ) : (
          <>
            <Row label={t('Job total')}>
              {priced ? (
                <Money cents={job.priceCents} />
              ) : (
                <Text size="sm" c="dimmed">
                  {t('Not priced yet')}
                </Text>
              )}
            </Row>
            <Row label={t('Paid in advance')}>
              {jobPaid.state === 'ready' ? (
                <Money cents={jobPaid.cents} />
              ) : (
                <Pending state={jobPaid.state} />
              )}
            </Row>
          </>
        )}
        <Row label={t('Paying now')}>
          <Money cents={payingCents} />
        </Row>
      </Stack>

      <Divider />

      <Box aria-live="polite">
        {priced ? (
          <Headline label={t('Left to pay')} value={left} />
        ) : (
          <Headline label={t('Shop will hold')} value={heldAfter} />
        )}
        {balance !== undefined && balance.extraCents > 0 && (
          <Text size="sm" c="warn" mt="xs">
            {formatMoney(balance.extraCents)} {t('more than the job costs')}
          </Text>
        )}
      </Box>

      {priced && (
        <Row label={t('Shop will hold')}>
          {heldAfter.state === 'ready' ? (
            <Money cents={heldAfter.cents} />
          ) : (
            <Pending state={heldAfter.state} />
          )}
        </Row>
      )}
    </Stack>
  );
};
