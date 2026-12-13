import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ConnectCommunityId,
  DemoStudentProfile,
  CommunityPost,
  ConnectRecommendationResult,
  DemoDirectMessage,
  PersistedConnectState,
  Task,
} from '../types';
import {
  DEMO_STUDENTS,
  INITIAL_CONNECT_POSTS,
  INITIAL_CONNECTED_STUDENT_IDS,
  INITIAL_DEMO_MESSAGES_BY_STUDENT_ID,
  INITIAL_UNREAD_COUNT_BY_STUDENT_ID,
} from '../data/connectData';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n';
import { parseApiJsonResponse } from '../utils/apiResponse';
import {
  computeSimulatedTypingDelayMs,
  generateDemoStudentReply,
} from '../utils/demoStudentChat';

export interface ConnectUserSummary {
  fullName: string;
  email: string;
  studentLevel: string;
  avatarUrl?: string;
}

const COMMUNITY_NAME_BY_ID: Record<ConnectCommunityId, string> = {
  ai: 'Artificial Intelligence',
  swe: 'Software Engineering',
  entrepreneurship: 'Entrepreneurship',
  research: 'Research',
  design: 'Design',
};

const cloneSeededMessages = (): Record<string, DemoDirectMessage[]> => {
  const copy: Record<string, DemoDirectMessage[]> = {};
  for (const [studentId, list] of Object.entries(INITIAL_DEMO_MESSAGES_BY_STUDENT_ID)) {
    copy[studentId] = list.map((msg) => ({ ...msg }));
  }
  return copy;
};

