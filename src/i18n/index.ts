import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';

import en from './locales/en.json';
import mr from './locales/mr.json';
import hi from './locales/hi.json';

export type SupportedLocale = 'en' | 'mr' | 'hi';

export const SUPPORTED_LOCALES: SupportedLocale[] = ['en', 'mr', 'hi'];

/** Detect device locale and return the best matching supported locale */
function detectLocale(): SupportedLocale {
  const deviceLocales = Localization.getLocales();
  for (const loc of deviceLocales) {
    const lang = loc.languageCode ?? '';
    if (lang === 'mr') return 'mr';
    if (lang === 'hi') return 'hi';
    if (lang === 'en') return 'en';
  }
  return 'en';
}

i18n.use(initReactI18next).init({
  lng: detectLocale(),
  fallbackLng: 'en',
  resources: {
    en: { translation: en },
    mr: { translation: mr },
    hi: { translation: hi },
  },
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export default i18n;
