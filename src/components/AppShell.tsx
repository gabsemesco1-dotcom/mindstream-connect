import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Calendar as CalendarIcon,
  ListTodo,
  Timer as ClockIcon,
  Globe,
  Search,
  Plus,
  ChevronDown,
  ChevronRight,
  LogOut,
  Moon,
  Sun,
  Sparkles,
  Settings,
  MessageSquare,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LuminousOrb } from './LuminousOrb';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n';

export type MainTab =
  | 'dashboard'
  | 'calendar'
  | 'tasks'
  | 'timer'
  | 'aitutor'
  | 'connect'
  | 'messages'
  | 'profile';

interface UserSummary {
  fullName: string;
  email: string;
  studentLevel: string;
  avatarUrl?: string;
}

interface AppShellProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  currentUser: UserSummary | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isProfileMenuOpen: boolean;
  setIsProfileMenuOpen: (open: boolean) => void;
  onOpenSearch: () => void;
  onOpenNewTask: () => void;
  onSignOut: () => void;
  streakDays: number;
  productivityRatio: number;
  isAiTyping: boolean;
  unreadMessagesCount?: number;
  isKeyboardOpen?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: MainTab; labelKey: TranslationKey; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', labelKey: 'nav.workspace', icon: LayoutDashboard },
  { id: 'tasks', labelKey: 'nav.tasks', icon: ListTodo },
  { id: 'calendar', labelKey: 'nav.calendar', icon: CalendarIcon },
  { id: 'timer', labelKey: 'nav.timer', icon: ClockIcon },
  { id: 'aitutor', labelKey: 'nav.aitutor', icon: Sparkles },
  { id: 'connect', labelKey: 'nav.connect', icon: Globe },
  { id: 'messages', labelKey: 'nav.messages', icon: MessageSquare },
  { id: 'profile', labelKey: 'nav.profile', icon: Settings },
];

const TAB_TITLE_KEYS: Record<MainTab, TranslationKey> = {
  dashboard: 'tabTitle.dashboard',
  tasks: 'tabTitle.tasks',
  calendar: 'tabTitle.calendar',
  timer: 'tabTitle.timer',
  aitutor: 'tabTitle.aitutor',
  connect: 'tabTitle.connect',
  messages: 'tabTitle.messages',
  profile: 'tabTitle.profile',
};

