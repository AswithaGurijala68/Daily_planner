export interface User {
  id: string;
  email: string;
  displayName: string;
  studyGoal: string | null;
  avatarTheme: 'bell' | 'pocket' | 'dorayaki' | 'ribbon';
  timezone: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  kind: 'work' | 'lunch' | 'break';
  isDefault: boolean;
  sortOrder: number;
  taskCount: number;
}

export interface TaskOccurrence {
  occurrenceId: string;
  taskId: string;
  userId: string;
  occurrenceDate: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  categoryId: string | null;
  categoryName: string | null;
  color: string;
  sessionKind: 'work' | 'lunch' | 'break';
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
  isRecurring: boolean;
  recurrenceRuleId: string | null;
  recurrenceDaysOfWeek: number[];
  recurrenceEndDate: string | null;
  isException: boolean;
  completed: boolean;
  completedAt: string | null;
  allowOverlap: boolean;
}

export interface PersonalTask {
  id: string;
  title: string;
  description: string | null;
  dueDate: string; // YYYY-MM-DD
  reminderTime: string; // HH:MM
  status: 'pending' | 'completed';
  completedAt: string | null;
  reminderEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyTask {
  id: string;
  year: number;
  month: number; // 1..12
  weekNumber: number; // 1..6
  title: string;
  description: string | null;
  color: string;
  status: 'pending' | 'completed';
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CelebrationCharacterMeta {
  id: 'doraemon' | 'dorami' | 'nobita' | 'shizuka' | 'gian' | 'suneo';
  name: string;
  imageUrl: string;
  accentColor: string;
  messages: string[];
}

export interface TaskCelebrationPayload {
  id: string;
  character: CelebrationCharacterMeta;
  message: string;
  taskTitle: string;
}

export interface DailyProgress {
  date: string;
  totalApplicable: number;
  completedApplicable: number;
  pendingApplicable: number;
  missedApplicable: number;
  breaksTotal: number;
  breaksCompleted: number;
  totalTasks: number;
  completedTasks: number;
  percentage: number;
  allCompleted: boolean;
  celebrated: boolean;
  shouldCelebrateNow: boolean;
  quoteIndex: number | null;
}

export interface WeeklyProgress {
  weekStart: string;
  weekEnd: string;
  totalApplicable: number;
  completedApplicable: number;
  pendingApplicable: number;
  missedApplicable: number;
  breaksCount: number;
  percentage: number;
  streakDays: number;
  days: Array<{
    date: string;
    totalApplicable: number;
    completedApplicable: number;
    percentage: number;
  }>;
}

export interface NotificationPreferences {
  browserEnabled: boolean;
  pushEnabled: boolean;
  remindBeforeSession: boolean;
  remindBeforeMinutes: number;
  remindOnStart: boolean;
  remindOnEnding: boolean;
  remindEndingMinutes: number;
  remindOnEnd: boolean;
  remindNextSession: boolean;
  lunchReminders: boolean;
  breakReminders: boolean;
  dailyCelebrationEnabled: boolean;
  soundEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  timezone: string;
  subscriptionCount: number;
}

export interface EvaluatedReminder {
  taskId: string;
  occurrenceDate: string;
  type: 'before_start' | 'session_start' | 'session_ending' | 'session_end' | 'next_session';
  scheduleSignature: string;
  title: string;
  body: string;
  sessionKind: 'work' | 'lunch' | 'break';
}

export interface EvaluatedPersonalReminder {
  personalTaskId: string;
  dueDate: string;
  reminderTime: string;
  reminderSignature: string;
  title: string;
  body: string;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
