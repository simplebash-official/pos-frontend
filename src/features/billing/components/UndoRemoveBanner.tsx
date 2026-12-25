import { t } from '@/shared/i18n/t';
import { useState, useEffect, useRef, memo } from 'react';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import type { CartItem } from '@/store/slices/cartSlice';
import { Paper, Group, Box, Text, Button, ActionIcon, ThemeIcon, rem } from '@mantine/core';
import { IconArrowBackUp, IconX } from '@tabler/icons-react';

export interface UndoRemoveBannerProps {
  /** The line taken off. Every removal starts the time again, also for a second item of one name. */
  item: CartItem;
  onUndo: () => void;
  onDismiss: () => void;
  /** Timeout in milliseconds before auto-dismissing. Defaults to 4000ms. */
  durationMs?: number;
}

export const UndoRemoveBanner = memo(function UndoRemoveBanner({
  item,
  onUndo,
  onDismiss,
  durationMs = 4000,
}: UndoRemoveBannerProps) {
  const isMobile = useIsMobile();
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const remainingRef = useRef(durationMs);
  const [isPaused, setIsPaused] = useState(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  // Reset timer if item or duration changes
  useEffect(() => {
    remainingRef.current = durationMs;
    setRemainingMs(durationMs);
  }, [item, durationMs]);

  useEffect(() => {
    if (isPaused) return;

    const interval = setInterval(() => {
      remainingRef.current -= 100;
      setRemainingMs(Math.max(0, remainingRef.current));
      if (remainingRef.current <= 0) {
        clearInterval(interval);
        onDismissRef.current();
      }
    }, 100);

    return () => clearInterval(interval);
  }, [isPaused, durationMs, item]);

  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));
  const progressPercent = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));

  return (
    <Paper
      p="xs"
      radius="md"
      withBorder
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      style={{
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: 'var(--bg-hover)',
        borderLeft: '4px solid var(--mantine-color-brand-mark)',
        transition: 'border-color 0.15s ease',
      }}
    >
      <Group justify="space-between" align="center" wrap="nowrap" gap="xs">
        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
          <ThemeIcon size={28} radius="xl" variant="light" color="brand" style={{ flexShrink: 0 }}>
            <IconArrowBackUp size={16} />
          </ThemeIcon>
          <Box style={{ minWidth: 0, flex: 1 }}>
            <Text size="xs" lineClamp={1}>
              <Text span c="dimmed" mr={4}>
                {t('Removed')}
              </Text>
              <Text span fw={600} c="var(--text-primary)">
                "{item.name}"
              </Text>
            </Text>
          </Box>
        </Group>

        <Group gap={6} wrap="nowrap" style={{ flexShrink: 0 }}>
          <Button
            size="xs"
            variant="light"
            color="brand"
            onClick={onUndo}
            style={{
              height: isMobile ? rem(44) : rem(28),
              fontSize: rem(12),
              fontWeight: 600,
              paddingLeft: rem(10),
              paddingRight: rem(10),
            }}
          >
            {t('Undo')} ({secondsLeft}s)
          </Button>
          <ActionIcon
            size={isMobile ? 44 : 28}
            variant="subtle"
            color="idle"
            onClick={onDismiss}
            aria-label={t('Dismiss')}
          >
            <IconX size={15} />
          </ActionIcon>
        </Group>
      </Group>

      {/* Visual countdown progress line */}
      <Box
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          height: 2,
          width: `${progressPercent}%`,
          backgroundColor: 'var(--mantine-color-brand-mark)',
          opacity: isPaused ? 0.9 : 0.6,
          transition: isPaused ? 'none' : 'width 100ms linear',
        }}
      />
    </Paper>
  );
});
