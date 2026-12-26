import type { ReactNode } from 'react';
import { FadeIn } from '@/shared/motion';
import { Box, Group, Loader, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';

export interface ListRowProps {
  /** Leading tile (an icon in a tinted square). */
  icon: ReactNode;
  title: ReactNode;
  /** Small lines under the title. */
  meta?: ReactNode;
  /** Right-aligned figure or status. */
  trailing?: ReactNode;
  /** Position in the list; later rows enter a touch later (capped) so a list settles in. */
  index: number;
  /** A row that is the first in its list has no rule above it. */
  first?: boolean;
  /** Makes the whole row a button that opens what it shows, with a chevron at its end. */
  onOpen?: () => void;
  /** What the row shows is on its way: the chevron becomes a spinner. */
  opening?: boolean;
  /** A button of the row's own, beside it, or below it when there is no room. */
  action?: ReactNode;
}

/** A divided list row with a leading icon, title, meta lines and a trailing figure. */
export const ListRow = ({
  icon,
  title,
  meta,
  trailing,
  index,
  first,
  onOpen,
  opening = false,
  action,
}: ListRowProps) => {
  const content = (
    <Group wrap="nowrap" gap="sm" py="xs" align="center">
      {icon}
      <Box className="list-row-main">
        <Box style={{ minWidth: 0, flex: 1 }}>
          <Text size="sm" fw={700} lineClamp={1}>
            {title}
          </Text>
          {meta !== undefined && (
            <Text component="div" size="xs" c="dimmed">
              {meta}
            </Text>
          )}
        </Box>
        {trailing !== undefined && <Box className="list-row-trailing">{trailing}</Box>}
      </Box>
      {onOpen !== undefined && (
        <Box className="list-row-chevron" aria-hidden>
          {opening ? <Loader size={16} /> : <IconChevronRight size={16} />}
        </Box>
      )}
    </Group>
  );

  return (
    <FadeIn index={index} style={{ borderTop: first ? undefined : '1px solid var(--border)' }}>
      {onOpen === undefined ? (
        content
      ) : (
        <Group gap="xs" justify="flex-end">
          <UnstyledButton className="list-row-open" onClick={onOpen} aria-busy={opening}>
            {content}
          </UnstyledButton>
          {action}
        </Group>
      )}
    </FadeIn>
  );
};
