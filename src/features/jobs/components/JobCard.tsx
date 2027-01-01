import { Group, Paper, Stack, Text, UnstyledButton, rem } from '@mantine/core';
import { AmountCell, DeleteReason, StatusCell } from '@/shared/components/jobTableCells';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { t } from '@/shared/i18n/t';
import { FadeIn } from '@/shared/motion';
import type { SearchTerm } from '@/shared/lib/search';
import { JOB_KINDS } from '../lib/jobKinds';
import { jobAmount, jobStatusLabel, jobSummary } from '../lib/jobPresentation';
import type { Job } from '../types';
import { JobKindBadge } from './JobKindBadge';
import { colorVar } from '@/styles/colors';

interface JobCardProps {
  job: Job;
  index: number;
  terms: readonly SearchTerm[];
  onOpen: (job: Job) => void;
}

/** One job as a card for a phone: kind colour on the edge, ticket and status on top, then who and what. */
export const JobCard = ({ job, index, terms, onOpen }: JobCardProps) => {
  const { kind, job: row } = job;
  const summary = jobSummary(job);
  const amount = jobAmount(job);
  return (
    <FadeIn index={index}>
      <UnstyledButton
        onClick={() => onOpen(job)}
        w="100%"
        display="block"
        aria-label={`${row.ticketNumber} ${summary.title} ${row.customerName}`}
      >
        <Paper
          withBorder
          p="sm"
          className="picker-card"
          style={{
            // Drawn inside the outline, so the border stays an even 1px all round.
            boxShadow: `inset 4px 0 0 ${colorVar(JOB_KINDS[kind].color, 'filled')}`,
            minHeight: rem(44),
          }}
        >
          <Stack gap={6}>
            <Group justify="space-between" wrap="nowrap" gap="xs" align="flex-start">
              <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                <JobKindBadge kind={kind} size={26} />
                <Text size="sm" fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  <SearchHighlight text={row.ticketNumber} terms={terms} />
                </Text>
              </Group>
              <StatusCell
                status={row.status}
                label={jobStatusLabel(job)}
                promisedReadyAt={row.promisedReadyAt}
                billedInvoiceNumber={row.billedInvoiceNumber}
                deletion={row.deletion}
              />
            </Group>
            <Text size="sm" fw={600} lineClamp={1}>
              <SearchHighlight text={summary.title} terms={terms} />
              {' · '}
              <Text span size="sm" c="dimmed" fw={400}>
                {summary.detail}
              </Text>
            </Text>
            {row.deletion !== undefined && (
              <div>
                <DeleteReason reason={row.deletion.reason} />
                <Text size="xs" c="dimmed">
                  {`${t('Deleted by')} ${row.deletion.deletedByName}`}
                </Text>
              </div>
            )}
            <Group justify="space-between" wrap="nowrap" gap="xs" align="flex-end">
              <Text size="xs" c="dimmed" lineClamp={1} style={{ minWidth: 0 }}>
                <SearchHighlight text={row.customerName} terms={terms} />
                {row.assignedEmployeeName === undefined ? '' : ` · ${row.assignedEmployeeName}`}
              </Text>
              <AmountCell {...amount} />
            </Group>
          </Stack>
        </Paper>
      </UnstyledButton>
    </FadeIn>
  );
};
