import type { ReactNode } from 'react';
import { Box, Text, UnstyledButton, rem } from '@mantine/core';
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
  /** What the button is about ("Warranty", "Discount"), small, above the value. */
  label: string;
  /** What is set now, in bold ("3 months", "-10% · -Rs. 250.00", "Add discount"). */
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
 * size: a label above a bold value, 44px tall on a phone and 40px on a computer.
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
      <Box style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
        <Text
          size="xs"
          c="dimmed"
          lh={1.2}
          style={{ display: 'flex', alignItems: 'center', gap: rem(4) }}
        >
          {icon}
          {label}
        </Text>
        <Text size="sm" fw={600} lh={1.3} truncate="end" style={{ color: look.value }}>
          {value}
        </Text>
      </Box>
      {!readOnly && <IconChevronDown size={16} style={{ flexShrink: 0, opacity: 0.6 }} />}
    </>
  );
  const style = {
    display: 'flex',
    alignItems: 'center',
    gap: rem(8),
    width: '100%',
    minHeight: isMobile ? rem(48) : rem(44),
    padding: rem('6px 12px'),
    borderRadius: 'var(--mantine-radius-default)',
    border: `1px solid ${look.border}`,
    background: look.bg,
  } as const;
  if (readOnly) return <Box style={style}>{face}</Box>;
  return (
    <UnstyledButton onClick={onClick} aria-label={ariaLabel} style={style}>
      {face}
    </UnstyledButton>
  );
};
