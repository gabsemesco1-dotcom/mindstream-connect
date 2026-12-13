import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  Send,
  Trash2,
  ChevronLeft,
  MessageSquare,
  Globe,
  UserPlus,
  Check,
  Lock,
  X,
} from 'lucide-react';
import { DemoDirectMessage, DemoStudentProfile } from '../types';
import { DEMO_STUDENTS } from '../data/connectData';
import { LuminousOrb } from './LuminousOrb';
import { useLanguage } from '../context/LanguageContext';
import { useVoiceToText } from '../hooks/useVoiceToText';
import { VoiceInputStatusBar, VoiceMicButton } from './VoiceInputBar';

interface MessagesViewProps {
  connectedStudentIds: string[];
  demoMessagesByStudentId: Record<string, DemoDirectMessage[]>;
  unreadCountByStudentId: Record<string, number>;
  typingStudentIds?: Record<string, boolean>;
  selectedStudentId: string | null;
  onSelectStudent: (studentId: string | null) => void;
  onMarkConversationRead: (studentId: string) => void;
  onSendMessage: (studentId: string, text: string) => boolean;
  onDeleteConversation: (studentId: string) => void;
  onToggleConnectStudent: (student: DemoStudentProfile) => void;
  onOpenConnectHub: () => void;
  isMobile?: boolean;
  isKeyboardOpen?: boolean;
  viewportHeight?: number | null;
}

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

