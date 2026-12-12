import type { ReactNode } from 'react';
import { Box, Group, Paper, Text, Title, rem } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';

export interface DashboardSectionProps {
  title: string;
  /** One plain line under the title: what this card is for. */
  description: string;
  icon: Icon;
  /** A `--dash-accent-*` or `--plan-*` token name, e.g. `--dash-accent-teal`. */
  accent: string;
  /** Shown at the right of the heading (a count, a progress bar, a switch). */
  aside?: ReactNode;
  children: ReactNode;
}

/** The one card look of the dashboard: a tinted icon, a title with its line, then the body. */
export const DashboardSection = ({
  title,
  description,
  icon: SectionIcon,
  accent,
  aside,
  children,
}: DashboardSectionProps) => (
  <Paper
    p={{ base: 'md', sm: 'lg' }}
    withBorder
    style={{
      backgroundColor: 'var(--bg-card)',
      borderColor: 'var(--border)',
      boxShadow: 'var(--dash-shadow)',
      minWidth: 0,
    }}
  >
    <Group justify="space-between" align="center" wrap="wrap" gap="sm" mb="md">
      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
        <Box
          aria-hidden
          style={{
            width: rem(36),
            height: rem(36),
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            borderRadius: 'var(--mantine-radius-default)',
            color: `var(${accent})`,
            background: `color-mix(in srgb, var(${accent}) 16%, transparent)`,
          }}
        >
          <SectionIcon size={20} stroke={1.8} />
        </Box>
        <Box style={{ minWidth: 0 }}>
          <Title order={2} fz="lg" fw={700} style={{ letterSpacing: '-0.01em' }}>
            {title}
          </Title>
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        </Box>
      </Group>
      {aside}
    </Group>
    {children}
  </Paper>
);
