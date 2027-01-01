import type { ReactNode } from 'react';
import { Group, Text } from '@mantine/core';
import { colorVar } from '@/styles/colors';

/** The shade of the app's blue that small text can use on a card in both themes. */
const TITLE_COLOR = colorVar('brand', 'light-color');

/** The small uppercase title that sits inside the top of a drawer card, in the app's blue. */
export const SectionLabel = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <Group gap={6} wrap="nowrap" c={TITLE_COLOR}>
    {icon}
    <Text size="xs" fw={700} tt="uppercase" style={{ letterSpacing: '0.05em' }}>
      {children}
    </Text>
  </Group>
);
