import type { ReactNode } from 'react';
import { Box, Stack, Text, UnstyledButton, rem } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { colorVar } from '@/styles/colors';

export type ItemActionTone = 'none' | 'ok' | 'warn' | 'error';

const TONE: Record<ItemActionTone, { bg: string; border: string; value: string }> = {
  none: {
    bg: 'var(--bg-card)',
    border: 'var(--border-strong)',
    value: 'var(--text-secondary)',
  },
  ok: {
    bg: colorVar('ok', 'light'),
    border: colorVar('ok', 'mark'),
    value: colorVar('ok', 'light-color'),
  },
  warn: {
    bg: colorVar('warn', 'light'),
    border: colorVar('warn', 'mark'),
    value: colorVar('warn', 'light-color'),
  },
  error: {
    bg: colorVar('error', 'light'),
    border: colorVar('error', 'mark'),
    value: colorVar('error', 'light-color'),
  },
};

export interface ItemActionButtonProps {
  /** What the button is about ("Warranty", "Discount"), as a title above the box. */
  label: string;
  /** What is set now, in bold ("3 months", "-10% (Rs. 250.00)", "Add discount"). */
  value: string;
  icon: ReactNode;
  tone: ItemActionTone;
  /** A finished job shows the value only: no click, no chevron. */
  readOnly: boolean;
  /** Needed on a button that opens a window; not on a read-only one. */
  onClick?: () => void;
  'aria-label'?: string;
}

/**
 * The one face of the two per-item buttons (warranty and discount), so they are always the same
 * size: a title above a box as tall as the money boxes beside it (`lineMoneyProps`). A value too
 * long for one line wraps, so its meaning is never cut off.
 */
export const ItemActionButton = ({
  label,
  value,
  icon,
  tone,
  readOnly,
  onClick,
  'aria-label': ariaLabel,
}: ItemActionButtonProps) => {
  const isMobile = useIsMobile();
  const look = TONE[tone];
  const face = (
    <>
      <span style={{ display: 'flex', flexShrink: 0, color: look.value }}>{icon}</span>
      <Text
        size="sm"
        fw={600}
        lh={1.3}
        style={{ minWidth: 0, flex: 1, textAlign: 'left', color: look.value }}
      >
        {value}
      </Text>
      {!readOnly && <IconChevronDown size={16} style={{ flexShrink: 0, opacity: 0.6 }} />}
    </>
  );
  const style = {
    display: 'flex',
    alignItems: 'center',
    gap: rem(8),
    width: '100%',
    minHeight: isMobile ? rem(44) : rem(36),
    padding: rem('4px 12px'),
    borderRadius: 'var(--mantine-radius-default)',
    border: `1px solid ${look.border}`,
    background: look.bg,
  } as const;
  return (
    <Stack gap={4}>
      <Text size="xs" fw={500} c="dimmed">
        {label}
      </Text>
      {readOnly ? (
        <Box style={style}>{face}</Box>
      ) : (
        <UnstyledButton onClick={onClick} aria-label={ariaLabel} style={style}>
          {face}
        </UnstyledButton>
      )}
    </Stack>
  );
};
