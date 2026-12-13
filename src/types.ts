export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'progress' | 'completed';
export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly';

export interface Task {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: Priority;
  status: TaskStatus;
  notes: string;
  completedPercent?: number; // for tasks that have progress, e.g. 65% for Senior Thesis
  nextMilestone?: string;
  recurrence?: RecurrenceFrequency;
}

export type AiTaskOperation =
  | { type: 'create'; task: Task }
  | {
      type: 'update';
      taskId: string;
      updates: Partial<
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
      >;
    }
  | { type: 'complete'; taskId: string }
  | { type: 'delete'; taskId: string; title: string };

export interface PendingTaskDelete {
  taskId: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: Priority;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string; // formatted time, e.g. "10:00 AM"
  typing?: boolean;
  executedOperations?: AiTaskOperation[];
  pendingDelete?: PendingTaskDelete | null;
  pendingDeleteResolved?: 'confirmed' | 'cancelled';
}

export interface FocusSession {
  id: string;
  durationSeconds: number;
  category: string;
  timestamp: string;
}

export interface DashboardStats {
  tasksDueToday: number;
  studyHours: number;
  productivityScore: number;
  upcomingDeadlines: number;
}

export interface ChatConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
}

export type ConnectCommunityId =
  | 'ai'
  | 'swe'
  | 'entrepreneurship'
  | 'research'
  | 'design';

export interface ConnectCommunity {
  id: ConnectCommunityId;
  name: string;
  tagline: string;
  description: string;
  focusTopics: string[];
  baseMemberCount: number;
}

export interface DemoStudentProfile {
  id: string;
  name: string;
  country: string;
  city: string;
  academicLevel: string;
  discipline: string;
  communityIds: ConnectCommunityId[];
  skills: string[];
  interests: string[];
  bio: string;
  isDemo: true;
}

export interface CommunityComment {
  id: string;
  authorId: string;
  authorName: string;
  authorMeta: string;
  isDemoAuthor: boolean;
  text: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  communityId: ConnectCommunityId;
  authorId: string;
  authorName: string;
  authorCountry: string;
  authorDiscipline: string;
  isDemoAuthor: boolean;
  title: string;
  content: string;
  createdAt: string;
  likes: number;
  likedByCurrentUser: boolean;
  comments: CommunityComment[];
}

export interface AiStudentRecommendation {
  studentId: string;
  explanation: string;
  sharedTopics: string[];
  suggestedStarter: string;
}

export interface ConnectRecommendationResult {
  summary: string;
  recommendations: AiStudentRecommendation[];
}

export interface DemoDirectMessage {
  id: string;
  sender: 'user' | 'student';
  senderName: string;
  text: string;
  timestamp: string;
  createdAtMs?: number;
  isSeededDemo?: boolean;
}

export interface PersistedConnectState {
  posts: CommunityPost[];
  joinedCommunityIds: ConnectCommunityId[];
  connectedStudentIds: string[];
  demoMessagesByStudentId: Record<string, DemoDirectMessage[]>;
  unreadCountByStudentId: Record<string, number>;
  seededInitialized: boolean;
  userInterests: string;
  recommendationResult: ConnectRecommendationResult | null;
}

