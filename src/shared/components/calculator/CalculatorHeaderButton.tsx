import type { ReactNode } from 'react';
import { ActionIcon, Tooltip } from '@mantine/core';
import { useIsMobile } from '@/shared/hooks/useResponsive';

export interface CalculatorHeaderButtonProps {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  /** For a button that stays on, like History. */
  pressed?: boolean;
}

export const CalculatorHeaderButton = ({
  label,
  icon,
  onClick,
  pressed,
}: CalculatorHeaderButtonProps) => {
  const isMobile = useIsMobile();
  return (
    <Tooltip label={label}>
      <ActionIcon
        size={isMobile ? 44 : 'md'}
        variant={pressed ? 'light' : 'subtle'}
        color={pressed ? 'brand' : 'idle'}
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
      >
        {icon}
      </ActionIcon>
    </Tooltip>
  );
};
