import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  prepareTextForSpeech,
  splitTextIntoSpeechChunks,
} from '../utils/ttsChunker';
import { useLanguage } from '../context/LanguageContext';
import { parseApiJsonResponse } from '../utils/apiResponse';

export type GeminiTtsVoice = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export const GEMINI_TTS_VOICES: {
  id: GeminiTtsVoice;
  label: string;
  tone: string;
}[] = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & Clear' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright & Crisp' },
  { id: 'Puck', label: 'Puck', tone: 'Conversational' },
  { id: 'Charon', label: 'Charon', tone: 'Deep & Steady' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Focused & Authoritative' },
];

export const SPEECH_SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export type ReadAloudStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
export type ReadAloudEngine = 'gemini' | 'browser';

export interface StartReadingOptions {
  sourceId: string;
  sourceLabel: string;
  text: string;
  stripMarkdown?: boolean;
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

export function useReadAloud(onNotify?: (msg: string, type: 'success' | 'info') => void) {
  const { t, language } = useLanguage();
  const [status, setStatus] = useState<ReadAloudStatus>('idle');
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [engine, setEngine] = useState<ReadAloudEngine>('gemini');
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedGeminiVoice, setSelectedGeminiVoiceState] = useState<GeminiTtsVoice>(() => {
    const saved = localStorage.getItem('mindstream_tts_voice');
    if (
      saved &&
      GEMINI_TTS_VOICES.some((v) => v.id === saved)
    ) {
      return saved as GeminiTtsVoice;
    }
    return 'Kore';
  });

  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedBrowserVoiceUri, setSelectedBrowserVoiceUri] = useState<string>('');

  const [speed, setSpeedState] = useState<number>(() => {
    const saved = Number(localStorage.getItem('mindstream_tts_speed'));
    if (Number.isFinite(saved) && saved >= 0.5 && saved <= 2.5) {
      return saved;
    }
    return 1;
  });

  const [chunks, setChunks] = useState<string[]>([]);
  const [currentChunkIndex, setCurrentChunkIndex] = useState<number>(0);
  const [chunkProgress, setChunkProgress] = useState<number>(0);

  // Refs for race-free single-session audio control
  const sessionIdRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const prefetchCacheRef = useRef<Map<number, Promise<string>>>(new Map());
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const chunksRef = useRef<string[]>([]);
  const chunkIndexRef = useRef<number>(0);
  const speedRef = useRef<number>(speed);
  const geminiVoiceRef = useRef<GeminiTtsVoice>(selectedGeminiVoice);
  const browserVoiceUriRef = useRef<string>(selectedBrowserVoiceUri);
  const engineRef = useRef<ReadAloudEngine>('gemini');
  const statusRef = useRef<ReadAloudStatus>('idle');
  const speechTickerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    geminiVoiceRef.current = selectedGeminiVoice;
  }, [selectedGeminiVoice]);

  useEffect(() => {
    browserVoiceUriRef.current = selectedBrowserVoiceUri;
  }, [selectedBrowserVoiceUri]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Load browser SpeechSynthesis voices for automatic fallback support
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        setBrowserVoices(available);
        setSelectedBrowserVoiceUri((prev) => {
          if (prev && available.some((v) => v.voiceURI === prev)) return prev;
          const langPrefix = language.toLowerCase();
          const preferred =
            available.find((v) => v.lang.toLowerCase().startsWith(langPrefix) && v.localService) ||
            available.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
            available.find((v) => v.lang.toLowerCase().startsWith('en') && v.localService) ||
            available.find((v) => v.lang.toLowerCase().startsWith('en')) ||
            available[0];
          return preferred?.voiceURI || '';
        });
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [language]);

  const clearAudioResources = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    if (speechTickerRef.current) {
      clearInterval(speechTickerRef.current);
      speechTickerRef.current = null;
    }

    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.ontimeupdate = null;
        audioRef.current.src = '';
        audioRef.current.load();
      } catch {
        // Ignore cleanup errors
      }
      audioRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cleanup errors
      }
    }

    prefetchCacheRef.current.clear();
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
  }, []);

  const stop = useCallback(() => {
    sessionIdRef.current += 1;
    clearAudioResources();
    chunksRef.current = [];
    chunkIndexRef.current = 0;
    engineRef.current = 'gemini';
    setChunks([]);
    setCurrentChunkIndex(0);
    setChunkProgress(0);
    setSourceId(null);
    setSourceLabel('');
    setFallbackReason(null);
    setErrorMessage(null);
    setEngine('gemini');
    setStatus('idle');
  }, [clearAudioResources]);

  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      clearAudioResources();
    };
  }, [clearAudioResources]);

  const fetchGeminiChunkAudioUrl = useCallback(
    async (
      chunkIdx: number,
      sessionId: number,
      voiceName: GeminiTtsVoice
    ): Promise<string> => {
      const existing = prefetchCacheRef.current.get(chunkIdx);
      if (existing) return existing;

      const text = chunksRef.current[chunkIdx];
      if (!text) {
        throw new Error('Missing speech chunk text.');
      }

      if (!abortControllerRef.current) {
        abortControllerRef.current = new AbortController();
      }
      const signal = abortControllerRef.current.signal;

      const promise = (async () => {
        const res = await fetch('/api/gemini/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voiceName }),
          signal,
        });

        let data: { audioBase64?: string; mimeType?: string } = {};
        try {
          data = await parseApiJsonResponse<{ audioBase64?: string; mimeType?: string }>(
            res,
            'Gemini Text-to-Speech is temporarily unavailable.'
          );
        } catch (parseErr: any) {
          const err = new Error(
            parseErr?.message || 'Gemini Text-to-Speech is temporarily unavailable.'
          ) as Error & { fallbackRecommended?: boolean };
          err.fallbackRecommended = true;
          throw err;
        }

        if (!data?.audioBase64) {
          const err = new Error(
            'Gemini Text-to-Speech is temporarily unavailable.'
          ) as Error & { fallbackRecommended?: boolean };
          err.fallbackRecommended = true;
          throw err;
        }

        if (sessionId !== sessionIdRef.current) {
          throw new DOMException('Session superseded', 'AbortError');
        }

        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        objectUrlsRef.current.add(url);
        return url;
      })();

      prefetchCacheRef.current.set(chunkIdx, promise);
      promise.catch(() => {
        if (prefetchCacheRef.current.get(chunkIdx) === promise) {
          prefetchCacheRef.current.delete(chunkIdx);
        }
      });

      return promise;
    },
    []
  );

  const playChunkWithBrowserFallback = useCallback(
    (chunkIdx: number, sessionId: number, reason?: string) => {
      if (sessionId !== sessionIdRef.current) return;

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setStatus('error');
        setErrorMessage(t('tts.err.unsupported'));
        return;
      }

      const list = chunksRef.current;
      if (chunkIdx >= list.length) {
        stop();
        return;
      }

      engineRef.current = 'browser';
      setEngine('browser');
      if (reason) {
        setFallbackReason(reason);
      }

      chunkIndexRef.current = chunkIdx;
      setCurrentChunkIndex(chunkIdx);
      setChunkProgress(0);
      setStatus('playing');

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }

      const text = list[chunkIdx];
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = speedRef.current;

      const available = window.speechSynthesis.getVoices();
      const langPrefix = language.toLowerCase();
      const chosen =
        available.find((v) => v.voiceURI === browserVoiceUriRef.current) ||
        available.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
        available.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (chosen) {
        utterance.voice = chosen;
      }

      const words = text.split(/\s+/).filter(Boolean).length || 1;
      const estimatedDurationMs = Math.max(
        1200,
        (words / (2.5 * speedRef.current)) * 1000
      );
      const startedAt = Date.now();

      if (speechTickerRef.current) clearInterval(speechTickerRef.current);
      speechTickerRef.current = setInterval(() => {
        if (sessionId !== sessionIdRef.current || statusRef.current !== 'playing') {
          return;
        }
        const elapsed = Date.now() - startedAt;
        setChunkProgress(Math.min(0.95, elapsed / estimatedDurationMs));
      }, 180);

      utterance.onend = () => {
        if (speechTickerRef.current) {
          clearInterval(speechTickerRef.current);
          speechTickerRef.current = null;
        }
        if (sessionId !== sessionIdRef.current) return;
        setChunkProgress(1);
        const nextIdx = chunkIdx + 1;
        if (nextIdx < chunksRef.current.length) {
          playChunkWithBrowserFallback(nextIdx, sessionId);
        } else {
          stop();
        }
      };

      utterance.onerror = (ev) => {
        if (speechTickerRef.current) {
          clearInterval(speechTickerRef.current);
          speechTickerRef.current = null;
        }
        if (sessionId !== sessionIdRef.current) return;
        if (ev.error === 'canceled' || ev.error === 'interrupted') return;
        setStatus('error');
        setErrorMessage(t('tts.err.browserSynth'));
      };

      window.speechSynthesis.speak(utterance);
    },
    [language, stop, t]
  );

  const playChunkWithGemini = useCallback(
    async (chunkIdx: number, sessionId: number) => {
      if (sessionId !== sessionIdRef.current) return;

      const list = chunksRef.current;
      if (chunkIdx >= list.length) {
        stop();
        return;
      }

      chunkIndexRef.current = chunkIdx;
      setCurrentChunkIndex(chunkIdx);
      setChunkProgress(0);
      setStatus('loading');

      try {
        const audioUrl = await fetchGeminiChunkAudioUrl(
          chunkIdx,
          sessionId,
          geminiVoiceRef.current
        );
        if (sessionId !== sessionIdRef.current) return;

        // Prefetch the next chunk immediately for smooth transitions on long passages
        if (chunkIdx + 1 < list.length) {
          void fetchGeminiChunkAudioUrl(
            chunkIdx + 1,
            sessionId,
            geminiVoiceRef.current
          ).catch(() => undefined);
        }

        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.onended = null;
          audioRef.current.onerror = null;
          audioRef.current.ontimeupdate = null;
        }

        const audio = new Audio(audioUrl);
        audio.playbackRate = speedRef.current;
        audioRef.current = audio;

        audio.ontimeupdate = () => {
          if (sessionId !== sessionIdRef.current) return;
          if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
            setChunkProgress(Math.min(1, audio.currentTime / audio.duration));
          }
        };

        audio.onended = () => {
          if (sessionId !== sessionIdRef.current) return;
          setChunkProgress(1);
          const nextIdx = chunkIdx + 1;
          if (nextIdx < chunksRef.current.length) {
            void playChunkWithGemini(nextIdx, sessionId);
          } else {
            stop();
          }
        };

        audio.onerror = () => {
          if (sessionId !== sessionIdRef.current) return;
          setStatus('error');
          setErrorMessage(t('tts.err.wavStream'));
        };

        await audio.play();
        if (sessionId !== sessionIdRef.current) {
          audio.pause();
          return;
        }
        engineRef.current = 'gemini';
        setEngine('gemini');
        setFallbackReason(null);
        setStatus('playing');
      } catch (err: any) {
        if (err?.name === 'AbortError' || sessionId !== sessionIdRef.current) {
          return;
        }
        const reason =
          err?.message || t('tts.notify.fallback');
        onNotify?.(t('tts.notify.fallback'), 'info');
        playChunkWithBrowserFallback(chunkIdx, sessionId, reason);
      }
    },
    [fetchGeminiChunkAudioUrl, onNotify, playChunkWithBrowserFallback, stop, t]
  );

  const startReading = useCallback(
    async ({ sourceId: nextSourceId, sourceLabel: nextLabel, text, stripMarkdown }: StartReadingOptions) => {
      const prepared = prepareTextForSpeech(text, { stripMarkdown });
      const nextChunks = splitTextIntoSpeechChunks(prepared, 650);

      if (nextChunks.length === 0) {
        onNotify?.(t('tts.notify.provideText'), 'info');
        return;
      }

      // Enforce single active audio session globally
      sessionIdRef.current += 1;
      const mySessionId = sessionIdRef.current;
      clearAudioResources();

      chunksRef.current = nextChunks;
      chunkIndexRef.current = 0;
      engineRef.current = 'gemini';

      setChunks(nextChunks);
      setCurrentChunkIndex(0);
      setChunkProgress(0);
      setSourceId(nextSourceId);
      setSourceLabel(nextLabel);
      setFallbackReason(null);
      setErrorMessage(null);
      setEngine('gemini');
      setStatus('loading');

      await playChunkWithGemini(0, mySessionId);
    },
    [clearAudioResources, onNotify, playChunkWithGemini, t]
  );

  const pause = useCallback(() => {
    if (statusRef.current !== 'playing') return;

    if (engineRef.current === 'gemini' && audioRef.current) {
      audioRef.current.pause();
      setStatus('paused');
    } else if (
      engineRef.current === 'browser' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.pause();
      setStatus('paused');
    }
  }, []);

  const resume = useCallback(async () => {
    if (statusRef.current !== 'paused') return;

    if (engineRef.current === 'gemini' && audioRef.current) {
      try {
        audioRef.current.playbackRate = speedRef.current;
        await audioRef.current.play();
        setStatus('playing');
      } catch {
        setStatus('error');
        setErrorMessage(t('tts.err.resume'));
      }
    } else if (
      engineRef.current === 'browser' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.resume();
      setStatus('playing');
    }
  }, [t]);

  const togglePlayPause = useCallback(() => {
    if (statusRef.current === 'playing') {
      pause();
    } else if (statusRef.current === 'paused') {
      void resume();
    }
  }, [pause, resume]);

  const setSpeed = useCallback(
    (nextSpeed: number) => {
      speedRef.current = nextSpeed;
      setSpeedState(nextSpeed);
      localStorage.setItem('mindstream_tts_speed', String(nextSpeed));

      if (engineRef.current === 'gemini' && audioRef.current) {
        audioRef.current.playbackRate = nextSpeed;
      } else if (
        engineRef.current === 'browser' &&
        (statusRef.current === 'playing' || statusRef.current === 'paused')
      ) {
        // Browser SpeechSynthesis rate applies when an utterance starts
        playChunkWithBrowserFallback(chunkIndexRef.current, sessionIdRef.current);
      }
    },
    [playChunkWithBrowserFallback]
  );

  const setSelectedGeminiVoice = useCallback(
    (nextVoice: GeminiTtsVoice) => {
      geminiVoiceRef.current = nextVoice;
      setSelectedGeminiVoiceState(nextVoice);
      localStorage.setItem('mindstream_tts_voice', nextVoice);

      // Clear any prefetched audio from the previous voice; if currently playing/paused in Gemini mode, reload current chunk smoothly
      if (
        engineRef.current === 'gemini' &&
        (statusRef.current === 'playing' || statusRef.current === 'paused')
      ) {
        prefetchCacheRef.current.clear();
        void playChunkWithGemini(chunkIndexRef.current, sessionIdRef.current);
      }
    },
    [playChunkWithGemini]
  );

  const setBrowserVoice = useCallback(
    (voiceUri: string) => {
      browserVoiceUriRef.current = voiceUri;
      setSelectedBrowserVoiceUri(voiceUri);
      if (
        engineRef.current === 'browser' &&
        (statusRef.current === 'playing' || statusRef.current === 'paused')
      ) {
        playChunkWithBrowserFallback(chunkIndexRef.current, sessionIdRef.current);
      }
    },
    [playChunkWithBrowserFallback]
  );

  const overallProgress = useMemo(() => {
    if (status === 'idle' || chunks.length === 0) return 0;
    const totalChars = chunks.reduce((sum, c) => sum + c.length, 0) || 1;
    let completedChars = 0;
    for (let i = 0; i < currentChunkIndex; i++) {
      completedChars += chunks[i]?.length || 0;
    }
    const currentChars = chunks[currentChunkIndex]?.length || 0;
    const weighted = completedChars + currentChars * chunkProgress;
    return Math.min(100, Math.max(0, Math.round((weighted / totalChars) * 100)));
  }, [status, chunks, currentChunkIndex, chunkProgress]);

  return {
    status,
    sourceId,
    sourceLabel,
    engine,
    fallbackReason,
    errorMessage,
    selectedGeminiVoice,
    setSelectedGeminiVoice,
    browserVoices,
    selectedBrowserVoiceUri,
    setBrowserVoice,
    speed,
    setSpeed,
    chunks,
    currentChunkIndex,
    overallProgress,
    startReading,
    pause,
    resume,
    togglePlayPause,
    stop,
  };
}
