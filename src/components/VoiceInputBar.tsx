import React from 'react';
import { Mic, Square, X, AlertCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n/types';
import type { VoiceRecognitionStatus } from '../hooks/useVoiceToText';

interface VoiceMicButtonProps {
  status: VoiceRecognitionStatus;
  isSupported: boolean;
  disabled?: boolean;
  onClick: () => void;
  compact?: boolean;
  className?: string;
}

export const VoiceMicButton: React.FC<VoiceMicButtonProps> = ({
  status,
  isSupported,
  disabled = false,
  onClick,
  compact = false,
  className = '',
}) => {
  const { t } = useLanguage();
  const isListening = status !== 'idle';

  const tooltip = !isSupported
    ? t('voice.err.unsupported')
    : isListening
      ? t('voice.stopTooltip')
      : t('voice.startTooltip');

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={tooltip}
      aria-label={tooltip}
      aria-pressed={isListening}
      className={`relative inline-flex items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
        compact ? 'min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] p-1.5' : 'min-w-[42px] min-h-[42px] p-2'
      } ${
        isListening
          ? 'bg-[#2563eb]/20 border border-[#3b82f6]/50 text-[#2563eb] dark:text-[#60a5fa] shadow-[0_0_12px_rgba(37,99,235,0.3)]'
          : isSupported
            ? 'text-[var(--ms-text-muted)] hover:text-[var(--ms-accent-bright)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border border-transparent'
            : 'text-[var(--ms-text-muted)]/60 hover:text-[var(--ms-text-secondary)] border border-transparent'
      } ${className}`}
    >
      {isListening && (
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-xl border border-[#3b82f6]/50 animate-pulse motion-reduce:animate-none pointer-events-none"
        />
      )}
      <Mic className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
    </button>
  );
};

interface VoiceInputStatusBarProps {
  status: VoiceRecognitionStatus;
  speechLang: SupportedLanguage;
  onChangeSpeechLang: (lang: SupportedLanguage) => void;
  liveTranscript: string;
  interimText: string;
  errorMessage: string | null;
  onClearError: () => void;
  onStop: () => void;
  onCancel: () => void;
  contextLabel?: string;
  compact?: boolean;
}

export const VoiceInputStatusBar: React.FC<VoiceInputStatusBarProps> = ({
  status,
  speechLang,
  onChangeSpeechLang,
  liveTranscript,
  interimText,
  errorMessage,
  onClearError,
  onStop,
  onCancel,
  contextLabel,
  compact = false,
}) => {
  const { t } = useLanguage();
  const isListening = status !== 'idle';

  if (!isListening && !errorMessage) {
    return null;
  }

  return (
    <div className="space-y-1.5">
      {isListening && (
        <div
          role="status"
          aria-live="polite"
          className={`ms-subtle border border-[#3b82f6]/35 bg-[#2563eb]/[0.08] rounded-xl flex flex-wrap items-center justify-between gap-2 ${
            compact ? 'px-2.5 py-2' : 'px-3 py-2'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-[#38bdf8] opacity-70" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#3b82f6]" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-[var(--ms-text)] truncate">
                {status === 'starting' ? t('voice.requestingMic') : t('voice.listening')}
                {contextLabel ? ` · ${contextLabel}` : ''}
              </p>
              {(interimText || liveTranscript) && (
                <p className="text-[11px] text-[var(--ms-text-secondary)] truncate">
                  {interimText || liveTranscript}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <select
              value={speechLang}
              onChange={(e) => onChangeSpeechLang(e.target.value as SupportedLanguage)}
              aria-label={t('voice.languageAria')}
              className="min-h-[34px] px-2 py-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.04] border border-[var(--ms-border)] text-[11px] font-medium text-[var(--ms-text-secondary)] focus:outline-none focus:border-[#3b82f6] cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-[#0b101e] text-white">
                  {opt.code.toUpperCase()}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2563eb] hover:bg-[#3b82f6] text-white text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              <span>{t('voice.stop')}</span>
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg ms-subtle hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] text-[11px] font-medium transition-colors cursor-pointer"
              title={t('voice.cancelTooltip')}
            >
              <X className="w-3 h-3" />
              <span>{t('common.cancel')}</span>
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 flex items-center justify-between gap-2 text-xs text-rose-600 dark:text-rose-300"
        >
          <span className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
            <span className="truncate">{errorMessage}</span>
          </span>
          <button
            type="button"
            onClick={onClearError}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-rose-600/80 dark:text-rose-300/80 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer shrink-0"
            aria-label={t('common.close')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
