import { Bell, Coffee, Copy, Repeat, Trash2, Utensils, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { usePlanner, type TaskPayload } from '../context/PlannerContext';
import type { TaskOccurrence } from '../types';
import {
  DAY_NAMES_SHORT,
  formatTime12h,
  getDayOfWeek,
  minutesToTimeHHMM,
  timeToMinutes,
} from '../utils/date';
import { ConfirmDialog } from './ConfirmDialog';

export interface TaskModalInitialState {
  mode: 'create' | 'edit';
  task?: TaskOccurrence;
  startDate?: string;
  startTime?: string;
  endTime?: string;
  defaultKind?: 'work' | 'lunch' | 'break';
}

interface TaskModalProps {
  open: boolean;
  initial: TaskModalInitialState | null;
  onClose: () => void;
}

const PASTEL_PALETTE = [
  '#93C5FD', // Doraemon Sky
  '#7DD3FC', // Soft Cyan
  '#F9A8D4', // Pastel Pink
  '#FDE68A', // Bell Yellow
  '#FED7AA', // Peach Break
  '#86EFAC', // Mint Green
  '#C4B5FD', // Lavender
  '#FDA4AF', // Soft Rose
  '#CBD5E1', // Calm Slate
];

const QUICK_DURATIONS = [
  { label: '15m', minutes: 15 },
  { label: '25m', minutes: 25 },
  { label: '30m', minutes: 30 },
  { label: '45m', minutes: 45 },
  { label: '1h', minutes: 60 },
  { label: '1.5h', minutes: 90 },
  { label: '2h', minutes: 120 },
  { label: '3h', minutes: 180 },
];

function buildFiveMinuteOptions(minMinutes: number, maxMinutes: number): string[] {
  const opts: string[] = [];
  for (let m = minMinutes; m <= maxMinutes; m += 5) {
    opts.push(minutesToTimeHHMM(m));
  }
  return opts;
}

export function TaskModal({ open, initial, onClose }: TaskModalProps) {
  const { categories, createTask, updateTask, deleteTask, duplicateTask, toggleCompletion } =
    usePlanner();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const formId = useId();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [categoryId, setCategoryId] = useState<string>('');
  const [color, setColor] = useState('#93C5FD');
  const [sessionKind, setSessionKind] = useState<'work' | 'lunch' | 'break'>('work');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(5);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>([]);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [allowOverlap, setAllowOverlap] = useState(false);
  const [editScope, setEditScope] = useState<'single' | 'series'>('single');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !initial) return;
    setError(null);
    setConfirmDeleteOpen(false);

    if (initial.mode === 'edit' && initial.task) {
      const t = initial.task;
      setTitle(t.title);
      setDescription(t.description || '');
      setStartDate(t.startDate);
      setStartTime(t.startTime);
      setEndTime(t.endTime);
      setCategoryId(t.categoryId || '');
      setColor(t.color);
      setSessionKind(t.sessionKind);
      setReminderEnabled(t.reminderEnabled);
      setReminderMinutesBefore(t.reminderMinutesBefore);
      setIsRecurring(t.isRecurring);
      setRecurrenceDays(
        t.recurrenceDaysOfWeek.length > 0
          ? t.recurrenceDaysOfWeek
          : [getDayOfWeek(t.occurrenceDate)],
      );
      setRecurrenceEndDate(t.recurrenceEndDate || '');
      setAllowOverlap(t.allowOverlap);
      setEditScope('single');
    } else {
      const baseDate = initial.startDate || new Date().toISOString().slice(0, 10);
      const kind = initial.defaultKind || 'work';
      const matchingCat =
        categories.find((c) => c.kind === kind) || categories[0];

      setTitle(
        kind === 'lunch' ? 'Lunch Break' : kind === 'break' ? 'Short Refresh Break' : '',
      );
      setDescription('');
      setStartDate(baseDate);
      setStartTime(initial.startTime || '09:00');
      setEndTime(initial.endTime || '10:00');
      setCategoryId(matchingCat?.id || '');
      setColor(matchingCat?.color || '#93C5FD');
      setSessionKind(kind);
      setReminderEnabled(true);
      setReminderMinutesBefore(5);
      setIsRecurring(false);
      setRecurrenceDays([getDayOfWeek(baseDate)]);
      setRecurrenceEndDate('');
      setAllowOverlap(false);
      setEditScope('single');
    }
  }, [open, initial, categories]);

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    const cat = categories.find((c) => c.id === nextCatId);
    if (cat) {
      setColor(cat.color);
      setSessionKind(cat.kind);
    }
  };

  const applyQuickPreset = (kind: 'work' | 'lunch' | 'break') => {
    const cat = categories.find((c) => c.kind === kind);
    setSessionKind(kind);
    if (cat) {
      setCategoryId(cat.id);
      setColor(cat.color);
    } else {
      setColor(kind === 'lunch' ? '#FDE68A' : kind === 'break' ? '#FED7AA' : '#93C5FD');
    }
    if (kind === 'lunch') {
      if (!title.trim() || title === 'Short Refresh Break') setTitle('Lunch Break');
      const sMin = timeToMinutes(startTime);
      setEndTime(minutesToTimeHHMM(Math.min(24 * 60, sMin + 60)));
    } else if (kind === 'break') {
      if (!title.trim() || title === 'Lunch Break') setTitle('Short Refresh Break');
      const sMin = timeToMinutes(startTime);
      setEndTime(minutesToTimeHHMM(Math.min(24 * 60, sMin + 30)));
    }
  };

  const applyDuration = (minutes: number) => {
    const sMin = timeToMinutes(startTime);
    const nextEnd = Math.min(24 * 60, sMin + minutes);
    setEndTime(minutesToTimeHHMM(nextEnd));
  };

  const nudgeTime = (field: 'start' | 'end', delta: number) => {
    if (field === 'start') {
      const next = Math.max(0, Math.min(23 * 60 + 55, timeToMinutes(startTime) + delta));
      const nextStr = minutesToTimeHHMM(next);
      setStartTime(nextStr);
      if (timeToMinutes(endTime) <= next) {
        setEndTime(minutesToTimeHHMM(Math.min(24 * 60, next + 30)));
      }
    } else {
      const minAllowed = timeToMinutes(startTime) + 5;
      const next = Math.max(minAllowed, Math.min(24 * 60, timeToMinutes(endTime) + delta));
      setEndTime(minutesToTimeHHMM(next));
    }
  };

  const startOptions = useMemo(() => {
    const base = buildFiveMinuteOptions(0, 23 * 60 + 55);
    if (startTime && !base.includes(startTime)) base.push(startTime);
    return base.sort();
  }, [startTime]);

  const endOptions = useMemo(() => {
    const base = buildFiveMinuteOptions(5, 24 * 60);
    if (endTime && !base.includes(endTime)) base.push(endTime);
    return base.sort();
  }, [endTime]);

  const toggleDay = (dow: number) => {
    setRecurrenceDays((prev) => {
      if (prev.includes(dow)) {
        return prev.length === 1 ? prev : prev.filter((d) => d !== dow);
      }
      return [...prev, dow].sort();
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setError('End time must be after start time.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: TaskPayload = {
        title: title.trim(),
        description: description.trim() || null,
        startDate,
        endDate: startDate,
        startTime,
        endTime,
        categoryId: categoryId || null,
        color,
        sessionKind,
        reminderEnabled,
        reminderMinutesBefore,
        isRecurring,
        recurrenceDaysOfWeek: isRecurring ? recurrenceDays : undefined,
        recurrenceEndDate: isRecurring && recurrenceEndDate ? recurrenceEndDate : null,
        allowOverlap,
      };

      if (initial?.mode === 'edit' && initial.task) {
        await updateTask(initial.task.taskId, {
          ...payload,
          editScope: initial.task.isRecurring ? editScope : undefined,
          occurrenceDate: initial.task.occurrenceDate,
        });
      } else {
        await createTask(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDuplicate = async () => {
    if (!initial?.task) return;
    setSubmitting(true);
    setError(null);
    try {
      await duplicateTask(initial.task.taskId, initial.task.occurrenceDate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to duplicate task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async (scope: 'single' | 'series') => {
    if (!initial?.task) return;
    setConfirmDeleteOpen(false);
    setSubmitting(true);
    setError(null);
    try {
      await deleteTask(initial.task.taskId, scope, initial.task.occurrenceDate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete task.');
    } finally {
      setSubmitting(false);
    }
  };

  const pressedOutsideRef = useRef(false);
  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={onClose}
        onPointerDown={(e) => {
          pressedOutsideRef.current = isOutside(e);
        }}
        onPointerUp={(e) => {
          if (pressedOutsideRef.current && isOutside(e)) onClose();
        }}
        className="w-full max-w-lg rounded-3xl"
      >
        <div className="bg-white rounded-3xl shadow-2xl border border-sky-100 overflow-hidden">
          <div className="bg-gradient-to-r from-[#EBF6FF] to-[#FFF4F8] px-6 py-4 flex items-center justify-between border-b border-sky-100">
            <h1 id={titleId} className="text-lg font-extrabold text-slate-800">
              {initial?.mode === 'edit' ? 'Edit Scheduled Session' : 'Schedule New Session'}
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close session modal"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-white/80 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            id={formId}
            onSubmit={(e) => void handleSubmit(e)}
            className="p-6 space-y-4 max-h-[78dvh] overflow-y-auto planner-scroll"
          >
            {error && (
              <div
                role="alert"
                className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium"
              >
                {error}
              </div>
            )}

            {/* Quick session type presets */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyQuickPreset('work')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  sessionKind === 'work'
                    ? 'bg-sky-500 text-white border-sky-500'
                    : 'bg-sky-50 text-sky-700 border-sky-100 hover:bg-sky-100'
                }`}
              >
                Study / Task
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('lunch')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  sessionKind === 'lunch'
                    ? 'bg-amber-400 text-amber-950 border-amber-400'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <Utensils className="w-3.5 h-3.5" />
                Lunch Preset
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('break')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  sessionKind === 'break'
                    ? 'bg-orange-400 text-white border-orange-400'
                    : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
                }`}
              >
                <Coffee className="w-3.5 h-3.5" />
                Short Break
              </button>
            </div>

            {initial?.mode === 'edit' && initial.task?.isRecurring && (
              <fieldset className="rounded-2xl bg-sky-50/70 border border-sky-100 p-3">
                <legend className="text-xs font-bold text-sky-800 px-1">
                  Recurring Session Edit Scope
                </legend>
                <div className="flex flex-wrap gap-4 mt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="editScope"
                      value="single"
                      checked={editScope === 'single'}
                      onChange={() => setEditScope('single')}
                      className="accent-sky-500"
                    />
                    Only this date ({initial.task.occurrenceDate})
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="editScope"
                      value="series"
                      checked={editScope === 'series'}
                      onChange={() => setEditScope('series')}
                      className="accent-sky-500"
                    />
                    Entire recurring series
                  </label>
                </div>
              </fieldset>
            )}

            <div>
              <label htmlFor={`${formId}-title`} className="block text-xs font-bold text-slate-700 mb-1">
                Task Title <span className="text-rose-500">*</span>
              </label>
              <input
                id={`${formId}-title`}
                name="title"
                type="text"
                autoFocus
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Data Structures Practice"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor={`${formId}-date`} className="block text-xs font-bold text-slate-700 mb-1">
                  Date
                </label>
                <input
                  id={`${formId}-date`}
                  name="startDate"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor={`${formId}-start`} className="text-xs font-bold text-slate-700">
                    Start (5m)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => nudgeTime('start', -5)}
                      className="px-1.5 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-[10px] font-bold text-sky-700"
                    >
                      -5m
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeTime('start', 5)}
                      className="px-1.5 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-[10px] font-bold text-sky-700"
                    >
                      +5m
                    </button>
                  </div>
                </div>
                <select
                  id={`${formId}-start`}
                  name="startTime"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold"
                >
                  {startOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {formatTime12h(opt)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor={`${formId}-end`} className="text-xs font-bold text-slate-700">
                    End (5m)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => nudgeTime('end', -5)}
                      className="px-1.5 py-0.5 rounded bg-pink-50 hover:bg-pink-100 text-[10px] font-bold text-pink-700"
                    >
                      -5m
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeTime('end', 5)}
                      className="px-1.5 py-0.5 rounded bg-pink-50 hover:bg-pink-100 text-[10px] font-bold text-pink-700"
                    >
                      +5m
                    </button>
                  </div>
                </div>
                <select
                  id={`${formId}-end`}
                  name="endTime"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold"
                >
                  {endOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt === '24:00' ? '12:00 AM (Midnight)' : formatTime12h(opt)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Flexible duration quick pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 mr-1">Quick duration:</span>
              {QUICK_DURATIONS.map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => applyDuration(d.minutes)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-sky-700 text-xs font-semibold transition-colors"
                >
                  {d.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={`${formId}-cat`} className="block text-xs font-bold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  id={`${formId}-cat`}
                  name="categoryId"
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1">Block Color</span>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {PASTEL_PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      aria-label={`Select color ${hex}`}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        color.toUpperCase() === hex
                          ? 'border-slate-800 scale-110'
                          : 'border-white shadow-sm hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom color picker"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-7 h-7 rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor={`${formId}-desc`} className="block text-xs font-bold text-slate-700 mb-1">
                Notes / Description (optional)
              </label>
              <textarea
                id={`${formId}-desc`}
                name="description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Topics to cover, chapters, or helpful reminders..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
              />
            </div>

            {/* Reminders */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor={`${formId}-rem`}
                  className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-sky-500" />
                  Enable reminders for this session
                </label>
                <input
                  id={`${formId}-rem`}
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className="w-4 h-4 accent-sky-500 rounded"
                />
              </div>

              {reminderEnabled && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <label htmlFor={`${formId}-rem-min`} className="text-xs text-slate-600">
                    Notify before start:
                  </label>
                  <select
                    id={`${formId}-rem-min`}
                    value={reminderMinutesBefore}
                    onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                  >
                    <option value={0}>At start time only</option>
                    <option value={5}>5 minutes before</option>
                    <option value={10}>10 minutes before</option>
                    <option value={15}>15 minutes before</option>
                    <option value={30}>30 minutes before</option>
                  </select>
                </div>
              )}
            </div>

            {/* Weekly Recurrence */}
            {(!initial?.task?.isException) && (
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor={`${formId}-rec`}
                    className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <Repeat className="w-4 h-4 text-pink-500" />
                    Repeat weekly
                  </label>
                  <input
                    id={`${formId}-rec`}
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    disabled={initial?.mode === 'edit' && Boolean(initial.task?.isRecurring)}
                    className="w-4 h-4 accent-pink-500 rounded"
                  />
                </div>

                {isRecurring && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {DAY_NAMES_SHORT.map((dayLabel, idx) => {
                        const active = recurrenceDays.includes(idx);
                        return (
                          <button
                            key={dayLabel}
                            type="button"
                            onClick={() => toggleDay(idx)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                              active
                                ? 'bg-pink-500 text-white border-pink-500'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-pink-50'
                            }`}
                          >
                            {dayLabel}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor={`${formId}-rec-end`} className="text-xs text-slate-600">
                        Repeat until (optional):
                      </label>
                      <input
                        id={`${formId}-rec-end`}
                        type="date"
                        value={recurrenceEndDate}
                        onChange={(e) => setRecurrenceEndDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-slate-500">
              <label htmlFor={`${formId}-overlap`} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  id={`${formId}-overlap`}
                  type="checkbox"
                  checked={allowOverlap}
                  onChange={(e) => setAllowOverlap(e.target.checked)}
                  className="accent-sky-500 rounded"
                />
                Allow overlap with other sessions (off by default)
              </label>

              {initial?.mode === 'edit' && initial.task && (
                <button
                  type="button"
                  onClick={() => {
                    void toggleCompletion(initial.task!, !initial.task!.completed);
                    onClose();
                  }}
                  className="font-bold text-emerald-600 hover:underline"
                >
                  {initial.task.completed ? 'Mark Incomplete' : 'Mark Completed'}
                </button>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
              {initial?.mode === 'edit' && initial.task ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDuplicate()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicate
                  </button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#3B9AE1] hover:bg-[#2B86D6] shadow-sm disabled:opacity-60 transition-colors"
                >
                  {submitting
                    ? 'Saving...'
                    : initial?.mode === 'edit'
                    ? 'Save Changes'
                    : 'Add Session'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </dialog>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this session?"
        message={
          initial?.task?.isRecurring
            ? `This is a recurring session. Would you like to delete only ${initial.task.occurrenceDate} or the entire recurring series?`
            : `Are you sure you want to delete "${initial?.task?.title}"?`
        }
        confirmLabel={initial?.task?.isRecurring ? 'Delete Entire Series' : 'Delete Session'}
        secondaryAction={
          initial?.task?.isRecurring
            ? {
                label: 'Delete Only This Date',
                onClick: () => void handleConfirmDelete('single'),
              }
            : undefined
        }
        onConfirm={() =>
          void handleConfirmDelete(initial?.task?.isRecurring ? 'series' : 'single')
        }
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
