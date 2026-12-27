import type { CSSProperties } from 'react';
import { ActionIcon, Group, Text, Tooltip } from '@mantine/core';
import { IconCopy } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { formatDisplayNumber } from './calculatorEngine';

export interface CalculatorDisplayProps {
  expression: string;
  display: string;
  hasError: boolean;
  errorVersion: number;
  onCopy: () => void;
}

export const CalculatorDisplay = ({
  expression,
  display,
  hasError,
  errorVersion,
  onCopy,
}: CalculatorDisplayProps) => {
  const shown = hasError ? t(display) : formatDisplayNumber(display);

  return (
    <div className="calc-display">
      <Group justify="space-between" gap="xs" h={24} wrap="nowrap">
        <Tooltip label={t('Copy Result')}>
          <ActionIcon
            size="sm"
            variant="subtle"
            color="idle"
            onClick={onCopy}
            disabled={hasError}
            aria-label={t('Copy Result')}
          >
            <IconCopy size={15} />
          </ActionIcon>
        </Tooltip>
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
        style={{ '--calc-chars': shown.length } as CSSProperties}
      >
        {shown}
      </div>
    </div>
  );
};
