/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  ListTodo,
  Timer as ClockIcon,
  User,
  Search,
  Plus,
  X,
  ChevronDown,
  Send,
  TrendingUp,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Award,
  ArrowRight,
  LogOut,
  Moon,
  Sun,
  Pencil,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  History,
  Save,
  Volume2,
  Square,
  MessageSquare,
  Globe,
  Check,
  Repeat,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { INITIAL_TASKS, INITIAL_CHAT } from './data';
import {
  Task,
  ChatMessage,
  Priority,
  TaskStatus,
  RecurrenceFrequency,
  ChatConversation,
  AiTaskOperation,
  PendingTaskDelete,
} from './types';
import { useAuth } from './context/AuthContext';
import { useLanguage, translateWithFallback } from './context/LanguageContext';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from './i18n';
import { LuminousOrb } from './components/LuminousOrb';
import { OnboardingView, LoginView, RegisterView, PreloaderView } from './components/AuthViews';
import { AppShell, MainTab } from './components/AppShell';
import { ConnectHub } from './components/ConnectHub';
import { MessagesView } from './components/MessagesView';
import { useConnectWorkspace } from './hooks/useConnectWorkspace';
import { useReadAloud } from './hooks/useReadAloud';
import { ReadAloudBar } from './components/ReadAloudBar';
import { ReadAloudPanel } from './components/ReadAloudPanel';
import { MarkdownMessage } from './components/MarkdownMessage';
import { useVoiceToText } from './hooks/useVoiceToText';
import { VoiceInputStatusBar, VoiceMicButton } from './components/VoiceInputBar';
import { useMobileViewport } from './hooks/useMobileViewport';
import { parseApiJsonResponse } from './utils/apiResponse';

const generateUuid = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const isValidUuid = (id: string) => {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
};

