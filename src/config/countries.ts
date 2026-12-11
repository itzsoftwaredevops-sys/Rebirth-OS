import type { CountryConfiguration } from '@/domain/types';

export const COUNTRY_CONFIGURATIONS: readonly CountryConfiguration[] = [
  {
    countryCode: 'NG',
    name: 'Nigeria',
    currencyCode: 'NGN',
    locale: 'en-NG',
    timeZone: 'Africa/Lagos',
    measurementSystem: 'METRIC',
    regulatoryProfile: 'NESREA-EEE-2022',
  },
  {
    countryCode: 'GH',
    name: 'Ghana',
    currencyCode: 'GHS',
    locale: 'en-GH',
    timeZone: 'Africa/Accra',
    measurementSystem: 'METRIC',
    regulatoryProfile: 'GH-ACT-917',
  },
  {
    countryCode: 'KE',
    name: 'Kenya',
    currencyCode: 'KES',
    locale: 'en-KE',
    timeZone: 'Africa/Nairobi',
    measurementSystem: 'METRIC',
    regulatoryProfile: 'KE-NEMA-EPR',
  },
  {
    countryCode: 'GB',
    name: 'United Kingdom',
    currencyCode: 'GBP',
    locale: 'en-GB',
    timeZone: 'Europe/London',
    measurementSystem: 'METRIC',
    regulatoryProfile: 'UK-WEEE',
  },
  {
    countryCode: 'US',
    name: 'United States',
    currencyCode: 'USD',
    locale: 'en-US',
    timeZone: 'America/New_York',
    measurementSystem: 'IMPERIAL',
    regulatoryProfile: 'US-STATE-EPR',
  },
];

export function getCountryConfig(countryCode: string): CountryConfiguration {
  const normalized = countryCode.toUpperCase();
  return (
    COUNTRY_CONFIGURATIONS.find((c) => c.countryCode === normalized) ?? COUNTRY_CONFIGURATIONS[0]
  );
}
