import { useState, useRef, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { SupportedLanguage } from '../i18n/types';
import {
  composeDictatedText,
  getSpeechRecognitionLocale,
  mapSpeechErrorToKey,
  processSpeechResultList,
  type SpeechResultItemLike,
} from '../utils/voiceUtils';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionResultList {
  length: number;
  [index: number]: BrowserSpeechRecognitionResult;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: BrowserSpeechRecognitionResultList;
}

interface BrowserSpeechRecognitionErrorEvent {
  error?: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

// Module-level coordination so only one microphone dictation session can run at a time
let activeCancelGlobal: (() => void) | null = null;

export interface UseVoiceToTextOptions {
  value: string;
  onChangeValue: (nextValue: string) => void;
}

export type VoiceRecognitionStatus = 'idle' | 'starting' | 'listening';

export function useVoiceToText({ value, onChangeValue }: UseVoiceToTextOptions) {
  const { language, t } = useLanguage();
  const isSupported = getSpeechRecognitionCtor() !== null;

  const [status, setStatus] = useState<VoiceRecognitionStatus>('idle');
  const [speechLang, setSpeechLangState] = useState<SupportedLanguage>(language);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [interimText, setInterimText] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const valueRef = useRef<string>(value);
  const onChangeValueRef = useRef(onChangeValue);
  const speechLangRef = useRef<SupportedLanguage>(speechLang);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeValueRef.current = onChangeValue;
  }, [onChangeValue]);

  useEffect(() => {
    speechLangRef.current = speechLang;
  }, [speechLang]);

  // Keep dictation initial language synced whenever the user switches the app language
  useEffect(() => {
    setSpeechLangState(language);
  }, [language]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const sessionIdRef = useRef<number>(0);
  const baseTextRef = useRef<string>('');
  const finalByIndexRef = useRef<Record<number, string>>({});
  const committedTranscriptRef = useRef<string>('');
  const cancelledRef = useRef<boolean>(false);

  const cleanupInstance = useCallback((instance: BrowserSpeechRecognition | null) => {
    if (!instance) return;
    instance.onstart = null;
    instance.onresult = null;
    instance.onerror = null;
    instance.onend = null;
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const cancel = useCallback(() => {
    sessionIdRef.current += 1;
    cancelledRef.current = true;
    const instance = recognitionRef.current;
    recognitionRef.current = null;
    if (instance) {
      cleanupInstance(instance);
      try {
        instance.abort();
      } catch {
        // Ignore abort errors on already-ended instances
      }
    }
    if (activeCancelGlobal === cancelRef.current) {
      activeCancelGlobal = null;
    }
    onChangeValueRef.current(baseTextRef.current);
    finalByIndexRef.current = {};
    committedTranscriptRef.current = '';
    setLiveTranscript('');
    setInterimText('');
    setStatus('idle');
  }, [cleanupInstance]);

  const cancelRef = useRef(cancel);
  useEffect(() => {
    cancelRef.current = cancel;
  }, [cancel]);

  const clearSession = useCallback(() => {
    sessionIdRef.current += 1;
    cancelledRef.current = false;
    const instance = recognitionRef.current;
    recognitionRef.current = null;
    if (instance) {
      cleanupInstance(instance);
      try {
        instance.abort();
      } catch {
        // Ignore abort errors
      }
    }
    if (activeCancelGlobal === cancelRef.current) {
      activeCancelGlobal = null;
    }
    finalByIndexRef.current = {};
    committedTranscriptRef.current = '';
    setLiveTranscript('');
    setInterimText('');
    setErrorMessage(null);
    setStatus('idle');
  }, [cleanupInstance]);

  const stop = useCallback(() => {
    if (status === 'idle' && !recognitionRef.current) return;
    const instance = recognitionRef.current;
    if (!instance) {
      setStatus('idle');
      setInterimText('');
      return;
    }

    cancelledRef.current = false;
    try {
      instance.stop();
    } catch {
      sessionIdRef.current += 1;
      cleanupInstance(instance);
      recognitionRef.current = null;
      if (activeCancelGlobal === cancelRef.current) {
        activeCancelGlobal = null;
      }
      setStatus('idle');
      setInterimText('');
    }
  }, [cleanupInstance, status]);

  const start = useCallback(
    (overrideLang?: SupportedLanguage) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setErrorMessage(t('voice.err.unsupported'));
        return;
      }

      // Stop any other active microphone dictation across the app before starting
      if (activeCancelGlobal && activeCancelGlobal !== cancelRef.current) {
        activeCancelGlobal();
      }

      // If this instance was already running, ignore duplicate start calls
      if (recognitionRef.current) {
        return;
      }

      const targetLang = overrideLang || speechLangRef.current;
      sessionIdRef.current += 1;
      const mySessionId = sessionIdRef.current;

      cancelledRef.current = false;
      baseTextRef.current = valueRef.current;
      finalByIndexRef.current = {};
      committedTranscriptRef.current = '';
      setLiveTranscript('');
      setInterimText('');
      setErrorMessage(null);
      setStatus('starting');

      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = getSpeechRecognitionLocale(targetLang);
      recognitionRef.current = recognition;
      activeCancelGlobal = () => cancelRef.current();

      recognition.onstart = () => {
        if (sessionIdRef.current !== mySessionId) return;
        setStatus('listening');
      };

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
        if (sessionIdRef.current !== mySessionId || cancelledRef.current) return;

        const items: SpeechResultItemLike[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const r = event.results[i];
          items.push({
            isFinal: Boolean(r?.isFinal),
            transcript: r?.[0]?.transcript || '',
          });
        }

        const processed = processSpeechResultList(
          finalByIndexRef.current,
          items,
          event.resultIndex || 0
        );

        finalByIndexRef.current = processed.nextFinalByIndex;
        committedTranscriptRef.current = processed.combinedTranscript;
        setLiveTranscript(processed.combinedTranscript);
        setInterimText(processed.interimText);

        onChangeValueRef.current(
          composeDictatedText(baseTextRef.current, processed.combinedTranscript)
        );
      };

      recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        if (sessionIdRef.current !== mySessionId) return;
        const code = (event?.error || '').toLowerCase();
        if (code === 'aborted' && cancelledRef.current) {
          return;
        }
        setErrorMessage(t(mapSpeechErrorToKey(code)));

        // If permission/device error happens, terminate cleanly
        if (
          code === 'not-allowed' ||
          code === 'service-not-allowed' ||
          code === 'audio-capture' ||
          code === 'language-not-supported'
        ) {
          sessionIdRef.current += 1;
          cleanupInstance(recognition);
          recognitionRef.current = null;
          if (activeCancelGlobal === cancelRef.current) {
            activeCancelGlobal = null;
          }
          setInterimText('');
          setStatus('idle');
        }
      };

      recognition.onend = () => {
        if (sessionIdRef.current !== mySessionId) return;
        cleanupInstance(recognition);
        recognitionRef.current = null;
        if (activeCancelGlobal === cancelRef.current) {
          activeCancelGlobal = null;
        }

        if (cancelledRef.current) {
          onChangeValueRef.current(baseTextRef.current);
        } else if (committedTranscriptRef.current) {
          onChangeValueRef.current(
            composeDictatedText(baseTextRef.current, committedTranscriptRef.current)
          );
        }

        setInterimText('');
        setStatus('idle');
      };

      try {
        recognition.start();
      } catch {
        sessionIdRef.current += 1;
        cleanupInstance(recognition);
        recognitionRef.current = null;
        if (activeCancelGlobal === cancelRef.current) {
          activeCancelGlobal = null;
        }
        setStatus('idle');
        setErrorMessage(t('voice.err.generic'));
      }
    },
    [cleanupInstance, t]
  );

  const setSpeechLang = useCallback(
    (nextLang: SupportedLanguage) => {
      setSpeechLangState(nextLang);
      speechLangRef.current = nextLang;
      // If currently listening, restart seamlessly in the newly chosen language
      if (recognitionRef.current) {
        const currentInstance = recognitionRef.current;
        sessionIdRef.current += 1;
        cleanupInstance(currentInstance);
        recognitionRef.current = null;
        if (activeCancelGlobal === cancelRef.current) {
          activeCancelGlobal = null;
        }
        try {
          currentInstance.stop();
        } catch {
          // Ignore stop errors
        }
        setStatus('idle');
        start(nextLang);
      }
    },
    [cleanupInstance, start]
  );

  const toggle = useCallback(() => {
    if (status === 'idle') {
      start();
    } else {
      stop();
    }
  }, [start, status, stop]);

  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      const instance = recognitionRef.current;
      recognitionRef.current = null;
      if (instance) {
        cleanupInstance(instance);
        try {
          instance.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (activeCancelGlobal === cancelRef.current) {
        activeCancelGlobal = null;
      }
    };
  }, [cleanupInstance]);

  return {
    isSupported,
    status,
    isListening: status !== 'idle',
    speechLang,
    setSpeechLang,
    liveTranscript,
    interimText,
    errorMessage,
    clearError,
    start,
    stop,
    cancel,
    clearSession,
    toggle,
  };
}