const MORE_MENU_TABS: MainTab[] = ['calendar', 'timer', 'profile'];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  currentUser,
  darkMode,
  onToggleDarkMode,
  isProfileMenuOpen,
  setIsProfileMenuOpen,
  onOpenSearch,
  onOpenNewTask,
  onSignOut,
  streakDays,
  productivityRatio,
  isAiTyping,
  unreadMessagesCount = 0,
  isKeyboardOpen = false,
  children,
}) => {
  const { t, formatNumber, translateStudentLevel } = useLanguage();
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const displayName = currentUser?.fullName || t('brand.memberFallback');
  const displayEmail = currentUser?.email || '';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  useEffect(() => {
    setIsMoreMenuOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (isProfileMenuOpen) {
      setIsMoreMenuOpen(false);
    }
  }, [isProfileMenuOpen]);

  const isFullHeightMobileTab = activeTab === 'aitutor' || activeTab === 'messages';
  const isMoreTabActive = MORE_MENU_TABS.includes(activeTab) || isMoreMenuOpen;

  const handleOpenMoreMenu = () => {
    setIsProfileMenuOpen(false);
    setIsMoreMenuOpen((prev) => !prev);
  };

  return (
    <div id="screen-main-app" className="min-h-screen flex ms-canvas ms-ambient-backdrop">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex flex-col w-[260px] shrink-0 border-r border-[var(--ms-border)] bg-[var(--ms-bg-elevated)]/80 backdrop-blur-xl sticky top-0 h-screen z-30">
        {/* Brand Anchor */}
        <div className="h-16 px-6 flex items-center gap-3 border-b border-[var(--ms-border)] shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-3 text-left cursor-pointer group focus:outline-none"
          >
            <LuminousOrb size="xs" state={isAiTyping ? 'thinking' : 'idle'} />
            <span className="font-display font-bold text-base tracking-tight text-[var(--ms-text)] whitespace-nowrap">
              {t('brand.name')}
            </span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto no-scrollbar" aria-label={t('nav.mainAria')}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const showUnreadBadge = item.id === 'messages' && unreadMessagesCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`ms-nav-item w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'ms-nav-item-active bg-[#2563eb]/15 text-[var(--ms-accent-bright)] border border-[#3b82f6]/35'
                    : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="w-1 h-4 rounded-full bg-[#3b82f6] shadow-[0_0_8px_rgba(59,130,246,0.7)] -ml-1.5 shrink-0"
                    />
                  )}
                  <Icon className="ms-icon-interactive w-4 h-4 shrink-0" />
                  <span className="truncate">{t(item.labelKey)}</span>
                </span>
                {showUnreadBadge && (
                  <span
                    aria-label={t('shell.unreadMessagesAria', { count: unreadMessagesCount })}
                    className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#2563eb] text-white text-[11px] font-mono-tabular font-semibold inline-flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(37,99,235,0.45)]"
                  >
                    {unreadMessagesCount > 99 ? '99+' : formatNumber(unreadMessagesCount)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Member Card & Quick Theme / Sign Out */}
        <div className="p-4 border-t border-[var(--ms-border)] space-y-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className="ms-nav-item w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] text-left cursor-pointer border border-transparent"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center shrink-0">
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="text-xs font-semibold text-white">{initials || 'MS'}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--ms-text)] truncate">{displayName}</p>
              <p className="text-xs text-[var(--ms-text-muted)] truncate">
                {currentUser?.studentLevel ? translateStudentLevel(currentUser.studentLevel) : displayEmail}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="ms-btn-interactive flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg ms-subtle text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] cursor-pointer whitespace-nowrap min-w-0"
              title={darkMode ? t('shell.switchToLight') : t('shell.switchToDark')}
            >
              {darkMode ? <Sun className="ms-icon-interactive w-3.5 h-3.5 text-amber-400 shrink-0" /> : <Moon className="ms-icon-interactive w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">{darkMode ? t('shell.light') : t('shell.dark')}</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="ms-btn-interactive flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg ms-subtle text-xs font-medium text-rose-500 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer whitespace-nowrap min-w-0"
            >
              <LogOut className="ms-icon-interactive w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('shell.signOut')}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Header (3-zone contract) */}
        <header className="sticky top-0 z-40 min-h-[3.5rem] md:h-16 px-3 sm:px-4 md:px-8 ms-safe-top border-b border-[var(--ms-border)] bg-[var(--ms-bg)]/85 backdrop-blur-xl flex items-center justify-between gap-2.5 sm:gap-4">
          {/* Left Zone: Mobile Profile/Brand + Active Context */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 relative">
            <button
              id="btn-profile-avatar"
              type="button"
              onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
              className="lg:hidden flex items-center gap-1 min-w-[44px] min-h-[44px] px-1 rounded-full hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0 justify-center"
              title={t('shell.accountMenu')}
              aria-label={t('shell.accountMenu')}
            >
              <div className="w-8 h-8 rounded-full overflow-hidden border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center">
                {currentUser?.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={displayName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-xs font-semibold text-white">{initials || 'MS'}</span>
                )}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--ms-text-muted)]" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline text-sm text-[var(--ms-text-muted)] whitespace-nowrap">
                {t('brand.name')}
              </span>
              <span className="hidden sm:inline text-sm text-[var(--ms-text-muted)]" aria-hidden="true">
                /
              </span>
              <h2 className="font-display text-sm md:text-base font-semibold text-[var(--ms-text)] truncate">
                {t(TAB_TITLE_KEYS[activeTab])}
              </h2>
            </div>

            {/* Mobile Profile Bottom Sheet */}
            <AnimatePresence>
              {isProfileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 lg:hidden"
                    onClick={() => setIsProfileMenuOpen(false)}
                  />
                  <motion.div
                    id="profile-mobile-bottom-sheet"
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', damping: 28, stiffness: 260 }}
                    className="fixed bottom-0 left-0 right-0 ms-glass rounded-t-3xl z-50 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] flex flex-col lg:hidden max-h-[85dvh] overflow-y-auto no-scrollbar space-y-4"
                  >
                    <div className="w-10 h-1 bg-[var(--ms-text)]/20 rounded-full mx-auto shrink-0" />

                    <div className="flex items-center gap-3.5 pb-4 border-b border-[var(--ms-border)]">
                      <div className="w-12 h-12 rounded-full overflow-hidden border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center shrink-0">
                        {currentUser?.avatarUrl ? (
                          <img
                            src={currentUser.avatarUrl}
                            alt={displayName}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="text-sm font-semibold text-white">{initials || 'MS'}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display font-semibold text-base text-[var(--ms-text)] truncate">
                          {displayName}
                        </p>
                        <p className="text-xs text-[var(--ms-text-secondary)] truncate">{displayEmail}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsProfileMenuOpen(false)}
                        className="min-w-[40px] min-h-[40px] rounded-xl ms-subtle flex items-center justify-center text-[var(--ms-text-muted)] cursor-pointer shrink-0"
                        aria-label={t('common.close')}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[var(--ms-text-secondary)] py-1">
                      <span className="font-mono-tabular">
                        {t('shell.streakDays', { count: formatNumber(streakDays) })}
                      </span>
                      <span className="font-mono-tabular">
                        {t('shell.completionPercent', { percent: formatNumber(productivityRatio) })}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('profile');
                          setIsProfileMenuOpen(false);
                        }}
                        className="w-full min-h-[48px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--ms-text)] hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-[var(--ms-accent-bright)] shrink-0" />
                        <span>{t('shell.profileSettings')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={onToggleDarkMode}
                        className="w-full min-h-[48px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--ms-text)] hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span className="flex items-center gap-3">
                          {darkMode ? (
                            <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : (
                            <Moon className="w-4 h-4 text-[var(--ms-text-secondary)] shrink-0" />
                          )}
                          <span>{darkMode ? t('shell.lightAppearance') : t('shell.darkAppearance')}</span>
                        </span>
                        <span className="text-xs text-[var(--ms-text-muted)]">
                          {darkMode ? t('common.on') : t('common.off')}
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={onSignOut}
                      className="w-full min-h-[48px] flex items-center justify-center gap-2 py-3 rounded-xl bg-rose-500/10 text-rose-500 dark:text-rose-400 text-sm font-semibold cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('shell.signOut')}</span>
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

          {/* Right Zone: Search + Primary New Task Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="ms-btn-interactive h-10 min-w-[40px] px-2.5 sm:px-3 rounded-xl ms-subtle hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.07] text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] flex items-center justify-center gap-2 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              title={t('shell.searchTooltip')}
              aria-label={t('common.search')}
            >
              <Search className="ms-icon-interactive w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">{t('common.search')}</span>
            </button>

            <button
              type="button"
              onClick={onOpenNewTask}
              className="ms-btn-interactive ms-btn-primary h-10 px-3 sm:px-4 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="ms-icon-interactive w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>{t('shell.newTask')}</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main
          className={`flex-1 w-full max-w-[1200px] mx-auto ${
            isFullHeightMobileTab
              ? `px-2 py-2 sm:px-4 sm:py-4 lg:px-8 lg:py-8 ${
                  isKeyboardOpen
                    ? 'pb-2'
                    : 'pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))]'
                } lg:pb-10`
              : `px-3.5 py-4 sm:px-5 sm:py-6 md:px-8 md:py-8 ${
                  isKeyboardOpen
                    ? 'pb-4'
                    : 'pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))]'
                } lg:pb-10`
          }`}
        >
          {children}
        </main>
      </div>

      {/* Mobile "More" Drawer (Calendar, Focus Timer, Settings + Appearance/Sign Out) */}
      <AnimatePresence>
        {isMoreMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 lg:hidden"
              onClick={() => setIsMoreMenuOpen(false)}
            />
            <motion.div
              id="mobile-more-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="fixed bottom-0 left-0 right-0 z-50 lg:hidden ms-glass rounded-t-3xl px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] max-h-[85dvh] overflow-y-auto no-scrollbar space-y-4 shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label={t('nav.moreTitle')}
            >
              <div className="w-10 h-1 bg-[var(--ms-text)]/20 rounded-full mx-auto shrink-0" />

              <div className="flex items-center justify-between gap-3 pb-2 border-b border-[var(--ms-border)]">
                <h3 className="font-display text-base font-semibold text-[var(--ms-text)]">
                  {t('nav.moreTitle')}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsMoreMenuOpen(false)}
                  className="min-w-[40px] min-h-[40px] rounded-xl ms-subtle flex items-center justify-center text-[var(--ms-text-muted)] hover:text-[var(--ms-text)] cursor-pointer"
                  aria-label={t('common.close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {[
                  {
                    id: 'calendar' as MainTab,
                    label: t('nav.calendar'),
                    subtitle: t('calendar.subtitle'),
                    icon: CalendarIcon,
                  },
                  {
                    id: 'timer' as MainTab,
                    label: t('nav.timer'),
                    subtitle: t('timer.subtitle'),
                    icon: ClockIcon,
                  },
                  {
                    id: 'profile' as MainTab,
                    label: t('nav.profile'),
                    subtitle: t('tabTitle.profile'),
                    icon: Settings,
                  },
                ].map((dest) => {
                  const Icon = dest.icon;
                  const isActive = activeTab === dest.id;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(dest.id);
                        setIsMoreMenuOpen(false);
                      }}
                      className={`w-full min-h-[56px] flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#2563eb]/15 border-[#3b82f6]/40 text-[var(--ms-accent-bright)]'
                          : 'ms-subtle border-[var(--ms-border)] text-[var(--ms-text)] hover:border-[var(--ms-border-strong)]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-[#2563eb] text-white'
                              : 'bg-slate-900/[0.05] dark:bg-white/[0.05] text-[var(--ms-accent-bright)]'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold truncate">{dest.label}</p>
                          <p className="text-xs text-[var(--ms-text-muted)] truncate">{dest.subtitle}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--ms-text-muted)] shrink-0" />
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[var(--ms-border)] flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  className="flex-1 min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl ms-subtle text-xs font-medium text-[var(--ms-text)] cursor-pointer"
                >
                  {darkMode ? (
                    <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Moon className="w-4 h-4 text-[var(--ms-text-secondary)] shrink-0" />
                  )}
                  <span className="truncate">
                    {darkMode ? t('shell.lightAppearance') : t('shell.darkAppearance')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreMenuOpen(false);
                    onSignOut();
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-500/10 text-rose-500 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('shell.signOut')}</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Compact Fixed Bottom Navigation */}
      {!isKeyboardOpen && (
        <nav
          aria-label={t('nav.mobileAria')}
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--ms-border)] bg-[var(--ms-bg-elevated)]/92 backdrop-blur-xl ms-safe-bottom shadow-[0_-8px_28px_rgba(0,0,0,0.22)]"
        >
          <div className="grid grid-cols-6 items-center px-1 py-1">
            {[
              { id: 'dashboard' as MainTab, labelKey: 'nav.mobileHome' as TranslationKey, icon: LayoutDashboard },
              { id: 'tasks' as MainTab, labelKey: 'nav.tasks' as TranslationKey, icon: ListTodo },
              { id: 'aitutor' as MainTab, labelKey: 'nav.mobileAiOrb' as TranslationKey, icon: Sparkles },
              { id: 'connect' as MainTab, labelKey: 'nav.mobileConnect' as TranslationKey, icon: Globe },
              { id: 'messages' as MainTab, labelKey: 'nav.messages' as TranslationKey, icon: MessageSquare },
            ].map((navItem) => {
              const Icon = navItem.icon;
              const isActive = activeTab === navItem.id && !isMoreMenuOpen;
              const showUnread = navItem.id === 'messages' && unreadMessagesCount > 0;
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => onSelectTab(navItem.id)}
                  className={`ms-btn-interactive min-w-0 min-h-[52px] flex flex-col items-center justify-center gap-1 px-0.5 py-1 rounded-xl cursor-pointer relative ${
                    isActive
                      ? 'text-[var(--ms-accent-bright)] bg-[#2563eb]/15'
                      : 'text-[var(--ms-text-muted)] hover:text-[var(--ms-text)]'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    <Icon className="ms-icon-interactive w-[18px] h-[18px] shrink-0" />
                    {showUnread && (
                      <span
                        aria-label={t('shell.unreadMessagesAria', { count: unreadMessagesCount })}
                        className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#2563eb] text-white text-[9px] font-mono-tabular font-bold inline-flex items-center justify-center ring-2 ring-[var(--ms-bg-elevated)]"
                      >
                        {unreadMessagesCount > 9 ? '9+' : formatNumber(unreadMessagesCount)}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-medium leading-none truncate max-w-full">
                    {t(navItem.labelKey)}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleOpenMoreMenu}
              aria-expanded={isMoreMenuOpen}
              aria-label={t('nav.moreAria')}
              className={`ms-btn-interactive min-w-0 min-h-[52px] flex flex-col items-center justify-center gap-1 px-0.5 py-1 rounded-xl cursor-pointer ${
                isMoreTabActive
                  ? 'text-[var(--ms-accent-bright)] bg-[#2563eb]/15'
                  : 'text-[var(--ms-text-muted)] hover:text-[var(--ms-text)]'
              }`}
            >
              <MoreHorizontal className="ms-icon-interactive w-[18px] h-[18px] shrink-0" />
              <span className="text-[10px] font-medium leading-none truncate max-w-full">
                {t('nav.more')}
              </span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};