const isValidIsoDateString = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const getLocalDateString = (d: Date = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const isValidRecurrence = (value: unknown): value is RecurrenceFrequency => {
  return (
    value === 'none' ||
    value === 'daily' ||
    value === 'weekly' ||
    value === 'biweekly' ||
    value === 'monthly'
  );
};

const computeNextRecurrenceDate = (
  dueDate: string,
  recurrence: RecurrenceFrequency
): string | null => {
  if (recurrence === 'none' || !isValidIsoDateString(dueDate)) return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  let targetDate: Date;

  if (recurrence === 'daily') {
    targetDate = new Date(Date.UTC(y, m - 1, d + 1));
  } else if (recurrence === 'weekly') {
    targetDate = new Date(Date.UTC(y, m - 1, d + 7));
  } else if (recurrence === 'biweekly') {
    targetDate = new Date(Date.UTC(y, m - 1, d + 14));
  } else {
    const targetYear = y + Math.floor(m / 12);
    const targetMonth = m % 12;
    const daysInTargetMonth = new Date(
      Date.UTC(targetYear, targetMonth + 1, 0)
    ).getUTCDate();
    const clampedDay = Math.min(d, daysInTargetMonth);
    targetDate = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
  }

  const nextY = targetDate.getUTCFullYear();
  const nextM = String(targetDate.getUTCMonth() + 1).padStart(2, '0');
  const nextD = String(targetDate.getUTCDate()).padStart(2, '0');
  return `${nextY}-${nextM}-${nextD}`;
};

export default function App() {
  const {
    language,
    intlLocale,
    setLanguage,
    t,
    formatDate,
    formatNumber,
    formatTime,
    translateStudentLevel,
    translateFocusCategory,
    translateAuthError,
  } = useLanguage();

  const {
    user: authUser,
    profile: authProfile,
    loading: authLoading,
    signUp: localSignUp,
    signIn: localSignIn,
    signInAsDemo,
    signOut: localSignOut,
    resetPassword: localResetPassword,
    updateProfile: localUpdateProfile,
  } = useAuth();

  const [currentUser, setCurrentUser] = useState<{
    fullName: string;
    email: string;
    studentLevel: string;
    avatarUrl?: string;
  } | null>(null);

  const [currentScreen, setCurrentScreen] = useState<
    'onboarding' | 'login' | 'register' | 'preloader' | 'main'
  >('onboarding');

  useEffect(() => {
    if (!authLoading) {
      if (authUser && authProfile) {
        setCurrentUser(authProfile);
        if (
          currentScreen === 'onboarding' ||
          currentScreen === 'login' ||
          currentScreen === 'register'
        ) {
          setCurrentScreen('preloader');
        }
      } else {
        setCurrentUser(null);
        const onboardingDone = localStorage.getItem('mindstream_onboarding_completed') === 'true';
        if (currentScreen === 'main' || currentScreen === 'preloader') {
          setCurrentScreen('login');
        } else if (currentScreen === 'onboarding' && onboardingDone) {
          setCurrentScreen('login');
        }
      }
    }
  }, [authUser, authProfile, authLoading]);

  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const [onboardingSlide, setOnboardingSlide] = useState(0);
  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const { isMobile, isKeyboardOpen, viewportHeight } = useMobileViewport();

  // Dark Mode defaults to true for the obsidian & electric-blue visual identity
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const stored = localStorage.getItem('mindstream_dark_mode');
    return stored === null ? true : stored === 'true';
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('mindstream_dark_mode', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('mindstream_dark_mode', 'false');
    }
  }, [darkMode]);

  // Login Form States
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRememberMe, setLoginRememberMe] = useState(true);

  // Register Form States
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [registerStudentLevel, setRegisterStudentLevel] = useState('Undergraduate (Senior)');

  // Profile Edit Form States
  const [profileNameInput, setProfileNameInput] = useState('');
  const [profileLevelInput, setProfileLevelInput] = useState('Undergraduate (Senior)');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setProfileNameInput(currentUser.fullName);
      setProfileLevelInput(currentUser.studentLevel);
    }
  }, [currentUser]);

  // Core mutable application state
  const [tasks, setTasks] = useState<Task[]>([]);
  const tasksRef = useRef<Task[]>([]);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  // Persistent conversations and chat sessions
  const [conversations, setConversations] = useState<ChatConversation[]>(() => {
    const saved = localStorage.getItem('mindstream_conversations');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse conversations:', e);
      }
    }
    const defaultConv: ChatConversation = {
      id: 'conv-default',
      title: 'Biology & Krebs Cycle Prep',
      messages: INITIAL_CHAT,
      createdAt: formatDate(new Date()),
    };
    return [defaultConv];
  });

  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    const savedActive = localStorage.getItem('mindstream_active_conv_id');
    return savedActive || 'conv-default';
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const savedActive = localStorage.getItem('mindstream_active_conv_id') || 'conv-default';
    const savedConvs = localStorage.getItem('mindstream_conversations');
    if (savedConvs) {
      try {
        const parsed = JSON.parse(savedConvs);
        if (Array.isArray(parsed)) {
          const found = parsed.find((c: ChatConversation) => c.id === savedActive);
          if (found) return found.messages;
          if (parsed.length > 0) return parsed[0].messages;
        }
      } catch (e) {
        console.error('Failed to load initial messages from active conversation:', e);
      }
    }
    return INITIAL_CHAT;
  });

  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [renameTitleInput, setRenameTitleInput] = useState<string>('');
  const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState(false);
  const [companionMode, setCompanionMode] = useState<'chat' | 'reader'>('chat');
  const [pastedReadText, setPastedReadText] = useState('');
  const [streakDays, setStreakDays] = useState(12);
  const [dashboardOrbPrompt, setDashboardOrbPrompt] = useState('');
  const [demoResetVersion, setDemoResetVersion] = useState(0);

  useEffect(() => {
    if (activeConversationId) {
      setConversations((prev) => {
        const updated = prev.map((c) => {
          if (c.id === activeConversationId) {
            let title = c.title;
            const isDefaultPlaceholderTitle =
              title === 'New Chat' ||
              title === 'Untitled Conversation' ||
              Object.values(TRANSLATIONS).some((dict) => dict['ai.newConversation'] === title);
            if (isDefaultPlaceholderTitle) {
              const firstUserMsg = chatMessages.find((m) => m.role === 'user');
              if (firstUserMsg) {
                title =
                  firstUserMsg.text.length > 25
                    ? firstUserMsg.text.substring(0, 22) + '...'
                    : firstUserMsg.text;
              }
            }
            return { ...c, title, messages: chatMessages };
          }
          return c;
        });
        localStorage.setItem('mindstream_conversations', JSON.stringify(updated));
        return updated;
      });
    }
  }, [chatMessages, activeConversationId]);

  useEffect(() => {
    const selectedConv = conversations.find((c) => c.id === activeConversationId);
    if (selectedConv) {
      setChatMessages(selectedConv.messages);
      localStorage.setItem('mindstream_active_conv_id', activeConversationId);
    }
  }, [activeConversationId]);

  // Task Modal Form State
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskDueDate, setTaskDueDate] = useState(getLocalDateString());
  const [taskPriority, setTaskPriority] = useState<Priority>('medium');
  const [taskRecurrence, setTaskRecurrence] = useState<RecurrenceFrequency>('none');
  const [taskNotes, setTaskNotes] = useState('');

  // Calendar State
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [calendarView, setCalendarView] = useState<'month' | 'week'>('month');

  // Task Filter State
  const [taskFilter, setTaskFilter] = useState<'pending' | 'completed'>('pending');

  const weekdayShortNames = useMemo(
    () =>
      Array.from({ length: 7 }, (_, idx) => {
        const d = new Date(2024, 0, 1 + idx);
        return new Intl.DateTimeFormat(intlLocale, { weekday: 'short' }).format(d);
      }),
    [intlLocale]
  );

  const calendarDaysInfo = useMemo(() => {
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const rawFirstDay = new Date(currentYear, currentMonth, 1).getDay();
    const firstDayIndex = rawFirstDay === 0 ? 6 : rawFirstDay - 1;

    const prevMonthVal = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYearVal = currentMonth === 0 ? currentYear - 1 : currentYear;
    const prevMonthDays = new Date(prevYearVal, prevMonthVal + 1, 0).getDate();

    const fillerDays = Array.from(
      { length: firstDayIndex },
      (_, i) => prevMonthDays - firstDayIndex + 1 + i
    );

    const totalCells = fillerDays.length + daysInMonth;
    const nextMonthFillerCount = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    const nextMonthFiller = Array.from({ length: nextMonthFillerCount }, (_, i) => i + 1);

    return { daysInMonth, fillerDays, nextMonthFiller };
  }, [currentMonth, currentYear]);

  // Week dates around selectedDate (Monday -> Sunday)
  const weekDays = useMemo(() => {
    const anchor = new Date(selectedDate + 'T00:00:00');
    const day = anchor.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(anchor);
    monday.setDate(anchor.getDate() + diffToMonday);
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return {
        dateStr: getLocalDateString(d),
        dayName: new Intl.DateTimeFormat(intlLocale, { weekday: 'short' }).format(d),
        dayNum: d.getDate(),
        monthShort: new Intl.DateTimeFormat(intlLocale, { month: 'short' }).format(d),
      };
    });
  }, [selectedDate, intlLocale]);

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((prev) => prev - 1);
    } else {
      setCurrentMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((prev) => prev + 1);
    } else {
      setCurrentMonth((prev) => prev + 1);
    }
  };

  // Focus Timer Pomodoro State
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerCategory, setTimerCategory] = useState('Deep Focus');
  const [timerTargetMinutes, setTimerTargetMinutes] = useState(25);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [studyHours, setStudyHours] = useState(4.5);
  const [studySessions, setStudySessions] = useState<any[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Local persistence helpers (100% browser localStorage for self-contained Competition Demo)
  const getLocalStorageKey = (kind: 'tasks' | 'sessions' | 'streak', userId: string) =>
    `mindstream_${kind}_${userId}`;

  const saveLocalTasks = useCallback((userId: string, nextTasks: Task[]) => {
    try {
      localStorage.setItem(getLocalStorageKey('tasks', userId), JSON.stringify(nextTasks));
    } catch (e) {
      console.warn('Failed to persist tasks locally:', e);
    }
  }, []);

  const saveLocalSessions = useCallback((userId: string, nextSessions: any[]) => {
    try {
      localStorage.setItem(getLocalStorageKey('sessions', userId), JSON.stringify(nextSessions));
    } catch (e) {
      console.warn('Failed to persist study sessions locally:', e);
    }
  }, []);

  const saveLocalStreak = useCallback((userId: string, days: number) => {
    try {
      localStorage.setItem(getLocalStorageKey('streak', userId), String(days));
    } catch (e) {
      console.warn('Failed to persist study streak locally:', e);
    }
  }, []);

  const loadLocalWorkspaceData = useCallback(
    async (silent = false) => {
      if (!authUser) return;
      if (!silent) setIsRefreshing(true);

      try {
        const storedTasksRaw = localStorage.getItem(getLocalStorageKey('tasks', authUser.id));
        if (storedTasksRaw !== null) {
          const parsedTasks = JSON.parse(storedTasksRaw);
          if (Array.isArray(parsedTasks)) {
            const seen = new Set<string>();
            const deduped = parsedTasks.filter((t: Task) => {
              if (!t?.id || seen.has(t.id)) return false;
              seen.add(t.id);
              return true;
            });
            setTasks(deduped);
          } else {
            setTasks(INITIAL_TASKS);
            saveLocalTasks(authUser.id, INITIAL_TASKS);
          }
        } else {
          setTasks(INITIAL_TASKS);
          saveLocalTasks(authUser.id, INITIAL_TASKS);
        }

        const storedSessionsRaw = localStorage.getItem(getLocalStorageKey('sessions', authUser.id));
        if (storedSessionsRaw !== null) {
          const parsedSessions = JSON.parse(storedSessionsRaw);
          if (Array.isArray(parsedSessions) && parsedSessions.length > 0) {
            setStudySessions(parsedSessions);
            const totalHours = parsedSessions.reduce((sum, s) => {
              const h =
                s.study_hours ||
                s.studyHours ||
                Number((s.duration_seconds || s.durationSeconds || 0) / 3600);
              return sum + Number(h);
            }, 0);
            setStudyHours(totalHours > 0 ? parseFloat(totalHours.toFixed(1)) : 4.5);
          } else {
            setStudySessions([]);
            setStudyHours(4.5);
          }
        } else {
          setStudySessions([]);
          setStudyHours(4.5);
        }

        const storedStreakRaw = localStorage.getItem(getLocalStorageKey('streak', authUser.id));
        if (storedStreakRaw !== null) {
          const parsedStreak = Number(storedStreakRaw);
          setStreakDays(Number.isFinite(parsedStreak) && parsedStreak >= 0 ? parsedStreak : 12);
        } else {
          setStreakDays(12);
          saveLocalStreak(authUser.id, 12);
        }
      } catch (err) {
        console.warn('Failed to load local workspace data:', err);
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [authUser, saveLocalTasks, saveLocalStreak]
  );

  useEffect(() => {
    if (authUser) {
      void loadLocalWorkspaceData(false);
    }
  }, [authUser, loadLocalWorkspaceData]);

  // Chat Input & Scroll
  const [chatInput, setChatInput] = useState('');
  const [isAiTyping, setIsAiTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Search Overlay State
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Notification Toast State
  const [notification, setNotification] = useState<{
    message: string;
    type: 'success' | 'info';
  } | null>(null);

  const showBannerNotification = useCallback(
    (message: string, type: 'success' | 'info') => {
      setNotification({ message, type });
      setTimeout(() => {
        setNotification(null);
      }, 4000);
    },
    []
  );

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isAiTyping]);

  useEffect(() => {
    if (isAddingTask || showSearch) {
      document.body.classList.add('overflow-hidden');
    } else {
      document.body.classList.remove('overflow-hidden');
    }
    return () => {
      document.body.classList.remove('overflow-hidden');
    };
  }, [isAddingTask, showSearch]);

  // Pomodoro Timer Intervals
  useEffect(() => {
    if (isTimerRunning) {
      timerRef.current = setInterval(() => {
        if (timerSeconds > 0) {
          setTimerSeconds((prev) => prev - 1);
        } else if (timerSeconds === 0) {
          if (timerMinutes > 0) {
            setTimerMinutes((prev) => prev - 1);
            setTimerSeconds(59);
          } else {
            setIsTimerRunning(false);
            if (timerRef.current) clearInterval(timerRef.current);
            const addedHours = Number((timerTargetMinutes / 60).toFixed(2));
            setStudyHours((prev) => parseFloat((prev + addedHours).toFixed(1)));
            setStreakDays((prev) => {
              const nextStreak = prev + 1;
              if (authUser) saveLocalStreak(authUser.id, nextStreak);
              return nextStreak;
            });
            showBannerNotification(t('timer.completedNotify'), 'success');
            setTimerMinutes(timerTargetMinutes);
            setTimerSeconds(0);

            const newSession = {
              id: `session-${Date.now()}`,
              user_id: authUser?.id || 'offline-user',
              category: timerCategory,
              duration_seconds: timerTargetMinutes * 60,
              study_hours: addedHours,
              completed_at: new Date().toISOString(),
            };
            setStudySessions((prev) => {
              const nextSessions = [...prev, newSession];
              if (authUser) {
                saveLocalSessions(authUser.id, nextSessions);
              }
              return nextSessions;
            });
          }
        }
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [
    isTimerRunning,
    timerMinutes,
    timerSeconds,
    timerCategory,
    authUser,
    timerTargetMinutes,
    saveLocalSessions,
    saveLocalStreak,
    showBannerNotification,
    t,
  ]);

  const readAloud = useReadAloud(showBannerNotification);

  const aiComposerVoice = useVoiceToText({
    value: chatInput,
    onChangeValue: setChatInput,
  });

  const taskTitleVoice = useVoiceToText({
    value: taskTitle,
    onChangeValue: setTaskTitle,
  });

  const taskNotesVoice = useVoiceToText({
    value: taskNotes,
    onChangeValue: setTaskNotes,
  });

  const connectWorkspace = useConnectWorkspace({
    currentUser,
    tasks,
    resetVersion: demoResetVersion,
    onNotify: showBannerNotification,
  });

  const handleStartDirectConversation = useCallback(
    (studentId: string) => {
      connectWorkspace.openConversation(studentId);
      setActiveTab('messages');
    },
    [connectWorkspace]
  );

  // Authentication Handlers (100% local)
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      showBannerNotification(t('auth.notify.fillLogin'), 'info');
      return;
    }

    setIsAuthSubmitting(true);
    try {
      await localSignIn(loginEmail.trim(), loginPassword, loginRememberMe);
      showBannerNotification(t('auth.notify.welcomeBack'), 'success');
      setCurrentScreen('preloader');
    } catch (error: any) {
      console.error(error);
      showBannerNotification(
        translateAuthError(error?.message) || t('auth.notify.invalidCreds'),
        'info'
      );
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleDemoSignIn = async () => {
    setIsAuthSubmitting(true);
    try {
      await signInAsDemo();
      showBannerNotification(t('auth.notify.enteredDemo'), 'success');
      setCurrentScreen('preloader');
    } catch (error: any) {
      console.error(error);
      showBannerNotification(
        translateAuthError(error?.message) || t('auth.notify.demoFailed'),
        'info'
      );
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !registerName.trim() ||
      !registerEmail.trim() ||
      !registerPassword.trim() ||
      !registerConfirmPassword.trim()
    ) {
      showBannerNotification(t('auth.notify.fillRegister'), 'info');
      return;
    }

    if (registerPassword !== registerConfirmPassword) {
      showBannerNotification(t('auth.notify.passwordMismatch'), 'info');
      return;
    }

    setIsAuthSubmitting(true);
    try {
      await localSignUp(
        registerEmail.trim(),
        registerPassword,
        registerName.trim(),
        registerStudentLevel
      );
      showBannerNotification(t('auth.notify.accountCreated'), 'success');
      setRegisterName('');
      setRegisterEmail('');
      setRegisterPassword('');
      setRegisterConfirmPassword('');
      setCurrentScreen('login');
    } catch (error: any) {
      console.error(error);
      showBannerNotification(
        translateAuthError(error?.message) || t('auth.notify.registerFailed'),
        'info'
      );
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!loginEmail.trim()) {
      showBannerNotification(t('auth.notify.enterEmailFirst'), 'info');
      return;
    }
    setIsAuthSubmitting(true);
    try {
      await localResetPassword(loginEmail.trim());
    } catch (error: any) {
      showBannerNotification(
        translateAuthError(error?.message) || t('auth.notify.resetUnavailable'),
        'info'
      );
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      readAloud.stop();
      await localSignOut();
      setCurrentUser(null);
      setTasks([]);
      setStudyHours(4.5);
      localStorage.removeItem('mindstream_currentUser');
      localStorage.removeItem('mindstream_auth_token');
      sessionStorage.removeItem('mindstream_currentUser');
      sessionStorage.removeItem('mindstream_auth_token');
      setIsProfileMenuOpen(false);
      showBannerNotification(t('auth.notify.signedOut'), 'success');
      setCurrentScreen('login');
    } catch (error: any) {
      console.error(error);
      showBannerNotification(t('auth.notify.signOutFailed'), 'info');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileNameInput.trim()) {
      showBannerNotification(t('profile.notify.emptyName'), 'info');
      return;
    }
    setIsSavingProfile(true);
    try {
      await localUpdateProfile({
        fullName: profileNameInput.trim(),
        studentLevel: profileLevelInput,
      });
      setCurrentUser((prev) =>
        prev
          ? { ...prev, fullName: profileNameInput.trim(), studentLevel: profileLevelInput }
          : prev
      );
      showBannerNotification(t('profile.notify.updated'), 'success');
    } catch (err: any) {
      console.error(err);
      showBannerNotification(err.message || t('profile.notify.updateFailed'), 'info');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleResetAllDemoData = () => {
    readAloud.stop();
    setPastedReadText('');
    if (authUser) {
      saveLocalTasks(authUser.id, INITIAL_TASKS);
      localStorage.removeItem(`mindstream_events_${authUser.id}`);
      saveLocalSessions(authUser.id, []);
      saveLocalStreak(authUser.id, 12);
    }
    tasksRef.current = INITIAL_TASKS;
    setTasks(INITIAL_TASKS);
    setStudySessions([]);
    setStudyHours(4.5);
    setStreakDays(12);

    const defaultConv: ChatConversation = {
      id: 'conv-default',
      title: 'Biology & Krebs Cycle Prep',
      messages: INITIAL_CHAT,
      createdAt: formatDate(new Date()),
    };
    setConversations([defaultConv]);
    setActiveConversationId('conv-default');
    setChatMessages(INITIAL_CHAT);
    localStorage.setItem('mindstream_conversations', JSON.stringify([defaultConv]));
    localStorage.setItem('mindstream_active_conv_id', 'conv-default');

    setDemoResetVersion((prev) => prev + 1);
    showBannerNotification(t('profile.notify.allReset'), 'success');
  };

  // Onboarding Controls
  const handleOnboardingNext = () => {
    if (onboardingSlide < 2) {
      setOnboardingSlide((prev) => prev + 1);
    } else {
      localStorage.setItem('mindstream_onboarding_completed', 'true');
      setCurrentScreen('login');
    }
  };

  const handleOnboardingSkip = () => {
    localStorage.setItem('mindstream_onboarding_completed', 'true');
    setCurrentScreen('login');
  };

  // Preloader Transition
  useEffect(() => {
    if (currentScreen === 'preloader') {
      const timer = setTimeout(() => {
        setCurrentScreen('main');
      }, 2200);
      return () => clearTimeout(timer);
    }
  }, [currentScreen]);

  // Route Enforcer
  useEffect(() => {
    if (currentScreen === 'main' && !currentUser) {
      setCurrentScreen('login');
    }
  }, [currentScreen, currentUser]);

  // Chat Conversation Management
  const handleNewChat = () => {
    const newId = `conv-${Date.now()}`;
    const newConv: ChatConversation = {
      id: newId,
      title: t('ai.newConversation'),
      messages: [
        {
          id: `msg-welcome-${Date.now()}`,
          role: 'assistant',
          text: t('ai.welcomeMessage'),
          timestamp: formatTime(),
        },
      ],
      createdAt: formatDate(new Date()),
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveConversationId(newId);
    setChatMessages(newConv.messages);
    showBannerNotification(t('ai.notify.newChat'), 'success');
  };

  const handleDeleteConversation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (conversations.length <= 1) {
      showBannerNotification(t('ai.notify.keepOne'), 'info');
      return;
    }
    const updated = conversations.filter((c) => c.id !== id);
    setConversations(updated);
    localStorage.setItem('mindstream_conversations', JSON.stringify(updated));
    if (activeConversationId === id) {
      const nextActive = updated[0].id;
      setActiveConversationId(nextActive);
      setChatMessages(updated[0].messages);
    }
    showBannerNotification(t('ai.notify.deleted'), 'info');
  };

  const handleStartRename = (id: string, currentTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingConvId(id);
    setRenameTitleInput(currentTitle);
  };

  const handleSaveRename = (id: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTitleInput.trim()) return;
    setConversations((prev) => {
      const updated = prev.map((c) =>
        c.id === id ? { ...c, title: renameTitleInput.trim() } : c
      );
      localStorage.setItem('mindstream_conversations', JSON.stringify(updated));
      return updated;
    });
    setEditingConvId(null);
    showBannerNotification(t('ai.notify.renamed'), 'success');
  };

  // Reusable validated Task CRUD operations (used by both UI modals and AI Companion)
  const createTaskRecord = async (input: {
    id?: string;
    title: string;
    subject: string;
    dueDate: string;
    priority: Priority;
    notes?: string;
    status?: TaskStatus;
    completedPercent?: number;
    recurrence?: RecurrenceFrequency;
  }): Promise<Task | null> => {
    const cleanTitle = (input.title || '').trim();
    const cleanSubject = (input.subject || '').trim() || t('tasks.defaultSubject');
    const cleanDueDate = isValidIsoDateString(input.dueDate)
      ? input.dueDate.trim()
      : getLocalDateString();
    const cleanPriority: Priority =
      input.priority === 'low' || input.priority === 'medium' || input.priority === 'high'
        ? input.priority
        : 'medium';
    const cleanStatus: TaskStatus =
      input.status === 'progress' || input.status === 'completed' ? input.status : 'pending';
    const cleanRecurrence: RecurrenceFrequency = isValidRecurrence(input.recurrence)
      ? input.recurrence
      : 'none';

    if (!cleanTitle) return null;

    const newTask: Task = {
      id: input.id && isValidUuid(input.id) ? input.id : generateUuid(),
      title: cleanTitle,
      subject: cleanSubject,
      dueDate: cleanDueDate,
      priority: cleanPriority,
      status: cleanStatus,
      notes: (input.notes || '').trim() || t('tasks.defaultNotes'),
      completedPercent:
        typeof input.completedPercent === 'number'
          ? Math.max(0, Math.min(100, Math.round(input.completedPercent)))
          : cleanStatus === 'completed'
            ? 100
            : cleanStatus === 'progress'
              ? 35
              : 0,
      recurrence: cleanRecurrence,
    };

    const nextTasks = [newTask, ...tasksRef.current];
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    if (authUser) {
      saveLocalTasks(authUser.id, nextTasks);
    }

    return newTask;
  };

  const updateTaskRecord = async (
    taskId: string,
    rawUpdates: Partial<
      Pick<
        Task,
        | 'title'
        | 'subject'
        | 'dueDate'
        | 'priority'
        | 'status'
        | 'notes'
        | 'completedPercent'
        | 'nextMilestone'
        | 'recurrence'
      >
    >,
    options?: { onNextOccurrence?: (nextTask: Task) => void }
  ): Promise<Task | null> => {
    const existing = tasksRef.current.find((t) => t.id === taskId);
    if (!existing) return null;

    const sanitized: Partial<Task> = {};
    if (typeof rawUpdates.title === 'string' && rawUpdates.title.trim()) {
      sanitized.title = rawUpdates.title.trim();
    }
    if (typeof rawUpdates.subject === 'string' && rawUpdates.subject.trim()) {
      sanitized.subject = rawUpdates.subject.trim();
    }
    if (rawUpdates.dueDate !== undefined && isValidIsoDateString(rawUpdates.dueDate)) {
      sanitized.dueDate = rawUpdates.dueDate.trim();
    }
    if (
      rawUpdates.priority === 'low' ||
      rawUpdates.priority === 'medium' ||
      rawUpdates.priority === 'high'
    ) {
      sanitized.priority = rawUpdates.priority;
    }
    if (isValidRecurrence(rawUpdates.recurrence)) {
      sanitized.recurrence = rawUpdates.recurrence;
    }
    if (
      rawUpdates.status === 'pending' ||
      rawUpdates.status === 'progress' ||
      rawUpdates.status === 'completed'
    ) {
      sanitized.status = rawUpdates.status;
      if (rawUpdates.completedPercent === undefined) {
        sanitized.completedPercent =
          rawUpdates.status === 'completed'
            ? 100
            : rawUpdates.status === 'progress'
              ? Math.max(existing.completedPercent ?? 0, 35)
              : 0;
      }
    }
    if (typeof rawUpdates.notes === 'string') {
      sanitized.notes = rawUpdates.notes.trim() || t('tasks.defaultNotes');
    }
    if (
      typeof rawUpdates.completedPercent === 'number' &&
      Number.isFinite(rawUpdates.completedPercent)
    ) {
      sanitized.completedPercent = Math.max(
        0,
        Math.min(100, Math.round(rawUpdates.completedPercent))
      );
    }
    if (typeof rawUpdates.nextMilestone === 'string') {
      sanitized.nextMilestone = rawUpdates.nextMilestone;
    }

    if (Object.keys(sanitized).length === 0) return null;

    const updatedTask: Task = { ...existing, ...sanitized };
    let nextTasks = tasksRef.current.map((t) => (t.id === taskId ? updatedTask : t));

    const effectiveRecurrence: RecurrenceFrequency = updatedTask.recurrence || 'none';
    if (
      existing.status !== 'completed' &&
      updatedTask.status === 'completed' &&
      effectiveRecurrence !== 'none'
    ) {
      const nextDueDate = computeNextRecurrenceDate(updatedTask.dueDate, effectiveRecurrence);
      const alreadyScheduled =
        nextDueDate !== null &&
        nextTasks.some(
          (t) =>
            t.status !== 'completed' &&
            t.title === updatedTask.title &&
            t.subject === updatedTask.subject &&
            t.dueDate === nextDueDate &&
            (t.recurrence || 'none') === effectiveRecurrence
        );
      if (nextDueDate && !alreadyScheduled) {
        const nextOccurrence: Task = {
          id: generateUuid(),
          title: updatedTask.title,
          subject: updatedTask.subject,
          dueDate: nextDueDate,
          priority: updatedTask.priority,
          status: 'pending',
          notes: updatedTask.notes,
          completedPercent: 0,
          recurrence: effectiveRecurrence,
        };
        nextTasks = [nextOccurrence, ...nextTasks];
        options?.onNextOccurrence?.(nextOccurrence);
      }
    }

    tasksRef.current = nextTasks;
    setTasks(nextTasks);

    if (authUser) {
      saveLocalTasks(authUser.id, nextTasks);
    }

    return updatedTask;
  };

  const completeTaskRecord = async (
    taskId: string,
    options?: { onNextOccurrence?: (nextTask: Task) => void }
  ): Promise<Task | null> => {
    return updateTaskRecord(taskId, { status: 'completed', completedPercent: 100 }, options);
  };

  const deleteTaskRecord = async (taskId: string): Promise<boolean> => {
    const existing = tasksRef.current.find((t) => t.id === taskId);
    if (!existing) return false;

    const nextTasks = tasksRef.current.filter((t) => t.id !== taskId);
    tasksRef.current = nextTasks;
    setTasks(nextTasks);

    if (authUser) {
      saveLocalTasks(authUser.id, nextTasks);
    }

    return true;
  };

  const executeAiTaskOperations = async (
    operations: AiTaskOperation[]
  ): Promise<AiTaskOperation[]> => {
    const executed: AiTaskOperation[] = [];
    let lastScheduledNextDate: string | null = null;
    for (const op of operations) {
      if (op.type === 'create') {
        const created = await createTaskRecord(op.task);
        if (created) executed.push({ type: 'create', task: created });
      } else if (op.type === 'update') {
        const updated = await updateTaskRecord(op.taskId, op.updates, {
          onNextOccurrence: (nextTask) => {
            lastScheduledNextDate = nextTask.dueDate;
          },
        });
        if (updated) executed.push(op);
      } else if (op.type === 'complete') {
        const completed = await completeTaskRecord(op.taskId, {
          onNextOccurrence: (nextTask) => {
            lastScheduledNextDate = nextTask.dueDate;
          },
        });
        if (completed) executed.push(op);
      } else if (op.type === 'delete') {
        const deleted = await deleteTaskRecord(op.taskId);
        if (deleted) executed.push(op);
      }
    }

    if (executed.length > 0) {
      const summaryLabel =
        executed.length === 1
          ? executed[0].type === 'create'
            ? t('ai.notify.taskCreated', { title: executed[0].task.title })
            : executed[0].type === 'delete'
              ? t('ai.notify.taskDeleted', { title: executed[0].title })
              : (executed[0].type === 'complete' || executed[0].type === 'update') &&
                  lastScheduledNextDate
                ? t('tasks.notify.completedNextScheduled', {
                    date: formatDate(lastScheduledNextDate, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    }),
                  })
                : executed[0].type === 'complete'
                  ? t('ai.notify.taskCompleted')
                  : t('ai.notify.taskUpdated')
          : t('ai.notify.tasksMultiUpdated', { count: formatNumber(executed.length) });
      showBannerNotification(summaryLabel, 'success');
    }

    return executed;
  };

  const handleConfirmAiDelete = async (messageId: string, pending: PendingTaskDelete) => {
    const deleted = await deleteTaskRecord(pending.taskId);
    setChatMessages((prev) => {
      const updated = prev.map((m) =>
        m.id === messageId ? { ...m, pendingDeleteResolved: 'confirmed' as const } : m
      );
      const confirmMsg: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        role: 'assistant',
        text: deleted
          ? t('ai.notify.deleteConfirmedMsg', {
              title: pending.title,
              subject: pending.subject,
            })
          : t('ai.notify.deleteMissingMsg', { title: pending.title }),
        timestamp: formatTime(),
        executedOperations: deleted
          ? [{ type: 'delete', taskId: pending.taskId, title: pending.title }]
          : undefined,
      };
      return [...updated, confirmMsg];
    });
    if (deleted) {
      showBannerNotification(t('ai.notify.taskDeleted', { title: pending.title }), 'info');
    }
  };

  const handleCancelAiDelete = (messageId: string, pending: PendingTaskDelete) => {
    setChatMessages((prev) => {
      const updated = prev.map((m) =>
        m.id === messageId ? { ...m, pendingDeleteResolved: 'cancelled' as const } : m
      );
      const cancelMsg: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        role: 'assistant',
        text: t('ai.notify.deleteCancelledMsg', { title: pending.title }),
        timestamp: formatTime(),
      };
      return [...updated, cancelMsg];
    });
  };

  const handleSendChatMessage = async (presetText?: string) => {
    const textToSend = presetText || chatInput;
    if (!textToSend.trim()) return;
    if (!presetText) {
      aiComposerVoice.clearSession();
    }

    const userMsgId = `msg-user-${Date.now()}`;
    const timeStr = formatTime();

    const activePendingDelete =
      [...chatMessages]
        .reverse()
        .find((m) => m.pendingDelete && !m.pendingDeleteResolved)?.pendingDelete ?? null;

    const chatHistory = chatMessages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      text: m.text,
    }));

    const newUserMessage: ChatMessage = {
      id: userMsgId,
      role: 'user',
      text: textToSend,
      timestamp: timeStr,
    };

    setChatMessages((prev) => [...prev, newUserMessage]);
    setChatInput('');
    setIsAiTyping(true);

    try {
      const response = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          history: chatHistory,
          tasks: tasksRef.current,
          currentDate: getLocalDateString(),
          pendingDeleteTaskId: activePendingDelete?.taskId ?? null,
        }),
      });

      const data = await parseApiJsonResponse<{
        text?: string;
        operations?: AiTaskOperation[];
        pendingDelete?: PendingTaskDelete | null;
      }>(response, t('ai.networkError'));

      const rawOps: AiTaskOperation[] = Array.isArray(data.operations) ? data.operations : [];
      const executedOps = await executeAiTaskOperations(rawOps);
      const nextPendingDelete: PendingTaskDelete | null = data.pendingDelete || null;

      const aiResponseText = data.text || t('ai.fallbackPrompt');

      const aiMsgId = `msg-ai-${Date.now()}`;
      const newAiMessage: ChatMessage = {
        id: aiMsgId,
        role: 'assistant',
        text: aiResponseText,
        timestamp: formatTime(),
        executedOperations: executedOps.length > 0 ? executedOps : undefined,
        pendingDelete: nextPendingDelete,
      };

      setChatMessages((prev) => {
        const cleaned = prev.map((m) => {
          if (m.pendingDelete && !m.pendingDeleteResolved) {
            const wasDeleted = executedOps.some(
              (op) => op.type === 'delete' && op.taskId === m.pendingDelete?.taskId
            );
            return {
              ...m,
              pendingDeleteResolved: wasDeleted ? ('confirmed' as const) : ('cancelled' as const),
            };
          }
          return m;
        });
        return [...cleaned, newAiMessage];
      });
    } catch (err: any) {
      console.error(err);
      const errMessage: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: 'assistant',
        text: err?.message || t('ai.networkError'),
        timestamp: formatTime(),
      };
      setChatMessages((prev) => [...prev, errMessage]);
    } finally {
      setIsAiTyping(false);
    }
  };

  const handleDashboardOrbSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dashboardOrbPrompt.trim()) {
      setCompanionMode('chat');
      setActiveTab('aitutor');
      return;
    }
    const prompt = dashboardOrbPrompt.trim();
    setDashboardOrbPrompt('');
    setCompanionMode('chat');
    setActiveTab('aitutor');
    void handleSendChatMessage(prompt);
  };

  // Task CRUD (UI Form Modals & Buttons delegating to shared validated functions)
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskSubject.trim()) {
      showBannerNotification(t('tasks.notify.enterTitleSubject'), 'info');
      return;
    }
    taskTitleVoice.clearSession();
    taskNotesVoice.clearSession();

    if (editingTask) {
      const targetTitle = taskTitle.trim();
      await updateTaskRecord(editingTask.id, {
        title: targetTitle,
        subject: taskSubject.trim(),
        dueDate: taskDueDate,
        priority: taskPriority,
        recurrence: taskRecurrence,
        notes: taskNotes.trim() || t('tasks.defaultNotes'),
      });
      closeAddTaskModal();
      showBannerNotification(t('tasks.notify.updated', { title: targetTitle }), 'success');
    } else {
      const created = await createTaskRecord({
        title: taskTitle.trim(),
        subject: taskSubject.trim(),
        dueDate: taskDueDate,
        priority: taskPriority,
        recurrence: taskRecurrence,
        notes: taskNotes.trim() || t('tasks.defaultNotes'),
        status: 'pending',
        completedPercent: 0,
      });
      closeAddTaskModal();
      if (created) {
        showBannerNotification(t('tasks.notify.saved', { title: created.title }), 'success');
      }
    }
  };

  const startEditTask = (task: Task) => {
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskSubject(task.subject);
    setTaskDueDate(task.dueDate);
    setTaskPriority(task.priority);
    setTaskRecurrence(task.recurrence || 'none');
    setTaskNotes(task.notes);
    setIsAddingTask(true);
  };

  const closeAddTaskModal = () => {
    taskTitleVoice.clearSession();
    taskNotesVoice.clearSession();
    setIsAddingTask(false);
    setEditingTask(null);
    setTaskTitle('');
    setTaskSubject('');
    setTaskDueDate(getLocalDateString());
    setTaskPriority('medium');
    setTaskRecurrence('none');
    setTaskNotes('');
  };

  const toggleTaskStatus = async (taskId: string) => {
    const existing = tasksRef.current.find((t) => t.id === taskId);
    if (!existing) return;

    let nextStatus: TaskStatus = 'pending';
    let cPercent = 0;
    if (existing.status === 'pending') {
      nextStatus = 'progress';
      cPercent = 35;
    } else if (existing.status === 'progress') {
      nextStatus = 'completed';
      cPercent = 100;
    }

    let scheduledNext: Task | null = null;
    await updateTaskRecord(
      taskId,
      { status: nextStatus, completedPercent: cPercent },
      {
        onNextOccurrence: (nextTask) => {
          scheduledNext = nextTask;
        },
      }
    );
    if (scheduledNext) {
      showBannerNotification(
        t('tasks.notify.completedNextScheduled', {
          date: formatDate((scheduledNext as Task).dueDate, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
        }),
        'success'
      );
    } else {
      showBannerNotification(t('tasks.notify.statusUpdated'), 'success');
    }
  };

  const deleteTask = async (taskId: string) => {
    const removed = await deleteTaskRecord(taskId);
    if (removed) {
      showBannerNotification(t('tasks.notify.removed'), 'info');
    }
  };

  const openNewTaskModalForDate = (dateStr: string) => {
    setEditingTask(null);
    setTaskTitle('');
    setTaskSubject('');
    setTaskDueDate(isValidIsoDateString(dateStr) ? dateStr : getLocalDateString());
    setTaskPriority('medium');
    setTaskRecurrence('none');
    setTaskNotes('');
    setIsAddingTask(true);
  };

  const jumpToCalendarDate = (isoDate: string) => {
    if (!isValidIsoDateString(isoDate)) return;
    const [y, m] = isoDate.split('-').map(Number);
    setCurrentYear(y);
    setCurrentMonth(m - 1);
    setSelectedDate(isoDate);
  };

  // Dynamic Statistics (derived exclusively from tasks & focus sessions)
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  const tasksDueTodayCount = useMemo(() => {
    const targetDate = getLocalDateString();
    return tasks.filter((t) => t.dueDate === targetDate && t.status !== 'completed').length;
  }, [tasks]);

  const productivityRatio = useMemo(() => {
    if (tasks.length === 0) return 100;
    return Math.round((completedCount / tasks.length) * 100);
  }, [tasks, completedCount]);

  const openDeadlinesCount = useMemo(() => {
    return tasks.filter((t) => t.status !== 'completed').length;
  }, [tasks]);

  const todaysTasks = useMemo(() => {
    const todayStr = getLocalDateString();
    return tasks.filter((t) => t.dueDate === todayStr);
  }, [tasks]);

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'completed')
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 4);
  }, [tasks]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    tasks.forEach((task) => {
      if (!task.dueDate) return;
      const existing = map.get(task.dueDate);
      if (existing) {
        existing.push(task);
      } else {
        map.set(task.dueDate, [task]);
      }
    });
    return map;
  }, [tasks]);

  const selectedDayTasks = useMemo(() => {
    const dayTasks = tasksByDate.get(selectedDate) ?? [];
    const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
    return dayTasks.slice().sort((a, b) => {
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (a.status !== 'completed' && b.status === 'completed') return -1;
      return (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
    });
  }, [tasksByDate, selectedDate]);

  const todayStudyHours = useMemo(() => {
    if (studySessions.length === 0) return 1.5;
    const todayStr = new Date().toDateString();
    const todaySessions = studySessions.filter((s) => {
      const d = s.completed_at || s.completedAt;
      if (!d) return false;
      return new Date(d).toDateString() === todayStr;
    });
    const hours = todaySessions.reduce((sum, s) => {
      const h = s.study_hours || Number((s.duration_seconds || 0) / 3600);
      return sum + Number(h);
    }, 0);
    return parseFloat(hours.toFixed(1));
  }, [studySessions]);

  const weeklyStudyHours = useMemo(() => {
    if (studySessions.length === 0) return 4.5;
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    monday.setHours(0, 0, 0, 0);

    const weeklySessions = studySessions.filter((s) => {
      const d = s.completed_at || s.completedAt;
      if (!d) return false;
      return new Date(d) >= monday;
    });
    const hours = weeklySessions.reduce((sum, s) => {
      const h = s.study_hours || Number((s.duration_seconds || 0) / 3600);
      return sum + Number(h);
    }, 0);
    return parseFloat(hours.toFixed(1));
  }, [studySessions]);

  const firstName = currentUser?.fullName?.split(' ')[0] || t('brand.scholarFallback');

  return (
    <div id="mindstream-workspace" className="min-h-screen relative ms-canvas">
      {/* Global Toast Notification */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -32 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -32 }}
            transition={{ duration: 0.2 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] px-5 py-2.5 rounded-xl shadow-2xl ms-glass border-[var(--ms-border-strong)] flex items-center gap-2.5 max-w-[90vw]"
          >
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                notification.type === 'success' ? 'text-emerald-400' : 'text-[var(--ms-accent-bright)]'
              }`}
            />
            <p className="text-xs md:text-sm font-medium text-[var(--ms-text)]">
              {notification.message}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. ONBOARDING */}
      {currentScreen === 'onboarding' && (
        <OnboardingView
          slide={onboardingSlide}
          onSelectSlide={setOnboardingSlide}
          onNext={handleOnboardingNext}
          onSkip={handleOnboardingSkip}
        />
      )}

      {/* 2. LOGIN */}
      {currentScreen === 'login' && (
        <LoginView
          loginEmail={loginEmail}
          setLoginEmail={setLoginEmail}
          loginPassword={loginPassword}
          setLoginPassword={setLoginPassword}
          loginRememberMe={loginRememberMe}
          setLoginRememberMe={setLoginRememberMe}
          isAuthSubmitting={isAuthSubmitting}
          onSubmit={handleLoginSubmit}
          onForgotPassword={handleForgotPassword}
          onDemoSignIn={handleDemoSignIn}
          onGoToRegister={() => setCurrentScreen('register')}
        />
      )}

      {/* 3. REGISTER */}
      {currentScreen === 'register' && (
        <RegisterView
          registerName={registerName}
          setRegisterName={setRegisterName}
          registerEmail={registerEmail}
          setRegisterEmail={setRegisterEmail}
          registerStudentLevel={registerStudentLevel}
          setRegisterStudentLevel={setRegisterStudentLevel}
          registerPassword={registerPassword}
          setRegisterPassword={setRegisterPassword}
          registerConfirmPassword={registerConfirmPassword}
          setRegisterConfirmPassword={setRegisterConfirmPassword}
          isAuthSubmitting={isAuthSubmitting}
          onSubmit={handleRegisterSubmit}
          onDemoSignIn={handleDemoSignIn}
          onBackToLogin={() => setCurrentScreen('login')}
        />
      )}

      {/* 4. PRELOADER */}
      {currentScreen === 'preloader' && <PreloaderView />}

      {/* 5. MAIN WORKSPACE */}
      {currentScreen === 'main' && (
        <AppShell
          activeTab={activeTab}
          onSelectTab={(nextTab) => {
            if (nextTab === 'messages' && activeTab === 'messages' && isMobile) {
              connectWorkspace.setSelectedMessageStudentId(null);
            }
            setActiveTab(nextTab);
          }}
          currentUser={currentUser}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          isProfileMenuOpen={isProfileMenuOpen}
          setIsProfileMenuOpen={setIsProfileMenuOpen}
          onOpenSearch={() => setShowSearch(true)}
          onOpenNewTask={() => {
            openNewTaskModalForDate(activeTab === 'calendar' ? selectedDate : getLocalDateString());
          }}
          onSignOut={handleSignOut}
          streakDays={streakDays}
          productivityRatio={productivityRatio}
          isAiTyping={isAiTyping}
          unreadMessagesCount={connectWorkspace.unreadMessagesCount}
          isKeyboardOpen={isKeyboardOpen}
        >
          <AnimatePresence mode="wait">
            {/* WORKSPACE DASHBOARD */}
            {activeTab === 'dashboard' && (
              <motion.section
                key="tab-view-dashboard"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-6 sm:space-y-8"
              >
                {/* Hero Focal Stage with Luminous AI Orb */}
                <div className="ms-glass rounded-3xl p-4 sm:p-6 md:p-10 flex flex-col lg:flex-row items-center gap-5 sm:gap-7 lg:gap-8">
                  <div
                    onClick={() => setActiveTab('aitutor')}
                    className="cursor-pointer transition-transform duration-300 hover:scale-[1.03]"
                    title={t('dashboard.openAiTooltip')}
                  >
                    <LuminousOrb size="lg" state={isAiTyping ? 'thinking' : 'active'} />
                  </div>

                  <div className="flex-1 w-full min-w-0 space-y-4 sm:space-y-5 text-center lg:text-left">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs font-medium text-[var(--ms-text-muted)]">
                          {formatDate(getLocalDateString(), {
                            weekday: 'long',
                            month: 'long',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </p>
                        <h1 className="font-display text-2xl md:text-4xl font-bold tracking-tight text-[var(--ms-text)] break-words">
                          {t('dashboard.welcomeBack', { name: firstName })}
                        </h1>
                      </div>

                      <button
                        type="button"
                        onClick={() => void loadLocalWorkspaceData(false)}
                        disabled={isRefreshing}
                        className="ms-btn-interactive self-center sm:self-auto min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl ms-subtle hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className={`ms-icon-interactive w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                        <span>
                          {isRefreshing ? t('dashboard.refreshing') : t('dashboard.refreshLocal')}
                        </span>
                      </button>
                    </div>

                    {/* Direct AI Orb Prompt Bar */}
                    <form
                      onSubmit={handleDashboardOrbSubmit}
                      className="flex items-center gap-2 sm:gap-2.5 ms-subtle rounded-2xl p-1.5 pl-3 sm:p-2 sm:pl-4 focus-within:border-[var(--ms-border-strong)] transition-colors"
                    >
                      <Sparkles className="w-4 h-4 text-[var(--ms-accent-bright)] shrink-0" />
                      <input
                        type="text"
                        value={dashboardOrbPrompt}
                        onChange={(e) => setDashboardOrbPrompt(e.target.value)}
                        placeholder={t('dashboard.orbPlaceholder')}
                        className="flex-1 bg-transparent border-none outline-none text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] min-w-0 min-h-[40px]"
                      />
                      <button
                        type="submit"
                        className="ms-btn-interactive ms-btn-primary min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {t('dashboard.askAi')}
                      </button>
                    </form>
                  </div>
                </div>

                {/* 4-Column KPI Summary Strip (tabular numerals, hairline glass) */}
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="ms-glass ms-card-interactive rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ms-text-secondary)]">
                      <span className="truncate">{t('dashboard.kpi.dueToday')}</span>
                      <ListTodo className="w-4 h-4 text-[var(--ms-accent-bright)] shrink-0" />
                    </div>
                    <p className="font-display text-2xl md:text-3xl font-bold text-[var(--ms-text)] tabular-nums">
                      {formatNumber(tasksDueTodayCount)}
                    </p>
                  </div>

                  <div id="stat-hours" className="ms-glass ms-card-interactive rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ms-text-secondary)]">
                      <span className="truncate">{t('dashboard.kpi.studyHours')}</span>
                      <ClockIcon className="w-4 h-4 text-sky-400 shrink-0" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <p className="font-display text-2xl md:text-3xl font-bold text-[var(--ms-text)] tabular-nums">
                        {formatNumber(studyHours)}h
                      </p>
                      <p className="text-[11px] sm:text-xs text-[var(--ms-text-muted)] font-mono-tabular break-words">
                        {t('dashboard.kpi.studyHoursSub', {
                          today: formatNumber(todayStudyHours),
                          week: formatNumber(weeklyStudyHours),
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="ms-glass ms-card-interactive rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ms-text-secondary)]">
                      <span className="truncate">{t('dashboard.kpi.completion')}</span>
                      <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                    </div>
                    <p className="font-display text-2xl md:text-3xl font-bold text-[var(--ms-text)] tabular-nums">
                      {formatNumber(productivityRatio)}%
                    </p>
                  </div>

                  <div className="ms-glass ms-card-interactive rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ms-text-secondary)]">
                      <span className="truncate">{t('dashboard.kpi.openDeadlines')}</span>
                      <CalendarIcon className="w-4 h-4 text-amber-400 shrink-0" />
                    </div>
                    <p className="font-display text-2xl md:text-3xl font-bold text-[var(--ms-text)] tabular-nums">
                      {formatNumber(openDeadlinesCount)}
                    </p>
                  </div>
                </div>

                {/* Two-Column Workspace Agenda & Upcoming Deadlines */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                  {/* Today's Tasks */}
                  <div className="lg:col-span-7 ms-glass rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0">
                    <div className="flex items-center justify-between gap-3 border-b border-[var(--ms-border)] pb-3.5 sm:pb-4">
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-[var(--ms-text)]">
                          {t('dashboard.todaysTasks')}
                        </h3>
                        <p className="text-xs text-[var(--ms-text-muted)] mt-0.5">
                          {t('dashboard.todaysTasksSub')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('calendar')}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {t('dashboard.fullCalendar')}
                      </button>
                    </div>

                    {todaysTasks.length === 0 ? (
                      <div className="py-8 sm:py-10 text-center space-y-3">
                        <BookOpen className="w-7 h-7 text-[var(--ms-text-muted)] mx-auto opacity-60" />
                        <p className="text-sm font-medium text-[var(--ms-text)]">
                          {t('dashboard.noTasksToday')}
                        </p>
                        <p className="text-xs text-[var(--ms-text-muted)]">
                          {t('dashboard.noTasksTodaySub')}
                        </p>
                        <button
                          type="button"
                          onClick={() => openNewTaskModalForDate(getLocalDateString())}
                          className="min-h-[42px] px-4 py-2 rounded-xl ms-subtle text-xs font-medium text-[var(--ms-accent-bright)] cursor-pointer"
                        >
                          {t('dashboard.addTask')}
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--ms-border)]">
                        {todaysTasks.map((taskItem) => {
                          const statusLabel = t(`tasks.status.${taskItem.status}` as const);
                          const priorityLabel = t('tasks.priorityLabel', {
                            priority: t(`tasks.priority.${taskItem.priority}` as const),
                          });
                          return (
                            <div
                              key={taskItem.id}
                              className="py-3.5 first:pt-0 last:pb-0 flex items-start sm:items-center justify-between gap-3 sm:gap-4"
                            >
                              <div className="space-y-1 min-w-0 flex-1">
                                <p
                                  className={`text-sm font-medium break-words line-clamp-2 sm:truncate ${
                                    taskItem.status === 'completed'
                                      ? 'line-through text-[var(--ms-text-muted)]'
                                      : 'text-[var(--ms-text)]'
                                  }`}
                                >
                                  {taskItem.title}
                                </p>
                                <p className="text-xs text-[var(--ms-text-muted)] leading-relaxed break-words">
                                  {taskItem.subject} · {priorityLabel} · {statusLabel}
                                  {taskItem.recurrence && taskItem.recurrence !== 'none' && (
                                    <span className="inline-flex items-center gap-1 ml-1.5 text-[var(--ms-accent-bright)]">
                                      · <Repeat className="w-3 h-3" />
                                      <span>{t(`tasks.recurrence.${taskItem.recurrence}` as const)}</span>
                                    </span>
                                  )}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleTaskStatus(taskItem.id)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl ms-subtle sm:bg-transparent sm:border-transparent sm:px-1 text-xs font-medium text-[var(--ms-accent-bright)] hover:underline whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center"
                              >
                                {taskItem.status === 'completed'
                                  ? t('dashboard.reopen')
                                  : t('dashboard.advance')}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right Column: Live Upcoming Deadlines + Connect Teaser */}
                  <div className="lg:col-span-5 space-y-5 sm:space-y-6 min-w-0">
                    <div className="ms-glass rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
                      <div className="flex items-center justify-between gap-3 border-b border-[var(--ms-border)] pb-3.5 sm:pb-4">
                        <h3 className="font-display text-base font-semibold text-[var(--ms-text)]">
                          {t('dashboard.upcomingDeadlines')}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab('tasks')}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {t('dashboard.allTasks')}
                        </button>
                      </div>

                      {upcomingDeadlines.length > 0 ? (
                        <div className="divide-y divide-[var(--ms-border)]">
                          {upcomingDeadlines.map((taskItem) => {
                            const pct = taskItem.completedPercent ?? 0;
                            return (
                              <div key={taskItem.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                                <div className="flex items-center justify-between gap-2 text-xs text-[var(--ms-text-muted)]">
                                  <span className="truncate min-w-0">{taskItem.subject}</span>
                                  <span className="font-mono-tabular whitespace-nowrap inline-flex items-center gap-1 shrink-0">
                                    {taskItem.recurrence && taskItem.recurrence !== 'none' && (
                                      <Repeat
                                        className="w-3 h-3 text-[var(--ms-accent-bright)] shrink-0"
                                        aria-label={t(`tasks.recurrence.${taskItem.recurrence}` as const)}
                                      />
                                    )}
                                    {t('dashboard.dueDate', {
                                      date: formatDate(taskItem.dueDate, {
                                        month: 'short',
                                        day: 'numeric',
                                        year: 'numeric',
                                      }),
                                    })}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                  <p className="text-sm font-medium text-[var(--ms-text)] truncate min-w-0">
                                    {taskItem.title}
                                  </p>
                                  <span className="text-xs font-mono-tabular text-[var(--ms-accent-bright)] shrink-0">
                                    {formatNumber(pct)}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-900/10 dark:bg-white/[0.06] rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-[#2563eb] to-[#38bdf8] rounded-full transition-all duration-300"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="py-8 text-center space-y-2">
                          <p className="text-sm text-[var(--ms-text)]">
                            {t('dashboard.allCaughtUp')}
                          </p>
                          <p className="text-xs text-[var(--ms-text-muted)]">
                            {t('dashboard.allCaughtUpSub')}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Connect Foundation Callout */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('connect')}
                      className="w-full text-left ms-glass ms-card-interactive rounded-2xl p-4 sm:p-6 space-y-2 cursor-pointer"
                    >
                      <p className="text-xs font-medium text-[var(--ms-accent-bright)]">
                        {t('tabTitle.connect')}
                      </p>
                      <h4 className="font-display text-base font-semibold text-[var(--ms-text)]">
                        {t('dashboard.connectCtaTitle')}
                      </h4>
                      <p className="text-xs text-[var(--ms-text-secondary)] leading-relaxed">
                        {t('dashboard.connectCtaDesc')}
                      </p>
                    </button>
                  </div>
                </div>
              </motion.section>
            )}

            {/* CALENDAR (EXCLUSIVELY TASK-BASED) */}
            {activeTab === 'calendar' && (
              <motion.section
                key="tab-view-calendar"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-5 sm:space-y-6"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
                  <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
                    <div className="min-w-0">
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--ms-text)] capitalize">
                        {formatDate(new Date(currentYear, currentMonth, 1), {
                          month: 'long',
                          year: 'numeric',
                        })}
                      </h2>
                      <p className="text-xs text-[var(--ms-text-muted)] mt-0.5">
                        {t('calendar.subtitle')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 ms-subtle p-1 rounded-xl shrink-0">
                      <button
                        type="button"
                        onClick={handlePrevMonth}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] rounded-lg transition-colors cursor-pointer"
                        title={t('calendar.prevMonth')}
                        aria-label={t('calendar.prevMonth')}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextMonth}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] rounded-lg transition-colors cursor-pointer"
                        title={t('calendar.nextMonth')}
                        aria-label={t('calendar.nextMonth')}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="ms-subtle p-1 rounded-xl grid grid-cols-2 sm:flex items-center w-full sm:w-fit">
                    <button
                      type="button"
                      onClick={() => setCalendarView('month')}
                      className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        calendarView === 'month'
                          ? 'bg-[#2563eb] text-white'
                          : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                      }`}
                    >
                      {t('common.month')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarView('week')}
                      className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        calendarView === 'week'
                          ? 'bg-[#2563eb] text-white'
                          : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                      }`}
                    >
                      {t('common.week')}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                  {/* Month or Week Grid */}
                  <div className="lg:col-span-8 ms-glass p-3.5 sm:p-5 rounded-2xl min-w-0">
                    {calendarView === 'month' ? (
                      <>
                        <div className="grid grid-cols-7 text-center text-[11px] sm:text-xs font-medium text-[var(--ms-text-muted)] pb-2.5 sm:pb-3 border-b border-[var(--ms-border)]">
                          {weekdayShortNames.map((wdLabel, idx) => (
                            <span key={idx} className="truncate px-0.5">{wdLabel}</span>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 pt-2.5 sm:pt-3">
                          {calendarDaysInfo.fillerDays.map((dayNum, idx) => (
                            <div
                              key={`filler-${idx}`}
                              className="min-h-[44px] sm:aspect-square flex items-center justify-center text-xs text-[var(--ms-text-muted)]/40 font-mono-tabular"
                            >
                              {formatNumber(dayNum)}
                            </div>
                          ))}

                          {Array.from({ length: calendarDaysInfo.daysInMonth }, (_, i) => {
                            const dayNum = i + 1;
                            const formattedDay = `${currentYear}-${String(currentMonth + 1).padStart(
                              2,
                              '0'
                            )}-${dayNum.toString().padStart(2, '0')}`;
                            const isToday = formattedDay === getLocalDateString();
                            const isSelected = selectedDate === formattedDay;
                            const dayTasks = tasksByDate.get(formattedDay) ?? [];
                            const hasTasks = dayTasks.length > 0;
                            const hasOpenTasks = dayTasks.some((tItem) => tItem.status !== 'completed');

                            return (
                              <button
                                key={dayNum}
                                type="button"
                                onClick={() => setSelectedDate(formattedDay)}
                                title={
                                  hasTasks
                                    ? t(
                                        dayTasks.length === 1
                                          ? 'calendar.tasksDueTooltip.one'
                                          : 'calendar.tasksDueTooltip.other',
                                        { count: formatNumber(dayTasks.length) }
                                      )
                                    : undefined
                                }
                                className={`min-h-[44px] sm:aspect-square relative flex flex-col items-center justify-center rounded-xl transition-all cursor-pointer font-mono-tabular ${
                                  isSelected
                                    ? 'bg-[#2563eb] text-white font-semibold shadow-[0_4px_18px_rgba(37,99,235,0.4)]'
                                    : isToday
                                      ? 'bg-[#2563eb]/15 text-[var(--ms-accent-bright)] border border-[#3b82f6]/40 font-semibold'
                                      : 'hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] text-[var(--ms-text)]'
                                }`}
                              >
                                <span className="text-xs sm:text-sm">{formatNumber(dayNum)}</span>
                                {hasTasks && (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                                      isSelected
                                        ? hasOpenTasks
                                          ? 'bg-white'
                                          : 'bg-emerald-200'
                                        : hasOpenTasks
                                          ? 'bg-[#38bdf8]'
                                          : 'bg-emerald-400'
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}

                          {calendarDaysInfo.nextMonthFiller.map((dayNum, idx) => (
                            <div
                              key={`next-filler-${idx}`}
                              className="min-h-[44px] sm:aspect-square flex items-center justify-center text-xs text-[var(--ms-text-muted)]/40 font-mono-tabular"
                            >
                              {formatNumber(dayNum)}
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex md:grid md:grid-cols-7 gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1 md:mx-0 md:px-0">
                          {weekDays.map((wd) => {
                            const isSelected = wd.dateStr === selectedDate;
                            const dayTasks = tasksByDate.get(wd.dateStr) ?? [];
                            const openCount = dayTasks.filter((tItem) => tItem.status !== 'completed').length;
                            return (
                              <button
                                key={wd.dateStr}
                                type="button"
                                onClick={() => setSelectedDate(wd.dateStr)}
                                className={`min-w-[82px] md:min-w-0 shrink-0 p-3 rounded-xl text-left border transition-all cursor-pointer space-y-2 min-h-[92px] md:min-h-[110px] flex flex-col justify-between ${
                                  isSelected
                                    ? 'bg-[#2563eb]/15 border-[#3b82f6]/50 text-[var(--ms-text)]'
                                    : 'ms-subtle hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] text-[var(--ms-text-secondary)]'
                                }`}
                              >
                                <div>
                                  <p className="text-[11px] text-[var(--ms-text-muted)]">
                                    {wd.dayName}
                                  </p>
                                  <p className="font-display text-base font-bold text-[var(--ms-text)] font-mono-tabular">
                                    {formatNumber(wd.dayNum)}
                                  </p>
                                </div>
                                <p
                                  className={`text-[11px] font-mono-tabular whitespace-nowrap ${
                                    dayTasks.length === 0
                                      ? 'text-[var(--ms-text-muted)]'
                                      : openCount > 0
                                        ? 'text-[var(--ms-accent-bright)]'
                                        : 'text-emerald-400'
                                  }`}
                                >
                                  {dayTasks.length === 0
                                    ? t('common.open')
                                    : openCount > 0
                                      ? t('calendar.week.due', { count: formatNumber(openCount) })
                                      : t('calendar.week.done', { count: formatNumber(dayTasks.length) })}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Selected Day Tasks + Shared Upcoming Deadlines */}
                  <div className="lg:col-span-4 space-y-5 sm:space-y-6 min-w-0">
                    <div className="ms-glass p-4 sm:p-6 rounded-2xl space-y-4">
                      <div className="flex justify-between items-center gap-3 pb-3 border-b border-[var(--ms-border)]">
                        <div className="min-w-0">
                          <h3 className="font-display font-semibold text-base text-[var(--ms-text)]">
                            {t('calendar.selectedDay')}
                          </h3>
                          <p className="text-xs font-mono-tabular text-[var(--ms-text-muted)]">
                            {formatDate(selectedDate, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openNewTaskModalForDate(selectedDate)}
                          className="min-w-[42px] min-h-[42px] flex items-center justify-center ms-subtle hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-[var(--ms-accent-bright)] rounded-xl transition-colors cursor-pointer shrink-0"
                          title={t('calendar.addTaskForDate')}
                          aria-label={t('calendar.addTaskForDate')}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="divide-y divide-[var(--ms-border)]">
                        {selectedDayTasks.length > 0 ? (
                          selectedDayTasks.map((taskItem) => {
                            const statusLabel =
                              taskItem.status === 'progress' && taskItem.completedPercent !== undefined
                                ? `${t('tasks.status.progress')} (${formatNumber(taskItem.completedPercent)}%)`
                                : t(`tasks.status.${taskItem.status}` as const);
                            const priorityLabel = t('tasks.priorityLabel', {
                              priority: t(`tasks.priority.${taskItem.priority}` as const),
                            });
                            return (
                              <div key={taskItem.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                                <div className="flex items-start justify-between gap-2.5">
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <p
                                      className={`text-sm font-medium break-words ${
                                        taskItem.status === 'completed'
                                          ? 'line-through text-[var(--ms-text-muted)]'
                                          : 'text-[var(--ms-text)]'
                                      }`}
                                    >
                                      {taskItem.title}
                                    </p>
                                    <p className="text-xs text-[var(--ms-text-muted)] leading-relaxed break-words">
                                      {taskItem.subject} · {priorityLabel} · {statusLabel}
                                      {taskItem.recurrence && taskItem.recurrence !== 'none' && (
                                        <span className="inline-flex items-center gap-1 ml-1.5 text-[var(--ms-accent-bright)]">
                                          · <Repeat className="w-3 h-3" />
                                          <span>{t(`tasks.recurrence.${taskItem.recurrence}` as const)}</span>
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => toggleTaskStatus(taskItem.id)}
                                      className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer ${
                                        taskItem.status === 'completed'
                                          ? 'text-emerald-400'
                                          : 'text-[var(--ms-text-muted)] hover:text-emerald-400'
                                      }`}
                                      title={t('tasks.cycleStatus')}
                                      aria-label={t('tasks.cycleStatus')}
                                    >
                                      <CheckCircle2 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => startEditTask(taskItem)}
                                      className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[var(--ms-text-muted)] hover:text-[var(--ms-accent-bright)] rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                                      title={t('tasks.editTask')}
                                      aria-label={t('tasks.editTask')}
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteTask(taskItem.id)}
                                      className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[var(--ms-text-muted)] hover:text-rose-400 rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                                      title={t('tasks.deleteTask')}
                                      aria-label={t('tasks.deleteTask')}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center py-8 space-y-2.5">
                            <p className="text-xs text-[var(--ms-text-muted)]">
                              {t('calendar.noTasksDay')}
                            </p>
                            <button
                              type="button"
                              onClick={() => openNewTaskModalForDate(selectedDate)}
                              className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer"
                            >
                              {t('tasks.addTaskPlus')}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="ms-glass p-4 sm:p-6 rounded-2xl space-y-4">
                      <div className="flex items-center justify-between gap-2 border-b border-[var(--ms-border)] pb-3">
                        <h3 className="font-display text-sm font-semibold text-[var(--ms-text)]">
                          {t('dashboard.upcomingDeadlines')}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab('tasks')}
                          className="min-h-[36px] px-2 text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {t('dashboard.allTasks')}
                        </button>
                      </div>
                      {upcomingDeadlines.length > 0 ? (
                        <div className="divide-y divide-[var(--ms-border)]">
                          {upcomingDeadlines.map((taskItem) => (
                            <button
                              key={taskItem.id}
                              type="button"
                              onClick={() => jumpToCalendarDate(taskItem.dueDate)}
                              className="w-full min-h-[48px] text-left py-2.5 first:pt-0 last:pb-0 space-y-0.5 hover:opacity-90 transition-opacity cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-medium text-[var(--ms-text)] truncate min-w-0">
                                  {taskItem.title}
                                </p>
                                <span className="text-[11px] font-mono-tabular text-[var(--ms-accent-bright)] shrink-0">
                                  {formatNumber(taskItem.completedPercent ?? 0)}%
                                </span>
                              </div>
                              <p className="text-xs text-[var(--ms-text-muted)] font-mono-tabular break-words">
                                {t('dashboard.dueDate', {
                                  date: formatDate(taskItem.dueDate, {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  }),
                                })}{' '}
                                · {taskItem.subject}
                              </p>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--ms-text-muted)]">
                          {t('calendar.noUpcoming')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </motion.section>
            )}

            {/* ACADEMIC TASKS */}
            {activeTab === 'tasks' && (
              <motion.section
                key="tab-view-tasks"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-5 sm:space-y-6"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--ms-text)]">
                      {t('tasks.title')}
                    </h2>
                    <p className="text-xs text-[var(--ms-text-muted)] mt-0.5">
                      {t('tasks.subtitle')}
                    </p>
                  </div>

                  <div className="ms-subtle p-1 rounded-xl grid grid-cols-2 sm:flex sm:flex-wrap items-center w-full sm:w-fit">
                    {(['pending', 'completed'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setTaskFilter(st)}
                        className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          taskFilter === st
                            ? 'bg-[#2563eb] text-white'
                            : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                        }`}
                      >
                        {t(`tasks.status.${st}` as const)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {tasks.filter((taskItem) =>
                    taskFilter === 'completed'
                      ? taskItem.status === 'completed'
                      : taskItem.status !== 'completed'
                  ).length > 0 ? (
                    tasks
                      .filter((taskItem) =>
                        taskFilter === 'completed'
                          ? taskItem.status === 'completed'
                          : taskItem.status !== 'completed'
                      )
                      .map((taskItem) => {
                        const priorityText =
                          taskItem.priority === 'high'
                            ? 'text-rose-400'
                            : taskItem.priority === 'medium'
                              ? 'text-[var(--ms-accent-bright)]'
                              : 'text-[var(--ms-text-muted)]';
                        return (
                          <article
                            key={taskItem.id}
                            className="ms-glass ms-card-interactive p-4 sm:p-6 rounded-2xl flex flex-col justify-between gap-4 sm:gap-5 min-w-0"
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className={`text-xs font-medium ${priorityText}`}>
                                  {t('tasks.priorityLabel', {
                                    priority: t(`tasks.priority.${taskItem.priority}` as const),
                                  })}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => toggleTaskStatus(taskItem.id)}
                                    className="ms-btn-interactive min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center text-[var(--ms-text-muted)] hover:text-emerald-400 rounded-xl sm:rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
                                    title={t('tasks.cycleStatus')}
                                    aria-label={t('tasks.cycleStatus')}
                                  >
                                    <CheckCircle2 className="ms-icon-interactive w-[18px] h-[18px] sm:w-4 sm:h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEditTask(taskItem)}
                                    className="ms-btn-interactive min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center text-[var(--ms-text-muted)] hover:text-[var(--ms-accent-bright)] rounded-xl sm:rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
                                    title={t('tasks.editTask')}
                                    aria-label={t('tasks.editTask')}
                                  >
                                    <Pencil className="ms-icon-interactive w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteTask(taskItem.id)}
                                    className="ms-btn-interactive min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center text-[var(--ms-text-muted)] hover:text-rose-400 rounded-xl sm:rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
                                    title={t('tasks.deleteTask')}
                                    aria-label={t('tasks.deleteTask')}
                                  >
                                    <Trash2 className="ms-icon-interactive w-[18px] h-[18px] sm:w-4 sm:h-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="min-w-0">
                                <h3 className="font-display font-semibold text-base text-[var(--ms-text)] break-words">
                                  {taskItem.title}
                                </h3>
                                <p className="text-xs text-[var(--ms-text-muted)] mt-0.5 break-words">
                                  {taskItem.subject}
                                </p>
                              </div>

                              <p className="text-sm text-[var(--ms-text-secondary)] line-clamp-3 leading-relaxed break-words">
                                {taskItem.notes}
                              </p>
                            </div>

                            <div className="pt-3.5 border-t border-[var(--ms-border)] flex flex-wrap justify-between items-center gap-2 text-xs text-[var(--ms-text-muted)] font-mono-tabular">
                              <span>
                                {t('dashboard.dueDate', {
                                  date: formatDate(taskItem.dueDate, {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  }),
                                })}
                              </span>
                              {taskItem.recurrence && taskItem.recurrence !== 'none' && (
                                <span className="inline-flex items-center gap-1 text-[var(--ms-accent-bright)] shrink-0">
                                  <Repeat className="w-3 h-3" />
                                  <span>{t(`tasks.recurrence.${taskItem.recurrence}` as const)}</span>
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })
                  ) : (
                    <div className="col-span-full ms-glass rounded-2xl py-14 px-6 text-center space-y-3">
                      <ListTodo className="w-9 h-9 text-[var(--ms-text-muted)] mx-auto opacity-60" />
                      <p className="font-display font-semibold text-base text-[var(--ms-text)]">
                        {t('tasks.emptyTitle', {
                          status:
                            language === 'de'
                              ? t(`tasks.status.${taskFilter}` as const)
                              : t(`tasks.status.${taskFilter}` as const).toLowerCase(),
                        })}
                      </p>
                      <p className="text-xs text-[var(--ms-text-muted)] max-w-sm mx-auto">
                        {t('tasks.emptySub')}
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsAddingTask(true)}
                        className="min-h-[44px] px-5 py-2.5 bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                      >
                        {t('tasks.addTaskPlus')}
                      </button>
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* FOCUS TIMER */}
            {activeTab === 'timer' && (
              <motion.section
                key="tab-view-timer"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="max-w-lg mx-auto ms-glass p-5 sm:p-8 rounded-3xl text-center space-y-6 sm:space-y-7"
              >
                <div className="space-y-1">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--ms-text)]">
                    {t('timer.title')}
                  </h2>
                  <p className="text-xs text-[var(--ms-text-muted)]">
                    {t('timer.subtitle')}
                  </p>
                </div>

                {/* Luminous Orb Countdown Focus */}
                <div className="relative flex flex-col items-center justify-center py-3 sm:py-4 space-y-4">
                  <LuminousOrb size="md" state={isTimerRunning ? 'active' : 'idle'} />
                  <div className="space-y-1">
                    <div className="font-mono-tabular text-5xl sm:text-6xl font-bold text-[var(--ms-text)] tracking-tight">
                      {timerMinutes.toString().padStart(2, '0')}:
                      {timerSeconds.toString().padStart(2, '0')}
                    </div>
                    <p className="text-xs font-medium text-[var(--ms-accent-bright)]">
                      {t(isTimerRunning ? 'timer.active' : 'timer.ready')} ·{' '}
                      {translateFocusCategory(timerCategory)}
                    </p>
                  </div>
                </div>

                {/* Duration Presets */}
                <div className="space-y-2 text-left">
                  <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
                    {t('timer.duration')}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2 ms-subtle p-1 rounded-xl">
                    {[15, 25, 45, 60].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => {
                          setTimerTargetMinutes(mins);
                          setTimerMinutes(mins);
                          setTimerSeconds(0);
                          setIsTimerRunning(false);
                        }}
                        className={`min-h-[42px] py-2 rounded-lg text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${
                          timerTargetMinutes === mins
                            ? 'bg-[#2563eb] text-white'
                            : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                        }`}
                      >
                        {t('timer.minutesShort', { mins: formatNumber(mins) })}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-2 text-left">
                  <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
                    {t('timer.categoryLabel')}
                  </label>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    {['Deep Focus', 'Essay Writing', 'Exam Drills', 'Coding Session'].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTimerCategory(cat)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl sm:rounded-lg text-xs font-medium transition-colors cursor-pointer text-center ${
                          timerCategory === cat
                            ? 'bg-[#2563eb]/20 text-[var(--ms-accent-bright)] border border-[#3b82f6]/40'
                            : 'ms-subtle text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                        }`}
                      >
                        {translateFocusCategory(cat)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center justify-center gap-5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTimerMinutes(timerTargetMinutes);
                      setTimerSeconds(0);
                      setIsTimerRunning(false);
                    }}
                    className="ms-btn-interactive w-12 h-12 sm:w-11 sm:h-11 ms-subtle hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-[var(--ms-text-secondary)] rounded-full flex items-center justify-center cursor-pointer"
                    title={t('timer.resetTooltip')}
                    aria-label={t('timer.resetTooltip')}
                  >
                    <RotateCcw className="ms-icon-interactive w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsTimerRunning(!isTimerRunning)}
                    className={`ms-btn-interactive w-16 h-16 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-white shadow-lg cursor-pointer ${
                      isTimerRunning
                        ? 'bg-rose-600 hover:bg-rose-500'
                        : 'ms-btn-primary bg-[#2563eb] hover:bg-[#3b82f6]'
                    }`}
                    title={t(isTimerRunning ? 'timer.pauseTooltip' : 'timer.startTooltip')}
                    aria-label={t(isTimerRunning ? 'timer.pauseTooltip' : 'timer.startTooltip')}
                  >
                    {isTimerRunning ? (
                      <Pause className="ms-icon-interactive w-6 h-6 sm:w-5 sm:h-5" />
                    ) : (
                      <Play className="ms-icon-interactive w-6 h-6 sm:w-5 sm:h-5 fill-current ml-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTimerMinutes(0);
                      setTimerSeconds(3);
                      showBannerNotification(t('timer.skipNotify'), 'info');
                    }}
                    className="ms-btn-interactive min-h-[44px] px-4 py-2 rounded-full ms-subtle text-xs font-medium text-[var(--ms-accent-bright)] hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    {t('timer.skip')}
                  </button>
                </div>

                {/* Summary Strip */}
                <div className="grid grid-cols-3 gap-2 pt-4 border-t border-[var(--ms-border)] text-center">
                  <div>
                    <p className="text-[11px] text-[var(--ms-text-muted)]">{t('common.today')}</p>
                    <p className="text-base font-bold font-mono-tabular text-[var(--ms-text)]">
                      {formatNumber(todayStudyHours)}h
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--ms-text-muted)]">{t('common.thisWeek')}</p>
                    <p className="text-base font-bold font-mono-tabular text-[var(--ms-accent-bright)]">
                      {formatNumber(weeklyStudyHours)}h
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--ms-text-muted)]">{t('common.total')}</p>
                    <p className="text-base font-bold font-mono-tabular text-[var(--ms-text)]">
                      {formatNumber(studyHours)}h
                    </p>
                  </div>
                </div>

                {studySessions.length > 0 && (
                  <div className="text-left border-t border-[var(--ms-border)] pt-4 space-y-2.5">
                    <h4 className="text-xs font-medium text-[var(--ms-text-secondary)]">
                      {t('timer.recentSessions', { count: formatNumber(studySessions.length) })}
                    </h4>
                    <div className="max-h-36 overflow-y-auto space-y-2 no-scrollbar">
                      {studySessions
                        .slice(-4)
                        .reverse()
                        .map((session, sidx) => (
                          <div
                            key={session.id || sidx}
                            className="flex justify-between items-center text-xs py-2.5 px-3 ms-subtle rounded-xl"
                          >
                            <div>
                              <p className="font-medium text-[var(--ms-text)]">
                                {translateFocusCategory(session.category)}
                              </p>
                              <p className="text-[11px] text-[var(--ms-text-muted)] font-mono-tabular">
                                {formatDate(
                                  new Date(session.completed_at || session.completedAt || Date.now()),
                                  { month: 'short', day: 'numeric' }
                                )}
                              </p>
                            </div>
                            <span className="font-mono-tabular font-medium text-[var(--ms-accent-bright)]">
                              {session.study_hours
                                ? `${formatNumber(parseFloat(Number(session.study_hours).toFixed(2)))}h`
                                : t('timer.minutesShort', {
                                    mins: formatNumber(Math.round((session.duration_seconds || 1500) / 60)),
                                  })}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </motion.section>
            )}

            {/* AI COMPANION */}
            {activeTab === 'aitutor' && (
              <motion.section
                key="tab-view-aitutor"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                style={
                  isMobile && viewportHeight
                    ? {
                        height: `${Math.max(
                          320,
                          viewportHeight - (isKeyboardOpen ? 68 : 136)
                        )}px`,
                      }
                    : undefined
                }
                className="flex flex-col lg:flex-row gap-4 lg:gap-5 h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom,0px))] lg:h-[680px] relative"
              >
                {/* Desktop Conversation Sidebar */}
                <aside className="hidden lg:flex flex-col w-64 shrink-0 space-y-4">
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="ms-btn-interactive ms-btn-primary flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white font-semibold text-xs cursor-pointer"
                  >
                    <Plus className="ms-icon-interactive w-4 h-4" />
                    <span>{t('ai.newConversation')}</span>
                  </button>

                  <div className="ms-glass p-4 rounded-2xl flex-1 flex flex-col min-h-0">
                    <h3 className="text-xs font-medium text-[var(--ms-text-muted)] mb-3">
                      {t('ai.recentSessions')}
                    </h3>
                    <div className="flex-1 overflow-y-auto space-y-1.5 no-scrollbar">
                      {conversations.map((c) => {
                        const isActive = c.id === activeConversationId;
                        const isEditing = c.id === editingConvId;
                        return (
                          <div
                            key={c.id}
                            onClick={() => !isEditing && setActiveConversationId(c.id)}
                            className={`group flex items-center justify-between p-2.5 rounded-xl text-xs font-medium cursor-pointer border transition-colors ${
                              isActive
                                ? 'bg-[#2563eb]/15 text-[var(--ms-accent-bright)] border-[#3b82f6]/35'
                                : 'hover:bg-white/[0.04] text-[var(--ms-text-secondary)] border-transparent'
                            }`}
                          >
                            {isEditing ? (
                              <form
                                onSubmit={(e) => handleSaveRename(c.id, e)}
                                className="flex items-center gap-1.5 w-full"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  value={renameTitleInput}
                                  onChange={(e) => setRenameTitleInput(e.target.value)}
                                  className="w-full ms-subtle px-2 py-1 rounded text-xs text-[var(--ms-text)] outline-none"
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') setEditingConvId(null);
                                  }}
                                />
                                <button
                                  type="submit"
                                  className="p-1 text-emerald-400 cursor-pointer"
                                  title={t('ai.saveTitle')}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </button>
                              </form>
                            ) : (
                              <>
                                <span className="truncate max-w-[130px]">{c.title}</span>
                                <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => handleStartRename(c.id, c.title, e)}
                                    className="p-1 hover:bg-white/10 rounded text-[var(--ms-text-muted)] cursor-pointer"
                                    title={t('ai.rename')}
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => handleDeleteConversation(c.id, e)}
                                    className="p-1 hover:bg-rose-500/15 rounded text-rose-400 cursor-pointer"
                                    title={t('common.delete')}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="ms-glass p-4 rounded-2xl space-y-2.5 shrink-0">
                    <h3 className="text-xs font-medium text-[var(--ms-text-muted)]">
                      {t('ai.studyPrompts')}
                    </h3>
                    <div className="space-y-1">
                      {[
                        {
                          label: t('ai.prompt.scheduleLabel'),
                          prompt: t('ai.prompt.scheduleText'),
                        },
                        {
                          label: t('ai.prompt.examLabel'),
                          prompt: t('ai.prompt.examText'),
                        },
                        {
                          label: t('ai.prompt.conceptsLabel'),
                          prompt: t('ai.prompt.conceptsText'),
                        },
                        {
                          label: t('ai.prompt.quizLabel'),
                          prompt: t('ai.prompt.quizText'),
                        },
                      ].map((topic) => (
                        <button
                          key={topic.label}
                          type="button"
                          onClick={() => handleSendChatMessage(topic.prompt)}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] hover:bg-white/[0.04] transition-colors cursor-pointer truncate"
                        >
                          {topic.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </aside>

                {/* Mobile History Drawer */}
                <AnimatePresence>
                  {isMobileHistoryOpen && (
                    <>
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 0.6 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsMobileHistoryOpen(false)}
                        className="lg:hidden fixed inset-0 bg-black z-[60]"
                      />
                      <motion.div
                        initial={{ x: '-100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '-100%' }}
                        transition={{ type: 'spring', damping: 26, stiffness: 240 }}
                        className="lg:hidden fixed left-0 top-0 bottom-0 w-[min(18rem,85vw)] ms-glass z-[70] p-4 ms-safe-top pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] flex flex-col"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-display font-semibold text-sm text-[var(--ms-text)]">
                            {t('ai.conversations')}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setIsMobileHistoryOpen(false)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-white/[0.07] text-[var(--ms-text-muted)] cursor-pointer"
                            aria-label={t('common.close')}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            handleNewChat();
                            setIsMobileHistoryOpen(false);
                          }}
                          className="flex items-center justify-center gap-2 w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#2563eb] text-white font-semibold text-xs mb-4 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{t('ai.newConversation')}</span>
                        </button>

                        <div className="flex-1 overflow-y-auto space-y-1.5 no-scrollbar">
                          {conversations.map((c) => {
                            const isActive = c.id === activeConversationId;
                            return (
                              <div
                                key={c.id}
                                onClick={() => {
                                  setActiveConversationId(c.id);
                                  setIsMobileHistoryOpen(false);
                                }}
                                className={`flex items-center justify-between min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium cursor-pointer border ${
                                  isActive
                                    ? 'bg-[#2563eb]/15 text-[var(--ms-accent-bright)] border-[#3b82f6]/35'
                                    : 'text-[var(--ms-text-secondary)] border-transparent'
                                }`}
                              >
                                <span className="truncate max-w-[165px]">{c.title}</span>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteConversation(c.id, e)}
                                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-rose-400 cursor-pointer shrink-0"
                                  title={t('common.delete')}
                                  aria-label={t('common.delete')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>

                {/* Main Chat & Read Aloud Stage */}
                <section className="flex-1 min-w-0 ms-glass rounded-2xl flex flex-col justify-between overflow-hidden">
                  <header className="px-3 sm:px-5 py-2.5 sm:py-3.5 border-b border-[var(--ms-border)] flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setIsMobileHistoryOpen(true)}
                        className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl ms-subtle text-[var(--ms-accent-bright)] cursor-pointer shrink-0"
                        title={t('ai.openConversations')}
                        aria-label={t('ai.openConversations')}
                      >
                        <History className="w-4 h-4" />
                      </button>
                      <LuminousOrb
                        size="xs"
                        state={
                          isAiTyping || readAloud.status === 'playing' || readAloud.status === 'loading'
                            ? 'thinking'
                            : 'idle'
                        }
                      />
                      <span className="text-sm font-medium text-[var(--ms-text)] truncate">
                        {t('ai.title')}
                      </span>
                    </div>

                    {/* Companion Mode Switcher: AI Chat vs Read Pasted Text */}
                    <div className="ms-subtle p-1 rounded-xl flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCompanionMode('chat')}
                        className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          companionMode === 'chat'
                            ? 'bg-[#2563eb] text-white'
                            : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('ai.mode.chat')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompanionMode('reader')}
                        className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          companionMode === 'reader'
                            ? 'bg-[#2563eb] text-white'
                            : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('ai.mode.reader')}</span>
                      </button>
                    </div>
                  </header>

                  {/* Unified Playback Controls & Progress Bar */}
                  <ReadAloudBar
                    status={readAloud.status}
                    sourceLabel={readAloud.sourceLabel}
                    engine={readAloud.engine}
                    fallbackReason={readAloud.fallbackReason}
                    errorMessage={readAloud.errorMessage}
                    selectedGeminiVoice={readAloud.selectedGeminiVoice}
                    onChangeGeminiVoice={readAloud.setSelectedGeminiVoice}
                    browserVoices={readAloud.browserVoices}
                    selectedBrowserVoiceUri={readAloud.selectedBrowserVoiceUri}
                    onChangeBrowserVoice={readAloud.setBrowserVoice}
                    speed={readAloud.speed}
                    onChangeSpeed={readAloud.setSpeed}
                    currentChunkIndex={readAloud.currentChunkIndex}
                    totalChunks={readAloud.chunks.length}
                    overallProgress={readAloud.overallProgress}
                    onTogglePlayPause={readAloud.togglePlayPause}
                    onStop={readAloud.stop}
                  />

                  {companionMode === 'reader' ? (
                    <ReadAloudPanel
                      pastedText={pastedReadText}
                      onChangePastedText={setPastedReadText}
                      status={readAloud.status}
                      activeSourceId={readAloud.sourceId}
                      engine={readAloud.engine}
                      selectedGeminiVoice={readAloud.selectedGeminiVoice}
                      onChangeGeminiVoice={readAloud.setSelectedGeminiVoice}
                      browserVoices={readAloud.browserVoices}
                      selectedBrowserVoiceUri={readAloud.selectedBrowserVoiceUri}
                      onChangeBrowserVoice={readAloud.setBrowserVoice}
                      speed={readAloud.speed}
                      onChangeSpeed={readAloud.setSpeed}
                      activeChunks={readAloud.chunks}
                      currentChunkIndex={readAloud.currentChunkIndex}
                      overallProgress={readAloud.overallProgress}
                      onStartReadingPastedText={() =>
                        void readAloud.startReading({
                          sourceId: 'pasted-text',
                          sourceLabel: t('ai.pastedSourceLabel'),
                          text: pastedReadText,
                          stripMarkdown: false,
                        })
                      }
                      onTogglePlayPause={readAloud.togglePlayPause}
                      onStop={readAloud.stop}
                    />
                  ) : (
                    <>
                      <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 md:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
                        {chatMessages.map((m) => {
                          const isAI = m.role === 'assistant';
                          const isThisMessageActive =
                            isAI &&
                            readAloud.sourceId === m.id &&
                            readAloud.status !== 'idle';

                          return (
                            <div
                              key={m.id}
                              className={`flex gap-2.5 sm:gap-3 max-w-full sm:max-w-[92%] md:max-w-[88%] ${
                                isAI ? '' : 'ml-auto flex-row-reverse'
                              }`}
                            >
                              {isAI ? (
                                <LuminousOrb size="xs" className="mt-1 shrink-0" />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-[#2563eb]/20 border border-[#3b82f6]/30 flex items-center justify-center shrink-0 mt-1">
                                  <User className="w-3.5 h-3.5 text-[var(--ms-accent-bright)]" />
                                </div>
                              )}

                              <div
                                className={`p-3.5 sm:p-4 rounded-2xl min-w-0 max-w-[calc(100%-2.5rem)] ${
                                  isAI
                                    ? 'ms-subtle rounded-tl-none text-[var(--ms-text)]'
                                    : 'bg-[#2563eb] text-white rounded-tr-none'
                                }`}
                              >
                                {isAI ? (
                                  <MarkdownMessage content={m.text} />
                                ) : (
                                  <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                                    {m.text}
                                  </p>
                                )}

                                {isAI && m.executedOperations && m.executedOperations.length > 0 && (
                                  <div className="mt-3 pt-2.5 border-t border-[var(--ms-border)] flex flex-wrap items-center gap-1.5">
                                    {m.executedOperations.map((op, opIdx) => {
                                      const label =
                                        op.type === 'create'
                                          ? t('ai.op.created', { title: op.task.title })
                                          : op.type === 'update'
                                            ? t('ai.op.updated')
                                            : op.type === 'complete'
                                              ? t('ai.op.completed')
                                              : t('ai.op.deleted', { title: op.title });
                                      return (
                                        <span
                                          key={opIdx}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2563eb]/15 border border-[#3b82f6]/30 text-[11px] font-medium text-[var(--ms-accent-bright)]"
                                        >
                                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                                          <span>{label}</span>
                                        </span>
                                      );
                                    })}
                                    <button
                                      type="button"
                                      onClick={() => setActiveTab('tasks')}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] hover:bg-white/[0.06] transition-colors cursor-pointer"
                                    >
                                      <span>{t('ai.viewTasks')}</span>
                                      <ArrowRight className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}

                                {isAI && m.pendingDelete && !m.pendingDeleteResolved && (
                                  <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2.5">
                                    <div className="text-xs text-[var(--ms-text)]">
                                      {t('ai.deleteConfirmPrompt', {
                                        title: m.pendingDelete.title,
                                        subject: m.pendingDelete.subject,
                                        dueDate: formatDate(m.pendingDelete.dueDate, {
                                          month: 'short',
                                          day: 'numeric',
                                          year: 'numeric',
                                        }),
                                      })}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleConfirmAiDelete(m.id, m.pendingDelete!)
                                        }
                                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                                      >
                                        {t('common.confirmDelete')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleCancelAiDelete(m.id, m.pendingDelete!)}
                                        className="min-h-[38px] px-3 py-1.5 rounded-lg ms-subtle text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] transition-colors cursor-pointer"
                                      >
                                        {t('common.cancel')}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <div
                                  className={`mt-2.5 pt-2 flex flex-wrap items-center justify-between gap-2 ${
                                    isAI ? 'border-t border-[var(--ms-border)]/70' : ''
                                  }`}
                                >
                                  <span
                                    className={`text-[10px] font-mono-tabular ${
                                      isAI
                                        ? 'text-[var(--ms-text-muted)]'
                                        : 'text-white/75 ml-auto'
                                    }`}
                                  >
                                    {m.timestamp}
                                  </span>

                                  {isAI && (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {isThisMessageActive ? (
                                        <>
                                          <button
                                            type="button"
                                            onClick={readAloud.togglePlayPause}
                                            disabled={
                                              readAloud.status === 'loading' ||
                                              readAloud.status === 'error'
                                            }
                                            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg bg-[#2563eb]/20 border border-[#3b82f6]/40 text-[11px] font-medium text-[var(--ms-accent-bright)] hover:bg-[#2563eb]/30 disabled:opacity-50 transition-colors cursor-pointer"
                                          >
                                            {readAloud.status === 'playing' ? (
                                              <>
                                                <Pause className="w-3 h-3" />
                                                <span>
                                                  {t('ai.readAloudPauseProgress', {
                                                    progress: formatNumber(readAloud.overallProgress),
                                                  })}
                                                </span>
                                              </>
                                            ) : readAloud.status === 'paused' ? (
                                              <>
                                                <Play className="w-3 h-3 fill-current" />
                                                <span>
                                                  {t('ai.readAloudResumeProgress', {
                                                    progress: formatNumber(readAloud.overallProgress),
                                                  })}
                                                </span>
                                              </>
                                            ) : (
                                              <>
                                                <Volume2 className="w-3 h-3 animate-pulse" />
                                                <span>{t('ai.readAloudSynthesizing')}</span>
                                              </>
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={readAloud.stop}
                                            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[11px] font-medium text-rose-600 dark:text-rose-300 hover:bg-rose-500/25 transition-colors cursor-pointer"
                                            title={t('ai.readAloudStopTooltip')}
                                          >
                                            <Square className="w-2.5 h-2.5 fill-current" />
                                            <span>{t('ai.readAloudStop')}</span>
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void readAloud.startReading({
                                              sourceId: m.id,
                                              sourceLabel: t('ai.responseSourceLabel'),
                                              text: m.text,
                                              stripMarkdown: true,
                                            })
                                          }
                                          className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg ms-subtle hover:border-[var(--ms-border-strong)] text-[11px] font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-accent-bright)] transition-colors cursor-pointer"
                                          title={t('ai.readAloudBtnTooltip')}
                                        >
                                          <Volume2 className="w-3 h-3" />
                                          <span>{t('ai.readAloudBtn')}</span>
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {isAiTyping && (
                          <div className="flex gap-3 max-w-[85%] items-center">
                            <LuminousOrb size="xs" state="thinking" />
                            <div className="ms-subtle px-4 py-3 rounded-2xl rounded-tl-none text-xs text-[var(--ms-text-secondary)]">
                              {t('ai.thinking')}
                            </div>
                          </div>
                        )}

                        <div ref={messagesEndRef} />
                      </div>

                      <footer className="p-2.5 sm:p-4 border-t border-[var(--ms-border)] space-y-2 sm:space-y-3 shrink-0">
                        {!(isMobile && isKeyboardOpen) && (
                          <div className="flex sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                            {[
                              {
                                text: t('ai.chip.studyPlan'),
                                prompt: t('ai.chip.studyPlanPrompt'),
                              },
                              {
                                text: t('ai.chip.biology'),
                                prompt: t('ai.chip.biologyPrompt'),
                              },
                              {
                                text: t('ai.chip.deepLearning'),
                                prompt: t('ai.chip.deepLearningPrompt'),
                              },
                              {
                                text: t('ai.chip.chemistry'),
                                prompt: t('ai.chip.chemistryPrompt'),
                              },
                            ].map((chip) => (
                              <button
                                key={chip.text}
                                type="button"
                                onClick={() => handleSendChatMessage(chip.prompt)}
                                className="min-h-[34px] px-3 py-1.5 rounded-lg ms-subtle hover:border-[var(--ms-border-strong)] text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              >
                                {chip.text}
                              </button>
                            ))}
                          </div>
                        )}

                        <VoiceInputStatusBar
                          status={aiComposerVoice.status}
                          speechLang={aiComposerVoice.speechLang}
                          onChangeSpeechLang={aiComposerVoice.setSpeechLang}
                          liveTranscript={aiComposerVoice.liveTranscript}
                          interimText={aiComposerVoice.interimText}
                          errorMessage={aiComposerVoice.errorMessage}
                          onClearError={aiComposerVoice.clearError}
                          onStop={aiComposerVoice.stop}
                          onCancel={aiComposerVoice.cancel}
                        />

                        <div className="flex items-center gap-2 ms-subtle rounded-2xl px-3 sm:px-4 py-1.5 sm:py-2 focus-within:border-[var(--ms-border-strong)] transition-colors">
                          <input
                            type="text"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleSendChatMessage();
                            }}
                            placeholder={t('ai.inputPlaceholder')}
                            className="flex-1 min-w-0 min-h-[40px] bg-transparent border-none outline-none text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)]"
                          />
                          <VoiceMicButton
                            status={aiComposerVoice.status}
                            isSupported={aiComposerVoice.isSupported}
                            disabled={isAiTyping}
                            onClick={aiComposerVoice.toggle}
                          />
                          <button
                            type="button"
                            onClick={() => void handleSendChatMessage()}
                            disabled={isAiTyping}
                            className="bg-[#2563eb] hover:bg-[#3b82f6] disabled:opacity-50 text-white min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0"
                            title={t('ai.sendTooltip')}
                            aria-label={t('ai.sendTooltip')}
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        </div>
                      </footer>
                    </>
                  )}
                </section>
              </motion.section>
            )}

            {/* CONNECT HUB COMMUNITY */}
            {activeTab === 'connect' && (
              <motion.div
                key="tab-view-connect"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <ConnectHub
                  currentUser={currentUser}
                  connectState={connectWorkspace.connectState}
                  derivedTaskSubjects={connectWorkspace.derivedTaskSubjects}
                  isRecommending={connectWorkspace.isRecommending}
                  recommendError={connectWorkspace.recommendError}
                  onToggleConnectStudent={connectWorkspace.toggleConnectStudent}
                  onToggleJoinCommunity={connectWorkspace.toggleJoinCommunity}
                  onCreatePost={connectWorkspace.createPost}
                  onToggleLikePost={connectWorkspace.toggleLikePost}
                  onAddComment={connectWorkspace.addPostComment}
                  onSetUserInterests={connectWorkspace.setUserInterests}
                  onRunAiMatchmaker={connectWorkspace.runAiMatchmaker}
                  onResetDemoWorkspace={connectWorkspace.resetDemoWorkspace}
                  onStartConversation={handleStartDirectConversation}
                  onOpenAiCompanion={() => setActiveTab('aitutor')}
                />
              </motion.div>
            )}

            {/* MINDSTREAM MESSAGES */}
            {activeTab === 'messages' && (
              <motion.div
                key="tab-view-messages"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <MessagesView
                  connectedStudentIds={connectWorkspace.connectState.connectedStudentIds}
                  demoMessagesByStudentId={connectWorkspace.connectState.demoMessagesByStudentId}
                  unreadCountByStudentId={connectWorkspace.connectState.unreadCountByStudentId}
                  typingStudentIds={connectWorkspace.typingStudentIds}
                  selectedStudentId={connectWorkspace.selectedMessageStudentId}
                  onSelectStudent={connectWorkspace.setSelectedMessageStudentId}
                  onMarkConversationRead={connectWorkspace.markConversationRead}
                  onSendMessage={connectWorkspace.sendDirectMessage}
                  onDeleteConversation={connectWorkspace.deleteConversation}
                  onToggleConnectStudent={connectWorkspace.toggleConnectStudent}
                  onOpenConnectHub={() => setActiveTab('connect')}
                  isMobile={isMobile}
                  isKeyboardOpen={isKeyboardOpen}
                  viewportHeight={viewportHeight}
                />
              </motion.div>
            )}

            {/* PROFILE & SETTINGS */}
            {activeTab === 'profile' && (
              <motion.section
                key="tab-view-profile"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="max-w-2xl mx-auto space-y-6"
              >
                <div className="ms-glass rounded-2xl p-4 sm:p-6 space-y-6">
                  <div className="flex items-center gap-4 pb-5 border-b border-[var(--ms-border)]">
                    <div className="w-16 h-16 rounded-full overflow-hidden border border-[var(--ms-border-strong)] bg-[#0b1638] shrink-0">
                      {currentUser?.avatarUrl ? (
                        <img
                          src={currentUser.avatarUrl}
                          alt={currentUser.fullName}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white font-semibold">
                          {firstName[0]}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-lg text-[var(--ms-text)] truncate">
                        {currentUser?.fullName || t('brand.memberFallback')}
                      </h3>
                      <p className="text-xs text-[var(--ms-text-muted)] break-words">
                        {translateStudentLevel(currentUser?.studentLevel)} · {currentUser?.email}
                      </p>
                    </div>
                  </div>

                  {/* Academic Milestones */}
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 sm:gap-4">
                    <div className="ms-subtle p-4 rounded-xl">
                      <span className="text-xs text-[var(--ms-text-muted)]">
                        {t('profile.studyStreak')}
                      </span>
                      <p className="font-display text-xl font-bold text-[var(--ms-text)] font-mono-tabular mt-1">
                        {t('profile.streakDays', { count: formatNumber(streakDays) })}
                      </p>
                    </div>
                    <div className="ms-subtle p-4 rounded-xl">
                      <span className="text-xs text-[var(--ms-text-muted)]">
                        {t('profile.tasksCompleted')}
                      </span>
                      <p className="font-display text-xl font-bold text-[var(--ms-accent-bright)] font-mono-tabular mt-1">
                        {formatNumber(completedCount)}
                      </p>
                    </div>
                  </div>

                  {/* Edit Profile Form */}
                  <form onSubmit={handleSaveProfile} className="space-y-4 pt-2 border-t border-[var(--ms-border)]">
                    <h4 className="font-display text-sm font-semibold text-[var(--ms-text)]">
                      {t('profile.detailsTitle')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="profile-fullname"
                          className="text-xs font-medium text-[var(--ms-text-secondary)] block"
                        >
                          {t('profile.fullNameLabel')}
                        </label>
                        <input
                          id="profile-fullname"
                          type="text"
                          value={profileNameInput}
                          onChange={(e) => setProfileNameInput(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="profile-level"
                          className="text-xs font-medium text-[var(--ms-text-secondary)] block"
                        >
                          {t('profile.levelLabel')}
                        </label>
                        <select
                          id="profile-level"
                          value={profileLevelInput}
                          onChange={(e) => setProfileLevelInput(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6]"
                        >
                          <option value="High School" className="bg-[#0b101e] text-white">
                            {t('level.highSchool')}
                          </option>
                          <option value="Undergraduate (First Year)" className="bg-[#0b101e] text-white">
                            {t('level.ug1')}
                          </option>
                          <option value="Undergraduate (Sophomore)" className="bg-[#0b101e] text-white">
                            {t('level.ug2')}
                          </option>
                          <option value="Undergraduate (Junior)" className="bg-[#0b101e] text-white">
                            {t('level.ug3')}
                          </option>
                          <option value="Undergraduate (Senior)" className="bg-[#0b101e] text-white">
                            {t('level.ug4')}
                          </option>
                          <option value="Postgraduate / PhD" className="bg-[#0b101e] text-white">
                            {t('level.postgrad')}
                          </option>
                          <option value="Independent Researcher" className="bg-[#0b101e] text-white">
                            {t('level.researcher')}
                          </option>
                          <option value="Working Professional" className="bg-[#0b101e] text-white">
                            {t('level.professional')}
                          </option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="w-full sm:w-auto justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingProfile ? t('profile.saving') : t('profile.saveProfile')}</span>
                    </button>
                  </form>

                  {/* Preferences */}
                  <div className="space-y-3 pt-4 border-t border-[var(--ms-border)]">
                    <h4 className="font-display text-sm font-semibold text-[var(--ms-text)]">
                      {t('profile.preferencesTitle')}
                    </h4>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
                      <div>
                        <p className="text-sm font-medium text-[var(--ms-text)]">
                          {t('profile.appearance')}
                        </p>
                        <p className="text-xs text-[var(--ms-text-muted)]">
                          {darkMode ? t('profile.appearanceDarkDesc') : t('profile.appearanceLightDesc')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDarkMode(!darkMode)}
                        className="w-full sm:w-auto justify-center min-h-[44px] px-4 py-2 rounded-xl ms-subtle hover:bg-black/[0.04] dark:hover:bg-white/[0.08] text-xs font-medium text-[var(--ms-text)] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                      >
                        {darkMode ? (
                          <Sun className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Moon className="w-3.5 h-3.5" />
                        )}
                        <span>{darkMode ? t('profile.switchToLight') : t('profile.switchToDark')}</span>
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-t border-[var(--ms-border)]">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--ms-text)] flex items-center gap-2">
                          <Globe className="w-4 h-4 text-[var(--ms-accent-bright)] shrink-0" />
                          <span>{t('profile.language')}</span>
                        </p>
                        <p className="text-xs text-[var(--ms-text-muted)] mt-0.5">
                          {t('profile.languageDesc')}
                        </p>
                      </div>
                      <div
                        role="group"
                        aria-label={t('profile.languageAria')}
                        className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:flex sm:flex-wrap items-center gap-2"
                      >
                        {SUPPORTED_LANGUAGES.map((opt) => {
                          const isSelected = language === opt.code;
                          return (
                            <button
                              key={opt.code}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => {
                                if (language !== opt.code) {
                                  setLanguage(opt.code);
                                  showBannerNotification(
                                    translateWithFallback(
                                      opt.code,
                                      'profile.notify.languageChanged',
                                      { language: opt.nativeName }
                                    ),
                                    'success'
                                  );
                                }
                              }}
                              className={`inline-flex items-center justify-center sm:justify-start gap-1.5 min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                isSelected
                                  ? 'bg-[#2563eb] text-white shadow-[0_4px_14px_rgba(37,99,235,0.3)]'
                                  : 'ms-subtle text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.08]'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 shrink-0" />}
                              <span>{opt.nativeName}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-t border-[var(--ms-border)]">
                      <div>
                        <p className="text-sm font-medium text-[var(--ms-text)]">
                          {t('profile.storageMode')}
                        </p>
                        <p className="text-xs text-[var(--ms-text-muted)]">
                          {t('profile.storageModeDesc')}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
                        <button
                          type="button"
                          onClick={handleResetAllDemoData}
                          className="flex-1 sm:flex-initial justify-center min-h-[44px] px-4 py-2 rounded-xl ms-subtle hover:bg-black/[0.04] dark:hover:bg-white/[0.08] text-xs font-medium text-[var(--ms-text)] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('profile.resetDemoData')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="flex-1 sm:flex-initial justify-center min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-500 dark:text-rose-400 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>{t('shell.signOut')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* NEW / EDIT TASK MODAL */}
          <AnimatePresence>
            {isAddingTask && (
              <div className="fixed inset-0 bg-black/65 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
                <div className="absolute inset-0" onClick={closeAddTaskModal} />
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 16 }}
                  transition={{ duration: 0.2 }}
                  className="relative w-full max-w-md ms-glass rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88vh]"
                >
                  <form onSubmit={handleCreateTask} className="flex flex-col max-h-[92dvh] sm:max-h-[88vh]">
                    <header className="h-14 shrink-0 flex items-center justify-between px-4 sm:px-6 border-b border-[var(--ms-border)]">
                      <h2 className="font-display text-base font-semibold text-[var(--ms-text)]">
                        {editingTask ? t('tasks.modal.editTitle') : t('tasks.modal.newTitle')}
                      </h2>
                      <button
                        type="button"
                        onClick={closeAddTaskModal}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[var(--ms-text-muted)] cursor-pointer"
                        aria-label={t('common.close')}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </header>

                    <div className="flex-1 p-4 sm:p-6 space-y-4 overflow-y-auto no-scrollbar">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
                          {t('tasks.modal.titleLabel')}
                        </label>
                        <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl ms-subtle focus-within:border-[#3b82f6] transition-colors">
                          <input
                            type="text"
                            required
                            value={taskTitle}
                            onChange={(e) => setTaskTitle(e.target.value)}
                            placeholder={t('tasks.modal.titlePlaceholder')}
                            className="flex-1 min-w-0 min-h-[40px] py-1 bg-transparent border-none outline-none text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)]"
                          />
                          <VoiceMicButton
                            status={taskTitleVoice.status}
                            isSupported={taskTitleVoice.isSupported}
                            onClick={taskTitleVoice.toggle}
                            compact
                          />
                        </div>
                        <VoiceInputStatusBar
                          status={taskTitleVoice.status}
                          speechLang={taskTitleVoice.speechLang}
                          onChangeSpeechLang={taskTitleVoice.setSpeechLang}
                          liveTranscript={taskTitleVoice.liveTranscript}
                          interimText={taskTitleVoice.interimText}
                          errorMessage={taskTitleVoice.errorMessage}
                          onClearError={taskTitleVoice.clearError}
                          onStop={taskTitleVoice.stop}
                          onCancel={taskTitleVoice.cancel}
                          contextLabel={t('tasks.modal.titleLabel')}
                          compact
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
                          {t('tasks.modal.subjectLabel')}
                        </label>
                        <input
                          type="text"
                          required
                          value={taskSubject}
                          onChange={(e) => setTaskSubject(e.target.value)}
                          placeholder={t('tasks.modal.subjectPlaceholder')}
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ms-subtle text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
                          {t('tasks.modal.dueDateLabel')}
                        </label>
                        <input
                          type="date"
                          required
                          value={taskDueDate}
                          onChange={(e) => setTaskDueDate(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ms-subtle text-base sm:text-sm text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
                          {t('tasks.modal.priorityLabel')}
                        </label>
                        <div className="grid grid-cols-3 gap-1.5 ms-subtle p-1 rounded-xl">
                          {(['low', 'medium', 'high'] as Priority[]).map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setTaskPriority(p)}
                              className={`min-h-[42px] py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                taskPriority === p
                                  ? 'bg-[#2563eb] text-white'
                                  : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                              }`}
                            >
                              {t(`tasks.priority.${p}` as const)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[var(--ms-text-secondary)] flex items-center gap-1.5">
                          <Repeat className="w-3.5 h-3.5 text-[var(--ms-accent-bright)]" />
                          <span>{t('tasks.modal.recurrenceLabel')}</span>
                        </label>
                        <div className="flex flex-wrap gap-1.5 ms-subtle p-1 rounded-xl">
                          {(
                            ['none', 'daily', 'weekly', 'biweekly', 'monthly'] as RecurrenceFrequency[]
                          ).map((freq) => (
                            <button
                              key={freq}
                              type="button"
                              onClick={() => setTaskRecurrence(freq)}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                taskRecurrence === freq
                                  ? 'bg-[#2563eb] text-white'
                                  : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                              }`}
                            >
                              {t(`tasks.recurrence.${freq}` as const)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[var(--ms-text-secondary)] block">
                          {t('tasks.modal.notesLabel')}
                        </label>
                        <div className="rounded-xl ms-subtle focus-within:border-[#3b82f6] transition-colors flex flex-col">
                          <textarea
                            value={taskNotes}
                            onChange={(e) => setTaskNotes(e.target.value)}
                            placeholder={t('tasks.modal.notesPlaceholder')}
                            rows={3}
                            className="w-full px-3.5 pt-2.5 pb-1 bg-transparent border-none outline-none text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] resize-none"
                          />
                          <div className="px-2 pb-1.5 flex justify-end">
                            <VoiceMicButton
                              status={taskNotesVoice.status}
                              isSupported={taskNotesVoice.isSupported}
                              onClick={taskNotesVoice.toggle}
                              compact
                            />
                          </div>
                        </div>
                        <VoiceInputStatusBar
                          status={taskNotesVoice.status}
                          speechLang={taskNotesVoice.speechLang}
                          onChangeSpeechLang={taskNotesVoice.setSpeechLang}
                          liveTranscript={taskNotesVoice.liveTranscript}
                          interimText={taskNotesVoice.interimText}
                          errorMessage={taskNotesVoice.errorMessage}
                          onClearError={taskNotesVoice.clearError}
                          onStop={taskNotesVoice.stop}
                          onCancel={taskNotesVoice.cancel}
                          contextLabel={t('tasks.modal.notesLabel')}
                          compact
                        />
                      </div>
                    </div>

                    <footer className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:pb-4 border-t border-[var(--ms-border)] flex gap-3">
                      <button
                        type="button"
                        onClick={closeAddTaskModal}
                        className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl ms-subtle text-xs font-medium text-[var(--ms-text-secondary)] cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="submit"
                        className="flex-[2] min-h-[44px] py-2.5 px-4 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold cursor-pointer"
                      >
                        {editingTask ? t('tasks.modal.update') : t('tasks.modal.save')}
                      </button>
                    </footer>
                  </form>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* SEARCH OVERLAY */}
          <AnimatePresence>
            {showSearch && (
              <div className="fixed inset-0 bg-black/65 backdrop-blur-sm z-[110] flex items-start justify-center pt-10 sm:pt-20 px-3 sm:px-4">
                <div className="absolute inset-0" onClick={() => setShowSearch(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.18 }}
                  className="relative w-full max-w-lg ms-glass rounded-2xl shadow-2xl overflow-hidden p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center gap-3 border-b border-[var(--ms-border)] pb-3">
                    <Search className="w-4 h-4 text-[var(--ms-accent-bright)] shrink-0" />
                    <input
                      autoFocus
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('search.placeholder')}
                      className="flex-1 min-w-0 bg-transparent border-none outline-none text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSearch(false)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[var(--ms-text-muted)] hover:text-[var(--ms-text)] cursor-pointer shrink-0"
                      aria-label={t('common.close')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
                    {searchQuery.trim() !== '' ? (
                      tasks.filter(
                        (taskItem) =>
                          taskItem.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          taskItem.subject.toLowerCase().includes(searchQuery.toLowerCase())
                      ).length > 0 ? (
                        tasks
                          .filter(
                            (taskItem) =>
                              taskItem.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              taskItem.subject.toLowerCase().includes(searchQuery.toLowerCase())
                          )
                          .map((taskItem) => (
                            <button
                              key={taskItem.id}
                              type="button"
                              onClick={() => {
                                setShowSearch(false);
                                setActiveTab('tasks');
                                setTaskFilter(
                                  taskItem.status === 'completed' ? 'completed' : 'pending'
                                );
                              }}
                              className="ms-card-interactive w-full min-h-[48px] text-left p-3 ms-subtle rounded-xl flex justify-between items-center gap-3 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[var(--ms-text)] truncate">
                                  {taskItem.title}
                                </p>
                                <p className="text-xs text-[var(--ms-text-muted)] truncate">
                                  {taskItem.subject} · {t(`tasks.status.${taskItem.status}` as const)}
                                </p>
                              </div>
                              <ArrowRight className="ms-icon-nudge w-4 h-4 text-[var(--ms-accent-bright)] shrink-0" />
                            </button>
                          ))
                      ) : (
                        <p className="text-xs text-center text-[var(--ms-text-muted)] py-4">
                          {t('search.noResults')}
                        </p>
                      )
                    ) : (
                      <p className="text-xs text-[var(--ms-text-muted)] text-center py-4">
                        {t('search.emptyPrompt')}
                      </p>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </AppShell>
      )}
    </div>
  );
}
