import type { ReactNode } from 'react';
import { Container, Group, Paper, Stack, Text, Title } from '@mantine/core';

interface ProblemScreenProps {
  icon: ReactNode;
  title: string;
  message: string;
  /** Fills the window; leave out inside the app's own frame. */
  fullHeight?: boolean;
  /** What the person can do about it: one or two buttons. */
  children: ReactNode;
}

/** A page's place taken by a problem: what is wrong and what to do next. */
export const ProblemScreen = ({
  icon,
  title,
  message,
  fullHeight,
  children,
}: ProblemScreenProps) => (
  <Container
    size="sm"
    py="xl"
    style={fullHeight ? { minHeight: '100dvh', display: 'flex', alignItems: 'center' } : undefined}
  >
    <Paper p="xl" withBorder w="100%" role="alert">
      <Stack align="center" gap="md" ta="center">
        {icon}
        <Title order={2} c="var(--text-primary)">
          {title}
        </Title>
        <Text size="sm" c="dimmed">
          {message}
        </Text>
        <Group justify="center" gap="sm" mt="md">
          {children}
        </Group>
      </Stack>
    </Paper>
  </Container>
);
