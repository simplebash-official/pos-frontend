import type { ReactNode } from 'react';
import { Box, Group, Paper, Text } from '@mantine/core';
import { IconTile } from '@/shared/components/drawer';
import { t } from '@/shared/i18n/t';
import type { JobDueMeta } from '@/shared/lib/jobDueDate';
import { colorVar } from '@/styles/colors';

/** One fact about the job: its name on the left, the answer beside it. */
export const JobHeroRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <Text component="dt" size="sm" c="dimmed">
      {`${label}:`}
    </Text>
    <Text component="dd" size="sm" fw={700}>
      {children}
    </Text>
  </>
);

export interface JobHeroProps {
  icon: ReactNode;
  title: string;
  ticketNumber: string;
  status: { color: string; label: string };
  /** What this kind of job calls the person doing it, already translated. */
  personLabel: string;
  personName: string | undefined;
  due: JobDueMeta | null;
  /** The facts only this kind of job has, as `JobHeroRow`s; they come right after the status. */
  children: ReactNode;
}

/**
 * The card a job panel opens with: what it is and its number, then its facts as rows whose answers
 * line up. The card takes the colour of the job's status.
 */
export const JobHero = ({
  icon,
  title,
  ticketNumber,
  status,
  personLabel,
  personName,
  due,
  children,
}: JobHeroProps) => (
  <Paper
    p="md"
    shadow="xs"
    style={{
      background: `linear-gradient(135deg, ${colorVar(status.color, 'light')} 0%, var(--bg-card) 70%)`,
    }}
  >
    <Group wrap="nowrap" gap="md">
      <IconTile color={status.color} size={50}>
        {icon}
      </IconTile>
      <Box style={{ flex: 1, minWidth: 0 }}>
        <Text fw={800} size="xl" lh={1.2} style={{ overflowWrap: 'anywhere' }}>
          {title}
        </Text>
        <Text size="sm" c="dimmed" ff="monospace" mt={2}>
          {ticketNumber}
        </Text>
      </Box>
    </Group>

    <dl className="job-hero-facts">
      <JobHeroRow label={t('Status')}>
        <Text span inherit c={status.color} className="job-hero-status">
          {status.label}
        </Text>
      </JobHeroRow>
      {children}
      <JobHeroRow label={personLabel}>
        {personName === undefined ? (
          <Text span inherit c="dimmed">
            {t('Unassigned')}
          </Text>
        ) : (
          personName
        )}
      </JobHeroRow>
      {due !== null && (
        <JobHeroRow label={t('Promised date')}>
          <Text span inherit c={due.color}>
            {due.label}
          </Text>
        </JobHeroRow>
      )}
    </dl>
  </Paper>
);
