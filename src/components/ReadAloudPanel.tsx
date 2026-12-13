import React, { useMemo } from 'react';
import {
  Volume2,
  Play,
  Pause,
  Square,
  FileText,
  Trash2,
  Sparkles,
  Loader2,
} from 'lucide-react';
import {
  GEMINI_TTS_VOICES,
  GeminiTtsVoice,
  ReadAloudEngine,
  ReadAloudStatus,
  SPEECH_SPEED_OPTIONS,
} from '../hooks/useReadAloud';
import {
  prepareTextForSpeech,
  splitTextIntoSpeechChunks,
} from '../utils/ttsChunker';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n';

interface ReadAloudPanelProps {
  pastedText: string;
  onChangePastedText: (value: string) => void;
  status: ReadAloudStatus;
  activeSourceId: string | null;
  engine: ReadAloudEngine;
  selectedGeminiVoice: GeminiTtsVoice;
  onChangeGeminiVoice: (voice: GeminiTtsVoice) => void;
  browserVoices: SpeechSynthesisVoice[];
  selectedBrowserVoiceUri: string;
  onChangeBrowserVoice: (uri: string) => void;
  speed: number;
  onChangeSpeed: (speed: number) => void;
  activeChunks: string[];
  currentChunkIndex: number;
  overallProgress: number;
  onStartReadingPastedText: () => void;
  onTogglePlayPause: () => void;
  onStop: () => void;
}

const SAMPLE_STUDY_PASSAGE =
  'In cellular respiration, the citric acid cycle takes place inside the mitochondrial matrix and serves as the central metabolic hub for extracting high-energy electrons. Each turn of the cycle oxidizes acetyl-CoA into two molecules of carbon dioxide while generating NADH, FADH2, and GTP. Those reduced electron carriers then power oxidative phosphorylation along the inner mitochondrial membrane, driving ATP synthase through a proton electrochemical gradient.';

