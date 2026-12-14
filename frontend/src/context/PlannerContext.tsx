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
  DailyProgress,
  EvaluatedReminder,
  NotificationPreferences,
  SaveStatus,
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
  isNotificationSupported,
  registerServiceWorker,
  showBrowserNotification,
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

export interface InPageReminderBanner {
  id: string;
  title: string;
  body: string;
  sessionKind: 'work' | 'lunch' | 'break';
  createdAt: number;
}

export interface CelebrationData {
  open: boolean;
  quote: string;
  completedCount: number;
  date: string;
}

interface PlannerContextValue {
  categories: Category[];
  tasks: TaskOccurrence[];
  todayTasks: TaskOccurrence[];
  dailyProgress: DailyProgress | null;
  weeklyProgress: WeeklyProgress | null;
  notificationPrefs: NotificationPreferences | null;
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
  loadRange: (startDate: string, endDate: string) => Promise<void>;
  refreshAll: () => Promise<void>;
  createTask: (payload: TaskPayload) => Promise<TaskOccurrence | undefined>;
  updateTask: (taskId: string, payload: Partial<TaskPayload>) => Promise<TaskOccurrence | undefined>;
  deleteTask: (taskId: string, scope: 'single' | 'series', occurrenceDate?: string) => Promise<void>;
  duplicateTask: (taskId: string, occurrenceDate?: string) => Promise<TaskOccurrence | undefined>;
  toggleCompletion: (task: TaskOccurrence, completed: boolean) => Promise<void>;
  createCategory: (payload: { name: string; color: string; kind: 'work' | 'lunch' | 'break' }) => Promise<void>;
  updateCategory: (id: string, payload: { name?: string; color?: string; kind?: 'work' | 'lunch' | 'break' }) => Promise<void>;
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
  const [dailyProgress, setDailyProgress] = useState<DailyProgress | null>(null);
  const [weeklyProgress, setWeeklyProgress] = useState<WeeklyProgress | null>(null);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences | null>(null);
  const [recentQuotes, setRecentQuotes] = useState<number[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [inPageReminders, setInPageReminders] = useState<InPageReminderBanner[]>([]);
  const [undoInfo, setUndoInfo] = useState<{ task: TaskOccurrence } | null>(null);
  const [celebration, setCelebration] = useState<CelebrationData | null>(null);

  const activeRangeRef = useRef<{ startDate: string; endDate: string } | null>(null);
  const firedReminderKeysRef = useRef<Set<string>>(new Set());
  const undoTimerRef = useRef<number | null>(null);

  const effectiveTimezone = notificationPrefs?.timezone || user?.timezone;
  const [liveNow, setLiveNow] = useState(() => getZonedNow(effectiveTimezone));

  // Tick every second for smooth live countdowns and clock
  useEffect(() => {
    setLiveNow(getZonedNow(effectiveTimezone));
    const timer = window.setInterval(() => {
      setLiveNow(getZonedNow(effectiveTimezone));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [effectiveTimezone]);

  // Register Service Worker on authenticated load
  useEffect(() => {
    if (user) {
      void registerServiceWorker();
    }
  }, [user]);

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
      loadProgressAndToday(effectiveTimezone),
      activeRangeRef.current
        ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
        : Promise.resolve(),
    ]);
  }, [user, loadCategories, loadPreferences, loadProgressAndToday, effectiveTimezone, loadRange]);

