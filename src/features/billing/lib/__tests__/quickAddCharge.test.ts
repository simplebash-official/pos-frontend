import { describe, it, expect } from 'vitest';
import {
  buildChargeLine,
  chargeTotalCents,
  costPaymentOf,
  validateCharge,
  type ChargeDraft,
} from '../quickAddCharge';

const draft = (over: Partial<ChargeDraft> = {}): ChargeDraft => ({
  name: 'Delivery fee',
  unitPrice: 150,
  quantity: 2,
  costPrice: 100,
  paidFrom: 'drawer',
  dueDate: '',
  ...over,
});

describe('validateCharge', () => {
  it('accepts a named charge with a price and a quantity', () => {
    expect(validateCharge(draft())).toEqual({});
  });

  it('takes a price of 0 but not one below it', () => {
    expect(validateCharge(draft({ unitPrice: 0 }))).toEqual({});
    expect(validateCharge(draft({ unitPrice: -1 })).unitPrice).toBeDefined();
  });

  it('asks for what is missing', () => {
    const errors = validateCharge(draft({ name: '   ', unitPrice: '', quantity: '' }));
    expect(errors.name).toBe('Enter what the charge is for');
    expect(errors.unitPrice).toBe('Enter the price, or 0 to give it free');
    expect(errors.quantity).toBe('Enter how many, at least 1');
  });

  it('wants a cost, and how it was paid when it is above 0', () => {
    expect(validateCharge(draft({ costPrice: '' })).costPrice).toBeDefined();
    expect(validateCharge(draft({ paidFrom: null })).paidFrom).toBe('Choose how you paid for it');
    expect(validateCharge(draft({ costPrice: 0, paidFrom: null }))).toEqual({});
  });

  it('refuses a zero or part-unit quantity', () => {
    expect(validateCharge(draft({ quantity: 0 })).quantity).toBeDefined();
    expect(validateCharge(draft({ quantity: 1.5 })).quantity).toBeDefined();
  });
});

describe('buildChargeLine', () => {
  it('trims the name and converts the price to cents', () => {
    expect(buildChargeLine(draft({ name: '  Setup fee ', unitPrice: 99.5 }))).toEqual({
      name: 'Setup fee',
      unitPriceCents: 9950,
      quantity: 2,
      cost: { unitCostCents: 10000, paidFrom: 'drawer' },
    });
  });

  it('refuses a draft that was not validated', () => {
    expect(() => buildChargeLine(draft({ unitPrice: '' }))).toThrow();
  });
});

describe('costPaymentOf', () => {
  it('sends nothing for no cost, the register for the drawer and the date for a bill', () => {
    expect(costPaymentOf({ unitCostCents: 0, paidFrom: null }, 't1')).toBeUndefined();
    expect(costPaymentOf({ unitCostCents: 5, paidFrom: 'drawer' }, 't1')).toEqual({
      paidFrom: 'drawer',
      terminalId: 't1',
    });
    expect(
      costPaymentOf({ unitCostCents: 5, paidFrom: 'unpaid', dueDate: '2026-12-20' }, 't1')
    ).toEqual({ paidFrom: 'unpaid', dueDate: '2026-12-20' });
  });
});

describe('chargeTotalCents', () => {
  it('multiplies price by quantity and waits for both', () => {
    expect(chargeTotalCents(draft())).toBe(30000);
    expect(chargeTotalCents(draft({ unitPrice: '' }))).toBeNull();
    expect(chargeTotalCents(draft({ quantity: '' }))).toBeNull();
  });
});
