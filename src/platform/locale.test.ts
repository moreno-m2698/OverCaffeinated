// Tests the device locale reader (003b rule B2 and B3). expo-localization is mocked, so the tests
// run in every Jest project.
import { getLocales } from 'expo-localization';

import { deviceLocale } from '@/platform/locale';

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => []),
}));

const getLocalesMock = getLocales as jest.MockedFunction<typeof getLocales>;

type LocaleFields = {
  measurementSystem: 'metric' | 'us' | 'uk' | null;
  regionCode: string | null;
  decimalSeparator: string | null;
};

/** A locale with the fields the app reads. The other fields are placeholders. */
function locale(fields: LocaleFields): ReturnType<typeof getLocales>[number] {
  return {
    languageTag: 'en-US',
    languageCode: 'en',
    textDirection: 'ltr',
    currencyCode: null,
    currencySymbol: null,
    digitGroupingSeparator: null,
    temperatureUnit: null,
    ...fields,
  } as unknown as ReturnType<typeof getLocales>[number];
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('deviceLocale', () => {
  it('reads the measurement system and region from the first locale', () => {
    getLocalesMock.mockReturnValue([
      locale({ measurementSystem: 'us', regionCode: 'US', decimalSeparator: '.' }),
    ]);

    expect(deviceLocale()).toEqual({
      measurementSystem: 'us',
      regionCode: 'US',
      decimalSeparator: '.',
    });
  });

  it('uses a decimal comma when the locale reports one', () => {
    getLocalesMock.mockReturnValue([
      locale({ measurementSystem: 'metric', regionCode: 'FR', decimalSeparator: ',' }),
    ]);

    expect(deviceLocale().decimalSeparator).toBe(',');
  });

  it('keeps null for the measurement system and region when the device reports none', () => {
    getLocalesMock.mockReturnValue([
      locale({ measurementSystem: null, regionCode: null, decimalSeparator: '.' }),
    ]);

    expect(deviceLocale()).toMatchObject({ measurementSystem: null, regionCode: null });
  });

  it('falls back to Intl when the reported separator is neither "." nor ","', () => {
    getLocalesMock.mockReturnValue([
      locale({ measurementSystem: null, regionCode: 'DE', decimalSeparator: null }),
    ]);
    jest.spyOn(Intl, 'NumberFormat').mockImplementation(
      () =>
        ({
          formatToParts: () => [
            { type: 'integer', value: '1' },
            { type: 'decimal', value: ',' },
            { type: 'fraction', value: '1' },
          ],
        }) as unknown as Intl.NumberFormat,
    );

    expect(deviceLocale().decimalSeparator).toBe(',');
  });

  it('gives "." when neither the locale nor Intl gives a usable separator', () => {
    getLocalesMock.mockReturnValue([
      locale({ measurementSystem: null, regionCode: null, decimalSeparator: 'x' }),
    ]);
    jest.spyOn(Intl, 'NumberFormat').mockImplementation(
      () =>
        ({
          formatToParts: () => [{ type: 'integer', value: '1' }],
        }) as unknown as Intl.NumberFormat,
    );

    expect(deviceLocale().decimalSeparator).toBe('.');
  });

  it('returns null values and "." when the locale list is empty', () => {
    getLocalesMock.mockReturnValue([] as unknown as ReturnType<typeof getLocales>);
    jest.spyOn(Intl, 'NumberFormat').mockImplementation(
      () =>
        ({
          formatToParts: () => [{ type: 'decimal', value: '.' }],
        }) as unknown as Intl.NumberFormat,
    );

    expect(deviceLocale()).toEqual({
      measurementSystem: null,
      regionCode: null,
      decimalSeparator: '.',
    });
  });
});
