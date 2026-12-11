import { describe, expect, it } from 'vitest';
import {
  formatMinorCurrency,
  getCurrencyFractionDigits,
  majorToMinorUnits,
  minorToMajorUnits,
} from '@/domain/currency';

describe('ISO currency minor-unit utilities', () => {
  it('converts major units to integer minor units for 2-decimal currencies', () => {
    expect(majorToMinorUnits(25000.5, 'NGN')).toBe(2500050);
    expect(majorToMinorUnits(19.99, 'USD')).toBe(1999);
    expect(minorToMajorUnits(2500050, 'NGN')).toBe(25000.5);
  });

  it('handles zero-decimal currencies cleanly', () => {
    expect(getCurrencyFractionDigits('XOF')).toBe(0);
    expect(majorToMinorUnits(5000, 'XOF')).toBe(5000);
    expect(minorToMajorUnits(5000, 'XOF')).toBe(5000);
  });

  it('formats minor currency amounts without hardcoding NGN', () => {
    const usd = formatMinorCurrency(12550, 'USD', 'en-US');
    const gbp = formatMinorCurrency(9900, 'GBP', 'en-GB');
    expect(usd).toContain('125.50');
    expect(gbp).toContain('99.00');
  });

  it('rejects negative or non-integer minor values', () => {
    expect(() => majorToMinorUnits(-10, 'NGN')).toThrow(RangeError);
    expect(() => minorToMajorUnits(10.5, 'NGN')).toThrow(RangeError);
  });
});
