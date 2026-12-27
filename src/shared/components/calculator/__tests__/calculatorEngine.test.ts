import { describe, expect, it } from 'vitest';
import * as engine from '../calculatorEngine';
import type { CalculatorOperator, CalculatorState } from '../types';

const stamp = { id: 'a', timestamp: 1 };

/** Types keys one by one, as on the keypad. */
const type = (keys: string, from = engine.createState([])): CalculatorState =>
  keys.split(' ').reduce((state, key) => {
    if (/^\d$/.test(key)) return engine.inputDigit(state, key);
    if (key === '.') return engine.inputDecimal(state);
    if (key === '%') return engine.inputPercent(state);
    if (key === '±') return engine.toggleSign(state);
    if (key === '⌫') return engine.backspace(state);
    if (key === 'AC') return engine.clear(state);
    if (key === '=') return engine.calculate(state, stamp);
    return engine.setOperator(state, key as CalculatorOperator);
  }, from);

describe('calculator sums', () => {
  it.each([
    ['1 2 + 5 =', '17'],
    ['5 0 - 1 2 =', '38'],
    ['2 5 × 4 =', '100'],
    ['1 0 ÷ 3 =', '3.3333333333'],
    ['. 1 + . 2 =', '0.3'],
    ['2 + 3 × 4 =', '20'], // works left to right, one step at a time
    ['8 + × 2 =', '16'], // a second operator replaces the first
    ['2 0 0 + 1 0 % =', '220'],
    ['5 0 0 - 2 0 % =', '400'],
    ['5 0 %', '0.5'],
    ['2 0 0 × 1 0 % =', '20'],
    ['9 ± + 4 =', '-5'],
    ['1 2 ⌫', '1'],
    ['5 ± ⌫', '0'],
    ['1 . 5 . 2', '1.52'],
    ['0 0 7', '7'],
    ['1 + 2 = 9', '9'], // a digit after = starts a new number
    ['1 + 2 = + 4 =', '7'], // an operator after = goes on from the result
  ])('%s gives %s', (keys, shown) => {
    expect(type(keys).display).toBe(shown);
  });

  it('shows an error for a division by 0, and the next digit starts again', () => {
    const failed = type('8 ÷ 0 =');
    expect(failed).toMatchObject({ hasError: true, display: 'Cannot divide by 0' });
    expect(type('8 ÷ 0 + 1', undefined)).toMatchObject({ hasError: false, display: '1' });
    expect(type('8 ÷ 0 =', failed).errorVersion).toBe(failed.errorVersion + 1);
    expect(type('4', failed)).toMatchObject({ hasError: false, display: '4', expression: '' });
  });

  it('clears the number first and the whole sum next', () => {
    const typing = type('5 + 3');
    expect(engine.clearsEntryOnly(typing)).toBe(true);
    const entryGone = engine.clear(typing);
    expect(entryGone).toMatchObject({ display: '0', previousValue: 5, currentOperator: '+' });
    expect(engine.clearsEntryOnly(entryGone)).toBe(false);
    expect(engine.clear(entryGone)).toMatchObject({ previousValue: null, currentOperator: null });
  });

  it('stops at 16 digits', () => {
    expect(type(Array(20).fill('1').join(' ')).display).toHaveLength(16);
  });

  it('keeps the 25 newest sums, and none for a failed one', () => {
    let state = engine.createState([]);
    for (let i = 0; i < 30; i++) state = type(`AC AC ${i % 10} + 1 =`, state);
    expect(state.history).toHaveLength(25);
    expect(state.history[0]).toMatchObject({ expression: '9 + 1 =', result: '10' });
    expect(type('8 ÷ 0 =').history).toEqual([]);
  });

  it('finishes a sum that has both numbers, and leaves the rest alone', () => {
    expect(engine.finish(type('1 2 + 5'), stamp).display).toBe('17');
    expect(engine.finish(type('1 2 +'), stamp).display).toBe('12');
    expect(engine.finish(type('1 2'), stamp).display).toBe('12');
    expect(engine.finish(type('1 2 + 5 ='), stamp).history).toHaveLength(1);
  });

  it('starts a new sum with the number of the field, or 0, and keeps the history', () => {
    const before = type('1 + 2 = + 5');
    expect(engine.startWith(before, '1250.5')).toMatchObject({
      display: '1250.5',
      currentOperator: null,
      previousValue: null,
      history: before.history,
    });
    expect(engine.startWith(before, 'abc').display).toBe('0');
    expect(engine.startWith(before, undefined).display).toBe('0');
  });

  it('goes on from a recalled result', () => {
    const { history } = type('6 × 7 =');
    const recalled = engine.recall(engine.createState(history), history[0]);
    expect(type('+ 8 =', recalled).display).toBe('50');
  });
});

describe('formatting', () => {
  it('removes floating point noise and refuses what is not a number', () => {
    expect(engine.formatNumberSafe(0.1 + 0.2)).toBe('0.3');
    expect(engine.formatNumberSafe(-45.8)).toBe('-45.8');
    expect(engine.formatNumberSafe(NaN)).toBe('Error');
    expect(engine.formatNumberSafe(-Infinity)).toBe('Error');
  });

  it.each([
    ['1234567', '1,234,567'],
    ['-1234.5678', '-1,234.5678'],
    ['1234.', '1,234.'],
    ['1e+21', '1e+21'],
  ])('shows %s as %s', (value, shown) => {
    expect(engine.formatDisplayNumber(value)).toBe(shown);
  });
});
