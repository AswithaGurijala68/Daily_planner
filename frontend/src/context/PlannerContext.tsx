import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest } from '../api/client';
import type {
  Category,
  CelebrationCharacterMeta,
  DailyProgress,
  EvaluatedPersonalReminder,
  EvaluatedReminder,
  MonthlyTask,
  NotificationPreferences,
  PersonalTask,
  SaveStatus,
  TaskCelebrationPayload,
  TaskOccurrence,
  WeeklyProgress,
} from '../types';
import {
  addDays,
  getSundayOfWeek,
  getZonedNow,
  timeToMinutes,
} from '../utils/date';
import {
  autoInitializeWebPush,
  isNotificationSupported,
  showBrowserNotification,
  subscribeToWebPush,
  type PushInitStatus,
} from '../utils/notifications';
import { pickNonRepeatingQuote } from '../utils/quotes';
import { playBellChime } from '../utils/sound';
import { useAuth } from './AuthContext';

export interface TaskPayload {
  title: string;
  description?: string | null;
  startDate: string;
  endDate?: string;
  startTime: string;
  endTime: string;
  categoryId?: string | null;
  color: string;
  sessionKind: 'work' | 'lunch' | 'break';
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
  isRecurring?: boolean;
  recurrenceDaysOfWeek?: number[];
  recurrenceEndDate?: string | null;
  allowOverlap?: boolean;
  editScope?: 'single' | 'series';
  occurrenceDate?: string;
}

export interface PersonalTaskPayload {
  title: string;
  description?: string | null;
  dueDate: string;
  reminderTime: string;
  reminderEnabled?: boolean;
}

export interface MonthlyTaskPayload {
  year: number;
  month: number;
  weekNumber: number;
  title: string;
  description?: string | null;
  color: string;
}

export interface InPageReminderBanner {
  id: string;
  title: string;
  body: string;
  sessionKind: 'work' | 'lunch' | 'break' | 'personal';
  personalTaskId?: string;
  createdAt: number;
}

export interface CelebrationData {
  open: boolean;
  quote: string;
  completedCount: number;
  date: string;
}

const PUSH_BANNER_DISMISSED_KEY = 'misspravs_push_banner_dismissed';