  useEffect(() => {
    if (!user) {
      setCategories([]);
      setTasksByRange([]);
      setTodayTasks([]);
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
      loadProgressAndToday(user.timezone),
      loadRange(weekStart, weekEnd),
    ]).catch((err) => {
      markError(err);
    });
  }, [user, loadCategories, loadPreferences, loadProgressAndToday, loadRange, markError]);

  const maybeTriggerCelebration = useCallback(
    async (daily: DailyProgress) => {
      if (!daily.shouldCelebrateNow) return;
      if (notificationPrefs && !notificationPrefs.dailyCelebrationEnabled) return;

      const { quote, index } = pickNonRepeatingQuote(recentQuotes);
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
        const res = await apiRequest<{ dailyProgress: DailyProgress }>(
          `/tasks/${task.taskId}/completion`,
          {
            method: 'PATCH',
            body: JSON.stringify({ occurrenceDate: task.occurrenceDate, completed }),
          },
        );

        if (completed) {
          if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
          setUndoInfo({ task });
          undoTimerRef.current = window.setTimeout(() => {
            setUndoInfo(null);
          }, 7000);
        }

        await Promise.all([
          loadProgressAndToday(effectiveTimezone),
          activeRangeRef.current
            ? loadRange(activeRangeRef.current.startDate, activeRangeRef.current.endDate)
            : Promise.resolve(),
        ]);
        markSaved();
        if (completed && res.dailyProgress) {
          await maybeTriggerCelebration(res.dailyProgress);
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
      maybeTriggerCelebration,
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
      if (notificationPrefs?.browserEnabled && isNotificationSupported() && Notification.permission === 'granted') {
        showBrowserNotification(title, body, id);
      }
    },
    [notificationPrefs],
  );

  const dismissReminderBanner = useCallback((id: string) => {
    setInPageReminders((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Poll backend /api/notifications/due every 20 seconds when tab is open
  // for accurate, non-duplicated in-page reminders & Browser Notifications API
  useEffect(() => {
    if (!user) return;

    const checkDue = async () => {
      try {
        const res = await apiRequest<{ reminders: EvaluatedReminder[] }>('/notifications/due');
        for (const rem of res.reminders) {
          const key = `${rem.taskId}__${rem.occurrenceDate}__${rem.type}__${rem.scheduleSignature}`;
          if (firedReminderKeysRef.current.has(key)) continue;
          firedReminderKeysRef.current.add(key);

          const bannerId = key;
          setInPageReminders((prev) => [
            {
              id: bannerId,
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

          // If Web Push isn't subscribed (or browser notifications enabled), show browser notification with same tag
          if (
            notificationPrefs?.browserEnabled &&
            !notificationPrefs?.pushEnabled &&
            isNotificationSupported() &&
            Notification.permission === 'granted'
          ) {
            showBrowserNotification(rem.title, rem.body, `${rem.taskId}-${rem.occurrenceDate}-${rem.type}`);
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

  // Listen to Service Worker push messages when tab is open
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'POCKETBELL_PUSH_RECEIVED') {
        const p = event.data.payload;
        const tag = String(p.tag || Date.now());
        if (firedReminderKeysRef.current.has(tag)) return;
        firedReminderKeysRef.current.add(tag);
        setInPageReminders((prev) => [
          {
            id: tag,
            title: p.title,
            body: p.body,
            sessionKind: 'work',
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

  // Also keep todayTasks synchronized if tasksByRange changes for today
  const mergedTasks = useMemo(() => {
    return tasksByRange;
  }, [tasksByRange]);

  // Compute next / active session countdown helper usage in consumers via todayTasks + liveNow
  useEffect(() => {
    // Prune auto-dismissed banners older than 18 seconds
    if (inPageReminders.length === 0) return;
    const t = window.setTimeout(() => {
      const cutoff = Date.now() - 18_000;
      setInPageReminders((prev) => prev.filter((item) => item.createdAt > cutoff));
    }, 5000);
    return () => window.clearTimeout(t);
  }, [inPageReminders]);

  const closeCelebration = useCallback(() => setCelebration(null), []);

  // Recompute missed/active minute boundary smoothly when minute rolls over
  const lastMinuteRef = useRef<number>(liveNow.totalMinutes);
  useEffect(() => {
    if (!user) return;
    if (liveNow.totalMinutes !== lastMinuteRef.current) {
      lastMinuteRef.current = liveNow.totalMinutes;
      // Refresh progress when a task just ended
      const justEnded = todayTasks.some(
        (t) => timeToMinutes(t.endTime) === liveNow.totalMinutes,
      );
      if (justEnded) {
        void loadProgressAndToday(effectiveTimezone);
      }
    }
  }, [liveNow.totalMinutes, todayTasks, user, loadProgressAndToday, effectiveTimezone]);

  return (
    <PlannerContext.Provider
      value={{
        categories,
        tasks: mergedTasks,
        todayTasks,
        dailyProgress,
        weeklyProgress,
        notificationPrefs,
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
        loadRange,
        refreshAll,
        createTask,
        updateTask,
        deleteTask,
        duplicateTask,
        toggleCompletion,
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
