import { describe, expect, it } from 'vitest';
import { formatPhone, phoneSearchDigits, plainPhone } from '@/shared/lib/phone';

const digitsAndPlus = (text: string) => text.replace(/[^0-9+]/g, '');

/** What people type, and how every screen and paper shows it. The backend tests hold the same. */
const SHOWN = [
  ['0766665142', '076 666 5142'],
  ['766665142', '76 666 5142'],
  ['+94766665142', '+94 76 666 5142'],
  ['+940766665142', '+94 076 666 5142'],
  ['94766665142', '94 76 666 5142'],
  ['940766665142', '94 076 666 5142'],
  ['0094766665142', '0094 76 666 5142'],
  ['00940766665142', '0094 076 666 5142'],
  ['076-666-5142', '076 666 5142'],
  ['076.666.5142', '076 666 5142'],
  ['(076) 6665142', '076 666 5142'],
  ['0 76 66 65 142', '076 666 5142'],
  ['+94 (0)76 666 5142', '+94 076 666 5142'],
  ['0112345678', '011 234 5678'],
  ['+94112345678', '+94 11 234 5678'],
  ['2345678', '234 5678'],
  ['0763500804 / 0773150804', '076 350 0804 / 077 315 0804'],
  ['+14155552671', '+1 415 555 2671'],
  ['0014155552671', '001 415 555 2671'],
];

describe('formatPhone', () => {
  it.each(SHOWN)('shows %s as %s', (typed, shown) => {
    expect(formatPhone(typed)).toBe(shown);
    expect(formatPhone(shown)).toBe(shown);
    expect(digitsAndPlus(shown)).toBe(digitsAndPlus(typed));
  });

  it.each(['119', '1990', '07666651', 'ask for Nimal', ''])('leaves %j as typed', (typed) => {
    expect(formatPhone(typed)).toBe(typed);
  });
});

describe('plainPhone', () => {
  it('takes out everything but the digits and the plus', () => {
    expect(plainPhone('076 666 5142')).toBe('0766665142');
    expect(plainPhone('+94 (0)76-666.5142')).toBe('+940766665142');
  });
});

describe('phoneSearchDigits', () => {
  it('compares a whole number without its 0 or country code', () => {
    expect(phoneSearchDigits('+94 76 666 5142')).toBe('766665142');
    expect(phoneSearchDigits('5142')).toBe('5142');
    expect(phoneSearchDigits('REP-000014')).toBeUndefined();
  });
});
