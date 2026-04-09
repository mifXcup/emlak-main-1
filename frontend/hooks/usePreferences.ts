import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppTheme } from '../app/theme';
import { setDefaultCurrency } from '../utils/propertyHelpers';

export type { AppTheme } from '../app/theme';

const PREFS_KEY = 'user_preferences';

export type Currency = 'TRY' | 'USD' | 'EUR';

export interface Preferences {
  currency: Currency;
  theme: AppTheme;
}

const DEFAULT_PREFS: Preferences = { currency: 'TRY', theme: 'light' };

export async function loadPreferencesOnce(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed: Preferences = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
      setDefaultCurrency(parsed.currency);
    }
  } catch {
    // AsyncStorage hatası kritik değil
  }
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then(raw => {
        if (raw) {
          const parsed: Preferences = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
          setPrefs(parsed);
          setDefaultCurrency(parsed.currency);
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  const updateCurrency = async (currency: Currency) => {
    const updated = { ...prefs, currency };
    setPrefs(updated);
    setDefaultCurrency(currency);
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(updated));
  };

  const updateTheme = async (theme: AppTheme) => {
    const updated = { ...prefs, theme };
    setPrefs(updated);
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(updated));
  };

  return { prefs, loaded, updateCurrency, updateTheme };
}