interface ConversationEntry {
  student: DemoStudentProfile;
  messages: DemoDirectMessage[];
  lastMessage: DemoDirectMessage | null;
  unreadCount: number;
  isConnected: boolean;
  sortTimestamp: number;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  connectedStudentIds,
  demoMessagesByStudentId,
  unreadCountByStudentId,
  typingStudentIds = {},
  selectedStudentId,
  onSelectStudent,
  onMarkConversationRead,
  onSendMessage,
  onDeleteConversation,
  onToggleConnectStudent,
  onOpenConnectHub,
  isMobile = false,
  isKeyboardOpen = false,
  viewportHeight = null,
}) => {
  const { t, formatNumber } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [messageDraft, setMessageDraft] = useState('');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageVoice = useVoiceToText({
    value: messageDraft,
    onChangeValue: setMessageDraft,
  });

  // Build unified conversation entries for all connected students + any existing saved threads
  const conversationEntries = useMemo<ConversationEntry[]>(() => {
    const candidateIds = new Set<string>([
      ...connectedStudentIds,
      ...Object.keys(demoMessagesByStudentId).filter(
        (id) => (demoMessagesByStudentId[id]?.length || 0) > 0
      ),
    ]);

    const entries: ConversationEntry[] = [];
    for (const studentId of candidateIds) {
      const student = DEMO_STUDENTS.find((s) => s.id === studentId);
      if (!student) continue;
      const messages = demoMessagesByStudentId[studentId] || [];
      const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
      const isConnected = connectedStudentIds.includes(studentId);
      const unreadCount = isConnected && messages.length > 0 ? unreadCountByStudentId[studentId] || 0 : 0;
      const sortTimestamp = lastMessage?.createdAtMs || (isConnected ? 1 : 0);

      entries.push({
        student,
        messages,
        lastMessage,
        unreadCount,
        isConnected,
        sortTimestamp,
      });
    }

    return entries.sort((a, b) => {
      if (b.sortTimestamp !== a.sortTimestamp) {
        return b.sortTimestamp - a.sortTimestamp;
      }
      if (a.isConnected !== b.isConnected) {
        return a.isConnected ? -1 : 1;
      }
      return a.student.name.localeCompare(b.student.name);
    });
  }, [connectedStudentIds, demoMessagesByStudentId, unreadCountByStudentId]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversationEntries;
    return conversationEntries.filter(({ student, messages }) => {
      const profileMatch =
        student.name.toLowerCase().includes(q) ||
        student.country.toLowerCase().includes(q) ||
        student.discipline.toLowerCase().includes(q);
      const messageMatch = messages.some((m) => m.text.toLowerCase().includes(q));
      return profileMatch || messageMatch;
    });
  }, [conversationEntries, searchQuery]);

  const activeEntry = useMemo(() => {
    if (!selectedStudentId) return null;
    const found = conversationEntries.find((e) => e.student.id === selectedStudentId);
    if (found) return found;
    const student = DEMO_STUDENTS.find((s) => s.id === selectedStudentId);
    if (!student) return null;
    return {
      student,
      messages: demoMessagesByStudentId[student.id] || [],
      lastMessage: null,
      unreadCount: 0,
      isConnected: connectedStudentIds.includes(student.id),
      sortTimestamp: 0,
    };
  }, [selectedStudentId, conversationEntries, demoMessagesByStudentId, connectedStudentIds]);

  // Mark conversation read whenever it is actively selected
  useEffect(() => {
    if (selectedStudentId && unreadCountByStudentId[selectedStudentId]) {
      onMarkConversationRead(selectedStudentId);
    }
  }, [selectedStudentId, unreadCountByStudentId, onMarkConversationRead]);

  // Reset draft confirmation state and active dictation when switching conversations
  useEffect(() => {
    messageVoice.clearSession();
    setConfirmingDeleteId(null);
    setMessageDraft('');
  }, [selectedStudentId]);

  const isActiveStudentTyping = Boolean(
    activeEntry && typingStudentIds[activeEntry.student.id]
  );

  // Auto-scroll to latest message or typing indicator when thread opens or grows
  const activeMessageCount = activeEntry?.messages.length || 0;
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedStudentId, activeMessageCount, isActiveStudentTyping]);

  const handleOpenConversation = (studentId: string) => {
    onSelectStudent(studentId);
    onMarkConversationRead(studentId);
  };

  const handleSubmitMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEntry || !activeEntry.isConnected) return;
    messageVoice.clearSession();
    const ok = onSendMessage(activeEntry.student.id, messageDraft);
    if (ok) {
      setMessageDraft('');
    }
  };

  const totalUnread = useMemo(
    () => conversationEntries.reduce((sum, entry) => sum + entry.unreadCount, 0),
    [conversationEntries]
  );

  return (
    <section className="space-y-4">
      <div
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
        className="ms-glass rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col md:flex-row h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100vh-11.5rem)] md:min-h-[540px] md:max-h-[780px]"
      >
        {/* LEFT PANE: CONVERSATION LIST */}
        <aside
          className={`w-full md:w-[320px] lg:w-[350px] shrink-0 border-r border-[var(--ms-border)] flex flex-col bg-white/[0.01] ${
            activeEntry ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 sm:p-4 border-b border-[var(--ms-border)] space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-base font-bold text-[var(--ms-text)]">
                  {t('messages.title')}
                </h1>
                <p className="text-[11px] text-[var(--ms-text-muted)]">
                  {t('messages.subtitle')}
                </p>
              </div>
              {totalUnread > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#2563eb]/20 border border-[#3b82f6]/35 text-[11px] font-mono-tabular font-semibold text-[var(--ms-accent-bright)] shrink-0">
                  {t('messages.unreadCount', { count: formatNumber(totalUnread) })}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 ms-subtle rounded-xl px-3 py-1.5 min-h-[42px] focus-within:border-[var(--ms-border-strong)] transition-colors">
              <Search className="w-3.5 h-3.5 text-[var(--ms-text-muted)] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('messages.searchPlaceholder')}
                aria-label={t('messages.searchAria')}
                className="flex-1 min-w-0 bg-transparent border-none outline-none text-base sm:text-xs text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[var(--ms-text-muted)] hover:text-[var(--ms-text)] cursor-pointer shrink-0"
                  aria-label={t('messages.clearSearchAria')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar p-2 space-y-1">
            {filteredEntries.length > 0 ? (
              filteredEntries.map((entry) => {
                const { student, lastMessage, unreadCount, isConnected } = entry;
                const isSelected = activeEntry?.student.id === student.id;
                const isEntryTyping = Boolean(typingStudentIds[student.id]);
                const previewText = isEntryTyping
                  ? t('messages.typingStatus', { name: student.name.split(' ')[0] })
                  : lastMessage
                    ? `${lastMessage.sender === 'user' ? t('messages.youPrefix') : ''}${lastMessage.text}`
                    : isConnected
                      ? t('messages.startPrompt')
                      : t('messages.readOnlyArchive');

                return (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => handleOpenConversation(student.id)}
                    className={`ms-nav-item w-full min-h-[64px] text-left p-3 rounded-2xl flex items-start gap-3 cursor-pointer border ${
                      isSelected
                        ? 'ms-nav-item-active bg-[#2563eb]/15 border-[#3b82f6]/35'
                        : 'border-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-full border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center text-xs font-semibold text-white">
                        {getInitials(student.name)}
                      </div>
                      {unreadCount > 0 && (
                        <span
                          aria-label={t('messages.unreadDotAria')}
                          className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#3b82f6] ring-2 ring-[var(--ms-bg-elevated)] shadow-[0_0_8px_rgba(59,130,246,0.8)]"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-display text-sm truncate ${
                            unreadCount > 0
                              ? 'font-bold text-[var(--ms-text)]'
                              : 'font-semibold text-[var(--ms-text)]'
                          }`}
                        >
                          {student.name}
                        </span>
                        {lastMessage && (
                          <span className="text-[10px] font-mono-tabular text-[var(--ms-text-muted)] shrink-0">
                            {lastMessage.timestamp}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-xs truncate ${
                            isEntryTyping
                              ? 'text-[var(--ms-accent-bright)] font-medium'
                              : unreadCount > 0
                                ? 'text-[var(--ms-text)] font-medium'
                                : 'text-[var(--ms-text-muted)]'
                          }`}
                        >
                          {previewText}
                        </p>
                        {unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#2563eb] text-white text-[10px] font-mono-tabular font-semibold inline-flex items-center justify-center shrink-0">
                            {formatNumber(unreadCount)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--ms-text-muted)] truncate">
                        <span>{student.country}</span>
                        <span>·</span>
                        <span>
                          {isConnected ? t('connect.feed.demoProfile') : t('messages.disconnectedLabel')}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            ) : conversationEntries.length === 0 ? (
              <div className="p-6 text-center space-y-3 mt-4">
                <MessageSquare className="w-8 h-8 text-[var(--ms-accent-bright)] mx-auto opacity-75" />
                <p className="font-display text-sm font-semibold text-[var(--ms-text)]">
                  {t('messages.emptyPeersTitle')}
                </p>
                <p className="text-xs text-[var(--ms-text-muted)] leading-relaxed">
                  {t('messages.emptyPeersSub')}
                </p>
                <button
                  type="button"
                  onClick={onOpenConnectHub}
                  className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{t('messages.exploreConnect')}</span>
                </button>
              </div>
            ) : (
              <div className="p-6 text-center space-y-2 mt-4">
                <p className="text-xs font-medium text-[var(--ms-text)]">
                  {t('messages.noMatch')}
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer"
                >
                  {t('messages.clearSearch')}
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT PANE: INDIVIDUAL CHAT INTERFACE */}
        <div
          className={`flex-1 min-w-0 flex flex-col ${
            activeEntry ? 'flex' : 'hidden md:flex'
          }`}
        >
          {activeEntry ? (
            <>
              {/* Chat Header */}
              <header className="px-3 sm:px-4 md:px-6 py-2.5 sm:py-3.5 border-b border-[var(--ms-border)] flex items-center justify-between gap-2.5 shrink-0 bg-white/[0.015]">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectStudent(null)}
                    className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center -ml-1 rounded-xl ms-subtle text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] cursor-pointer shrink-0"
                    aria-label={t('messages.backAria')}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <div className="w-10 h-10 rounded-full border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center text-xs font-semibold text-white shrink-0">
                    {getInitials(activeEntry.student.name)}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-sm md:text-base font-semibold text-[var(--ms-text)] truncate">
                        {activeEntry.student.name}
                      </h2>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                          activeEntry.isConnected
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/25'
                        }`}
                      >
                        {activeEntry.isConnected
                          ? t('connect.discover.connected')
                          : t('messages.disconnectedLabel')}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--ms-text-muted)] truncate">
                      {activeEntry.student.city}, {activeEntry.student.country} ·{' '}
                      {activeEntry.student.discipline} · {t('messages.fictionalDemoProfile')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!activeEntry.isConnected && (
                    <button
                      type="button"
                      onClick={() => onToggleConnectStudent(activeEntry.student)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{t('messages.reconnect')}</span>
                    </button>
                  )}

                  {activeEntry.messages.length > 0 && (
                    confirmingDeleteId === activeEntry.student.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteConversation(activeEntry.student.id);
                            setConfirmingDeleteId(null);
                          }}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          {t('common.confirmDelete')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingDeleteId(null)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg ms-subtle text-[11px] text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingDeleteId(activeEntry.student.id)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl ms-subtle text-[var(--ms-text-muted)] hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title={t('messages.deleteTooltip')}
                        aria-label={t('messages.deleteAria')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>
              </header>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 sm:p-4 md:p-6 space-y-4">
                <div className="ms-subtle rounded-xl px-3.5 py-2 text-[11px] text-[var(--ms-text-muted)] flex items-center justify-between gap-2">
                  <span>
                    {t('messages.localBanner', { name: activeEntry.student.name })}
                  </span>
                </div>

                {activeEntry.messages.length > 0 ? (
                  <div className="space-y-4">
                    {activeEntry.messages.map((msg) => {
                      const isUser = msg.sender === 'user';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col max-w-[85%] md:max-w-[75%] ${
                            isUser ? 'ml-auto items-end' : 'mr-auto items-start'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1 px-1 text-[11px]">
                            <span
                              className={
                                isUser
                                  ? 'font-semibold text-[var(--ms-accent-bright)]'
                                  : 'font-semibold text-[var(--ms-text-secondary)]'
                              }
                            >
                              {isUser ? t('common.you') : activeEntry.student.name}
                            </span>
                            {msg.isSeededDemo ? (
                              <span className="text-[10px] text-[var(--ms-text-muted)]">
                                {t('messages.sampleDemoTag')}
                              </span>
                            ) : !isUser ? (
                              <span className="text-[10px] text-[var(--ms-text-muted)]">
                                {t('messages.simulatedReplyTag')}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[var(--ms-text-muted)]">
                                {t('messages.sentLocallyTag')}
                              </span>
                            )}
                          </div>

                          <div
                            className={`ms-panel-enter px-4 py-3 rounded-2xl text-sm leading-relaxed break-words ${
                              isUser
                                ? 'bg-[#2563eb] text-white rounded-tr-sm shadow-[0_4px_16px_rgba(37,99,235,0.22)]'
                                : 'ms-subtle border border-[var(--ms-border)] text-[var(--ms-text)] rounded-tl-sm'
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{msg.text}</p>
                            <p
                              className={`mt-1.5 text-[10px] font-mono-tabular ${
                                isUser ? 'text-white/75 text-right' : 'text-[var(--ms-text-muted)]'
                              }`}
                            >
                              {msg.timestamp}
                            </p>
                          </div>
                        </div>
                      );
                    })}

                    {isActiveStudentTyping && (
                      <div
                        role="status"
                        aria-live="polite"
                        aria-label={t('messages.typingAria', { name: activeEntry.student.name })}
                        className="ms-panel-enter flex flex-col max-w-[85%] md:max-w-[75%] mr-auto items-start"
                      >
                        <div className="flex items-center gap-2 mb-1 px-1 text-[11px]">
                          <span className="font-semibold text-[var(--ms-text-secondary)]">
                            {activeEntry.student.name}
                          </span>
                          <span className="text-[10px] text-[var(--ms-text-muted)]">
                            {t('messages.simulatedReplyTag')}
                          </span>
                        </div>
                        <div className="ms-subtle border border-[var(--ms-border)] rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2.5">
                          <span className="flex items-center gap-1" aria-hidden="true">
                            <span className="ms-typing-dot w-1.5 h-1.5 rounded-full bg-[var(--ms-accent-bright)]" />
                            <span className="ms-typing-dot w-1.5 h-1.5 rounded-full bg-[var(--ms-accent-bright)]" />
                            <span className="ms-typing-dot w-1.5 h-1.5 rounded-full bg-[var(--ms-accent-bright)]" />
                          </span>
                          <span className="text-xs text-[var(--ms-text-muted)]">
                            {t('messages.typingStatus', {
                              name: activeEntry.student.name.split(' ')[0],
                            })}
                          </span>
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                ) : (
                  <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4 space-y-4">
                    <div className="w-12 h-12 rounded-full border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center text-sm font-bold text-white">
                      {getInitials(activeEntry.student.name)}
                    </div>
                    <div className="space-y-1 max-w-md">
                      <p className="font-display text-base font-semibold text-[var(--ms-text)]">
                        {t('messages.startChatTitle', { name: activeEntry.student.name })}
                      </p>
                      <p className="text-xs text-[var(--ms-text-muted)] leading-relaxed">
                        {t('messages.startChatSub', { discipline: activeEntry.student.discipline })}
                      </p>
                    </div>
                    {activeEntry.isConnected && (
                      <div className="flex flex-wrap justify-center gap-2 max-w-md">
                        <button
                          type="button"
                          onClick={() =>
                            setMessageDraft(
                              t('messages.starterNotesText', {
                                firstName: activeEntry.student.name.split(' ')[0],
                                topic: activeEntry.student.interests[0] || activeEntry.student.discipline,
                              })
                            )
                          }
                          className="px-3 py-1.5 rounded-xl ms-subtle hover:border-[var(--ms-border-strong)] text-xs text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] transition-colors cursor-pointer"
                        >
                          {t('messages.starterNotesBtn', {
                            topic: activeEntry.student.interests[0] || activeEntry.student.discipline,
                          })}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMessageDraft(
                              t('messages.starterCheckinText', {
                                firstName: activeEntry.student.name.split(' ')[0],
                              })
                            )
                          }
                          className="px-3 py-1.5 rounded-xl ms-subtle hover:border-[var(--ms-border-strong)] text-xs text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] transition-colors cursor-pointer"
                        >
                          {t('messages.starterCheckinBtn')}
                        </button>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Composer Footer */}
              <footer className="p-2.5 sm:p-4 border-t border-[var(--ms-border)] shrink-0 bg-white/[0.01] space-y-2 sm:space-y-2.5">
                {activeEntry.isConnected ? (
                  <>
                    <VoiceInputStatusBar
                      status={messageVoice.status}
                      speechLang={messageVoice.speechLang}
                      onChangeSpeechLang={messageVoice.setSpeechLang}
                      liveTranscript={messageVoice.liveTranscript}
                      interimText={messageVoice.interimText}
                      errorMessage={messageVoice.errorMessage}
                      onClearError={messageVoice.clearError}
                      onStop={messageVoice.stop}
                      onCancel={messageVoice.cancel}
                      compact
                    />
                    <form
                      onSubmit={handleSubmitMessage}
                      className="flex items-center gap-2 ms-subtle rounded-2xl px-3 sm:px-4 py-1.5 sm:py-2 focus-within:border-[var(--ms-border-strong)] transition-colors"
                    >
                      <input
                        type="text"
                        value={messageDraft}
                        onChange={(e) => setMessageDraft(e.target.value)}
                        placeholder={t('messages.inputPlaceholder', { name: activeEntry.student.name })}
                        className="flex-1 min-w-0 min-h-[40px] bg-transparent border-none outline-none text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)]"
                      />
                      <VoiceMicButton
                        status={messageVoice.status}
                        isSupported={messageVoice.isSupported}
                        onClick={messageVoice.toggle}
                        compact
                      />
                      <button
                        type="submit"
                        disabled={!messageDraft.trim()}
                        aria-label={t('common.send')}
                        className="ms-btn-interactive ms-btn-primary bg-[#2563eb] hover:bg-[#3b82f6] disabled:opacity-40 text-white min-w-[42px] min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Send className="ms-icon-interactive w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{t('common.send')}</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="ms-subtle rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-rose-500/20">
                    <div className="flex items-center gap-2.5 text-xs text-[var(--ms-text-secondary)]">
                      <Lock className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                      <span>
                        {t('messages.lockedNotice', { name: activeEntry.student.name })}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleConnectStudent(activeEntry.student)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{t('messages.reconnect')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenConnectHub}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl ms-subtle text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] cursor-pointer"
                      >
                        {t('nav.connect')}
                      </button>
                    </div>
                  </div>
                )}
              </footer>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-5">
              <LuminousOrb size="sm" state="idle" />
              <div className="space-y-2 max-w-md">
                <h2 className="font-display text-xl font-bold text-[var(--ms-text)]">
                  {conversationEntries.length > 0
                    ? t('messages.selectTitle')
                    : t('messages.connectToMessageTitle')}
                </h2>
                <p className="text-xs md:text-sm text-[var(--ms-text-muted)] leading-relaxed">
                  {conversationEntries.length > 0
                    ? t('messages.selectSub')
                    : t('messages.connectToMessageSub')}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenConnectHub}
                className="px-4 py-2.5 rounded-xl ms-subtle hover:border-[var(--ms-border-strong)] text-xs font-semibold text-[var(--ms-accent-bright)] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>{t('messages.browseConnectHub')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
