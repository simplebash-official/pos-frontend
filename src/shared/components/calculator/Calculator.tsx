import { useEffect } from 'react';
import { Button } from '@mantine/core';
import { AnimatePresence, motion } from 'framer-motion';

import { t } from '@/shared/i18n/t';
import { useMotionPresets } from '@/shared/motion';
import { clearsEntryOnly } from './calculatorEngine';
import { useCalculator } from './useCalculator';
import { CalculatorDisplay } from './CalculatorDisplay';
import { CalculatorKeypad } from './CalculatorKeypad';
import { CalculatorHistory } from './CalculatorHistory';

export interface CalculatorProps {
  /** Given when a field opened the calculator: receives the result to fill in. */
  onSelectResult?: (value: string) => void;
  initialValue?: string;
  historyOpen: boolean;
  onHistoryClose: () => void;
}

export const Calculator = ({
  onSelectResult,
  initialValue,
  historyOpen,
  onHistoryClose,
}: CalculatorProps) => {
  const { reduced, transition } = useMotionPresets();
  const {
    state,
    litKeys,
    press,
    clearAll,
    copyResult,
    takeResult,
    recallHistory,
    clearHistory,
    handleKeyDown,
  } = useCalculator(initialValue);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const offScreen = reduced ? { opacity: 0 } : { y: '100%' };

  return (
    // Takes the focus on opening, so Enter and Space do not land on the window's close button.
    <div className="calc" data-autofocus tabIndex={-1}>
      <CalculatorDisplay
        expression={state.expression}
        display={state.display}
        hasError={state.hasError}
        errorVersion={state.errorVersion}
        onCopy={copyResult}
      />

      <div className="calc-body">
        <CalculatorKeypad
          pendingOperator={state.waitingForNewOperand ? state.currentOperator : null}
          litKeys={litKeys}
          clearLabel={clearsEntryOnly(state) ? 'C' : 'AC'}
          inert={historyOpen}
          onPress={press}
          onClearAll={clearAll}
        />
        <div className="calc-history-clip">
          <AnimatePresence initial={false}>
            {historyOpen && (
              <motion.div
                className="calc-history"
                initial={offScreen}
                animate={reduced ? { opacity: 1 } : { y: '0%' }}
                exit={offScreen}
                transition={transition}
              >
                <CalculatorHistory
                  history={state.history}
                  onRecall={(item) => {
                    recallHistory(item);
                    onHistoryClose();
                  }}
                  onClear={clearHistory}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {onSelectResult && (
        <Button
          color="brand"
          size="md"
          radius="xl"
          fullWidth
          disabled={state.hasError}
          onClick={() => {
            const result = takeResult();
            if (result !== null) onSelectResult(result);
          }}
        >
          {t('Use Value')}
        </Button>
      )}
    </div>
  );
};
