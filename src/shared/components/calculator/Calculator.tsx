import { useEffect, type RefObject } from 'react';
import { Button } from '@mantine/core';
import { AnimatePresence, motion } from 'framer-motion';

import { t } from '@/shared/i18n/t';
import { useMotionPresets } from '@/shared/motion';
import { clearsEntryOnly } from './calculatorEngine';
import type { CalculatorState } from './types';
import { useCalculator } from './useCalculator';
import type { UpdateSum } from './useCalculatorSums';
import { CalculatorDisplay } from './CalculatorDisplay';
import { CalculatorKeypad } from './CalculatorKeypad';
import { CalculatorHistory } from './CalculatorHistory';

export interface CalculatorProps {
  state: CalculatorState;
  update: UpdateSum;
  /** Given when a field opened the calculator: receives the result to fill in. */
  onSelectResult?: (value: string) => void;
  /** Only keys pressed inside this element count; without it, every key on the page does. */
  keysFrom?: RefObject<HTMLElement | null>;
  historyOpen: boolean;
  onHistoryClose: () => void;
}

export const Calculator = ({
  state,
  update,
  onSelectResult,
  keysFrom,
  historyOpen,
  onHistoryClose,
}: CalculatorProps) => {
  const { reduced, transition } = useMotionPresets();
  const {
    litKeys,
    press,
    clearAll,
    copied,
    copyResult,
    takeResult,
    recallHistory,
    clearHistory,
    handleKeyDown,
  } = useCalculator(state, update);

  useEffect(() => {
    const source: HTMLElement | Window = keysFrom?.current ?? window;
    // An element's listener takes a plain Event; a keydown is always a KeyboardEvent.
    const listener = (e: Event) => handleKeyDown(e as KeyboardEvent);
    source.addEventListener('keydown', listener);
    return () => source.removeEventListener('keydown', listener);
  }, [handleKeyDown, keysFrom]);

  const offScreen = reduced ? { opacity: 0 } : { y: '100%' };

  return (
    // Takes the focus on opening, so Enter and Space do not land on the window's close button.
    <div className="calc" data-autofocus tabIndex={-1}>
      <CalculatorDisplay
        expression={state.expression}
        display={state.display}
        hasError={state.hasError}
        errorVersion={state.errorVersion}
        copied={copied}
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
