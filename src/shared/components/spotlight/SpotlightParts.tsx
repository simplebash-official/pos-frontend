import type { ReactNode } from 'react';
import { Box, Button, Group, Stack, Text, ThemeIcon, type ButtonProps, rem } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { motion } from 'framer-motion';
import { t } from '@/shared/i18n/t';
import { FadeIn, SPRING, useMotionPresets } from '@/shared/motion';

export interface SpotlightFeature {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
}

/** Icon-tile rows that say what the reader gets, arriving one after another. */
export const SpotlightFeatureList = ({ items }: { items: SpotlightFeature[] }) => (
  <Stack gap="sm" w="100%">
    {items.map((item, index) => (
      // The title is the row's identity; it never repeats within one list.
      <FadeIn key={index} index={index + 2}>
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <ThemeIcon variant="light" size={40} style={{ flexShrink: 0 }}>
            {item.icon}
          </ThemeIcon>
          <Box style={{ minWidth: 0 }}>
            <Text size="sm" fw={600} c="var(--text-primary)">
              {item.title}
            </Text>
            {item.description !== undefined && (
              <Text size="xs" c="dimmed" lh={1.45}>
                {item.description}
              </Text>
            )}
          </Box>
        </Group>
      </FadeIn>
    ))}
  </Stack>
);

/**
 * Where a stepped window is: a dot per step, the current one stretched into a pill. A `step` equal
 * to `count` means every step is done (all dots filled).
 */
export const SpotlightSteps = ({ step, count }: { step: number; count: number }) => {
  const { reduced } = useMotionPresets();
  return (
    <Group
      gap={6}
      justify="center"
      role="img"
      aria-label={step >= count ? t('Done') : `${t('Step')} ${step + 1} / ${count}`}
      data-testid="spotlight-steps"
    >
      {Array.from({ length: count }, (_, index) => (
        <motion.span
          key={index}
          layout={!reduced}
          transition={SPRING}
          data-active={index === step || undefined}
          style={{
            display: 'block',
            height: rem(6),
            width: index === step ? rem(22) : rem(6),
            borderRadius: rem(3),
            background:
              index <= step ? 'var(--mantine-primary-color-filled)' : 'var(--border-strong)',
          }}
        />
      ))}
    </Group>
  );
};

/** The main "go on" button of a spotlight window: its arrow nudges forward on hover. */
export const SpotlightNextButton = ({
  children,
  ...props
}: ButtonProps & {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  form?: string;
}) => (
  <Button
    className="spotlight-next"
    size="md"
    rightSection={
      <span className="spotlight-next-arrow">
        <IconArrowRight size={18} />
      </span>
    }
    {...props}
  >
    {children}
  </Button>
);
