import { Tooltip, UnstyledButton } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import { useIsMobile } from '@/shared/hooks/useResponsive';

export interface CalculatorRoundButtonProps {
  label: string;
  icon: Icon;
  onClick: () => void;
  disabled?: boolean;
  /** For a button that stays on, like History. */
  pressed?: boolean;
  /** Red, for Close. */
  danger?: boolean;
}

/** The small round buttons around the number: History, Pop out, Close and Copy. */
export const CalculatorRoundButton = ({
  label,
  icon: ButtonIcon,
  onClick,
  disabled,
  pressed,
  danger,
}: CalculatorRoundButtonProps) => {
  const isMobile = useIsMobile();
  return (
    <Tooltip label={label}>
      <UnstyledButton
        className="calc-round"
        w={isMobile ? 44 : 36}
        h={isMobile ? 44 : 36}
        aria-label={label}
        aria-pressed={pressed}
        data-danger={danger || undefined}
        disabled={disabled}
        onClick={onClick}
        // A click leaves the keyboard with the calculator.
        onMouseDown={(e) => e.preventDefault()}
      >
        <ButtonIcon size={isMobile ? 22 : 20} />
      </UnstyledButton>
    </Tooltip>
  );
};