interface PlannerContextValue {
  categories: Category[];
  tasks: TaskOccurrence[];
  todayTasks: TaskOccurrence[];
  personalTasks: PersonalTask[];
  monthlyTasks: MonthlyTask[];
  missedScheduledCount: number;
  pendingPersonalCount: number;
  dailyProgress: DailyProgress | null;
  weeklyProgress: WeeklyProgress | null;
  notificationPrefs: NotificationPreferences | null;
  pushInitStatus: PushInitStatus;
  pushInitReason: string | null;
  pushBannerDismissed: boolean;
  enablePushFromBanner: () => Promise<void>;
  dismissPushBanner: () => void;
  saveStatus: SaveStatus;
  saveError: string | null;
  clearSaveError: () => void;
  liveNow: ReturnType<typeof getZonedNow>;
  inPageReminders: InPageReminderBanner[];
  dismissReminderBanner: (id: string) => void;
  undoInfo: { task: TaskOccurrence } | null;
  undoLastCompletion: () => Promise<void>;
  dismissUndo: () => void;
  celebration: CelebrationData | null;
  closeCelebration: () => void;
  taskCelebration: TaskCelebrationPayload | null;
  dismissTaskCelebration: () => void;
  loadRange: (startDate: string, endDate: string) => Promise<void>;
  loadPersonalTasks: () => Promise<void>;
  loadMonthlyTasks: (year?: number) => Promise<void>;
  refreshAll: () => Promise<void>;
  createTask: (payload: TaskPayload) => Promise<TaskOccurrence | undefined>;
  updateTask: (taskId: string, payload: Partial<TaskPayload>) => Promise<TaskOccurrence | undefined>;
  deleteTask: (taskId: string, scope: 'single' | 'series', occurrenceDate?: string) => Promise<void>;
  duplicateTask: (taskId: string, occurrenceDate?: string) => Promise<TaskOccurrence | undefined>;
  toggleCompletion: (task: TaskOccurrence, completed: boolean) => Promise<void>;
  createPersonalTask: (payload: PersonalTaskPayload) => Promise<PersonalTask>;
  updatePersonalTask: (
    id: string,
    payload: Partial<PersonalTaskPayload> & { status?: 'pending' | 'completed' },
  ) => Promise<PersonalTask>;
  togglePersonalTaskStatus: (id: string, status: 'pending' | 'completed') => Promise<void>;
  remindPersonalTaskAgain: (id: string, dueDate: string, reminderTime: string) => Promise<void>;
  deletePersonalTask: (id: string) => Promise<void>;
  createMonthlyTask: (payload: MonthlyTaskPayload) => Promise<MonthlyTask>;
  updateMonthlyTask: (
    id: string,
    payload: Partial<MonthlyTaskPayload> & { status?: 'pending' | 'completed' },
  ) => Promise<MonthlyTask>;
  toggleMonthlyTaskStatus: (id: string, status: 'pending' | 'completed') => Promise<void>;
  deleteMonthlyTask: (id: string) => Promise<void>;
  createCategory: (payload: { name: string; color: string; kind: 'work' | 'lunch' | 'break' }) => Promise<void>;
  updateCategory: (
    id: string,
    payload: { name?: string; color?: string; kind?: 'work' | 'lunch' | 'break' },
  ) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  updateNotificationPrefs: (payload: Partial<NotificationPreferences>) => Promise<void>;
  triggerInAppNotificationPreview: (title: string, body: string) => void;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export function PlannerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [tasksByRange, setTasksByRange] = useState<TaskOccurrence[]>([]);
  const [todayTasks, setTodayTasks] = useState<TaskOccurrence[]>([]);
  const [personalTasks, setPersonalTasks] = useState<PersonalTask[]>([]);
  const [monthlyTasks, setMonthlyTasks] = useState<MonthlyTask[]>([]);
  const [dailyProgress, setDailyProgress] = useState<DailyProgress | null>(null);
  const [weeklyProgress, setWeeklyProgress] = useState<WeeklyProgress | null>(null);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences | null>(null);
  const [pushInitStatus, setPushInitStatus] = useState<PushInitStatus>('checking');
  const [pushInitReason, setPushInitReason] = useState<string | null>(null);
  const [pushBannerDismissed, setPushBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PUSH_BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [recentQuotes, setRecentQuotes] = useState<number[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [inPageReminders, setInPageReminders] = useState<InPageReminderBanner[]>([]);
  const [undoInfo, setUndoInfo] = useState<{ task: TaskOccurrence } | null>(null);
  const [celebration, setCelebration] = useState<CelebrationData | null>(null);
  const [taskCelebration, setTaskCelebration] = useState<TaskCelebrationPayload | null>(null);

  const activeRangeRef = useRef<{ startDate: string; endDate: string } | null>(null);
  const activeMonthlyYearRef = useRef<number | undefined>(undefined);
  const firedReminderKeysRef = useRef<Set<string>>(new Set());
  const undoTimerRef = useRef<number | null>(null);
  const taskCelebrationTimerRef = useRef<number | null>(null);

  const effectiveTimezone = notificationPrefs?.timezone || user?.timezone;
  const [liveNow, setLiveNow] = useState(() => getZonedNow(effectiveTimezone));

  useEffect(() => {
    setLiveNow(getZonedNow(effectiveTimezone));
    const timer = window.setInterval(() => {
      setLiveNow(getZonedNow(effectiveTimezone));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [effectiveTimezone]);

  const markSaving = useCallback(() => {
    setSaveStatus('saving');
    setSaveError(null);
  }, []);

  const markSaved = useCallback(() => {
    setSaveStatus('saved');
    window.setTimeout(() => {
      setSaveStatus((prev) => (prev === 'saved' ? 'idle' : prev));
    }, 2200);
  }, []);

  const markError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Database save failed';
    setSaveStatus('error');
    setSaveError(msg);
  }, []);

  const clearSaveError = useCallback(() => {
    setSaveError(null);
    setSaveStatus('idle');
  }, []);

  const loadCategories = useCallback(async () => {
    const res = await apiRequest<{ categories: Category[] }>('/categories');
    setCategories(res.categories);
  }, []);

  const loadPreferences = useCallback(async () => {
    const res = await apiRequest<{ preferences: NotificationPreferences }>('/notifications/preferences');
    setNotificationPrefs(res.preferences);
  }, []);

  const loadPersonalTasks = useCallback(async () => {
    const res = await apiRequest<{ tasks: PersonalTask[] }>('/personal-tasks');
    setPersonalTasks(res.tasks);
  }, []);

  const loadMonthlyTasks = useCallback(async (year?: number) => {
    activeMonthlyYearRef.current = year;
    const qs = year !== undefined ? `?year=${year}` : '';
    const res = await apiRequest<{ tasks: MonthlyTask[] }>(`/monthly-tasks${qs}`);
    setMonthlyTasks(res.tasks);
  }, []);

  const loadProgressAndToday = useCallback(async (tz?: string) => {
    const now = getZonedNow(tz);
    const weekStart = getSundayOfWeek(now.date);
    const weekEnd = addDays(weekStart, 6);

    const [todayRes, progRes] = await Promise.all([
      apiRequest<{ tasks: TaskOccurrence[] }>(`/tasks/range?startDate=${now.date}&endDate=${now.date}`),
      apiRequest<{
        daily: DailyProgress;
        weekly: WeeklyProgress;
        recentQuoteIndices: number[];
      }>(`/progress/summary?date=${now.date}&weekStart=${weekStart}&weekEnd=${weekEnd}`),
    ]);

    setTodayTasks(todayRes.tasks);
    setDailyProgress(progRes.daily);
    setWeeklyProgress(progRes.weekly);
    setRecentQuotes(progRes.recentQuoteIndices || []);
    return progRes;
  }, []);

  const loadRange = useCallback(async (startDate: string, endDate: string) => {
    activeRangeRef.current = { startDate, endDate };
    const res = await apiRequest<{ tasks: TaskOccurrence[] }>(
      `/tasks/range?startDate=${startDate}&endDate=${endDate}`,
    );
    setTasksByRange(res.tasks);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    await Promise.all([
      loadCategories(),
      loadPreferences(),
      loadPersonalTasks(),
      loadMonthlyTasks(activeMonthlyYearRef.current),
      loadProgressAndToday(effectiveTimezone),
      activeRangeRef.current
        ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
        : Promise.resolve(),
    ]);
  }, [
    user,
    loadCategories,
    loadPreferences,
    loadPersonalTasks,
    loadMonthlyTasks,
    loadProgressAndToday,
    effectiveTimezone,
    loadRange,
  ]);

  // Automatically initialize Service Worker & refresh Web Push subscription on login
  useEffect(() => {
    if (!user) {
      setPushInitStatus('checking');
      setPushInitReason(null);
      return;
    }

    let cancelled = false;
    void autoInitializeWebPush().then((res) => {
      if (cancelled) return;
      setPushInitStatus(res.status);
      setPushInitReason(res.reason || null);
      if (res.status === 'subscribed') {
        void loadPreferences();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [user, loadPreferences]);

  const enablePushFromBanner = useCallback(async () => {
    const res = await subscribeToWebPush();
    if (res.ok) {
      setPushInitStatus('subscribed');
      setPushInitReason(null);
      await loadPreferences();
    } else {
      setPushInitStatus(
        Notification.permission === 'denied' ? 'denied' : 'error',
      );
      setPushInitReason(res.reason || 'Push permission was not granted.');
    }
  }, [loadPreferences]);

  const dismissPushBanner = useCallback(() => {
    setPushBannerDismissed(true);
    try {
      localStorage.setItem(PUSH_BANNER_DISMISSED_KEY, '1');
    } catch {
      // ignore storage failure
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setCategories([]);
      setTasksByRange([]);
      setTodayTasks([]);
      setPersonalTasks([]);
      setMonthlyTasks([]);
      setDailyProgress(null);
      setWeeklyProgress(null);
      setNotificationPrefs(null);
      return;
    }
    const now = getZonedNow(user.timezone);
    const weekStart = getSundayOfWeek(now.date);
    const weekEnd = addDays(weekStart, 6);
    activeRangeRef.current = { startDate: weekStart, endDate: weekEnd };
    void Promise.all([
      loadCategories(),
      loadPreferences(),
      loadPersonalTasks(),
      loadProgressAndToday(user.timezone),
      loadRange(weekStart, weekEnd),
    ]).catch((err) => {
      markError(err);
    });
  }, [
    user,
    loadCategories,
    loadPreferences,
    loadPersonalTasks,
    loadProgressAndToday,
    loadRange,
    markError,
  ]);

  const showFiveSecondCharacterCelebration = useCallback(
    (payload: { character: CelebrationCharacterMeta; message: string }, taskTitle: string) => {
      if (taskCelebrationTimerRef.current) {
        window.clearTimeout(taskCelebrationTimerRef.current);
      }
      const next: TaskCelebrationPayload = {
        id: `${Date.now()}`,
        character: payload.character,
        message: payload.message,
        taskTitle,
      };
      setTaskCelebration(next);
      if (notificationPrefs?.soundEnabled) {
        playBellChime('celebration');
      }
      taskCelebrationTimerRef.current = window.setTimeout(() => {
        setTaskCelebration(null);
        taskCelebrationTimerRef.current = null;
      }, 5000);
    },
    [notificationPrefs?.soundEnabled],
  );

  const dismissTaskCelebration = useCallback(() => {
    if (taskCelebrationTimerRef.current) {
      window.clearTimeout(taskCelebrationTimerRef.current);
      taskCelebrationTimerRef.current = null;
    }
    setTaskCelebration(null);
  }, []);

  const maybeTriggerDailyCelebration = useCallback(
    async (daily: DailyProgress): Promise<boolean> => {
      if (!daily.shouldCelebrateNow) return false;
      if (notificationPrefs && !notificationPrefs.dailyCelebrationEnabled) return false;

      const { quote, index } = pickNonRepeatingQuote(recentQuotes);
      setTaskCelebration(null);
      setCelebration({
        open: true,
        quote,
        completedCount: daily.completedApplicable,
        date: daily.date,
      });
      if (notificationPrefs?.soundEnabled) {
        playBellChime('celebration');
      }
      try {
        await apiRequest('/progress/celebrate', {
          method: 'POST',
          body: JSON.stringify({ date: daily.date, quoteIndex: index }),
        });
      } catch {
        // non-blocking
      }
      return true;
    },
    [notificationPrefs, recentQuotes],
  );

  const createTask = useCallback(
    async (payload: TaskPayload) => {
      markSaving();
      try {
        const res = await apiRequest<{ task?: TaskOccurrence }>('/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await Promise.all([
          loadProgressAndToday(effectiveTimezone),
          loadCategories(),
          activeRangeRef.current
            ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
            : Promise.resolve(),
        ]);
        markSaved();
        return res.task;
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadProgressAndToday, effectiveTimezone, loadCategories, loadRange],
  );

  const updateTask = useCallback(
    async (taskId: string, payload: Partial<TaskPayload>) => {
      markSaving();
      try {
        const res = await apiRequest<{ task?: TaskOccurrence }>(`/tasks/${taskId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        await Promise.all([
          loadProgressAndToday(effectiveTimezone),
          loadCategories(),
          activeRangeRef.current
            ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
            : Promise.resolve(),
        ]);
        markSaved();
        return res.task;
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadProgressAndToday, effectiveTimezone, loadCategories, loadRange],
  );

  const deleteTask = useCallback(
    async (taskId: string, scope: 'single' | 'series', occurrenceDate?: string) => {
      markSaving();
      try {
        const q = new URLSearchParams({ scope });
        if (occurrenceDate) q.set('occurrenceDate', occurrenceDate);
        await apiRequest(`/tasks/${taskId}?${q.toString()}`, { method: 'DELETE' });
        await Promise.all([
          loadProgressAndToday(effectiveTimezone),
          loadCategories(),
          activeRangeRef.current
            ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
            : Promise.resolve(),
        ]);
        markSaved();
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadProgressAndToday, effectiveTimezone, loadCategories, loadRange],
  );

  const duplicateTask = useCallback(
    async (taskId: string, occurrenceDate?: string) => {
      markSaving();
      try {
        const res = await apiRequest<{ task?: TaskOccurrence }>(`/tasks/${taskId}/duplicate`, {
          method: 'POST',
          body: JSON.stringify(occurrenceDate ? { occurrenceDate } : {}),
        });
        await Promise.all([
          loadProgressAndToday(effectiveTimezone),
          activeRangeRef.current
            ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
            : Promise.resolve(),
        ]);
        markSaved();
        return res.task;
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadProgressAndToday, effectiveTimezone, loadRange],
  );

  const toggleCompletion = useCallback(
    async (task: TaskOccurrence, completed: boolean) => {
      markSaving();
      try {
        const res = await apiRequest<{
          dailyProgress: DailyProgress;
          celebration?: { character: CelebrationCharacterMeta; message: string } | null;
        }>(`/tasks/${task.taskId}/completion`, {
          method: 'PATCH',
          body: JSON.stringify({ occurrenceDate: task.occurrenceDate, completed }),
        });

        if (completed) {
          if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
          setUndoInfo({ task });
          undoTimerRef.current = window.setTimeout(() => {
            setUndoInfo(null);
          }, 6000);
        }

        await Promise.all([
          loadProgressAndToday(effectiveTimezone),
          activeRangeRef.current
            ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
            : Promise.resolve(),
        ]);
        markSaved();

        if (completed) {
          const triggeredDaily = res.dailyProgress
            ? await maybeTriggerDailyCelebration(res.dailyProgress)
            : false;
          if (!triggeredDaily && res.celebration) {
            showFiveSecondCharacterCelebration(res.celebration, task.title);
          }
        }
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [
      markSaving,
      markSaved,
      markError,
      loadProgressAndToday,
      effectiveTimezone,
      loadRange,
      showFiveSecondCharacterCelebration,
      maybeTriggerDailyCelebration,
    ],
  );

  const undoLastCompletion = useCallback(async () => {
    if (!undoInfo) return;
    const { task } = undoInfo;
    setUndoInfo(null);
    await toggleCompletion(task, false);
  }, [undoInfo, toggleCompletion]);

  const dismissUndo = useCallback(() => {
    setUndoInfo(null);
  }, []);

  const createPersonalTask = useCallback(
    async (payload: PersonalTaskPayload) => {
      markSaving();
      try {
        const res = await apiRequest<{ task: PersonalTask }>('/personal-tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await loadPersonalTasks();
        markSaved();
        return res.task;
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadPersonalTasks],
  );

  const updatePersonalTask = useCallback(
    async (
      id: string,
      payload: Partial<PersonalTaskPayload> & { status?: 'pending' | 'completed' },
    ) => {
      markSaving();
      try {
        const res = await apiRequest<{ task: PersonalTask }>(`/personal-tasks/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        await loadPersonalTasks();
        markSaved();
        return res.task;
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadPersonalTasks],
  );

  const togglePersonalTaskStatus = useCallback(
    async (id: string, status: 'pending' | 'completed') => {
      markSaving();
      try {
        const res = await apiRequest<{
          task: PersonalTask;
          celebration?: { character: CelebrationCharacterMeta; message: string } | null;
        }>(`/personal-tasks/${id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        await loadPersonalTasks();
        markSaved();
        if (status === 'completed' && res.celebration) {
          showFiveSecondCharacterCelebration(res.celebration, res.task.title);
        }
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadPersonalTasks, showFiveSecondCharacterCelebration],
  );

  const remindPersonalTaskAgain = useCallback(
    async (id: string, dueDate: string, reminderTime: string) => {
      markSaving();
      try {
        await apiRequest(`/personal-tasks/${id}/remind-again`, {
          method: 'POST',
          body: JSON.stringify({ dueDate, reminderTime }),
        });
        firedReminderKeysRef.current.forEach((k) => {
          if (k.startsWith(`personal__${id}`)) {
            firedReminderKeysRef.current.delete(k);
          }
        });
        await loadPersonalTasks();
        markSaved();
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadPersonalTasks],
  );

  const deletePersonalTask = useCallback(
    async (id: string) => {
      markSaving();
      try {
        await apiRequest(`/personal-tasks/${id}`, { method: 'DELETE' });
        await loadPersonalTasks();
        markSaved();
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadPersonalTasks],
  );

  // Independent Monthly Planner CRUD
  const createMonthlyTask = useCallback(
    async (payload: MonthlyTaskPayload) => {
      markSaving();
      try {
        const res = await apiRequest<{ task: MonthlyTask }>('/monthly-tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await loadMonthlyTasks(activeMonthlyYearRef.current ?? payload.year);
        markSaved();
        return res.task;
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadMonthlyTasks],
  );

  const updateMonthlyTask = useCallback(
    async (
      id: string,
      payload: Partial<MonthlyTaskPayload> & { status?: 'pending' | 'completed' },
    ) => {
      markSaving();
      try {
        const res = await apiRequest<{ task: MonthlyTask }>(`/monthly-tasks/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        await loadMonthlyTasks(activeMonthlyYearRef.current);
        markSaved();
        return res.task;
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadMonthlyTasks],
  );

  const toggleMonthlyTaskStatus = useCallback(
    async (id: string, status: 'pending' | 'completed') => {
      markSaving();
      try {
        const res = await apiRequest<{
          task: MonthlyTask;
          celebration?: { character: CelebrationCharacterMeta; message: string } | null;
        }>(`/monthly-tasks/${id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        await loadMonthlyTasks(activeMonthlyYearRef.current);
        markSaved();
        if (status === 'completed' && res.celebration) {
          showFiveSecondCharacterCelebration(res.celebration, res.task.title);
        }
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadMonthlyTasks, showFiveSecondCharacterCelebration],
  );

  const deleteMonthlyTask = useCallback(
    async (id: string) => {
      markSaving();
      try {
        await apiRequest(`/monthly-tasks/${id}`, { method: 'DELETE' });
        await loadMonthlyTasks(activeMonthlyYearRef.current);
        markSaved();
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadMonthlyTasks],
  );

  const createCategory = useCallback(
    async (payload: { name: string; color: string; kind: 'work' | 'lunch' | 'break' }) => {
      markSaving();
      try {
        await apiRequest('/categories', { method: 'POST', body: JSON.stringify(payload) });
        await loadCategories();
        markSaved();
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadCategories],
  );

  const updateCategory = useCallback(
    async (
      id: string,
      payload: { name?: string; color?: string; kind?: 'work' | 'lunch' | 'break' },
    ) => {
      markSaving();
      try {
        await apiRequest(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        await Promise.all([
          loadCategories(),
          loadProgressAndToday(effectiveTimezone),
          activeRangeRef.current
            ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
            : Promise.resolve(),
        ]);
        markSaved();
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadCategories, loadProgressAndToday, effectiveTimezone, loadRange],
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      markSaving();
      try {
        await apiRequest(`/categories/${id}`, { method: 'DELETE' });
        await loadCategories();
        markSaved();
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError, loadCategories],
  );

  const updateNotificationPrefs = useCallback(
    async (payload: Partial<NotificationPreferences>) => {
      markSaving();
      try {
        const res = await apiRequest<{ preferences: NotificationPreferences }>(
          '/notifications/preferences',
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          },
        );
        setNotificationPrefs(res.preferences);
        markSaved();
      } catch (err) {
        markError(err);
        throw err;
      }
    },
    [markSaving, markSaved, markError],
  );

  const triggerInAppNotificationPreview = useCallback(
    (title: string, body: string) => {
      const id = `preview-${Date.now()}`;
      setInPageReminders((prev) => [
        { id, title, body, sessionKind: 'work', createdAt: Date.now() },
        ...prev.slice(0, 3),
      ]);
      if (notificationPrefs?.soundEnabled) {
        playBellChime('reminder');
      }
      if (
        notificationPrefs?.browserEnabled &&
        isNotificationSupported() &&
        Notification.permission === 'granted'
      ) {
        showBrowserNotification(title, body, id);
      }
    },
    [notificationPrefs],
  );

  const dismissReminderBanner = useCallback((id: string) => {
    setInPageReminders((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    if (!user) return;

    const checkDue = async () => {
      try {
        const res = await apiRequest<{
          reminders: EvaluatedReminder[];
          personalReminders?: EvaluatedPersonalReminder[];
        }>('/notifications/due');

        for (const rem of res.reminders) {
          const key = `${rem.taskId}__${rem.occurrenceDate}__${rem.type}__${rem.scheduleSignature}`;
          if (firedReminderKeysRef.current.has(key)) continue;
          firedReminderKeysRef.current.add(key);

          setInPageReminders((prev) => [
            {
              id: key,
              title: rem.title,
              body: rem.body,
              sessionKind: rem.sessionKind,
              createdAt: Date.now(),
            },
            ...prev.slice(0, 3),
          ]);

          if (notificationPrefs?.soundEnabled) {
            playBellChime('reminder');
          }

          if (
            notificationPrefs?.browserEnabled &&
            !notificationPrefs?.pushEnabled &&
            isNotificationSupported() &&
            Notification.permission === 'granted'
          ) {
            showBrowserNotification(
              rem.title,
              rem.body,
              `${rem.taskId}-${rem.occurrenceDate}-${rem.type}`,
            );
          }
        }

        for (const pRem of res.personalReminders || []) {
          const key = `personal__${pRem.personalTaskId}__${pRem.reminderSignature}`;
          if (firedReminderKeysRef.current.has(key)) continue;
          firedReminderKeysRef.current.add(key);

          setInPageReminders((prev) => [
            {
              id: key,
              title: pRem.title,
              body: pRem.body,
              sessionKind: 'personal',
              personalTaskId: pRem.personalTaskId,
              createdAt: Date.now(),
            },
            ...prev.slice(0, 3),
          ]);

          if (notificationPrefs?.soundEnabled) {
            playBellChime('reminder');
          }

          if (
            notificationPrefs?.browserEnabled &&
            !notificationPrefs?.pushEnabled &&
            isNotificationSupported() &&
            Notification.permission === 'granted'
          ) {
            showBrowserNotification(
              pRem.title,
              pRem.body,
              `personal-${pRem.personalTaskId}-${pRem.reminderSignature}`,
            );
          }
        }
      } catch {
        // silent poll failure
      }
    };

    void checkDue();
    const id = window.setInterval(() => void checkDue(), 20_000);
    return () => window.clearInterval(id);
  }, [user, notificationPrefs]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'MISSPRAVS_PUSH_RECEIVED') {
        const p = event.data.payload;
        const tag = String(p.tag || Date.now());
        if (firedReminderKeysRef.current.has(tag)) return;
        firedReminderKeysRef.current.add(tag);
        setInPageReminders((prev) => [
          {
            id: tag,
            title: p.title,
            body: p.body,
            sessionKind: p.kind === 'personal' ? 'personal' : 'work',
            personalTaskId: p.personalTaskId,
            createdAt: Date.now(),
          },
          ...prev.slice(0, 3),
        ]);
        if (notificationPrefs?.soundEnabled) {
          playBellChime('reminder');
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, [notificationPrefs?.soundEnabled]);

  useEffect(() => {
    if (inPageReminders.length === 0) return;
    const t = window.setTimeout(() => {
      const cutoff = Date.now() - 25_000;
      setInPageReminders((prev) =>
        prev.filter((item) => item.sessionKind === 'personal' || item.createdAt > cutoff),
      );
    }, 6000);
    return () => window.clearTimeout(t);
  }, [inPageReminders]);

  const closeCelebration = useCallback(() => setCelebration(null), []);

  const lastMinuteRef = useRef<number>(liveNow.totalMinutes);
  useEffect(() => {
    if (!user) return;
    if (liveNow.totalMinutes !== lastMinuteRef.current) {
      lastMinuteRef.current = liveNow.totalMinutes;
      const justEnded = todayTasks.some(
        (t) => timeToMinutes(t.endTime) === liveNow.totalMinutes,
      );
      if (justEnded) {
        void loadProgressAndToday(effectiveTimezone);
      }
    }
  }, [liveNow.totalMinutes, todayTasks, user, loadProgressAndToday, effectiveTimezone]);

  const missedScheduledCount = useMemo(
    () =>
      tasksByRange.filter((t) => {
        if (t.completed) return false;
        if (t.occurrenceDate < liveNow.date) return true;
        if (t.occurrenceDate === liveNow.date && timeToMinutes(t.endTime) <= liveNow.totalMinutes) {
          return true;
        }
        return false;
      }).length,
    [tasksByRange, liveNow.date, liveNow.totalMinutes],
  );

  const pendingPersonalCount = useMemo(
    () => personalTasks.filter((t) => t.status === 'pending').length,
    [personalTasks],
  );

  return (
    <PlannerContext.Provider
      value={{
        categories,
        tasks: tasksByRange,
        todayTasks,
        personalTasks,
        monthlyTasks,
        missedScheduledCount,
        pendingPersonalCount,
        dailyProgress,
        weeklyProgress,
        notificationPrefs,
        pushInitStatus,
        pushInitReason,
        pushBannerDismissed,
        enablePushFromBanner,
        dismissPushBanner,
        saveStatus,
        saveError,
        clearSaveError,
        liveNow,
        inPageReminders,
        dismissReminderBanner,
        undoInfo,
        undoLastCompletion,
        dismissUndo,
        celebration,
        closeCelebration,
        taskCelebration,
        dismissTaskCelebration,
        loadRange,
        loadPersonalTasks,
        loadMonthlyTasks,
        refreshAll,
        createTask,
        updateTask,
        deleteTask,
        duplicateTask,
        toggleCompletion,
        createPersonalTask,
        updatePersonalTask,
        togglePersonalTaskStatus,
        remindPersonalTaskAgain,
        deletePersonalTask,
        createMonthlyTask,
        updateMonthlyTask,
        toggleMonthlyTaskStatus,
        deleteMonthlyTask,
        createCategory,
        updateCategory,
        deleteCategory,
        updateNotificationPrefs,
        triggerInAppNotificationPreview,
      }}
    >
      {children}
    </PlannerContext.Provider>
  );
}

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error('usePlanner must be used inside PlannerProvider');
  return ctx;
}
