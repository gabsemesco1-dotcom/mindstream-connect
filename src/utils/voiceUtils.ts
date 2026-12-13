import type { SupportedLanguage } from '../i18n/types';
import type { TranslationKey } from '../i18n';

export const SPEECH_LOCALE_BY_LANGUAGE: Record<SupportedLanguage, string> = {
  en: 'en-US',
  id: 'id-ID',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
};

export function getSpeechRecognitionLocale(language: SupportedLanguage): string {
  return SPEECH_LOCALE_BY_LANGUAGE[language] || 'en-US';
}

export function joinTranscriptParts(finalText: string, interimText: string): string {
  const cleanFinal = finalText.trim();
  const cleanInterim = interimText.trim();
  if (!cleanFinal) return cleanInterim;
  if (!cleanInterim) return cleanFinal;
  return `${cleanFinal} ${cleanInterim}`;
}

/**
 * Merges pre-existing text from an input field with dictated speech while
 * avoiding duplicated spacing or redundant concatenation.
 */
export function composeDictatedText(baseText: string, recognizedSpeech: string): string {
  const cleanSpeech = recognizedSpeech.trim();
  if (!cleanSpeech) return baseText;
  if (!baseText.trim()) return cleanSpeech;
  if (/\s$/.test(baseText)) {
    return `${baseText}${cleanSpeech}`;
  }
  return `${baseText} ${cleanSpeech}`;
}

export interface SpeechResultItemLike {
  isFinal: boolean;
  transcript: string;
}

/**
 * Accumulates finalized speech segments without duplicate emissions (common on
 * mobile SpeechRecognition engines) and produces the current interim tail.
 */
export function processSpeechResultList(
  previousFinalByIndex: Record<number, string>,
  results: SpeechResultItemLike[],
  resultIndex: number
): {
  nextFinalByIndex: Record<number, string>;
  finalText: string;
  interimText: string;
  combinedTranscript: string;
} {
  const nextFinalByIndex: Record<number, string> = { ...previousFinalByIndex };
  const interimParts: string[] = [];

  const startIdx = Math.max(0, resultIndex);
  for (let i = startIdx; i < results.length; i++) {
    const item = results[i];
    if (!item) continue;
    const cleaned = (item.transcript || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;

    if (item.isFinal) {
      // Find the latest prior finalized segment to guard against repeated consecutive final chunks
      let lastPriorText = '';
      const sortedPriorKeys = Object.keys(nextFinalByIndex)
        .map(Number)
        .filter((k) => k < i)
        .sort((a, b) => a - b);
      if (sortedPriorKeys.length > 0) {
        lastPriorText = nextFinalByIndex[sortedPriorKeys[sortedPriorKeys.length - 1]] || '';
      }

      if (lastPriorText && lastPriorText.toLowerCase() === cleaned.toLowerCase()) {
        continue;
      }
      nextFinalByIndex[i] = cleaned;
    } else {
      interimParts.push(cleaned);
    }
  }

  const orderedFinalSegments = Object.keys(nextFinalByIndex)
    .map(Number)
    .sort((a, b) => a - b)
    .map((idx) => nextFinalByIndex[idx])
    .filter(Boolean);

  const finalText = orderedFinalSegments.join(' ').trim();
  const interimText = interimParts.join(' ').trim();
  const combinedTranscript = joinTranscriptParts(finalText, interimText);

  return {
    nextFinalByIndex,
    finalText,
    interimText,
    combinedTranscript,
  };
}

export function mapSpeechErrorToKey(errorCode?: string): TranslationKey {
  switch ((errorCode || '').toLowerCase()) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'voice.err.permissionDenied';
    case 'audio-capture':
      return 'voice.err.noMicrophone';
    case 'no-speech':
      return 'voice.err.noSpeech';
    case 'network':
      return 'voice.err.network';
    case 'language-not-supported':
      return 'voice.err.languageUnsupported';
    default:
      return 'voice.err.generic';
  }
}
