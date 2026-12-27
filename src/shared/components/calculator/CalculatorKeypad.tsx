import { useEffect, useRef, type ReactNode } from 'react';
import { UnstyledButton } from '@mantine/core';
import {
  IconBackspace,
  IconDivide,
  IconEqual,
  IconMinus,
  IconPercentage,
  IconPlus,
  IconPlusMinus,
  IconX,
} from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import type { CalculatorOperator } from './types';

/** Holding ⌫ this long clears everything, as on the Mac. */
const HOLD_TO_CLEAR_MS = 500;
const ICON_SIZE = 26;

type KeyKind = 'number' | 'top' | 'operator';

const KEYS: { id: string; kind: KeyKind; icon?: ReactNode }[] = [
  { id: '⌫', kind: 'top', icon: <IconBackspace size={ICON_SIZE} /> },
  { id: 'AC', kind: 'top' },
  { id: '%', kind: 'top', icon: <IconPercentage size={ICON_SIZE} /> },
  { id: '÷', kind: 'operator', icon: <IconDivide size={ICON_SIZE} /> },
  { id: '7', kind: 'number' },
  { id: '8', kind: 'number' },
  { id: '9', kind: 'number' },
  { id: '×', kind: 'operator', icon: <IconX size={ICON_SIZE} /> },
  { id: '4', kind: 'number' },
  { id: '5', kind: 'number' },
  { id: '6', kind: 'number' },
  { id: '-', kind: 'operator', icon: <IconMinus size={ICON_SIZE} /> },
  { id: '1', kind: 'number' },
  { id: '2', kind: 'number' },
  { id: '3', kind: 'number' },
  { id: '+', kind: 'operator', icon: <IconPlus size={ICON_SIZE} /> },
  { id: '±', kind: 'number', icon: <IconPlusMinus size={ICON_SIZE} /> },
  { id: '0', kind: 'number' },
  { id: '.', kind: 'number' },
  { id: '=', kind: 'operator', icon: <IconEqual size={ICON_SIZE} /> },
];

export interface CalculatorKeypadProps {
  /** The operator waiting for its second number; its key stays marked. */
  pendingOperator: CalculatorOperator | null;
  /** Keys lit by the keyboard. */
  litKeys: readonly string[];
  clearLabel: 'AC' | 'C';
  /** Covered by the history: nothing can be tapped or reached with Tab. */
  inert: boolean;
  onPress: (key: string) => void;
  onClearAll: () => void;
}

export const CalculatorKeypad = ({
  pendingOperator,
  litKeys,
  clearLabel,
  inert,
  onPress,
  onClearAll,
}: CalculatorKeypadProps) => {
  const holdTimer = useRef<number | undefined>(undefined);
  const held = useRef(false);

  const stopHold = () => window.clearTimeout(holdTimer.current);
  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  const startHold = () => {
    held.current = false;
    stopHold();
    holdTimer.current = window.setTimeout(() => {
      held.current = true;
      onClearAll();
    }, HOLD_TO_CLEAR_MS);
  };

  const holdProps = {
    onPointerDown: startHold,
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    // A long press on a touch screen would open the browser's menu.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  const handleClick = (id: string) => {
    // The click that ends a long press has already done its work.
    if (id === '⌫' && held.current) {
      held.current = false;
      return;
    }
    onPress(id);
  };

  return (
    // A click does not take the focus, or typing next would draw a focus ring on the last clicked key.
    <div className="calc-keypad" inert={inert} onMouseDown={(e) => e.preventDefault()}>
      {KEYS.map(({ id, kind, icon }) => (
        <UnstyledButton
          key={id}
          className="calc-key"
          data-kind={kind}
          data-lit={litKeys.includes(id) || undefined}
          data-pending={pendingOperator === id || undefined}
          aria-label={id === '⌫' ? t('Delete') : id === 'AC' ? clearLabel : id}
          onClick={() => handleClick(id)}
          {...(id === '⌫' ? holdProps : {})}
        >
          {icon ?? (id === 'AC' ? clearLabel : id)}
        </UnstyledButton>
      ))}
    </div>
  );
};
