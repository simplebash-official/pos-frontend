import { useState, useEffect, type CSSProperties } from 'react';
import { Stack, Group, Button, Collapse, Badge, Box, Paper, rem } from '@mantine/core';
import { IconHistory, IconChevronDown } from '@tabler/icons-react';

import { t } from '@/shared/i18n/t';
import { useCalculator } from './useCalculator';
import { CalculatorDisplay } from './CalculatorDisplay';
import { CalculatorKeypad } from './CalculatorKeypad';
import { CalculatorHistory } from './CalculatorHistory';
import type { CalculatorProps } from './types';

export const Calculator = ({
  onSelectResult,
  initialValue,
  showHistory = true,
  className,
  style,
}: CalculatorProps) => {
  const [historyOpen, setHistoryOpen] = useState(false);

  const {
    state,
    activeKey,
    inputDigit,
    inputDecimal,
    setOperator,
    calculate,
    toggleSign,
    inputPercent,
    backspace,
    clear,
    copyResult,
    recallHistory,
    clearHistory,
    handleKeyDown,
  } = useCalculator(initialValue);

  // Global keydown listener when the calculator is active
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyDown]);

  const handleUseResult = () => {
    if (onSelectResult && !state.hasError && state.display !== 'Error') {
      onSelectResult(state.display);
    }
  };

  const containerStyle: CSSProperties = {
    width: '100%',
    maxWidth: rem(380),
    margin: '0 auto',
    userSelect: 'none',
    ...style,
  };

  return (
    <Box className={className} style={containerStyle}>
      <Stack gap="xs">
        {/* Main calculation display */}
        <CalculatorDisplay
          expression={state.expression}
          display={state.display}
          hasError={state.hasError}
          isCalculated={state.isCalculated}
          displayVersion={state.displayVersion}
          errorVersion={state.errorVersion}
          onCopy={copyResult}
        />

        {/* Action bar: History toggle & optional Select/Insert button */}
        {showHistory && (
          <Group justify="space-between" align="center" gap="xs">
            <Button
              variant="subtle"
              color="idle"
              size="xs"
              leftSection={<IconHistory size={14} />}
              rightSection={
                <span
                  style={{
                    display: 'inline-flex',
                    transform: historyOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  <IconChevronDown size={13} />
                </span>
              }
              onClick={() => setHistoryOpen((prev) => !prev)}
              styles={{
                root: { paddingLeft: rem(6), paddingRight: rem(8) },
              }}
            >
              {t('History')}
              {state.history.length > 0 && (
                <Badge size="xs" variant="light" color="brand" ml={6}>
                  {state.history.length}
                </Badge>
              )}
            </Button>

            {onSelectResult && (
              <Button
                size="xs"
                variant="filled"
                color="brand"
                onClick={handleUseResult}
                disabled={state.hasError || state.display === 'Error'}
                style={{
                  transition: 'transform 120ms ease, box-shadow 150ms ease',
                }}
              >
                {t('Use Value')}
              </Button>
            )}
          </Group>
        )}

        {/* Collapsible History Panel */}
        {showHistory && (
          <Collapse expanded={historyOpen}>
            <Paper p="xs" radius="md" withBorder bg="var(--bg-app)">
              <CalculatorHistory
                history={state.history}
                onRecall={(item) => {
                  recallHistory(item);
                  setHistoryOpen(false);
                }}
                onClear={clearHistory}
              />
            </Paper>
          </Collapse>
        )}

        {/* Keypad */}
        <CalculatorKeypad
          currentOperator={state.currentOperator}
          waitingForNewOperand={state.waitingForNewOperand}
          activeKey={activeKey}
          display={state.display}
          onDigit={inputDigit}
          onDecimal={inputDecimal}
          onOperator={setOperator}
          onCalculate={calculate}
          onToggleSign={toggleSign}
          onPercent={inputPercent}
          onBackspace={backspace}
          onClear={clear}
        />
      </Stack>
    </Box>
  );
};
