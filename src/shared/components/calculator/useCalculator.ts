import { useCallback, useEffect, useRef, useState } from 'react';

import { t } from '@/shared/i18n/t';
import { notify } from '@/shared/notify';
import * as engine from './calculatorEngine';
import type { CalculatorHistoryItem, CalculatorOperator, CalculatorState } from './types';

const STORAGE_KEY = 'simplebash_calculator_history';
/** How long a key stays lit after its keyboard key: long enough to see the press land. */
const KEY_FLASH_MS = 140;

const readHistory = (): CalculatorHistoryItem[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
};

const newStamp = (): engine.HistoryStamp => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  timestamp: Date.now(),
});

/** The on-screen key for a keyboard key, or null when the calculator does not use it. */
const keyFor = (key: string): string | null => {
  if (/^[0-9]$/.test(key)) return key;
  switch (key.toLowerCase()) {
    case '.':
    case ',':
      return '.';
    case '+':
    case '-':
    case '%':
      return key;
    case '*':
    case 'x':
      return '×';
    case '/':
      return '÷';
    case '=':
    case 'enter':
      return '=';
    case 'backspace':
      return '⌫';
    case 'c':
      return 'AC';
    default:
      return null;
  }
};

export const useCalculator = (initialValue?: string) => {
  const [state, setState] = useState<CalculatorState>(() =>
    engine.createState(initialValue, readHistory())
  );
  const [litKeys, setLitKeys] = useState<readonly string[]>([]);
  const flashTimers = useRef(new Map<string, number>());

  // The window can be opened for another field before it has finished closing.
  const [prevInitialValue, setPrevInitialValue] = useState(initialValue);
  if (initialValue !== prevInitialValue) {
    setPrevInitialValue(initialValue);
    setState((prev) => engine.startWith(prev, initialValue));
  }

  const { history } = state;
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Storage can be full or blocked; the sums still work without a saved history.
    }
  }, [history]);

  useEffect(() => {
    const timers = flashTimers.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  /** Each key has its own timer, so typing the next key never cuts this one short. */
  const flash = useCallback((key: string) => {
    window.clearTimeout(flashTimers.current.get(key));
    setLitKeys((lit) => (lit.includes(key) ? lit : [...lit, key]));
    flashTimers.current.set(
      key,
      window.setTimeout(() => setLitKeys((lit) => lit.filter((k) => k !== key)), KEY_FLASH_MS)
    );
  }, []);

  /** What a key does, whether it was tapped or typed. */
  const press = useCallback((key: string) => {
    const stamp = newStamp();
    setState((prev) => {
      switch (key) {
        case '.':
          return engine.inputDecimal(prev);
        case '±':
          return engine.toggleSign(prev);
        case '%':
          return engine.inputPercent(prev);
        case '⌫':
          return engine.backspace(prev);
        case 'AC':
          return engine.clear(prev);
        case '=':
          return engine.calculate(prev, stamp);
        case '+':
        case '-':
        case '×':
        case '÷':
          return engine.setOperator(prev, key satisfies CalculatorOperator);
        default:
          return engine.inputDigit(prev, key);
      }
    });
  }, []);

  const clearAll = useCallback(() => setState(engine.clearAll), []);
  const recallHistory = useCallback(
    (item: CalculatorHistoryItem) => setState((prev) => engine.recall(prev, item)),
    []
  );
  const clearHistory = useCallback(() => setState((prev) => ({ ...prev, history: [] })), []);

  const copyResult = useCallback(async () => {
    if (state.hasError) return;
    try {
      await navigator.clipboard.writeText(state.display);
      notify.success({ title: t('Copied!'), message: state.display, autoClose: 2000 });
    } catch {
      // Refused, or not there at all on a page that is not https.
      notify.error({ title: t('Could not copy'), message: state.display });
    }
  }, [state.display, state.hasError]);

  /** The number to hand to a money field, or null when the sum cannot be worked out. */
  const takeResult = (): string | null => {
    const finished = engine.finish(state, newStamp());
    setState(finished);
    return finished.hasError ? null : finished.display;
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        void copyResult();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = keyFor(e.key);
      if (key === null) return;
      e.preventDefault();
      flash(key);
      press(key);
    },
    [copyResult, flash, press]
  );

  return {
    state,
    litKeys,
    press,
    clearAll,
    copyResult,
    takeResult,
    recallHistory,
    clearHistory,
    handleKeyDown,
  };
};
