import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Heart,
  MessageSquare,
  Users,
  Sparkles,
  Send,
  X,
  Check,
  UserPlus,
  RotateCcw,
  ArrowRight,
  Globe,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ConnectCommunityId,
  DemoStudentProfile,
  PersistedConnectState,
} from '../types';
import {
  CONNECT_COMMUNITIES,
  DEMO_STUDENTS,
} from '../data/connectData';
import { LuminousOrb } from './LuminousOrb';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n';

type ConnectSection = 'feed' | 'discover' | 'communities' | 'matchmaker';

interface ConnectHubProps {
  currentUser: {
    fullName: string;
    email: string;
    studentLevel: string;
    avatarUrl?: string;
  } | null;
  connectState: PersistedConnectState;
  derivedTaskSubjects: string[];
  isRecommending: boolean;
  recommendError: string | null;
  onToggleConnectStudent: (student: DemoStudentProfile) => void;
  onToggleJoinCommunity: (communityId: ConnectCommunityId) => void;
  onCreatePost: (communityId: ConnectCommunityId, title: string, content: string) => boolean;
  onToggleLikePost: (postId: string) => void;
  onAddComment: (postId: string, text: string) => boolean;
  onSetUserInterests: (interests: string) => void;
  onRunAiMatchmaker: () => Promise<void>;
  onResetDemoWorkspace: (silent?: boolean) => void;
  onStartConversation: (studentId: string) => void;
  onOpenAiCompanion: () => void;
}

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

