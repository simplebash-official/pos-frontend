import { DataTable, type Column } from '@/shared/components/DataTable';
import {
  CreatedCell,
  DueDateCell,
  HintIcon,
  LineCell,
  TableStatusCell,
  TicketCell,
} from '@/shared/components/jobTableCells';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { t } from '@/shared/i18n/t';
import type { SearchTerm } from '@/shared/lib/search';
import { Group } from '@mantine/core';
import { IconNote } from '@tabler/icons-react';
import { jobStatusLabel, jobSummary, reworkOf } from '../lib/jobPresentation';
import { PAGE_SIZES } from '../lib/jobsView';
import type { Job } from '../types';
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
          <TicketCell ticketNumber={job.job.ticketNumber} reworkOf={reworkOf(job)} terms={terms} />
        </Group>
      ),
    },
    {
      key: 'customer',
      width: '20%',
      header: t('Customer'),
      align: 'left',
      render: ({ job }) => (
        <LineCell title={job.customerName}>
          <SearchHighlight text={job.customerName} terms={terms} />
        </LineCell>
      ),
    },
    {
      key: 'job',
      width: '18%',
      header: t('Job'),
      align: 'left',
      render: (job) => {
        const { title } = jobSummary(job);
        return (
          <LineCell title={title}>
            <SearchHighlight text={title} terms={terms} />
          </LineCell>
        );
      },
    },
    {
      key: 'details',
      width: '24%',
      header: t('Details'),
      align: 'left',
      render: (job) => {
        const { detail, note } = jobSummary(job);
        return (
          <Group gap={6} wrap="nowrap">
            <LineCell title={detail}>{detail}</LineCell>
            {note !== undefined && <HintIcon icon={<IconNote size={16} />} label={note} />}
          </Group>
        );
      },
    },
    {
      key: 'created',
      header: t('Created'),
      align: 'left',
      render: ({ job }) => <CreatedCell createdAt={job.createdAt} />,
    },
    {
      key: 'due',
      header: t('Due date'),
      align: 'left',
      render: ({ job }) => (
        <DueDateCell status={job.status} promisedReadyAt={job.promisedReadyAt} />
      ),
    },
    {
      key: 'status',
      header: t('Status'),
      align: 'left',
      render: (job) => (
        <TableStatusCell
          status={job.job.status}
          label={jobStatusLabel(job)}
          billedInvoiceNumber={job.job.billedInvoiceNumber}
        />
      ),
    },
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
