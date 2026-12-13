export type SupportedLanguage = 'en' | 'id' | 'es' | 'fr' | 'de';

export interface LanguageOption {
  code: SupportedLanguage;
  nativeName: string;
  intlLocale: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', intlLocale: 'en-US' },
  { code: 'id', nativeName: 'Bahasa Indonesia', intlLocale: 'id-ID' },
  { code: 'es', nativeName: 'Español', intlLocale: 'es-ES' },
  { code: 'fr', nativeName: 'Français', intlLocale: 'fr-FR' },
  { code: 'de', nativeName: 'Deutsch', intlLocale: 'de-DE' },
];

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return value === 'en' || value === 'id' || value === 'es' || value === 'fr' || value === 'de';
}

export function getLanguageOption(code: SupportedLanguage): LanguageOption {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[0];
}