export const ReadAloudPanel: React.FC<ReadAloudPanelProps> = ({
  pastedText,
  onChangePastedText,
  status,
  activeSourceId,
  engine,
  selectedGeminiVoice,
  onChangeGeminiVoice,
  browserVoices,
  selectedBrowserVoiceUri,
  onChangeBrowserVoice,
  speed,
  onChangeSpeed,
  activeChunks,
  currentChunkIndex,
  overallProgress,
  onStartReadingPastedText,
  onTogglePlayPause,
  onStop,
}) => {
  const { t, formatNumber } = useLanguage();
  const isReadingPasted =
    activeSourceId === 'pasted-text' && status !== 'idle';

  const stats = useMemo(() => {
    const cleaned = prepareTextForSpeech(pastedText, { stripMarkdown: false });
    if (!cleaned) {
      return { chars: 0, words: 0, chunks: 0 };
    }
    const words = cleaned.split(/\s+/).filter(Boolean).length;
    const chunks = splitTextIntoSpeechChunks(cleaned, 650).length;
    return { chars: cleaned.length, words, chunks };
  }, [pastedText]);

  const currentSpokenChunk =
    isReadingPasted && activeChunks[currentChunkIndex]
      ? activeChunks[currentChunkIndex]
      : null;

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 md:px-6 py-4 sm:py-5 space-y-5">
      {/* Intro & Controls Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[var(--ms-border)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[var(--ms-accent-bright)]" />
            <h3 className="font-display text-base font-semibold text-[var(--ms-text)]">
              {t('tts.panel.title')}
            </h3>
          </div>
          <p className="text-xs text-[var(--ms-text-muted)]">
            {t('tts.panel.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!pastedText.trim() && (
            <button
              type="button"
              onClick={() => onChangePastedText(SAMPLE_STUDY_PASSAGE)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg ms-subtle hover:border-[var(--ms-border-strong)] text-xs font-medium text-[var(--ms-accent-bright)] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('tts.panel.insertSample')}</span>
            </button>
          )}
          {pastedText.trim() && (
            <button
              type="button"
              onClick={() => {
                if (isReadingPasted) onStop();
                onChangePastedText('');
              }}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg ms-subtle hover:bg-rose-500/10 text-xs font-medium text-[var(--ms-text-secondary)] hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('common.clear')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Voice & Speed Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
            {engine === 'browser' && isReadingPasted
              ? t('tts.panel.browserVoice')
              : t('tts.panel.aiVoice')}
          </label>
          {engine === 'browser' && isReadingPasted && browserVoices.length > 0 ? (
            <select
              value={selectedBrowserVoiceUri}
              onChange={(e) => onChangeBrowserVoice(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ms-subtle text-base sm:text-sm text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6] cursor-pointer"
            >
              {browserVoices.map((bv) => (
                <option key={bv.voiceURI} value={bv.voiceURI} className="bg-[#0b101e] text-white">
                  {bv.name} ({bv.lang})
                </option>
              ))}
            </select>
          ) : (
            <select
              value={selectedGeminiVoice}
              onChange={(e) => onChangeGeminiVoice(e.target.value as GeminiTtsVoice)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ms-subtle text-base sm:text-sm text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6] cursor-pointer"
            >
              {GEMINI_TTS_VOICES.map((v) => (
                <option key={v.id} value={v.id} className="bg-[#0b101e] text-white">
                  {v.label} — {t(`tts.voiceTone.${v.id}` as TranslationKey)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
            {t('tts.panel.readingSpeed')}
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 ms-subtle p-1 rounded-xl">
            {SPEECH_SPEED_OPTIONS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onChangeSpeed(sp)}
                className={`min-h-[40px] py-2 rounded-lg text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${
                  speed === sp
                    ? 'bg-[#2563eb] text-white'
                    : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Pasted Text Input */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ms-text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[var(--ms-accent-bright)]" />
            <span>{t('tts.panel.passageText')}</span>
          </span>
          <span className="font-mono-tabular">
            {t('tts.panel.stats', {
              words: formatNumber(stats.words),
              chars: formatNumber(stats.chars),
              chunks: formatNumber(stats.chunks),
              chunkLabel: stats.chunks === 1 ? t('tts.panel.chunkOne') : t('tts.panel.chunkOther'),
            })}
          </span>
        </div>

        <textarea
          value={pastedText}
          onChange={(e) => onChangePastedText(e.target.value)}
          placeholder={t('tts.panel.placeholder')}
          rows={7}
          className="w-full min-h-[160px] sm:min-h-[210px] p-3.5 sm:p-4 rounded-2xl ms-subtle text-base sm:text-sm leading-relaxed text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6] resize-y"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onStartReadingPastedText}
            disabled={!pastedText.trim() || (isReadingPasted && status === 'loading')}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {isReadingPasted && status === 'loading' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('tts.panel.preparing')}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span>{isReadingPasted ? t('tts.panel.restart') : t('tts.panel.readText')}</span>
              </>
            )}
          </button>

          {isReadingPasted && (
            <>
              <button
                type="button"
                onClick={onTogglePlayPause}
                disabled={status === 'loading' || status === 'error'}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2.5 rounded-xl ms-subtle hover:border-[var(--ms-border-strong)] text-xs font-medium text-[var(--ms-text)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {status === 'playing' ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[var(--ms-accent-bright)]" />
                    <span>{t('tts.pause')}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-[var(--ms-accent-bright)] fill-current" />
                    <span>{t('tts.resume')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-medium transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{t('tts.stop')}</span>
              </button>
            </>
          )}
        </div>

        {isReadingPasted && (
          <span className="text-xs font-mono-tabular text-[var(--ms-accent-bright)]">
            {t('tts.partOfTotal', {
              current: formatNumber(currentChunkIndex + 1),
              total: formatNumber(activeChunks.length),
              progress: formatNumber(overallProgress),
            })}
          </span>
        )}
      </div>

      {/* Live Chunk Preview during Pasted Text Playback */}
      {isReadingPasted && currentSpokenChunk && (
        <div className="p-4 rounded-2xl bg-[#2563eb]/10 border border-[#3b82f6]/30 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--ms-accent-bright)]">
            <span>
              {t('tts.panel.nowReading', {
                engine: engine === 'gemini' ? t('tts.engine.gemini') : t('tts.engine.browser'),
              })}
            </span>
            <span className="font-mono-tabular">
              {t('tts.panel.percentComplete', { progress: formatNumber(overallProgress) })}
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ms-text)] leading-relaxed">
            {currentSpokenChunk}
          </p>
        </div>
      )}
    </div>
  );
};
