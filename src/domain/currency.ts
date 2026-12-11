const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'XOF', 'XAF', 'RWF', 'UGX']);

export function getCurrencyFractionDigits(currencyCode: string): number {
  return ZERO_DECIMAL_CURRENCIES.has(currencyCode.toUpperCase()) ? 0 : 2;
}

export function majorToMinorUnits(majorAmount: number, currencyCode: string): number {
  if (!Number.isFinite(majorAmount) || majorAmount < 0) {
    throw new RangeError('Monetary amount must be a non-negative finite number.');
  }
  const digits = getCurrencyFractionDigits(currencyCode);
  return Math.round(majorAmount * Math.pow(10, digits));
}

export function minorToMajorUnits(minorAmount: number, currencyCode: string): number {
  if (!Number.isInteger(minorAmount)) {
    throw new RangeError('Minor unit amount must be an integer.');
  }
  const digits = getCurrencyFractionDigits(currencyCode);
  return minorAmount / Math.pow(10, digits);
}

export function formatMinorCurrency(
  minorAmount: number,
  currencyCode: string,
  locale = 'en-NG',
): string {
  const normalizedCode = currencyCode.toUpperCase();
  const digits = getCurrencyFractionDigits(normalizedCode);
  const major = minorToMajorUnits(minorAmount, normalizedCode);

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: normalizedCode,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(major);
}
