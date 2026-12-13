import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronDown, Lock, Mail, School, Sparkles, User } from 'lucide-react';
import { LuminousOrb } from './LuminousOrb';
import { useLanguage } from '../context/LanguageContext';

interface OnboardingViewProps {
  slide: number;
  onSelectSlide: (index: number) => void;
  onNext: () => void;
  onSkip: () => void;
}

const STUDENT_LEVEL_VALUES = [
  'High School',
  'Undergraduate (First Year)',
  'Undergraduate (Sophomore)',
  'Undergraduate (Junior)',
  'Undergraduate (Senior)',
  'Postgraduate / PhD',
  'Independent Researcher',
  'Working Professional',
] as const;

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  slide,
  onSelectSlide,
  onNext,
  onSkip,
}) => {
  const { t, formatNumber } = useLanguage();
  const slides = [
    {
      kicker: t('onboarding.slide1.kicker'),
      title: t('onboarding.slide1.title'),
      description: t('onboarding.slide1.desc'),
    },
    {
      kicker: t('onboarding.slide2.kicker'),
      title: t('onboarding.slide2.title'),
      description: t('onboarding.slide2.desc'),
    },
    {
      kicker: t('onboarding.slide3.kicker'),
      title: t('onboarding.slide3.title'),
      description: t('onboarding.slide3.desc'),
    },
  ];
  const current = slides[slide] ?? slides[0];

  return (
    <div
      id="screen-onboarding"
      className="min-h-dvh w-full flex flex-col justify-between relative overflow-hidden px-5 py-6 md:px-12 md:py-10 ms-safe-top ms-safe-bottom ms-ambient-backdrop"
    >
      {/* Top minimal bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3 relative z-10">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <LuminousOrb size="xs" />
          <span className="font-display font-bold text-sm sm:text-base tracking-tight text-[var(--ms-text)] whitespace-nowrap truncate">
            {t('brand.name')}
          </span>
        </div>
        <button
          id="skipBtn"
          type="button"
          onClick={onSkip}
          className="min-h-[40px] px-3 sm:px-4 py-2 text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {t('onboarding.skip')}
        </button>
      </header>

      {/* Centered luminous focal stage */}
      <main className="max-w-2xl w-full mx-auto flex-1 flex flex-col items-center justify-center text-center py-6 sm:py-10 relative z-10">
        <div className="mb-6 sm:mb-10">
          <LuminousOrb size="hero" state="active" />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={`onboarding-slide-${slide}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-3 sm:space-y-4 max-w-xl"
          >
            <p className="text-xs font-medium tracking-wider text-[var(--ms-accent-bright)]">
              {current.kicker}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl md:text-5xl font-bold tracking-tight text-[var(--ms-text)] leading-[1.14] text-balance">
              {current.title}
            </h1>
            <p className="text-sm md:text-base text-[var(--ms-text-secondary)] leading-relaxed max-w-lg mx-auto">
              {current.description}
            </p>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom progress & primary CTA */}
      <footer className="max-w-md w-full mx-auto flex flex-col items-center gap-5 sm:gap-6 relative z-10 pb-2">
        <div className="flex items-center gap-2" role="tablist" aria-label={t('onboarding.stepsAria')}>
          {slides.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectSlide(idx)}
              aria-label={t('onboarding.slideAria', { index: formatNumber(idx + 1), kicker: item.kicker })}
              className="py-2 px-1 flex items-center justify-center cursor-pointer"
            >
              <span
                className={`h-1.5 rounded-full transition-all duration-300 block ${
                  slide === idx
                    ? 'w-8 bg-[#3b82f6] shadow-[0_0_12px_rgba(59,130,246,0.7)]'
                    : 'w-2 bg-slate-500/30 hover:bg-slate-400/50'
                }`}
              />
            </button>
          ))}
        </div>

        <button
          id="nextBtn"
          type="button"
          onClick={onNext}
          className="w-full min-h-[48px] py-3.5 px-6 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white font-semibold text-sm shadow-[0_8px_30px_rgba(37,99,235,0.35)] transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{slide === 2 ? t('onboarding.enter') : t('onboarding.continue')}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
};

interface LoginViewProps {
  loginEmail: string;
  setLoginEmail: (val: string) => void;
  loginPassword: string;
  setLoginPassword: (val: string) => void;
  loginRememberMe: boolean;
  setLoginRememberMe: (val: boolean) => void;
  isAuthSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onForgotPassword: () => void;
  onDemoSignIn: () => void;
  onGoToRegister: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  loginRememberMe,
  setLoginRememberMe,
  isAuthSubmitting,
  onSubmit,
  onForgotPassword,
  onDemoSignIn,
  onGoToRegister,
}) => {
  const { t } = useLanguage();

  return (
    <div
      id="screen-login"
      className="min-h-dvh w-full flex items-center justify-center relative px-3.5 py-6 sm:px-4 sm:py-10 ms-safe-top ms-safe-bottom ms-ambient-backdrop"
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -16 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md ms-glass rounded-3xl p-5 sm:p-8 md:p-9 shadow-2xl relative z-10 space-y-5 sm:space-y-6"
      >
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <LuminousOrb size="md" state="idle" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[var(--ms-text)]">
              {t('auth.login.title')}
            </h1>
            <p className="text-sm text-[var(--ms-text-secondary)]">
              {t('auth.login.subtitle')}
            </p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              className="text-xs font-medium text-[var(--ms-text-secondary)] block"
              htmlFor="login-email"
            >
              {t('auth.login.emailLabel')}
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[var(--ms-text-muted)]">
                <Mail className="w-4 h-4" />
              </span>
              <input
                id="login-email"
                type="email"
                required
                placeholder={t('auth.login.emailPlaceholder')}
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-3 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/20 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center gap-2">
              <label
                className="text-xs font-medium text-[var(--ms-text-secondary)]"
                htmlFor="login-password"
              >
                {t('auth.login.passwordLabel')}
              </label>
              <button
                type="button"
                onClick={onForgotPassword}
                className="text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer text-right py-1"
              >
                {t('auth.login.forgotPassword')}
              </button>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[var(--ms-text-muted)]">
                <Lock className="w-4 h-4" />
              </span>
              <input
                id="login-password"
                type="password"
                required
                placeholder={t('auth.login.passwordPlaceholder')}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-3 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/20 transition-all"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <label className="flex items-center gap-2.5 py-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={loginRememberMe}
                onChange={(e) => setLoginRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-white/20 bg-transparent text-[#3b82f6] focus:ring-[#3b82f6]/30"
              />
              <span className="text-xs text-[var(--ms-text-secondary)] font-medium">
                {t('auth.login.rememberMe')}
              </span>
            </label>
          </div>

          <button
            id="btn-login-signin"
            type="submit"
            disabled={isAuthSubmitting}
            className="w-full min-h-[46px] py-3.5 px-6 bg-[#2563eb] hover:bg-[#3b82f6] text-white rounded-xl font-semibold shadow-[0_8px_24px_rgba(37,99,235,0.35)] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 text-sm cursor-pointer"
          >
            <span>{isAuthSubmitting ? t('auth.login.signingIn') : t('auth.login.signIn')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <div className="w-full border-t border-[var(--ms-border)]" />
          <span className="px-3 text-xs font-medium text-[var(--ms-text-muted)] shrink-0">
            {t('common.or')}
          </span>
          <div className="w-full border-t border-[var(--ms-border)]" />
        </div>

        <div className="space-y-2">
          <button
            id="btn-login-demo"
            type="button"
            onClick={onDemoSignIn}
            disabled={isAuthSubmitting}
            className="w-full min-h-[46px] py-3 px-4 ms-subtle hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] text-[var(--ms-text)] rounded-xl font-medium transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 text-sm disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[var(--ms-accent-bright)] shrink-0" />
            <span>{t('auth.login.enterDemo')}</span>
          </button>
          <p className="text-[11px] text-center text-[var(--ms-text-muted)]">
            {t('auth.login.localBadge')}
          </p>
        </div>

        <p className="text-center text-sm text-[var(--ms-text-secondary)]">
          {t('auth.login.newHere')}{' '}
          <button
            type="button"
            onClick={onGoToRegister}
            className="font-semibold text-[var(--ms-accent-bright)] hover:underline cursor-pointer"
          >
            {t('auth.login.createAccount')}
          </button>
        </p>
      </motion.div>
    </div>
  );
};

interface RegisterViewProps {
  registerName: string;
  setRegisterName: (val: string) => void;
  registerEmail: string;
  setRegisterEmail: (val: string) => void;
  registerStudentLevel: string;
  setRegisterStudentLevel: (val: string) => void;
  registerPassword: string;
  setRegisterPassword: (val: string) => void;
  registerConfirmPassword: string;
  setRegisterConfirmPassword: (val: string) => void;
  isAuthSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onDemoSignIn: () => void;
  onBackToLogin: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  registerName,
  setRegisterName,
  registerEmail,
  setRegisterEmail,
  registerStudentLevel,
  setRegisterStudentLevel,
  registerPassword,
  setRegisterPassword,
  registerConfirmPassword,
  setRegisterConfirmPassword,
  isAuthSubmitting,
  onSubmit,
  onDemoSignIn,
  onBackToLogin,
}) => {
  const { t, translateStudentLevel } = useLanguage();

  return (
    <div
      id="screen-register"
      className="min-h-dvh w-full flex items-center justify-center relative px-3.5 py-6 sm:px-4 sm:py-10 ms-safe-top ms-safe-bottom ms-ambient-backdrop"
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -16 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md ms-glass rounded-3xl p-5 sm:p-8 md:p-9 shadow-2xl relative z-10 space-y-5"
      >
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <LuminousOrb size="sm" state="active" />
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[var(--ms-text)]">
            {t('auth.register.title')}
          </h1>
          <p className="text-sm text-[var(--ms-text-secondary)]">
            {t('auth.register.subtitle')}
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              className="text-xs font-medium text-[var(--ms-text-secondary)] block"
              htmlFor="register-name"
            >
              {t('auth.register.nameLabel')}
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[var(--ms-text-muted)]">
                <User className="w-4 h-4" />
              </span>
              <input
                id="register-name"
                type="text"
                required
                placeholder={t('auth.register.namePlaceholder')}
                value={registerName}
                onChange={(e) => setRegisterName(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/20 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              className="text-xs font-medium text-[var(--ms-text-secondary)] block"
              htmlFor="register-email"
            >
              {t('auth.register.emailLabel')}
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[var(--ms-text-muted)]">
                <Mail className="w-4 h-4" />
              </span>
              <input
                id="register-email"
                type="email"
                required
                placeholder={t('auth.login.emailPlaceholder')}
                value={registerEmail}
                onChange={(e) => setRegisterEmail(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/20 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              className="text-xs font-medium text-[var(--ms-text-secondary)] block"
              htmlFor="register-level"
            >
              {t('auth.register.levelLabel')}
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[var(--ms-text-muted)]">
                <School className="w-4 h-4" />
              </span>
              <select
                id="register-level"
                value={registerStudentLevel}
                onChange={(e) => setRegisterStudentLevel(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-9 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/20 transition-all appearance-none cursor-pointer"
              >
                {STUDENT_LEVEL_VALUES.map((val) => (
                  <option key={val} value={val} className="bg-[#0b101e] text-white">
                    {translateStudentLevel(val)}
                  </option>
                ))}
              </select>
              <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-[var(--ms-text-muted)]">
                <ChevronDown className="w-4 h-4" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                className="text-xs font-medium text-[var(--ms-text-secondary)] block"
                htmlFor="register-password"
              >
                {t('auth.register.passwordLabel')}
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[var(--ms-text-muted)]">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  id="register-password"
                  type="password"
                  required
                  placeholder={t('auth.register.passwordPlaceholder')}
                  value={registerPassword}
                  onChange={(e) => setRegisterPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/20 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                className="text-xs font-medium text-[var(--ms-text-secondary)] block"
                htmlFor="register-confirm"
              >
                {t('auth.register.confirmLabel')}
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[var(--ms-text-muted)]">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  id="register-confirm"
                  type="password"
                  required
                  placeholder={t('auth.register.confirmPlaceholder')}
                  value={registerConfirmPassword}
                  onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-3 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/20 transition-all"
                />
              </div>
            </div>
          </div>

          <button
            id="btn-register-signup"
            type="submit"
            disabled={isAuthSubmitting}
            className="w-full min-h-[46px] py-3.5 px-6 mt-1 bg-[#2563eb] hover:bg-[#3b82f6] text-white rounded-xl font-semibold shadow-[0_8px_24px_rgba(37,99,235,0.35)] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 text-sm cursor-pointer"
          >
            <span>{isAuthSubmitting ? t('auth.register.submitting') : t('auth.register.submit')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <div className="w-full border-t border-[var(--ms-border)]" />
          <span className="px-3 text-xs font-medium text-[var(--ms-text-muted)] shrink-0">
            {t('common.or')}
          </span>
          <div className="w-full border-t border-[var(--ms-border)]" />
        </div>

        <button
          id="btn-register-demo"
          type="button"
          onClick={onDemoSignIn}
          disabled={isAuthSubmitting}
          className="w-full min-h-[46px] py-3 px-4 ms-subtle hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] text-[var(--ms-text)] rounded-xl font-medium transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[var(--ms-accent-bright)] shrink-0" />
          <span>{t('auth.login.enterDemo')}</span>
        </button>

        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={onBackToLogin}
            className="text-sm font-medium text-[var(--ms-accent-bright)] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('auth.register.backToLogin')}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export const PreloaderView: React.FC = () => {
  const { t } = useLanguage();

  return (
    <div
      id="screen-preloader"
      className="h-screen w-full flex flex-col items-center justify-center relative px-6 text-center ms-ambient-backdrop"
    >
      <div className="relative z-10 max-w-sm w-full space-y-8 flex flex-col items-center">
        <LuminousOrb size="lg" state="thinking" />

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold text-[var(--ms-text)] tracking-tight">
            {t('brand.name')}
          </h1>
          <p className="text-sm text-[var(--ms-text-secondary)]">
            {t('auth.preloader.subtitle')}
          </p>
        </div>

        <div className="w-full max-w-xs space-y-3">
          <div className="h-1 w-full bg-white/[0.08] rounded-full overflow-hidden">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
              className="h-full bg-gradient-to-r from-[#2563eb] via-[#38bdf8] to-[#60a5fa] rounded-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
