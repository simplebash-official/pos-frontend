import { IconCalendarDue } from '@tabler/icons-react';
import { Figure, KpiTile } from '@/shared/components/drawer';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import type { JobDueMeta } from '@/shared/lib/jobDueDate';

export interface PromisedDateTileProps {
  promisedReadyAt: string | undefined;
  due: JobDueMeta | null;
}

/** A job's promised day among its top cards: orange when close, the whole card red once it is late. */
export const PromisedDateTile = ({ promisedReadyAt, due }: PromisedDateTileProps) => {
  const late = due !== null && due.overdue;
  const color = due === null ? 'idle' : due.color;
  return (
    <KpiTile
      icon={<IconCalendarDue size={16} />}
      color={color}
      label={t('Promised date')}
      info={t(
        'The day you told the customer it would be ready. It turns orange when the day is close and red when it has passed.'
      )}
      alarm={late}
    >
      <Figure
        value={promisedReadyAt === undefined ? '—' : formatDate(promisedReadyAt)}
        color={late ? 'inherit' : color}
      />
    </KpiTile>
  );
};
