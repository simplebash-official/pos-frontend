import type { CSSProperties } from 'react';
import { Group, Text } from '@mantine/core';
import { IconCheck, IconCopy } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { formatDisplayNumber } from './calculatorEngine';
import { CalculatorRoundButton } from './CalculatorRoundButton';

export interface CalculatorDisplayProps {
  expression: string;
  display: string;
  hasError: boolean;
  errorVersion: number;
  /** The number was just copied: the button shows a tick for a moment. */
  copied: boolean;
  onCopy: () => void;
}

export const CalculatorDisplay = ({
  expression,
  display,
  hasError,
  errorVersion,
  copied,
  onCopy,
}: CalculatorDisplayProps) => {
  const shown = hasError ? t(display) : formatDisplayNumber(display);

  return (
    <div className="calc-display">
      <Group justify="space-between" gap="xs" wrap="nowrap">
        <CalculatorRoundButton
          label={copied ? t('Copied!') : t('Copy Result')}
          icon={copied ? IconCheck : IconCopy}
          disabled={hasError}
          onClick={onCopy}
        />
        <Text size="sm" c="dimmed" truncate>
          {expression}
        </Text>
      </Group>
      {/* A new key restarts the shake for every error. */}
      <div
        key={errorVersion}
        className="calc-number"
        role="status"
        data-error={hasError || undefined}
        // A shortcut for the mouse; the button above and Ctrl+C do the same for the keyboard.
        onClick={onCopy}
        style={{ '--calc-chars': shown.length } as CSSProperties}
      >
        {shown}
      </div>
    </div>
  );
};
