import type { CSSProperties, ReactNode } from 'react';
import { Box, Group, Stack, Text, Tooltip, VisuallyHidden, rem } from '@mantine/core';
import { IconReceipt, IconShieldCheck } from '@tabler/icons-react';
import type { JobStatus } from '@/constants';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import { getJobDueMeta, isJobFinished } from '@/shared/lib/jobDueDate';
import { formatMoney } from '@/shared/lib/money';
import type { SearchTerm } from '@/shared/lib/search';
import { SearchHighlight } from './SearchHighlight';
import { JOB_STATUS_COLORS, colorVar } from '@/styles/colors';

/** Cells of the Jobs table, one line each, and the status and amount of its phone cards. */

const TABULAR = { fontVariantNumeric: 'tabular-nums' } as const;

/**
 * For a column that takes the space left over: `contain: inline-size` stops the text's length
 * from widening the table, so long text is cut with an ellipsis instead of pushing columns off
 * screen. The column's `width` share decides how wide it gets.
 */
const flexible = (minWidth: number): CSSProperties => ({
  contain: 'inline-size',
  width: '100%',
  minWidth,
});

interface LineCellProps {
  /** The full text, shown on hover when the line is cut. */
  title: string;
  children: ReactNode;
}

/** Text kept to a single line. */
export const LineCell = ({ title, children }: LineCellProps) => (
  <Text size="sm" truncate style={flexible(100)} title={title}>
    {children}
  </Text>
);

interface HintIconProps {
  icon: ReactNode;
  /** What the icon stands for, shown on hover and read out by screen readers. */
  label: string;
}

export const HintIcon = ({ icon, label }: HintIconProps) => (
  <Tooltip label={label} multiline maw={rem(320)}>
    <Box component="span" role="img" aria-label={label} style={{ display: 'flex', flexShrink: 0 }}>
      {icon}
    </Box>
  </Tooltip>
);

interface TicketCellProps {
  ticketNumber: string;
  /** Ticket number of the job this one reworks under warranty. */
  reworkOf?: string;
  terms: readonly SearchTerm[];
}

export const TicketCell = ({ ticketNumber, reworkOf, terms }: TicketCellProps) => (
  <Group gap={6} wrap="nowrap" style={{ whiteSpace: 'nowrap' }}>
    <Text size="sm" fw={700} style={TABULAR}>
      <SearchHighlight text={ticketNumber} terms={terms} />
    </Text>
    {reworkOf !== undefined && (
      <HintIcon
        icon={<IconShieldCheck size={16} style={{ color: 'var(--mantine-color-busy-text)' }} />}
        label={`${t('Rework of')} ${reworkOf}`}
      />
    )}
  </Group>
);

export const CreatedCell = ({ createdAt }: { createdAt: string }) => (
  <Text size="sm" style={{ ...TABULAR, whiteSpace: 'nowrap' }}>
    {formatDate(createdAt)}
  </Text>
);

interface DueDateCellProps {
  status: JobStatus;
  promisedReadyAt?: string;
}

/**
 * The promised date, coloured when it is near or past; the word for the colour shows on hover.
 * From Ready on the shop no longer works to the date, so there is only a dash.
 */
export const DueDateCell = ({ status, promisedReadyAt }: DueDateCellProps) => {
  if (isJobFinished(status) || promisedReadyAt === undefined) {
    return (
      <Text size="sm" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
        {isJobFinished(status) ? '—' : t('No due date')}
      </Text>
    );
  }
  const due = getJobDueMeta({ promisedReadyAt, status });
  if (due === null) {
    return (
      <Text size="sm" style={{ ...TABULAR, whiteSpace: 'nowrap' }}>
        {formatDate(promisedReadyAt)}
      </Text>
    );
  }
  return (
    <Tooltip label={due.label}>
      <Text
        size="sm"
        c={due.color}
        fw={600}
        w="fit-content"
        // Holds the hidden word in place, so it cannot widen the page past the table's scroll box.
        pos="relative"
        style={{ ...TABULAR, whiteSpace: 'nowrap' }}
      >
        <VisuallyHidden>{due.label} </VisuallyHidden>
        {formatDate(promisedReadyAt)}
      </Text>
    </Tooltip>
  );
};