export const ConnectHub: React.FC<ConnectHubProps> = ({
  currentUser,
  connectState,
  derivedTaskSubjects,
  isRecommending,
  recommendError,
  onToggleConnectStudent,
  onToggleJoinCommunity,
  onCreatePost,
  onToggleLikePost,
  onAddComment,
  onSetUserInterests,
  onRunAiMatchmaker,
  onResetDemoWorkspace,
  onStartConversation,
  onOpenAiCompanion,
}) => {
  const { t, formatNumber } = useLanguage();
  const [activeSection, setActiveSection] = useState<ConnectSection>('feed');

  // Feed filters & composer state
  const [feedCommunityFilter, setFeedCommunityFilter] = useState<'all' | ConnectCommunityId>('all');
  const [feedSort, setFeedSort] = useState<'latest' | 'liked'>('latest');
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [newPostCommunity, setNewPostCommunity] = useState<ConnectCommunityId>('ai');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [expandedCommentPostIds, setExpandedCommentPostIds] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Student Discovery state
  const [studentSearch, setStudentSearch] = useState('');
  const [studentCommunityFilter, setStudentCommunityFilter] = useState<'all' | ConnectCommunityId>(
    'all'
  );
  const [onlyConnectedFilter, setOnlyConnectedFilter] = useState(false);

  // Selected Profile Modal
  const [selectedStudent, setSelectedStudent] = useState<DemoStudentProfile | null>(null);

  useEffect(() => {
    if (selectedStudent) {
      document.body.classList.add('overflow-hidden');
    } else {
      document.body.classList.remove('overflow-hidden');
    }
    return () => {
      document.body.classList.remove('overflow-hidden');
    };
  }, [selectedStudent]);

  const communityNameById = useMemo(() => {
    const map: Record<ConnectCommunityId, string> = {
      ai: t('community.ai.name'),
      swe: t('community.swe.name'),
      entrepreneurship: t('community.entrepreneurship.name'),
      research: t('community.research.name'),
      design: t('community.design.name'),
    };
    return map;
  }, [t]);

  const toggleConnectStudent = (student: DemoStudentProfile) => {
    onToggleConnectStudent(student);
  };

  const toggleJoinCommunity = (communityId: ConnectCommunityId) => {
    onToggleJoinCommunity(communityId);
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onCreatePost(newPostCommunity, newPostTitle, newPostContent);
    if (!ok) return;
    setNewPostTitle('');
    setNewPostContent('');
    setIsComposerOpen(false);
    setFeedCommunityFilter('all');
  };

  const handleToggleLike = (postId: string) => {
    onToggleLikePost(postId);
  };

  const handleAddComment = (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    const ok = onAddComment(postId, text);
    if (!ok) return;
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setExpandedCommentPostIds((prev) => ({ ...prev, [postId]: true }));
  };

  const handleRunAiMatchmaker = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await onRunAiMatchmaker();
  };

  const handleResetDemoWorkspace = (silent = false) => {
    onResetDemoWorkspace(silent);
  };

  // Filtered Views
  const visiblePosts = useMemo(() => {
    const filtered = connectState.posts.filter(
      (p) => feedCommunityFilter === 'all' || p.communityId === feedCommunityFilter
    );
    if (feedSort === 'liked') {
      return filtered.slice().sort((a, b) => b.likes - a.likes);
    }
    return filtered;
  }, [connectState.posts, feedCommunityFilter, feedSort]);

  const visibleStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return DEMO_STUDENTS.filter((s) => {
      if (
        studentCommunityFilter !== 'all' &&
        !s.communityIds.includes(studentCommunityFilter)
      ) {
        return false;
      }
      if (onlyConnectedFilter && !connectState.connectedStudentIds.includes(s.id)) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        s.name,
        s.country,
        s.city,
        s.discipline,
        s.academicLevel,
        ...s.skills,
        ...s.interests,
        s.bio,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [studentSearch, studentCommunityFilter, onlyConnectedFilter, connectState.connectedStudentIds]);

  const openDemoStudentById = (studentId: string) => {
    const found = DEMO_STUDENTS.find((s) => s.id === studentId);
    if (found) setSelectedStudent(found);
  };

  return (
    <section className="space-y-6">
      {/* Compact Hero Stage with Luminous Orb Identity */}
      <div className="ms-glass rounded-3xl p-4 sm:p-6 md:p-8 flex flex-col lg:flex-row items-center gap-5 lg:gap-7">
        <div className="shrink-0">
          <LuminousOrb size="md" state={isRecommending ? 'thinking' : 'active'} />
        </div>

        <div className="flex-1 space-y-3 text-center lg:text-left min-w-0">
          <p className="text-xs font-medium text-[var(--ms-accent-bright)]">
            {t('connect.heroKicker')}
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[var(--ms-text)] text-balance">
            {t('brand.name')}
          </h1>
          <p className="text-sm text-[var(--ms-text-secondary)] max-w-2xl leading-relaxed">
            {t('connect.heroDesc')}
          </p>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setActiveSection('matchmaker');
                if (!connectState.recommendationResult) {
                  void handleRunAiMatchmaker();
                }
              }}
              className="ms-btn-interactive ms-btn-primary min-h-[42px] px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="ms-icon-interactive w-3.5 h-3.5" />
              <span>{t('connect.aiMatchBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSection('feed');
                setIsComposerOpen(true);
              }}
              className="ms-btn-interactive min-h-[42px] px-4 py-2 rounded-xl ms-subtle hover:bg-black/[0.04] dark:hover:bg-white/[0.07] text-[var(--ms-text)] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('connect.createPostBtn')}
            </button>

            <button
              type="button"
              onClick={() => handleResetDemoWorkspace(false)}
              className="ms-btn-interactive min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--ms-text-muted)] hover:text-[var(--ms-text)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title={t('connect.resetDemoTooltip')}
            >
              <RotateCcw className="ms-icon-interactive w-3.5 h-3.5" />
              <span>{t('connect.resetDemoBtn')}</span>
            </button>
          </div>
        </div>

        {/* Quiet Tabular Summary */}
        <div className="w-full lg:w-auto pt-3 lg:pt-0 border-t lg:border-t-0 grid grid-cols-3 lg:grid-cols-1 gap-4 lg:gap-2.5 lg:border-l border-[var(--ms-border)] lg:pl-7 text-center lg:text-right shrink-0">
          <div>
            <p className="text-[11px] text-[var(--ms-text-muted)]">{t('connect.stat.demoStudents')}</p>
            <p className="font-display text-lg font-bold font-mono-tabular text-[var(--ms-text)]">
              {formatNumber(DEMO_STUDENTS.length)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--ms-text-muted)]">{t('connect.stat.joined')}</p>
            <p className="font-display text-lg font-bold font-mono-tabular text-[var(--ms-accent-bright)]">
              {formatNumber(connectState.joinedCommunityIds.length)}/{formatNumber(CONNECT_COMMUNITIES.length)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--ms-text-muted)]">{t('connect.stat.connections')}</p>
            <p className="font-display text-lg font-bold font-mono-tabular text-[var(--ms-text)]">
              {formatNumber(connectState.connectedStudentIds.length)}
            </p>
          </div>
        </div>
      </div>

      {/* Section Switcher Tabs */}
      <div className="max-w-full flex items-center justify-between gap-4 border-b border-[var(--ms-border)] pb-3 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 ms-subtle p-1 rounded-xl w-fit shrink-0">
          {(
            [
              { id: 'feed', label: t('connect.tab.feed') },
              { id: 'discover', label: t('connect.tab.discover') },
              { id: 'communities', label: t('connect.tab.communities') },
              { id: 'matchmaker', label: t('connect.tab.matchmaker') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`ms-btn-interactive min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                activeSection === tab.id
                  ? 'bg-[#2563eb] text-white shadow-[0_2px_12px_rgba(37,99,235,0.3)]'
                  : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. COMMUNITY FEED */}
      {activeSection === 'feed' && (
        <div className="space-y-6">
          {/* Feed Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 max-w-full">
              <button
                type="button"
                onClick={() => setFeedCommunityFilter('all')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  feedCommunityFilter === 'all'
                    ? 'bg-[#2563eb]/20 text-[var(--ms-accent-bright)] border border-[#3b82f6]/35'
                    : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                {t('connect.feed.allCommunities')}
              </button>
              {CONNECT_COMMUNITIES.map((comm) => (
                <button
                  key={comm.id}
                  type="button"
                  onClick={() => setFeedCommunityFilter(comm.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    feedCommunityFilter === comm.id
                      ? 'bg-[#2563eb]/20 text-[var(--ms-accent-bright)] border border-[#3b82f6]/35'
                      : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  {communityNameById[comm.id]}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0 flex-wrap">
              <div className="ms-subtle p-1 rounded-lg flex items-center">
                <button
                  type="button"
                  onClick={() => setFeedSort('latest')}
                  className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    feedSort === 'latest'
                      ? 'bg-[#2563eb] text-white'
                      : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                  }`}
                >
                  {t('connect.feed.latest')}
                </button>
                <button
                  type="button"
                  onClick={() => setFeedSort('liked')}
                  className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    feedSort === 'liked'
                      ? 'bg-[#2563eb] text-white'
                      : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                  }`}
                >
                  {t('connect.feed.mostLiked')}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsComposerOpen((prev) => !prev)}
                className="ms-btn-interactive ms-btn-primary min-h-[42px] px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {isComposerOpen ? t('connect.feed.closeComposer') : t('connect.feed.newPost')}
              </button>
            </div>
          </div>

          {/* Post Composer */}
          <AnimatePresence>
            {isComposerOpen && (
              <motion.form
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                onSubmit={handleCreatePost}
                className="ms-glass rounded-2xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[var(--ms-text)]">
                      {t('connect.feed.composerTitle')}
                    </h3>
                    <p className="text-xs text-[var(--ms-text-muted)]">
                      {t('connect.feed.postingAs', {
                        name: currentUser?.fullName || t('brand.memberFallback'),
                      })}
                    </p>
                  </div>

                  <select
                    value={newPostCommunity}
                    onChange={(e) => setNewPostCommunity(e.target.value as ConnectCommunityId)}
                    className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 ms-subtle rounded-xl text-base sm:text-xs font-medium text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6]"
                    aria-label={t('connect.feed.selectCommunityAria')}
                  >
                    {CONNECT_COMMUNITIES.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#0b101e] text-white">
                        {communityNameById[c.id]}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  value={newPostTitle}
                  onChange={(e) => setNewPostTitle(e.target.value)}
                  placeholder={t('connect.feed.headlinePlaceholder')}
                  className="w-full min-h-[44px] px-3.5 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6]"
                  required
                />

                <textarea
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  placeholder={t('connect.feed.contentPlaceholder')}
                  rows={3}
                  className="w-full px-3.5 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6] resize-none"
                  required
                />

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsComposerOpen(false)}
                    className="min-h-[42px] px-4 py-2 rounded-xl ms-subtle text-xs font-medium text-[var(--ms-text-secondary)] cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t('connect.feed.publish')}</span>
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Posts Feed */}
          <div className="space-y-4">
            {visiblePosts.length > 0 ? (
              visiblePosts.map((post) => {
                const isCommentsOpen = Boolean(expandedCommentPostIds[post.id]);
                return (
                  <article
                    key={post.id}
                    className="ms-glass ms-card-interactive rounded-2xl p-4 sm:p-6 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center text-xs font-semibold text-white shrink-0">
                          {getInitials(post.authorName)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {post.isDemoAuthor ? (
                              <button
                                type="button"
                                onClick={() => openDemoStudentById(post.authorId)}
                                className="font-display text-sm font-semibold text-[var(--ms-text)] hover:text-[var(--ms-accent-bright)] transition-colors cursor-pointer text-left"
                              >
                                {post.authorName}
                              </button>
                            ) : (
                              <span className="font-display text-sm font-semibold text-[var(--ms-text)]">
                                {post.authorName}
                              </span>
                            )}
                          </div>
                          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--ms-text-muted)] break-words">
                            <span>{post.isDemoAuthor ? t('connect.feed.demoProfile') : t('connect.feed.signedInMember')}</span>
                            <span>·</span>
                            <span>{post.authorCountry}</span>
                            <span>·</span>
                            <span>{communityNameById[post.communityId]}</span>
                            <span>·</span>
                            <span className="font-mono-tabular">{post.createdAt}</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="font-display text-base font-semibold text-[var(--ms-text)]">
                        {post.title}
                      </h3>
                      <p className="text-sm text-[var(--ms-text-secondary)] leading-relaxed break-words">
                        {post.content}
                      </p>
                    </div>

                    {/* Action Bar */}
                    <div className="pt-3 border-t border-[var(--ms-border)] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => handleToggleLike(post.id)}
                          className={`ms-btn-interactive inline-flex items-center gap-1.5 min-h-[40px] py-1 text-xs font-medium cursor-pointer ${
                            post.likedByCurrentUser
                              ? 'text-rose-500 dark:text-rose-400'
                              : 'text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                          }`}
                        >
                          <Heart
                            className={`ms-icon-interactive w-4 h-4 ${post.likedByCurrentUser ? 'fill-current' : ''}`}
                          />
                          <span className="font-mono-tabular">{formatNumber(post.likes)}</span>
                          <span>{post.likes === 1 ? t('connect.feed.likeOne') : t('connect.feed.likeOther')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCommentPostIds((prev) => ({
                              ...prev,
                              [post.id]: !prev[post.id],
                            }))
                          }
                          className="ms-btn-interactive inline-flex items-center gap-1.5 min-h-[40px] py-1 text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] cursor-pointer"
                        >
                          <MessageSquare className="ms-icon-interactive w-4 h-4" />
                          <span className="font-mono-tabular">{formatNumber(post.comments.length)}</span>
                          <span>
                            {post.comments.length === 1
                              ? t('connect.feed.commentOne')
                              : t('connect.feed.commentOther')}
                          </span>
                        </button>
                      </div>

                      {post.isDemoAuthor && (
                        <button
                          type="button"
                          onClick={() => openDemoStudentById(post.authorId)}
                          className="ms-btn-interactive min-h-[40px] inline-flex items-center text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {t('connect.feed.viewProfile')}
                        </button>
                      )}
                    </div>

                    {/* Expandable Comments */}
                    {isCommentsOpen && (
                      <div className="ms-panel-enter pt-3 border-t border-[var(--ms-border)] space-y-3">
                        {post.comments.length > 0 ? (
                          <div className="space-y-3">
                            {post.comments.map((comment) => (
                              <div key={comment.id} className="ms-subtle rounded-xl p-3.5 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[var(--ms-text)]">
                                    {comment.authorName}
                                  </span>
                                  <span className="text-[11px] font-mono-tabular text-[var(--ms-text-muted)] shrink-0">
                                    {comment.createdAt}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[var(--ms-text-muted)]">
                                  {comment.authorMeta}
                                </p>
                                <p className="text-xs text-[var(--ms-text-secondary)] leading-relaxed pt-0.5 break-words">
                                  {comment.text}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[var(--ms-text-muted)]">
                            {t('connect.feed.noComments')}
                          </p>
                        )}

                        <form
                          onSubmit={(e) => handleAddComment(post.id, e)}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={commentDrafts[post.id] || ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            placeholder={t('connect.feed.commentPlaceholder')}
                            className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2 ms-subtle rounded-xl text-base sm:text-xs text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6]"
                          />
                          <button
                            type="submit"
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {t('common.reply')}
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })
            ) : (
              <div className="ms-glass rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm font-medium text-[var(--ms-text)]">
                  {t('connect.feed.emptyCommunity', {
                    community: communityNameById[feedCommunityFilter as ConnectCommunityId],
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (feedCommunityFilter !== 'all') setNewPostCommunity(feedCommunityFilter);
                    setIsComposerOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#2563eb] text-white text-xs font-semibold cursor-pointer"
                >
                  {t('connect.feed.writeFirst')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. STUDENT DISCOVERY */}
      {activeSection === 'discover' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
            <div className="flex items-center gap-2.5 ms-subtle rounded-xl px-3.5 py-2 min-h-[44px] flex-1 max-w-full lg:max-w-md focus-within:border-[var(--ms-border-strong)]">
              <Search className="w-4 h-4 text-[var(--ms-text-muted)] shrink-0" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder={t('connect.discover.searchPlaceholder')}
                className="flex-1 min-w-0 bg-transparent border-none outline-none text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={studentCommunityFilter}
                onChange={(e) =>
                  setStudentCommunityFilter(e.target.value as 'all' | ConnectCommunityId)
                }
                className="flex-1 sm:flex-initial min-h-[42px] px-3.5 py-2 ms-subtle rounded-xl text-base sm:text-xs font-medium text-[var(--ms-text)] focus:outline-none focus:border-[#3b82f6]"
                aria-label={t('connect.discover.filterAria')}
              >
                <option value="all" className="bg-[#0b101e] text-white">
                  {t('connect.discover.allDisciplines')}
                </option>
                {CONNECT_COMMUNITIES.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0b101e] text-white">
                    {communityNameById[c.id]}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setOnlyConnectedFilter((prev) => !prev)}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  onlyConnectedFilter
                    ? 'bg-[#2563eb] text-white'
                    : 'ms-subtle text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)]'
                }`}
              >
                {t('connect.discover.connectedOnly', {
                  count: formatNumber(connectState.connectedStudentIds.length),
                })}
              </button>
            </div>
          </div>

          <p className="text-xs text-[var(--ms-text-muted)]">
            {t('connect.discover.showing', {
              shown: formatNumber(visibleStudents.length),
              total: formatNumber(DEMO_STUDENTS.length),
            })}
          </p>

          {visibleStudents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {visibleStudents.map((student) => {
                const isConnected = connectState.connectedStudentIds.includes(student.id);
                return (
                  <article
                    key={student.id}
                    className="ms-glass ms-card-interactive rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-full border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center text-sm font-semibold text-white shrink-0">
                            {getInitials(student.name)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-semibold text-[var(--ms-text)] truncate">
                              {student.name}
                            </h3>
                            <p className="text-xs text-[var(--ms-text-muted)] truncate">
                              {student.city}, {student.country} · {t('connect.feed.demoProfile')}
                            </p>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs font-medium text-[var(--ms-accent-bright)]">
                        {student.discipline} · {student.academicLevel}
                      </p>

                      <p className="text-sm text-[var(--ms-text-secondary)] leading-relaxed line-clamp-3">
                        {student.bio}
                      </p>

                      <div className="space-y-1 text-xs pt-1">
                        <p className="text-[var(--ms-text-muted)]">
                          <span className="text-[var(--ms-text-secondary)] font-medium">
                            {t('connect.discover.skills')}
                          </span>{' '}
                          {student.skills.join(' · ')}
                        </p>
                        <p className="text-[var(--ms-text-muted)]">
                          <span className="text-[var(--ms-text-secondary)] font-medium">
                            {t('connect.discover.interests')}
                          </span>{' '}
                          {student.interests.join(' · ')}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3.5 border-t border-[var(--ms-border)] flex flex-wrap items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedStudent(student)}
                        className="ms-btn-interactive min-h-[40px] inline-flex items-center text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        {t('connect.discover.viewFullProfile')}
                      </button>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isConnected && (
                          <button
                            type="button"
                            onClick={() => onStartConversation(student.id)}
                            className="ms-btn-interactive min-h-[40px] px-3 py-1.5 rounded-xl ms-subtle text-xs font-semibold text-[var(--ms-accent-bright)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <MessageSquare className="ms-icon-interactive w-3.5 h-3.5" />
                            <span>{t('connect.discover.message')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleConnectStudent(student)}
                          className={`ms-btn-interactive min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                            isConnected
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'ms-btn-primary bg-[#2563eb] hover:bg-[#3b82f6] text-white'
                          }`}
                        >
                          {isConnected ? (
                            <>
                              <Check className="ms-icon-interactive w-3.5 h-3.5" />
                              <span>{t('connect.discover.connected')}</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="ms-icon-interactive w-3.5 h-3.5" />
                              <span>{t('connect.discover.connectDemo')}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="ms-glass rounded-2xl p-8 sm:p-10 text-center space-y-3">
              <Users className="w-8 h-8 text-[var(--ms-text-muted)] mx-auto opacity-60" />
              <p className="text-sm font-medium text-[var(--ms-text)]">
                {t('connect.discover.empty')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setStudentSearch('');
                  setStudentCommunityFilter('all');
                  setOnlyConnectedFilter(false);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl ms-subtle text-xs font-medium text-[var(--ms-accent-bright)] cursor-pointer"
              >
                {t('connect.discover.clearFilters')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. COMMUNITIES */}
      {activeSection === 'communities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {CONNECT_COMMUNITIES.map((comm) => {
            const isJoined = connectState.joinedCommunityIds.includes(comm.id);
            const postCount = connectState.posts.filter((p) => p.communityId === comm.id).length;
            const demoPeerCount = DEMO_STUDENTS.filter((s) =>
              s.communityIds.includes(comm.id)
            ).length;
            const totalMemberDisplay = comm.baseMemberCount + (isJoined ? 1 : 0);

            return (
              <article
                key={comm.id}
                className="ms-glass ms-card-interactive rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ms-text-muted)] font-mono-tabular">
                    <span>
                      {t('connect.communities.stats', {
                        members: formatNumber(totalMemberDisplay),
                        posts: formatNumber(postCount),
                        postLabel:
                          postCount === 1
                            ? t('connect.communities.postOne')
                            : t('connect.communities.postOther'),
                        peers: formatNumber(demoPeerCount),
                      })}
                    </span>
                    {isJoined && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-sans font-medium">
                        {t('connect.communities.joined')}
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-lg font-semibold text-[var(--ms-text)]">
                    {t(`community.${comm.id}.name` as TranslationKey)}
                  </h3>
                  <p className="text-xs font-medium text-[var(--ms-accent-bright)]">
                    {t(`community.${comm.id}.tagline` as TranslationKey)}
                  </p>
                  <p className="text-sm text-[var(--ms-text-secondary)] leading-relaxed">
                    {t(`community.${comm.id}.desc` as TranslationKey)}
                  </p>
                  <p className="text-xs text-[var(--ms-text-muted)] pt-1">
                    {t('connect.communities.focusAreas', {
                      topics: comm.focusTopics.join(' · '),
                    })}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-[var(--ms-border)] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedCommunityFilter(comm.id);
                      setActiveSection('feed');
                    }}
                    className="ms-btn-interactive min-h-[40px] inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <span>{t('connect.communities.browsePosts')}</span>
                    <ArrowRight className="ms-icon-nudge w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleJoinCommunity(comm.id)}
                    className={`ms-btn-interactive min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      isJoined
                        ? 'ms-subtle text-[var(--ms-text)] hover:bg-rose-500/10 hover:text-rose-500 dark:hover:text-rose-400'
                        : 'ms-btn-primary bg-[#2563eb] hover:bg-[#3b82f6] text-white'
                    }`}
                  >
                    {isJoined ? t('connect.communities.joined') : t('connect.communities.join')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 4. GEMINI AI COLLABORATOR MATCHMAKER */}
      {activeSection === 'matchmaker' && (
        <div className="space-y-6">
          <form onSubmit={handleRunAiMatchmaker} className="ms-glass rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--ms-text)]">
                  {t('connect.match.title')}
                </h2>
                <p className="text-xs text-[var(--ms-text-muted)] mt-0.5">
                  {t('connect.match.subtitle')}
                </p>
              </div>
              {derivedTaskSubjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSetUserInterests(derivedTaskSubjects.join(', '))}
                  className="self-start sm:self-auto min-h-[40px] px-3 py-1.5 rounded-lg ms-subtle text-xs font-medium text-[var(--ms-accent-bright)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t('connect.match.useTaskSubjects')}
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="connect-user-interests"
                className="text-xs font-medium text-[var(--ms-text-secondary)] block"
              >
                {t('connect.match.interestsLabel')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="connect-user-interests"
                  type="text"
                  value={connectState.userInterests}
                  onChange={(e) => onSetUserInterests(e.target.value)}
                  placeholder={t('connect.match.interestsPlaceholder')}
                  className="flex-1 min-h-[44px] px-4 py-2.5 ms-subtle rounded-xl text-base sm:text-sm text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:outline-none focus:border-[#3b82f6]"
                />
                <button
                  type="submit"
                  disabled={isRecommending}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isRecommending ? t('connect.match.analyzing') : t('connect.match.find')}</span>
                </button>
              </div>
            </div>

            {derivedTaskSubjects.length > 0 && (
              <p className="text-xs text-[var(--ms-text-muted)]">
                {t('connect.match.activeContext', { subjects: derivedTaskSubjects.join(' · ') })}
              </p>
            )}
          </form>

          {recommendError && (
            <div className="ms-glass rounded-2xl p-4 sm:p-5 border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <p className="text-xs md:text-sm text-rose-600 dark:text-rose-400">{recommendError}</p>
              <button
                type="button"
                onClick={() => void handleRunAiMatchmaker()}
                className="self-start sm:self-auto min-h-[40px] px-3.5 py-1.5 rounded-lg ms-subtle text-xs font-medium text-[var(--ms-text)] cursor-pointer whitespace-nowrap"
              >
                {t('common.retry')}
              </button>
            </div>
          )}

          {isRecommending ? (
            <div className="ms-glass rounded-2xl p-8 sm:p-10 flex flex-col items-center justify-center text-center space-y-4">
              <LuminousOrb size="md" state="thinking" />
              <div className="space-y-1">
                <p className="font-display text-base font-semibold text-[var(--ms-text)]">
                  {t('connect.match.loadingTitle')}
                </p>
                <p className="text-xs text-[var(--ms-text-muted)]">
                  {t('connect.match.loadingSub')}
                </p>
              </div>
            </div>
          ) : connectState.recommendationResult ? (
            <div className="space-y-4">
              <div className="ms-subtle rounded-2xl p-4 sm:p-5 space-y-1">
                <p className="text-xs font-medium text-[var(--ms-accent-bright)]">
                  {t('connect.match.synthesis')}
                </p>
                <p className="text-sm text-[var(--ms-text)] leading-relaxed">
                  {connectState.recommendationResult.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {connectState.recommendationResult.recommendations.map((rec) => {
                  const student = DEMO_STUDENTS.find((s) => s.id === rec.studentId);
                  if (!student) return null;
                  const isConnected = connectState.connectedStudentIds.includes(student.id);

                  return (
                    <article
                      key={student.id}
                      className="ms-glass ms-card-interactive rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center text-xs font-semibold text-white shrink-0">
                            {getInitials(student.name)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-semibold text-[var(--ms-text)] truncate">
                              {student.name}
                            </h3>
                            <p className="text-xs text-[var(--ms-text-muted)] truncate">
                              {student.city}, {student.country} · {student.discipline} ·{' '}
                              {t('connect.feed.demoProfile')}
                            </p>
                          </div>
                        </div>

                        <p className="text-sm text-[var(--ms-text-secondary)] leading-relaxed">
                          {rec.explanation}
                        </p>

                        {rec.sharedTopics.length > 0 && (
                          <p className="text-xs text-[var(--ms-text-muted)]">
                            <span className="text-[var(--ms-accent-bright)] font-medium">
                              {t('connect.match.sharedFocus')}
                            </span>{' '}
                            {rec.sharedTopics.join(' · ')}
                          </p>
                        )}

                        {rec.suggestedStarter && (
                          <p className="text-xs text-[var(--ms-text-muted)]">
                            <span className="text-[var(--ms-text-secondary)] font-medium">
                              {t('connect.match.starter')}
                            </span>{' '}
                            {rec.suggestedStarter}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[var(--ms-border)] flex flex-wrap items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(student)}
                          className="ms-btn-interactive min-h-[40px] inline-flex items-center text-xs font-medium text-[var(--ms-accent-bright)] hover:underline cursor-pointer"
                        >
                          {t('connect.feed.viewProfile')}
                        </button>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isConnected && (
                            <button
                              type="button"
                              onClick={() => onStartConversation(student.id)}
                              className="ms-btn-interactive min-h-[40px] px-3 py-1.5 rounded-xl ms-subtle text-xs font-semibold text-[var(--ms-accent-bright)] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <MessageSquare className="ms-icon-interactive w-3.5 h-3.5" />
                              <span>{t('connect.discover.message')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleConnectStudent(student)}
                            className={`ms-btn-interactive min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              isConnected
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                                : 'ms-btn-primary bg-[#2563eb] hover:bg-[#3b82f6] text-white'
                            }`}
                          >
                            {isConnected ? (
                              <>
                                <Check className="ms-icon-interactive w-3.5 h-3.5" />
                                <span>{t('connect.discover.connected')}</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="ms-icon-interactive w-3.5 h-3.5" />
                                <span>{t('connect.discover.connectDemo')}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="ms-glass rounded-2xl p-10 text-center space-y-3">
              <Globe className="w-8 h-8 text-[var(--ms-accent-bright)] mx-auto opacity-80" />
              <p className="font-display text-base font-semibold text-[var(--ms-text)]">
                {t('connect.match.readyTitle')}
              </p>
              <p className="text-xs text-[var(--ms-text-muted)] max-w-md mx-auto">
                {t('connect.match.readySub')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* STUDENT PROFILE MODAL */}
      <AnimatePresence>
        {selectedStudent && (
          <div className="fixed inset-0 bg-black/65 backdrop-blur-sm z-[105] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="absolute inset-0" onClick={() => setSelectedStudent(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              transition={{ duration: 0.18 }}
              className="relative w-full max-w-lg ms-glass rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88vh]"
            >
              <header className="h-14 shrink-0 flex items-center justify-between px-4 sm:px-6 border-b border-[var(--ms-border)]">
                <span className="text-xs font-medium text-[var(--ms-text-muted)]">
                  {t('connect.modal.header')}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[var(--ms-text-muted)] cursor-pointer"
                  aria-label={t('connect.modal.closeAria')}
                >
                  <X className="w-4 h-4" />
                </button>
              </header>

              <div className="flex-1 p-4 sm:p-6 space-y-5 overflow-y-auto no-scrollbar">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full border border-[var(--ms-border-strong)] bg-[#0b1638] flex items-center justify-center text-base font-bold text-white shrink-0">
                    {getInitials(selectedStudent.name)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-bold text-[var(--ms-text)]">
                      {selectedStudent.name}
                    </h2>
                    <p className="text-xs text-[var(--ms-text-muted)]">
                      {selectedStudent.city}, {selectedStudent.country} ·{' '}
                      {selectedStudent.academicLevel} · {t('connect.feed.demoProfile')}
                    </p>
                    <p className="text-xs font-medium text-[var(--ms-accent-bright)] mt-0.5">
                      {selectedStudent.discipline}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-[var(--ms-text-secondary)]">
                    {t('connect.modal.bio')}
                  </h3>
                  <p className="text-sm text-[var(--ms-text)] leading-relaxed">
                    {selectedStudent.bio}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--ms-border)]">
                  <p className="text-xs text-[var(--ms-text-muted)]">
                    <span className="text-[var(--ms-text-secondary)] font-semibold">
                      {t('connect.modal.communities')}
                    </span>{' '}
                    {selectedStudent.communityIds.map((id) => communityNameById[id]).join(' · ')}
                  </p>
                  <p className="text-xs text-[var(--ms-text-muted)]">
                    <span className="text-[var(--ms-text-secondary)] font-semibold">
                      {t('connect.discover.skills')}
                    </span>{' '}
                    {selectedStudent.skills.join(' · ')}
                  </p>
                  <p className="text-xs text-[var(--ms-text-muted)]">
                    <span className="text-[var(--ms-text-secondary)] font-semibold">
                      {t('connect.discover.interests')}
                    </span>{' '}
                    {selectedStudent.interests.join(' · ')}
                  </p>
                </div>

                {connectState.posts.some((p) => p.authorId === selectedStudent.id) && (
                  <div className="space-y-2.5 pt-3 border-t border-[var(--ms-border)]">
                    <h3 className="text-xs font-semibold text-[var(--ms-text-secondary)]">
                      {t('connect.modal.recentPosts')}
                    </h3>
                    {connectState.posts
                      .filter((p) => p.authorId === selectedStudent.id)
                      .map((p) => (
                        <div key={p.id} className="ms-subtle rounded-xl p-3.5 space-y-1">
                          <p className="text-xs font-semibold text-[var(--ms-text)]">{p.title}</p>
                          <p className="text-xs text-[var(--ms-text-muted)]">
                            {communityNameById[p.communityId]} · {p.createdAt}
                          </p>
                        </div>
                      ))}
                  </div>
                )}

                {/* Connection-Gated Messaging Status */}
                <div className="space-y-3 pt-3 border-t border-[var(--ms-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[var(--ms-text-secondary)]">
                      {t('connect.modal.messagesTitle')}
                    </h3>
                    <span className="text-[11px] text-[var(--ms-text-muted)]">
                      {t('connect.modal.connectedPeersOnly')}
                    </span>
                  </div>

                  {connectState.connectedStudentIds.includes(selectedStudent.id) ? (
                    <div className="ms-subtle rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#3b82f6]/25">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--ms-text)]">
                          {t('connect.modal.connectedWith', { name: selectedStudent.name })}
                        </p>
                        <p className="text-[11px] text-[var(--ms-text-muted)]">
                          {(connectState.demoMessagesByStudentId[selectedStudent.id] || []).length > 0
                            ? t('connect.modal.savedThreadCount', {
                                count: formatNumber(
                                  (connectState.demoMessagesByStudentId[selectedStudent.id] || [])
                                    .length
                                ),
                              })
                            : t('connect.modal.readyThread')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = selectedStudent.id;
                          setSelectedStudent(null);
                          onStartConversation(targetId);
                        }}
                        className="self-start sm:self-auto min-h-[40px] px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{t('connect.discover.message')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="ms-subtle rounded-xl p-3.5 space-y-1">
                      <p className="text-xs font-medium text-[var(--ms-text-secondary)]">
                        {t('connect.modal.unavailable')}
                      </p>
                      <p className="text-[11px] text-[var(--ms-text-muted)] leading-relaxed">
                        {t('connect.modal.unavailableSub', { name: selectedStudent.name })}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <footer className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:pb-4 border-t border-[var(--ms-border)] flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudent(null);
                    onOpenAiCompanion();
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl ms-subtle text-xs font-medium text-[var(--ms-text-secondary)] hover:text-[var(--ms-text)] cursor-pointer"
                >
                  {t('connect.modal.openAi')}
                </button>

                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  {connectState.connectedStudentIds.includes(selectedStudent.id) && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = selectedStudent.id;
                        setSelectedStudent(null);
                        onStartConversation(targetId);
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t('connect.discover.message')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleConnectStudent(selectedStudent)}
                    className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      connectState.connectedStudentIds.includes(selectedStudent.id)
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                        : 'bg-[#2563eb] hover:bg-[#3b82f6] text-white'
                    }`}
                  >
                    {connectState.connectedStudentIds.includes(selectedStudent.id) ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{t('connect.modal.connectedDemo')}</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{t('connect.discover.connectDemo')}</span>
                      </>
                    )}
                  </button>
                </div>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};
