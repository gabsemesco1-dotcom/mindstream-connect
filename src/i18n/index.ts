import { en, type TranslationKey, type TranslationDictionary } from './en';
import { id } from './id';
import { es } from './es';
import { fr } from './fr';
import { de } from './de';
import type { SupportedLanguage } from './types';

export * from './types';
export type { TranslationKey, TranslationDictionary };

export const TRANSLATIONS: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  id,
  es,
  fr,
  de,
};
