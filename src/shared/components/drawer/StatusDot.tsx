import { Box, Group, Text } from '@mantine/core';
import { colorVar } from '@/styles/colors';

/** A status as a small coloured dot and a word, never colour alone. */
export const StatusDot = ({ color, label }: { color: string; label: string }) => (
  <Group component="span" display="inline-flex" gap={6} wrap="nowrap" style={{ flexShrink: 0 }}>
    <Box
      component="span"
      w={8}
      h={8}
      style={{ borderRadius: '50%', background: colorVar(color, 'filled') }}
    />
    <Text component="span" size="xs" fw={700} c={color} style={{ whiteSpace: 'nowrap' }}>
      {label}
    </Text>
  </Group>
);
