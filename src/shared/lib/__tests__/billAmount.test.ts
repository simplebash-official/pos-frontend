import { describe, expect, it } from 'vitest';
import { formatBillAmount, freePriceHint } from '../billAmount';

describe('formatBillAmount', () => {
  it('says Free for 0 and the money for anything else', () => {
    expect(formatBillAmount(0)).toBe('Free');
    expect(formatBillAmount(150)).toBe('Rs. 1.50');
    expect(formatBillAmount(-150)).toBe('Rs. -1.50');
  });
});

describe('freePriceHint', () => {
  it('shows only for a typed 0, not for an empty box', () => {
    expect(freePriceHint(0)).toBe('This will be free');
    expect(freePriceHint('')).toBeUndefined();
    expect(freePriceHint(null)).toBeUndefined();
    expect(freePriceHint(10)).toBeUndefined();
  });
});
