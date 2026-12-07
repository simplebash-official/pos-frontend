import { ThemeIcon, Tooltip } from '@mantine/core';
import { t } from '@/shared/i18n/t';
import { JOB_KINDS } from '../lib/jobKinds';
import type { JobKind } from '../types';

/** The kind of a job as a small coloured icon: orange hammer for a repair, teal printer for print. */
export const JobKindBadge = ({ kind, size = 28 }: { kind: JobKind; size?: number }) => {
  const spec = JOB_KINDS[kind];
  const Icon = spec.icon;
  return (
    <Tooltip label={t(spec.label)}>
      <ThemeIcon
        color={spec.color}
        variant="light"
        size={size}
        radius="md"
        aria-label={t(spec.label)}
        style={{ flexShrink: 0 }}
      >
        <Icon size={Math.round(size * 0.6)} />
      </ThemeIcon>
    </Tooltip>
  );
};
