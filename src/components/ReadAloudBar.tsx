import React from 'react';
import {
  Volume2,
  Play,
  Pause,
  Square,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  GEMINI_TTS_VOICES,
  GeminiTtsVoice,
  ReadAloudEngine,
  ReadAloudStatus,
  SPEECH_SPEED_OPTIONS,
} from '../hooks/useReadAloud';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n';

interface ReadAloudBarProps {
  status: ReadAloudStatus;
  sourceLabel: string;
  engine: ReadAloudEngine;
  fallbackReason: string | null;
  errorMessage: string | null;
  selectedGeminiVoice: GeminiTtsVoice;
  onChangeGeminiVoice: (voice: GeminiTtsVoice) => void;
  browserVoices: SpeechSynthesisVoice[];
  selectedBrowserVoiceUri: string;
  onChangeBrowserVoice: (uri: string) => void;
  speed: number;
  onChangeSpeed: (speed: number) => void;
  currentChunkIndex: number;
  totalChunks: number;
  overallProgress: number;
  onTogglePlayPause: () => void;
  onStop: () => void;
}

export const ReadAloudBar: React.FC<ReadAloudBarProps> = ({
  status,
  sourceLabel,
  engine,
  fallbackReason,
  errorMessage,
  selectedGeminiVoice,
  onChangeGeminiVoice,
  browserVoices,
  selectedBrowserVoiceUri,
  onChangeBrowserVoice,
  speed,
  onChangeSpeed,
  currentChunkIndex,
  totalChunks,
  overallProgress,
  onTogglePlayPause,
  onStop,
}) => {
  const { t, formatNumber } = useLanguage();

  if (status === 'idle') return null;

  const statusText =
    status === 'loading'
      ? t('tts.status.loading')
      : status === 'playing'
        ? t('tts.status.playing')
        : status === 'paused'
          ? t('tts.status.paused')
          : t('tts.status.error');

  return (
    <div className="px-3.5 sm:px-4 md:px-5 py-2.5 sm:py-3 border-b border-[var(--ms-border)] bg-[var(--ms-bg-elevated)]/90 dark:bg-[#081229]/80 backdrop-blur-md space-y-2.5 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Playback status & source */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#2563eb]/20 border border-[#3b82f6]/40 flex items-center justify-center shrink-0">
            {status === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 text-[var(--ms-accent-bright)] animate-spin" />
            ) : status === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            ) : (
              <Volume2
                className={`w-3.5 h-3.5 text-[var(--ms-accent-bright)] ${
                  status === 'playing' ? 'animate-pulse' : ''
                }`}
              />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[var(--ms-text)] truncate max-w-[160px] sm:max-w-[180px]">
                {sourceLabel || t('ai.readAloudBtn')}
              </span>
              <span
                className={`text-[10px] font-medium px-2 py-0.5 rounded-md border ${
                  engine === 'gemini'
                    ? 'bg-[#2563eb]/15 border-[#3b82f6]/35 text-[var(--ms-accent-bright)]'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                }`}
                title={fallbackReason || undefined}
              >
                {engine === 'gemini' ? t('tts.engine.gemini') : t('tts.engine.browser')}
              </span>
            </div>
            <p className="text-[11px] text-[var(--ms-text-muted)] font-mono-tabular truncate">
              {errorMessage
                ? errorMessage
                : t('tts.partProgress', {
                    status: statusText,
                    current: formatNumber(Math.min(currentChunkIndex + 1, Math.max(1, totalChunks))),
                    total: formatNumber(Math.max(1, totalChunks)),
                    progress: formatNumber(overallProgress),
                  })}
            </p>
          </div>
        </div>

        {/* Right: Voice, Speed & Playback Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {engine === 'gemini' ? (
            <select
              aria-label={t('tts.geminiVoiceAria')}
              value={selectedGeminiVoice}
              onChange={(e) => onChangeGeminiVoice(e.target.value as GeminiTtsVoice)}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg ms-subtle text-xs text-[var(--ms-text)] max-w-[140px] sm:max-w-none focus:outline-none focus:border-[#3b82f6] cursor-pointer"
            >
              {GEMINI_TTS_VOICES.map((v) => (
                <option key={v.id} value={v.id} className="bg-[#0b101e] text-white">
                  {v.label} · {t(`tts.voiceTone.${v.id}` as TranslationKey)}
                </option>
              ))}
            </select>
          ) : (
            browserVoices.length > 0 && (
              <select
                aria-label={t('tts.browserVoiceAria')}
                value={selectedBrowserVoiceUri}
                onChange={(e) => onChangeBrowserVoice(e.target.value)}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg ms-subtle text-xs text-[var(--ms-text)] max-w-[140px] sm:max-w-[160px] focus:outline-none focus:border-[#3b82f6] cursor-pointer"
              >
                {browserVoices.map((bv) => (
                  <option key={bv.voiceURI} value={bv.voiceURI} className="bg-[#0b101e] text-white">
                    {bv.name} ({bv.lang})
                  </option>
                ))}
              </select>
            )
          )}

          <select
            aria-label={t('tts.speedAria')}
            value={speed}
            onChange={(e) => onChangeSpeed(Number(e.target.value))}
            className="min-h-[36px] px-2.5 py-1.5 rounded-lg ms-subtle text-xs font-mono-tabular text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6] cursor-pointer"
          >
            {SPEECH_SPEED_OPTIONS.map((sp) => (
              <option key={sp} value={sp} className="bg-[#0b101e] text-white">
                {sp}x
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onTogglePlayPause}
            disabled={status === 'loading' || status === 'error'}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#3b82f6] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
            title={status === 'playing' ? t('tts.pause') : t('tts.resume')}
          >
            {status === 'playing' ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>{t('tts.pause')}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{status === 'paused' ? t('tts.resume') : t('tts.play')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-medium transition-colors cursor-pointer"
            title={t('tts.stopTooltip')}
          >
            <Square className="w-3 h-3 fill-current" />
            <span>{t('tts.stop')}</span>
          </button>
        </div>
      </div>

      {/* Progress Track */}
      <div className="h-1.5 w-full bg-slate-900/10 dark:bg-white/[0.08] rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#2563eb] via-[#3b82f6] to-[#38bdf8] rounded-full transition-all duration-200"
          style={{ width: `${overallProgress}%` }}
        />
      </div>
    </div>
  );
};
