// The calculator's sums: every key is a pure function from one state to the next.
import type { CalculatorHistoryItem, CalculatorOperator, CalculatorState } from './types';

const MAX_HISTORY_ITEMS = 25;
const MAX_DIGITS = 16;

/** What identifies a finished sum in the history; made by the caller, so the sums stay pure. */
export type HistoryStamp = Pick<CalculatorHistoryItem, 'id' | 'timestamp'>;

/**
 * Strips floating point arithmetic inaccuracies (e.g. 0.1 + 0.2 = 0.30000000000000004 -> 0.3).
 * Limits output to max 10 decimal digits without unnecessary trailing zeros.
 */
export const formatNumberSafe = (num: number): string => {
  if (!Number.isFinite(num)) return 'Error';
  const rounded = Number(num.toPrecision(12));
  return Number(rounded.toFixed(10)).toString();
};

const CLEARED = {
  display: '0',
  expression: '',
  previousValue: null,
  currentOperator: null,
  waitingForNewOperand: false,
  hasError: false,
} as const;

const isNumeric = (value: string | undefined): value is string =>
  value !== undefined && value !== '' && !Number.isNaN(Number(value));

export const createState = (
  initialValue: string | undefined,
  history: CalculatorHistoryItem[]
): CalculatorState => ({
  ...CLEARED,
  display: isNumeric(initialValue) ? initialValue : '0',
  history,
  errorVersion: 0,
});

/** The number a money field hands over when the calculator is opened again. */
export const startWith = (state: CalculatorState, value: string | undefined): CalculatorState =>
  isNumeric(value) ? { ...state, ...CLEARED, display: value } : state;

const operate = (a: number, b: number, operator: CalculatorOperator): number => {
  switch (operator) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      return a / b;
  }
};

const fail = (state: CalculatorState, message: string, expression: string): CalculatorState => ({
  ...state,
  ...CLEARED,
  display: message,
  expression,
  hasError: true,
  errorVersion: state.errorVersion + 1,
});

export const inputDigit = (state: CalculatorState, digit: string): CalculatorState => {
  if (state.hasError) return { ...state, ...CLEARED, display: digit };
  if (state.waitingForNewOperand) {
    return { ...state, display: digit, waitingForNewOperand: false };
  }
  if (state.display === '0') return { ...state, display: digit };
  if (state.display.replace('-', '').length >= MAX_DIGITS) return state;
  return { ...state, display: state.display + digit };
};

export const inputDecimal = (state: CalculatorState): CalculatorState => {
  if (state.hasError) return { ...state, ...CLEARED, display: '0.' };
  if (state.waitingForNewOperand) return { ...state, display: '0.', waitingForNewOperand: false };
  return state.display.includes('.') ? state : { ...state, display: `${state.display}.` };
};

export const toggleSign = (state: CalculatorState): CalculatorState => {
  if (state.hasError || state.display === '0') return state;
  const { display } = state;
  return { ...state, display: display.startsWith('-') ? display.slice(1) : `-${display}` };
};

/** After + or − a percentage is of the first number (200 + 10% adds 20); otherwise 50% is 0.5. */
export const inputPercent = (state: CalculatorState): CalculatorState => {
  if (state.hasError) return state;
  const share = parseFloat(state.display) / 100;
  const ofFirst =
    state.previousValue !== null &&
    (state.currentOperator === '+' || state.currentOperator === '-');
  return {
    ...state,
    display: formatNumberSafe(ofFirst ? state.previousValue! * share : share),
    waitingForNewOperand: false,
  };
};

export const clearAll = (state: CalculatorState): CalculatorState => ({ ...state, ...CLEARED });

/** Whether the clear key only empties the number being typed (C) or the whole sum (AC). */
export const clearsEntryOnly = (state: CalculatorState): boolean =>
  state.display !== '0' && !state.hasError && !state.waitingForNewOperand;

export const clear = (state: CalculatorState): CalculatorState =>
  clearsEntryOnly(state) ? { ...state, display: '0' } : clearAll(state);

export const backspace = (state: CalculatorState): CalculatorState => {
  if (state.hasError || state.waitingForNewOperand) {
    return { ...state, display: '0', hasError: false, waitingForNewOperand: false };
  }
  const left = state.display.slice(0, -1);
  return { ...state, display: left === '' || left === '-' ? '0' : left };
};

export const setOperator = (
  state: CalculatorState,
  operator: CalculatorOperator
): CalculatorState => {
  if (state.hasError) return state;
  const { previousValue, currentOperator } = state;

  if (previousValue === null || currentOperator === null) {
    return {
      ...state,
      previousValue: parseFloat(state.display),
      currentOperator: operator,
      expression: `${state.display} ${operator}`,
      waitingForNewOperand: true,
    };
  }

  // A second operator in a row replaces the first.
  if (state.waitingForNewOperand) {
    return {
      ...state,
      currentOperator: operator,
      expression: `${formatNumberSafe(previousValue)} ${operator}`,
    };
  }

  const current = parseFloat(state.display);
  if (currentOperator === '÷' && current === 0) return fail(state, 'Cannot divide by 0', '');

  const result = operate(previousValue, current, currentOperator);
  const display = formatNumberSafe(result);
  if (display === 'Error') return fail(state, display, '');
  return {
    ...state,
    display,
    previousValue: result,
    currentOperator: operator,
    expression: `${display} ${operator}`,
    waitingForNewOperand: true,
  };
};

export const calculate = (state: CalculatorState, stamp: HistoryStamp): CalculatorState => {
  const { previousValue, currentOperator } = state;
  if (state.hasError || currentOperator === null || previousValue === null) return state;

  const current = parseFloat(state.display);
  const expression = `${formatNumberSafe(previousValue)} ${currentOperator} ${state.display} =`;
  if (currentOperator === '÷' && current === 0) {
    return fail(state, 'Cannot divide by 0', expression);
  }

  const result = formatNumberSafe(operate(previousValue, current, currentOperator));
  if (result === 'Error') return fail(state, result, expression);
  return {
    ...state,
    ...CLEARED,
    display: result,
    expression,
    waitingForNewOperand: true,
    history: [{ ...stamp, expression, result }, ...state.history].slice(0, MAX_HISTORY_ITEMS),
  };
};

/** Finishes a sum that has both its numbers (12 + 5), so its answer is used and not the 5. */
export const finish = (state: CalculatorState, stamp: HistoryStamp): CalculatorState =>
  state.waitingForNewOperand ? state : calculate(state, stamp);

export const recall = (state: CalculatorState, item: CalculatorHistoryItem): CalculatorState => ({
  ...state,
  ...CLEARED,
  display: item.result,
  expression: `Ans (${item.expression})`,
  waitingForNewOperand: true,
});

/** Groups the digits with commas and leaves what is still being typed ("1234.") alone. */
export const formatDisplayNumber = (value: string): string => {
  if (Number.isNaN(Number(value))) return value;
  const [whole, ...decimals] = value.split('.');
  return [whole.replace(/\B(?=(\d{3})+(?!\d))/g, ','), ...decimals].join('.');
};
