import { describe, expect, it } from 'vitest';
import { dayPhase } from '../dayPhase';

describe('dayPhase', () => {
  it('splits the day at noon and 5 pm', () => {
    expect(dayPhase(0)).toBe('morning');
    expect(dayPhase(11)).toBe('morning');
    expect(dayPhase(12)).toBe('afternoon');
    expect(dayPhase(16)).toBe('afternoon');
    expect(dayPhase(17)).toBe('evening');
    expect(dayPhase(23)).toBe('evening');
  });
});