const sanitizeMessagesRecord = (
  raw: unknown
): Record<string, DemoDirectMessage[]> => {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, DemoDirectMessage[]> = {};
  for (const [studentId, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    const validMsgs: DemoDirectMessage[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Partial<DemoDirectMessage>;
      if (typeof m.id !== 'string' || typeof m.text !== 'string') continue;
      validMsgs.push({
        id: m.id,
        sender: m.sender === 'student' ? 'student' : 'user',
        senderName: typeof m.senderName === 'string' ? m.senderName : 'MindStream Member',
        text: m.text,
        timestamp: typeof m.timestamp === 'string' ? m.timestamp : 'Just now',
        createdAtMs: typeof m.createdAtMs === 'number' ? m.createdAtMs : undefined,
        isSeededDemo: Boolean(m.isSeededDemo),
      });
    }
    if (validMsgs.length > 0) {
      result[studentId] = validMsgs;
    }
  }
  return result;
};

const buildFreshConnectState = (defaultInterests: string): PersistedConnectState => ({
  posts: INITIAL_CONNECT_POSTS,
  joinedCommunityIds: ['ai'],
  connectedStudentIds: [...INITIAL_CONNECTED_STUDENT_IDS],
  demoMessagesByStudentId: cloneSeededMessages(),
  unreadCountByStudentId: { ...INITIAL_UNREAD_COUNT_BY_STUDENT_ID },
  seededInitialized: true,
  userInterests: defaultInterests,
  recommendationResult: null,
});

export function useConnectWorkspace({
  currentUser,
  tasks,
  resetVersion = 0,
  onNotify,
}: {
  currentUser: ConnectUserSummary | null;
  tasks: Task[];
  resetVersion?: number;
  onNotify: (message: string, type: 'success' | 'info') => void;
}) {
  const { t, formatTime, translateStudentLevel } = useLanguage();
  const storageKey = useMemo(() => {
    const rawId = (currentUser?.email || 'workspace').toLowerCase().replace(/[^a-z0-9]/g, '_');
    return `mindstream_connect_v1_${rawId}`;
  }, [currentUser?.email]);

  const derivedTaskSubjects = useMemo(() => {
    return Array.from(new Set(tasks.map((t) => t.subject.trim()).filter(Boolean)));
  }, [tasks]);

  const defaultInterests = useMemo(
    () =>
      derivedTaskSubjects.length > 0
        ? derivedTaskSubjects.join(', ')
        : 'Applied machine learning, software architecture, and interdisciplinary research',
    [derivedTaskSubjects]
  );

  const loadPersistedState = useCallback((): PersistedConnectState => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<PersistedConnectState>;
        const existingMessages = sanitizeMessagesRecord(parsed.demoMessagesByStudentId);
        const existingConnected = Array.isArray(parsed.connectedStudentIds)
          ? parsed.connectedStudentIds.filter((id): id is string => typeof id === 'string')
          : [];

        // If state was already initialized with seeded demo conversations, never re-seed deleted ones.
        if (parsed.seededInitialized === true) {
          const rawUnread =
            parsed.unreadCountByStudentId && typeof parsed.unreadCountByStudentId === 'object'
              ? parsed.unreadCountByStudentId
              : {};
          const cleanUnread: Record<string, number> = {};
          for (const [id, count] of Object.entries(rawUnread)) {
            if (typeof count === 'number' && count > 0 && (existingMessages[id]?.length || 0) > 0) {
              cleanUnread[id] = count;
            }
          }

          return {
            posts:
              Array.isArray(parsed.posts) && parsed.posts.length > 0
                ? parsed.posts
                : INITIAL_CONNECT_POSTS,
            joinedCommunityIds: Array.isArray(parsed.joinedCommunityIds)
              ? parsed.joinedCommunityIds
              : ['ai'],
            connectedStudentIds: existingConnected,
            demoMessagesByStudentId: existingMessages,
            unreadCountByStudentId: cleanUnread,
            seededInitialized: true,
            userInterests:
              typeof parsed.userInterests === 'string' && parsed.userInterests.trim()
                ? parsed.userInterests
                : defaultInterests,
            recommendationResult: parsed.recommendationResult || null,
          };
        }

        // Legacy upgrade path: migrate pre-Messages state once without overwriting user threads.
        const mergedConnected = Array.from(
          new Set([...existingConnected, ...INITIAL_CONNECTED_STUDENT_IDS])
        );
        const mergedMessages: Record<string, DemoDirectMessage[]> = { ...existingMessages };
        const mergedUnread: Record<string, number> = {};
        for (const [studentId, seededList] of Object.entries(INITIAL_DEMO_MESSAGES_BY_STUDENT_ID)) {
          if (!mergedMessages[studentId] || mergedMessages[studentId].length === 0) {
            mergedMessages[studentId] = seededList.map((m) => ({ ...m }));
            if (INITIAL_UNREAD_COUNT_BY_STUDENT_ID[studentId]) {
              mergedUnread[studentId] = INITIAL_UNREAD_COUNT_BY_STUDENT_ID[studentId];
            }
          }
        }

        return {
          posts:
            Array.isArray(parsed.posts) && parsed.posts.length > 0
              ? parsed.posts
              : INITIAL_CONNECT_POSTS,
          joinedCommunityIds: Array.isArray(parsed.joinedCommunityIds)
            ? parsed.joinedCommunityIds
            : ['ai'],
          connectedStudentIds: mergedConnected,
          demoMessagesByStudentId: mergedMessages,
          unreadCountByStudentId: mergedUnread,
          seededInitialized: true,
          userInterests:
            typeof parsed.userInterests === 'string' && parsed.userInterests.trim()
              ? parsed.userInterests
              : defaultInterests,
          recommendationResult: parsed.recommendationResult || null,
        };
      }
    } catch (err) {
      console.warn('Failed to parse persisted Connect workspace state:', err);
    }

    return buildFreshConnectState(defaultInterests);
  }, [storageKey, defaultInterests]);

  const [connectState, setConnectState] = useState<PersistedConnectState>(loadPersistedState);
  const [selectedMessageStudentId, setSelectedMessageStudentId] = useState<string | null>(null);
  const [typingStudentIds, setTypingStudentIds] = useState<Record<string, boolean>>({});
  const [isRecommending, setIsRecommending] = useState(false);
  const [recommendError, setRecommendError] = useState<string | null>(null);

  const typingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const selectedMessageStudentIdRef = useRef<string | null>(selectedMessageStudentId);
  const formatTimeRef = useRef(formatTime);
  const messagesByStudentRef = useRef(connectState.demoMessagesByStudentId);

  useEffect(() => {
    selectedMessageStudentIdRef.current = selectedMessageStudentId;
  }, [selectedMessageStudentId]);

  useEffect(() => {
    formatTimeRef.current = formatTime;
  }, [formatTime]);

  useEffect(() => {
    messagesByStudentRef.current = connectState.demoMessagesByStudentId;
  }, [connectState.demoMessagesByStudentId]);

  const clearStudentTypingTimer = useCallback((studentId: string) => {
    const existingTimer = typingTimersRef.current[studentId];
    if (existingTimer !== undefined) {
      clearTimeout(existingTimer);
      delete typingTimersRef.current[studentId];
    }
    setTypingStudentIds((prev) => {
      if (!prev[studentId]) return prev;
      const next = { ...prev };
      delete next[studentId];
      return next;
    });
  }, []);

  const clearAllTypingTimers = useCallback(() => {
    for (const timer of Object.values(typingTimersRef.current)) {
      clearTimeout(timer);
    }
    typingTimersRef.current = {};
    setTypingStudentIds({});
  }, []);

  useEffect(() => {
    return () => {
      for (const timer of Object.values(typingTimersRef.current)) {
        clearTimeout(timer);
      }
      typingTimersRef.current = {};
    };
  }, []);

  const prevStorageKeyRef = useRef(storageKey);
  useEffect(() => {
    if (prevStorageKeyRef.current !== storageKey) {
      prevStorageKeyRef.current = storageKey;
      clearAllTypingTimers();
      setConnectState(loadPersistedState());
      setSelectedMessageStudentId(null);
    }
  }, [storageKey, loadPersistedState, clearAllTypingTimers]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(connectState));
    } catch (err) {
      console.warn('Failed to persist Connect workspace state:', err);
    }
  }, [storageKey, connectState]);

  const unreadMessagesCount = useMemo(() => {
    return Object.entries(connectState.unreadCountByStudentId).reduce((sum, [studentId, count]) => {
      if ((connectState.demoMessagesByStudentId[studentId]?.length || 0) === 0) return sum;
      return sum + (count > 0 ? count : 0);
    }, 0);
  }, [connectState.unreadCountByStudentId, connectState.demoMessagesByStudentId]);

  const toggleConnectStudent = useCallback(
    (student: DemoStudentProfile) => {
      const alreadyConnected = connectState.connectedStudentIds.includes(student.id);
      if (alreadyConnected) {
        clearStudentTypingTimer(student.id);
      }
      setConnectState((prev) => {
        const nextConnected = alreadyConnected
          ? prev.connectedStudentIds.filter((id) => id !== student.id)
          : [...prev.connectedStudentIds, student.id];
        const nextUnread = { ...prev.unreadCountByStudentId };
        if (alreadyConnected) {
          delete nextUnread[student.id];
        }
        return {
          ...prev,
          connectedStudentIds: nextConnected,
          unreadCountByStudentId: nextUnread,
        };
      });
      onNotify(
        alreadyConnected
          ? t('connect.notify.removedConn', { name: student.name })
          : t('connect.notify.addedConn', { name: student.name }),
        alreadyConnected ? 'info' : 'success'
      );
    },
    [connectState.connectedStudentIds, clearStudentTypingTimer, onNotify, t]
  );

  const toggleJoinCommunity = useCallback(
    (communityId: ConnectCommunityId) => {
      const isJoined = connectState.joinedCommunityIds.includes(communityId);
      const name = t(`community.${communityId}.name` as TranslationKey);
      setConnectState((prev) => ({
        ...prev,
        joinedCommunityIds: isJoined
          ? prev.joinedCommunityIds.filter((id) => id !== communityId)
          : [...prev.joinedCommunityIds, communityId],
      }));
      onNotify(
        isJoined
          ? t('connect.notify.leftComm', { name })
          : t('connect.notify.joinedComm', { name }),
        isJoined ? 'info' : 'success'
      );
    },
    [connectState.joinedCommunityIds, onNotify, t]
  );

  const createPost = useCallback(
    (communityId: ConnectCommunityId, title: string, content: string): boolean => {
      if (!title.trim() || !content.trim()) {
        onNotify(t('connect.notify.missingPost'), 'info');
        return false;
      }

      const newPost: CommunityPost = {
        id: `post-user-${Date.now()}`,
        communityId,
        authorId: 'current-user',
        authorName: currentUser?.fullName || t('brand.memberFallback'),
        authorCountry: t('connect.feed.signedInMember'),
        authorDiscipline: translateStudentLevel(currentUser?.studentLevel),
        isDemoAuthor: false,
        title: title.trim(),
        content: content.trim(),
        createdAt: formatTime(new Date()),
        likes: 0,
        likedByCurrentUser: false,
        comments: [],
      };

      setConnectState((prev) => ({
        ...prev,
        posts: [newPost, ...prev.posts],
      }));
      onNotify(t('connect.notify.publishedPost'), 'success');
      return true;
    },
    [currentUser?.fullName, currentUser?.studentLevel, formatTime, onNotify, t, translateStudentLevel]
  );

  const toggleLikePost = useCallback((postId: string) => {
    setConnectState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.likedByCurrentUser;
        return {
          ...p,
          likedByCurrentUser: nextLiked,
          likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
        };
      }),
    }));
  }, []);

  const addPostComment = useCallback(
    (postId: string, text: string): boolean => {
      const trimmed = text.trim();
      if (!trimmed) return false;

      const commentAuthorName = currentUser?.fullName || t('brand.memberFallback');
      const commentAuthorLevel = translateStudentLevel(currentUser?.studentLevel);

      setConnectState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          return {
            ...p,
            comments: [
              ...p.comments,
              {
                id: `comment-user-${Date.now()}`,
                authorId: 'current-user',
                authorName: commentAuthorName,
                authorMeta: `${commentAuthorLevel} · ${t('connect.feed.signedInMember')}`,
                isDemoAuthor: false,
                text: trimmed,
                createdAt: formatTime(new Date()),
              },
            ],
          };
        }),
      }));
      onNotify(t('connect.notify.commentAdded'), 'success');
      return true;
    },
    [currentUser?.fullName, currentUser?.studentLevel, formatTime, onNotify, t, translateStudentLevel]
  );

  const setUserInterests = useCallback((interests: string) => {
    setConnectState((prev) => ({
      ...prev,
      userInterests: interests,
    }));
  }, []);

  const runAiMatchmaker = useCallback(async () => {
    const interestsInput = connectState.userInterests.trim();
    if (!interestsInput && derivedTaskSubjects.length === 0) {
      setRecommendError(t('connect.notify.enterInterests'));
      return;
    }

    setIsRecommending(true);
    setRecommendError(null);

    try {
      const response = await fetch('/api/gemini/recommend-students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interests: interestsInput,
          studentLevel: currentUser?.studentLevel || 'Student',
          activeSubjects: derivedTaskSubjects,
          joinedCommunities: connectState.joinedCommunityIds.map((id) => COMMUNITY_NAME_BY_ID[id]),
          profiles: DEMO_STUDENTS,
        }),
      });

      const data = await parseApiJsonResponse<ConnectRecommendationResult>(
        response,
        t('connect.notify.recsFailed')
      );

      setConnectState((prev) => ({
        ...prev,
        recommendationResult: data,
      }));
      onNotify(t('connect.notify.recsUpdated'), 'success');
    } catch (err: any) {
      console.error(err);
      setRecommendError(err?.message || t('connect.notify.recsFailed'));
    } finally {
      setIsRecommending(false);
    }
  }, [
    connectState.userInterests,
    connectState.joinedCommunityIds,
    currentUser?.studentLevel,
    derivedTaskSubjects,
    onNotify,
    t,
  ]);

  const openConversation = useCallback((studentId: string) => {
    setSelectedMessageStudentId(studentId);
    setConnectState((prev) => {
      if (!prev.unreadCountByStudentId[studentId]) return prev;
      const nextUnread = { ...prev.unreadCountByStudentId };
      delete nextUnread[studentId];
      return {
        ...prev,
        unreadCountByStudentId: nextUnread,
      };
    });
  }, []);

  const markConversationRead = useCallback((studentId: string) => {
    setConnectState((prev) => {
      if (!prev.unreadCountByStudentId[studentId]) return prev;
      const nextUnread = { ...prev.unreadCountByStudentId };
      delete nextUnread[studentId];
      return {
        ...prev,
        unreadCountByStudentId: nextUnread,
      };
    });
  }, []);

  const sendDirectMessage = useCallback(
    (studentId: string, rawText: string): boolean => {
      const trimmed = rawText.trim();
      if (!trimmed) return false;

      const student = DEMO_STUDENTS.find((s) => s.id === studentId);
      if (!connectState.connectedStudentIds.includes(studentId)) {
        onNotify(
          t('connect.notify.connectBeforeMsg', {
            name: student?.name || t('brand.studentFallback'),
          }),
          'info'
        );
        return false;
      }

      const now = Date.now();
      const newMsg: DemoDirectMessage = {
        id: `dm-${now}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'user',
        senderName: currentUser?.fullName || t('brand.memberFallback'),
        text: trimmed,
        timestamp: formatTime(new Date(now)),
        createdAtMs: now,
        isSeededDemo: false,
      };

      const updatedHistory = [
        ...(messagesByStudentRef.current[studentId] || []),
        newMsg,
      ];
      messagesByStudentRef.current = {
        ...messagesByStudentRef.current,
        [studentId]: updatedHistory,
      };

      setConnectState((prev) => {
        const nextUnread = { ...prev.unreadCountByStudentId };
        delete nextUnread[studentId];
        return {
          ...prev,
          demoMessagesByStudentId: {
            ...prev.demoMessagesByStudentId,
            [studentId]: [...(prev.demoMessagesByStudentId[studentId] || []), newMsg],
          },
          unreadCountByStudentId: nextUnread,
        };
      });

      if (student) {
        clearStudentTypingTimer(studentId);
        const { text: replyText } = generateDemoStudentReply(
          student.id,
          trimmed,
          updatedHistory
        );
        const delayMs = computeSimulatedTypingDelayMs(replyText);

        setTypingStudentIds((prev) => ({ ...prev, [studentId]: true }));

        typingTimersRef.current[studentId] = setTimeout(() => {
          delete typingTimersRef.current[studentId];
          setTypingStudentIds((prev) => {
            if (!prev[studentId]) return prev;
            const next = { ...prev };
            delete next[studentId];
            return next;
          });

          const replyNow = Date.now();
          const simulatedReply: DemoDirectMessage = {
            id: `dm-demo-${replyNow}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'student',
            senderName: student.name,
            text: replyText,
            timestamp: formatTimeRef.current(new Date(replyNow)),
            createdAtMs: replyNow,
            isSeededDemo: false,
          };

          setConnectState((prev) => {
            if (!prev.connectedStudentIds.includes(studentId)) {
              return prev;
            }
            const nextThread = [
              ...(prev.demoMessagesByStudentId[studentId] || []),
              simulatedReply,
            ];
            messagesByStudentRef.current = {
              ...messagesByStudentRef.current,
              [studentId]: nextThread,
            };

            const nextUnread = { ...prev.unreadCountByStudentId };
            if (selectedMessageStudentIdRef.current !== studentId) {
              nextUnread[studentId] = (nextUnread[studentId] || 0) + 1;
            } else {
              delete nextUnread[studentId];
            }

            return {
              ...prev,
              demoMessagesByStudentId: {
                ...prev.demoMessagesByStudentId,
                [studentId]: nextThread,
              },
              unreadCountByStudentId: nextUnread,
            };
          });
        }, delayMs);
      }

      return true;
    },
    [
      connectState.connectedStudentIds,
      clearStudentTypingTimer,
      currentUser?.fullName,
      formatTime,
      onNotify,
      t,
    ]
  );

  const deleteConversation = useCallback(
    (studentId: string) => {
      clearStudentTypingTimer(studentId);
      const student = DEMO_STUDENTS.find((s) => s.id === studentId);
      setConnectState((prev) => {
        const nextMessages = { ...prev.demoMessagesByStudentId };
        delete nextMessages[studentId];
        const nextUnread = { ...prev.unreadCountByStudentId };
        delete nextUnread[studentId];
        return {
          ...prev,
          demoMessagesByStudentId: nextMessages,
          unreadCountByStudentId: nextUnread,
          seededInitialized: true,
        };
      });
      setSelectedMessageStudentId((prev) => (prev === studentId ? null : prev));
      onNotify(
        t('connect.notify.deletedChat', {
          name: student?.name || t('connect.feed.demoProfile'),
        }),
        'info'
      );
    },
    [clearStudentTypingTimer, onNotify, t]
  );

  const resetDemoWorkspace = useCallback(
    (silent = false) => {
      clearAllTypingTimers();
      const fresh = buildFreshConnectState(defaultInterests);
      setConnectState(fresh);
      setSelectedMessageStudentId(null);
      setRecommendError(null);
      if (!silent) {
        onNotify(t('connect.notify.demoRestored'), 'info');
      }
    },
    [clearAllTypingTimers, defaultInterests, onNotify, t]
  );

  useEffect(() => {
    if (resetVersion > 0) {
      resetDemoWorkspace(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetVersion]);

  return {
    connectState,
    derivedTaskSubjects,
    selectedMessageStudentId,
    setSelectedMessageStudentId,
    typingStudentIds,
    unreadMessagesCount,
    isRecommending,
    recommendError,
    toggleConnectStudent,
    toggleJoinCommunity,
    createPost,
    toggleLikePost,
    addPostComment,
    setUserInterests,
    runAiMatchmaker,
    openConversation,
    markConversationRead,
    sendDirectMessage,
    deleteConversation,
    resetDemoWorkspace,
  };
}
