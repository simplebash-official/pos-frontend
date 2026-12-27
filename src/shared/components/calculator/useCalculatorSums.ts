import { useCallback, useEffect, useState } from 'react';
import { createState } from './calculatorEngine';
import type { CalculatorHistoryItem, CalculatorState } from './types';

const HISTORY_KEY = 'simplebash_calculator_history';

/** `plain` is the calculator itself; `field` is the one a money field opens, with its own sum. */
export type SumName = 'plain' | 'field';
export type UpdateSum = (change: (sum: CalculatorState) => CalculatorState) => void;

const readHistory = (): CalculatorHistoryItem[] => {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
  } catch {
    return [];
  }
};

/** Both sums, kept outside the windows that show them. They share one history. */
export const useCalculatorSums = () => {
  const [sums, setSums] = useState<Record<SumName, CalculatorState>>(() => {
    const empty = createState(readHistory());
    return { plain: empty, field: empty };
  });

  const { history } = sums.plain;
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Storage can be full or blocked; the sums still work without a saved history.
    }
  }, [history]);

  const change = useCallback((name: SumName, how: Parameters<UpdateSum>[0]) => {
    setSums((prev) => {
      const next = how(prev[name]);
      return {
        plain: { ...prev.plain, history: next.history },
        field: { ...prev.field, history: next.history },
        [name]: next,
      };
    });
  }, []);
  const updatePlain = useCallback<UpdateSum>((how) => change('plain', how), [change]);
  const updateField = useCallback<UpdateSum>((how) => change('field', how), [change]);

  return { sums, updatePlain, updateField };
};
