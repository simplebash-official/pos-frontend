import { useCallback, useEffect, useRef, useState } from 'react';

import { t } from '@/shared/i18n/t';
import { notify } from '@/shared/notify';
import * as engine from './calculatorEngine';
import type { CalculatorHistoryItem, CalculatorOperator, CalculatorState } from './types';
import type { UpdateSum } from './useCalculatorSums';

/** How long a key stays lit after its keyboard key: long enough to see the press land. */
const KEY_FLASH_MS = 140;
const COPIED_TICK_MS = 1500;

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

/** The keys of one calculator. Its sum lives in `useCalculatorSums`, so it outlasts the window. */
export const useCalculator = (state: CalculatorState, update: UpdateSum) => {
  const [litKeys, setLitKeys] = useState<readonly string[]>([]);
  const flashTimers = useRef(new Map<string, number>());
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const timers = flashTimers.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.clearTimeout(copiedTimer.current);
    };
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
  const press = useCallback(
    (key: string) => {
      const stamp = newStamp();
      update((prev) => {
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
    },
    [update]
  );

  const clearAll = useCallback(() => update(engine.clearAll), [update]);
  const recallHistory = useCallback(
    (item: CalculatorHistoryItem) => update((prev) => engine.recall(prev, item)),
    [update]
  );
  const clearHistory = useCallback(() => update((prev) => ({ ...prev, history: [] })), [update]);

  const copyResult = useCallback(async () => {
    if (state.hasError) return;
    try {
      await navigator.clipboard.writeText(state.display);
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), COPIED_TICK_MS);
      notify.success({ title: t('Copied!'), message: state.display, autoClose: 2000 });
    } catch {
      // Refused, or not there at all on a page that is not https.
      notify.error({ title: t('Could not copy'), message: state.display });
    }
  }, [state.display, state.hasError]);

  /** The number to hand to a money field, or null when the sum cannot be worked out. */
  const takeResult = (): string | null => {
    const finished = engine.finish(state, newStamp());
    update(() => finished);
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
    litKeys,
    press,
    clearAll,
    copied,
    copyResult,
    takeResult,
    recallHistory,
    clearHistory,
    handleKeyDown,
  };
};
