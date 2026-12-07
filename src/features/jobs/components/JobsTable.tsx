import { DataTable, type Column } from '@/shared/components/DataTable';
import {
  AmountCell,
  CustomerCell,
  JobSlipAction,
  RowActions,
  StatusCell,
  TechnicianCell,
  TicketCell,
  TwoLineCell,
} from '@/shared/components/jobTableCells';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { t } from '@/shared/i18n/t';
import type { SearchTerm } from '@/shared/lib/search';
import { Group, Text } from '@mantine/core';
import { jobAmount, jobStatusLabel, jobSummary, reworkOf } from '../lib/jobPresentation';
import { PAGE_SIZES } from '../lib/jobsView';
import type { Job, JobKind } from '../types';
import { JobKindBadge } from './JobKindBadge';

interface JobsTableProps {
  jobs: Job[];
  loading: boolean;
  terms: readonly SearchTerm[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onOpen: (job: Job) => void;
  /** Kinds whose job slip this person may print. */
  slipKinds: readonly JobKind[];
  onSlip: (job: Job) => void;
  /** `null` when this person may delete no kind of job. */
  onDelete: ((keys: string[]) => void) | null;
}

/** The jobs as a table (computers and tablets). The server decides the order, so no column sorts. */
export const JobsTable = ({
  jobs,
  loading,
  terms,
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  onOpen,
  slipKinds,
  onSlip,
  onDelete,
}: JobsTableProps) => {
  const columns: Column<Job>[] = [
    {
      key: 'ticket',
      header: t('Ticket #'),
      align: 'left',
      render: (job) => (
        <Group gap="xs" wrap="nowrap">
          <JobKindBadge kind={job.kind} />
          <TicketCell
            ticketNumber={job.job.ticketNumber}
            createdAt={job.job.createdAt}
            reworkOf={reworkOf(job)}
            terms={terms}
          />
        </Group>
      ),
    },
    {
      key: 'customer',
      width: '17%',
      header: t('Customer'),
      align: 'left',
      render: ({ job }) => (
        <CustomerCell name={job.customerName} phone={job.customerPhone} terms={terms} />
      ),
    },
    {
      key: 'job',
      width: '20%',
      header: t('Job'),
      align: 'left',
      render: (job) => {
        const summary = jobSummary(job);
        return (
          <TwoLineCell
            title={`${summary.title} · ${summary.detail}`}
            primary={<SearchHighlight text={summary.title} terms={terms} />}
            secondary={
              summary.note === undefined ? (
                summary.detail
              ) : (
                <>
                  <div>{summary.detail}</div>
                  <Text size="xs" fs="italic" truncate>
                    {summary.note}
                  </Text>
                </>
              )
            }
          />
        );
      },
    },
    {
      key: 'technician',
      width: '12%',
      header: t('Technician'),
      align: 'left',
      render: ({ job }) => (
        <TechnicianCell name={job.assignedEmployeeName} earnedCents={job.employeeEarningsCents} />
      ),
    },
    {
      key: 'status',
      header: t('Status'),
      align: 'left',
      render: (job) => (
        <StatusCell
          status={job.job.status}
          label={jobStatusLabel(job)}
          promisedReadyAt={job.job.promisedReadyAt}
          billedInvoiceNumber={job.job.billedInvoiceNumber}
        />
      ),
    },
    {
      key: 'amount',
      header: t('Amount'),
      align: 'right',
      render: (job) => <AmountCell {...jobAmount(job)} />,
    },
    ...(slipKinds.length > 0
      ? [
          {
            key: 'actions',
            width: 96,
            header: t('Actions'),
            align: 'right' as const,
            render: (job: Job) => (
              <RowActions>
                {slipKinds.includes(job.kind) && <JobSlipAction onClick={() => onSlip(job)} />}
              </RowActions>
            ),
          },
        ]
      : []),
  ];

  return (
    <DataTable
      data={jobs}
      columns={columns}
      loading={loading}
      keyExtractor={(job) => job.job.id}
      onRowClick={onOpen}
      selectable={onDelete !== null}
      onDeleteSelected={onDelete === null ? undefined : (keys) => onDelete(keys)}
      clientSorting={false}
      clientPagination={false}
      page={page}
      pageSize={pageSize}
      total={total}
      totalPages={totalPages}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      pageSizeOptions={[...PAGE_SIZES]}
      skeletonRows={8}
    />
  );
};