interface StatusLineProps {
  /** For the dot's colour; the words come from `label`. */
  status: JobStatus;
  /** The status in words, already translated: a print job's "In Production" is a repair's "In Repair". */
  label: string;
}

/** A coloured dot and the status in words. */
const StatusLine = ({ status, label }: StatusLineProps) => (
  <Group gap={8} wrap="nowrap">
    <Box
      w={8}
      h={8}
      bg={colorVar(JOB_STATUS_COLORS[status], 'filled')}
      style={{ borderRadius: '50%', flexShrink: 0 }}
    />
    <Text size="sm" fw={600}>
      {label}
    </Text>
  </Group>
);

/** Billed while the job is still in the shop: worth flagging until it is handed back. */
const isBilledAndOpen = (status: JobStatus, billedInvoiceNumber: string | undefined): boolean =>
  billedInvoiceNumber !== undefined && status !== 'delivered';

interface TableStatusCellProps extends StatusLineProps {
  /** The invoice that billed the job. While the job is still open it is flagged by an icon. */
  billedInvoiceNumber?: string;
}

export const TableStatusCell = ({ status, label, billedInvoiceNumber }: TableStatusCellProps) => (
  <Group gap={8} wrap="nowrap" style={{ whiteSpace: 'nowrap' }}>
    <StatusLine status={status} label={label} />
    {isBilledAndOpen(status, billedInvoiceNumber) && (
      <HintIcon
        icon={<IconReceipt size={16} style={{ color: 'var(--mantine-color-ok-text)' }} />}
        label={`${t('Billed on')} ${billedInvoiceNumber}`}
      />
    )}
  </Group>
);

interface StatusCellProps extends StatusLineProps {
  promisedReadyAt?: string;
  /** The invoice that billed the job. While the job is still open it is shown under the status. */
  billedInvoiceNumber?: string;
}

/**
 * The status of a phone card. While the job is open the due date sits under it, and a
 * date that is near or past turns into "Due today", "Due soon" or "Overdue" in colour. From Ready
 * on there is no due line.
 */
export const StatusCell = ({
  status,
  label,
  promisedReadyAt,
  billedInvoiceNumber,
}: StatusCellProps) => {
  const due = promisedReadyAt ? getJobDueMeta({ promisedReadyAt, status }) : null;
  const dueLine = promisedReadyAt
    ? due
      ? `${due.label} · ${formatDate(promisedReadyAt)}`
      : `${t('Due')} ${formatDate(promisedReadyAt)}`
    : t('No due date');
  return (
    <Stack gap={2} style={{ whiteSpace: 'nowrap' }}>
      <StatusLine status={status} label={label} />
      {!isJobFinished(status) && (
        <Text
          size="xs"
          c={due ? due.color : 'dimmed'}
          fw={due ? 600 : 400}
          style={{ ...TABULAR, paddingLeft: rem(16) }}
        >
          {dueLine}
        </Text>
      )}
      {isBilledAndOpen(status, billedInvoiceNumber) && (
        <Text size="xs" c="ok" fw={600} style={{ ...TABULAR, paddingLeft: rem(16) }}>
          {t('Billed on')} {billedInvoiceNumber}
        </Text>
      )}
    </Stack>
  );
};

type AmountCellProps = { cents: number } | { note: string };

/** A right-aligned amount, or a dash with a short dimmed reason under it ("Pending diagnosis"). */
export const AmountCell = (props: AmountCellProps) =>
  'cents' in props ? (
    <Text size="sm" fw={600} style={{ ...TABULAR, whiteSpace: 'nowrap' }}>
      {formatMoney(props.cents)}
    </Text>
  ) : (
    <Stack gap={2} align="flex-end" style={{ whiteSpace: 'nowrap' }}>
      <Text size="sm" c="dimmed">
        —
      </Text>
      <Text size="xs" c="dimmed">
        {props.note}
      </Text>
    </Stack>
  );
