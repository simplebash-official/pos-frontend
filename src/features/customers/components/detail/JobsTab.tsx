import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Group, Stack, Text } from '@mantine/core';
import { IconPrinter, IconReceipt, IconTools } from '@tabler/icons-react';
import { jobLink } from '@/features/jobs/lib/jobsView';
import type { CustomerJob, JobKind } from '@/features/customer-jobs/types';
import { MAX_SLIP_JOBS } from '@/features/job-receipts/lib/jobSlip';
import { ListRow } from '@/shared/components/drawer';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { formatDateTime } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { colorVar } from '@/styles/colors';
import { HistorySwitch } from './HistorySwitch';
import { EmptyRows, FailedRows, LoadingRows } from './PagedRows';

type Filter = 'open' | 'all';

export interface JobsTabProps {
  /** `undefined` while the jobs are loading. */
  jobs: CustomerJob[] | undefined;
  isError: boolean;
  onRetry: () => void;
  /** Which kinds of job slip this person may print. */
  mayPrint: Record<JobKind, boolean>;
  /** Asks for one slip listing these jobs. */
  onPrintSlip: (jobs: CustomerJob[]) => void;
}

const amount = (job: CustomerJob) => {
  if (job.priceCents !== undefined) return formatMoney(job.priceCents);
  return job.isRework ? t('Free (warranty)') : t('Not priced yet');
};

/** A customer's repair and print jobs in one list, with one slip for the open ones. */
export const JobsTab = ({ jobs, isError, onRetry, mayPrint, onPrintSlip }: JobsTabProps) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [filter, setFilter] = useState<Filter>('open');

  if (isError) {
    return <FailedRows text={t('Could not load this customer’s jobs.')} onRetry={onRetry} />;
  }
  if (jobs === undefined) return <LoadingRows />;

  const shown = filter === 'open' ? jobs.filter((job) => job.isOpen) : jobs;
  // The newest open jobs that fit on one slip.
  const slipJobs = jobs.filter((job) => job.isOpen && mayPrint[job.kind]).slice(0, MAX_SLIP_JOBS);

  return (
    <Stack gap="xs">
      <Group justify="space-between" gap="xs">
        <Box style={{ flex: '1 1 200px' }}>
          <HistorySwitch<Filter>
            label={t('Which jobs')}
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'open', label: `${t('Open')} (${jobs.filter((job) => job.isOpen).length})` },
              { value: 'all', label: `${t('All')} (${jobs.length})` },
            ]}
          />
        </Box>
        {slipJobs.length > 0 && (
          <Button
            size="xs"
            variant="light"
            h={isMobile ? 44 : undefined}
            leftSection={<IconReceipt size={14} />}
            onClick={() => onPrintSlip(slipJobs)}
            data-log-id="customers.print-job-slip"
          >
            {t('Print job slip')}
          </Button>
        )}
      </Group>

      {shown.length === 0 ? (
        <EmptyRows
          icon={<IconTools size={22} />}
          text={
            jobs.length === 0
              ? t('No repair or print jobs for this customer.')
              : t('No open jobs. Choose All to see earlier ones.')
          }
        />
      ) : (
        <div>
          {shown.map((job, index) => {
            const JobIcon = job.kind === 'repair' ? IconTools : IconPrinter;
            const color = job.kind === 'repair' ? 'warn' : 'ok';
            return (
              <ListRow
                key={job.id}
                index={index}
                first={index === 0}
                icon={
                  <JobIcon size={20} style={{ color: colorVar(color, 'filled'), flexShrink: 0 }} />
                }
                title={`#${job.ticketNumber} · ${job.title}`}
                meta={`${job.statusLabel} · ${formatDateTime(job.createdAt)}`}
                trailing={
                  <Text size="sm" fw={700}>
                    {amount(job)}
                  </Text>
                }
                onOpen={() => navigate(jobLink(job.id))}
              />
            );
          })}
        </div>
      )}
    </Stack>
  );
};
