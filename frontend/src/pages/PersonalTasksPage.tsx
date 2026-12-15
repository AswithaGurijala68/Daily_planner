import {
  AlarmClock,
  Bell,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MissPravsAvatar, PocketBellIcon, TimeMachineIcon } from '../components/DoraemonDecor';
import { usePlanner } from '../context/PlannerContext';
import type { PersonalTask } from '../types';
import {
  addDays,
  formatReadableDate,
  formatTime12h,
  minutesToTimeHHMM,
  timeToMinutes,
} from '../utils/date';

export function PersonalTasksPage() {
  const {
    personalTasks,
    liveNow,
    createPersonalTask,
    updatePersonalTask,
    togglePersonalTaskStatus,
    remindPersonalTaskAgain,
    deletePersonalTask,
  } = usePlanner();

  const [searchParams, setSearchParams] = useSearchParams();

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PersonalTask | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(liveNow.date);
  const [reminderTime, setReminderTime] = useState('18:00');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // "Remind Me Again" dialog state
  const [snoozeTarget, setSnoozeTarget] = useState<PersonalTask | null>(null);
  const [snoozeDate, setSnoozeDate] = useState(liveNow.date);
  const [snoozeTime, setSnoozeTime] = useState('19:00');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<PersonalTask | null>(null);

  const formDialogRef = useRef<HTMLDialogElement>(null);
  const snoozeDialogRef = useRef<HTMLDialogElement>(null);
  const formTitleId = useId();
  const snoozeTitleId = useId();

  useEffect(() => {
    const dialog = formDialogRef.current;
    if (!dialog) return;
    if (formOpen && !dialog.open) dialog.showModal();
    else if (!formOpen && dialog.open) dialog.close();
  }, [formOpen]);

  useEffect(() => {
    const dialog = snoozeDialogRef.current;
    if (!dialog) return;
    if (snoozeTarget && !dialog.open) dialog.showModal();
    else if (!snoozeTarget && dialog.open) dialog.close();
  }, [snoozeTarget]);

  // Handle Service Worker / Notification click deep-links (?action=complete|snooze&taskId=...)
  useEffect(() => {
    const action = searchParams.get('action');
    const taskId = searchParams.get('taskId');
    if (!action || !taskId || personalTasks.length === 0) return;

    const match = personalTasks.find((t) => t.id === taskId);
    if (!match) return;

    if (action === 'complete') {
      void togglePersonalTaskStatus(match.id, 'completed');
    } else if (action === 'snooze') {
      const nextMin = Math.min(23 * 60 + 55, liveNow.totalMinutes + 15);
      setSnoozeTarget(match);
      setSnoozeDate(liveNow.date);
      setSnoozeTime(minutesToTimeHHMM(nextMin));
    }

    setSearchParams({}, { replace: true });
  }, [searchParams, personalTasks, togglePersonalTaskStatus, liveNow.date, liveNow.totalMinutes, setSearchParams]);

  const openCreateModal = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setDueDate(liveNow.date);
    setReminderTime(minutesToTimeHHMM(Math.min(23 * 60 + 55, liveNow.totalMinutes + 30)));
    setReminderEnabled(true);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (task: PersonalTask) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setDueDate(task.dueDate);
    setReminderTime(task.reminderTime);
    setReminderEnabled(task.reminderEnabled);
    setFormError(null);
    setFormOpen(true);
  };

  const openSnoozeModal = (task: PersonalTask) => {
    const plus15 = liveNow.totalMinutes + 15;
    if (plus15 >= 24 * 60) {
      setSnoozeDate(addDays(liveNow.date, 1));
      setSnoozeTime('08:00');
    } else {
      setSnoozeDate(liveNow.date);
      setSnoozeTime(minutesToTimeHHMM(plus15));
    }
    setSnoozeTarget(task);
  };

  const applyQuickSnooze = async (minutesFromNow: number) => {
    if (!snoozeTarget) return;
    const total = liveNow.totalMinutes + minutesFromNow;
    const nextDate = total >= 24 * 60 ? addDays(liveNow.date, 1) : liveNow.date;
    const nextTime = minutesToTimeHHMM(total % (24 * 60));
    await remindPersonalTaskAgain(snoozeTarget.id, nextDate, nextTime);
    setSnoozeTarget(null);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a task title.');
      return;
    }
    if (!dueDate) {
      setFormError('Please choose a task date.');
      return;
    }
    if (!reminderTime || !/^\d{2}:\d{2}$/.test(reminderTime)) {
      setFormError('Please select a mandatory reminder time.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      if (editingTask) {
        await updatePersonalTask(editingTask.id, {
          title: title.trim(),
          description: description.trim() || null,
          dueDate,
          reminderTime,
          reminderEnabled,
        });
      } else {
        await createPersonalTask({
          title: title.trim(),
          description: description.trim() || null,
          dueDate,
          reminderTime,
          reminderEnabled,
        });
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save personal task.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSnooze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snoozeTarget) return;
    await remindPersonalTaskAgain(snoozeTarget.id, snoozeDate, snoozeTime);
    setSnoozeTarget(null);
  };

  const pendingList = useMemo(
    () => personalTasks.filter((t) => t.status === 'pending'),
    [personalTasks],
  );
  const completedList = useMemo(
    () => personalTasks.filter((t) => t.status === 'completed'),
    [personalTasks],
  );

  const isOverdue = (t: PersonalTask) => {
    if (t.status === 'completed') return false;
    if (t.dueDate < liveNow.date) return true;
    if (t.dueDate === liveNow.date && timeToMinutes(t.reminderTime) < liveNow.totalMinutes) {
      return true;
    }
    return false;
  };

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto space-y-5">
      {/* Header Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-[#EAF5FF] via-white to-[#FFF0F6] border border-sky-100 shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <MissPravsAvatar character="dorami" className="w-14 h-14 shrink-0" />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 flex items-center gap-2">
              <PocketBellIcon className="w-5 h-5" />
              Personal Tasks &amp; Reminders
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Everyday reminders like taking medicine, calling a friend, drinking water, or errands — with background Web Push alerts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#3B9AE1] to-[#56B4F9] hover:from-[#2478CC] hover:to-[#3B9AE1] text-white text-xs sm:text-sm font-bold shadow-sm shadow-sky-200"
        >
          <Plus className="w-4 h-4" />
          New Personal Reminder
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Pending Personal Tasks */}
        <section className="lg:col-span-7 rounded-3xl bg-white border border-sky-100 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#3B9AE1]" />
              Pending Reminders ({pendingList.length})
            </h2>
          </div>

          {pendingList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-sky-200 bg-[#F8FBFF] p-8 text-center">
              <p className="text-sm font-bold text-slate-700">No pending personal reminders</p>
              <p className="mt-1 text-xs text-slate-500">
                Add reminders for medicine, errands, water breaks, or phone calls.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Reminder
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {pendingList.map((task) => {
                const overdue = isOverdue(task);
                return (
                  <li
                    key={task.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      overdue
                        ? 'bg-rose-50/40 border-rose-200'
                        : 'bg-[#F8FBFF] border-sky-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-slate-800">{task.title}</h3>
                          {overdue && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                              Due / Overdue
                            </span>
                          )}
                          {!task.reminderEnabled && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">
                              Reminder Paused
                            </span>
                          )}
                        </div>
                        {task.description && (
                          <p className="mt-1 text-xs text-slate-600">{task.description}</p>
                        )}
                        <p className="mt-1.5 text-xs font-bold text-sky-700 inline-flex items-center gap-1.5">
                          <AlarmClock className="w-3.5 h-3.5" />
                          {formatReadableDate(task.dueDate)} at {formatTime12h(task.reminderTime)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void togglePersonalTaskStatus(task.id, 'completed')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark as Completed
                        </button>
                        <button
                          type="button"
                          onClick={() => openSnoozeModal(task)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold"
                        >
                          <TimeMachineIcon className="w-3.5 h-3.5" />
                          Remind Me Again
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(task)}
                          aria-label={`Edit ${task.title}`}
                          className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-sky-600"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(task)}
                          aria-label={`Delete ${task.title}`}
                          className="p-2 rounded-xl bg-white border border-slate-200 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Completed Personal Tasks */}
        <section className="lg:col-span-5 rounded-3xl bg-white border border-pink-100 shadow-sm p-5 space-y-3">
          <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Completed Personal Tasks ({completedList.length})
          </h2>

          {completedList.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              Completed personal tasks will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {completedList.map((task) => (
                <li key={task.id} className="py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-400 line-through truncate">
                      {task.title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatReadableDate(task.dueDate)} • {formatTime12h(task.reminderTime)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void togglePersonalTaskStatus(task.id, 'pending')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reopen
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(task)}
                      aria-label={`Delete ${task.title}`}
                      className="p-1.5 rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Create / Edit Personal Task Native Dialog */}
      <dialog
        ref={formDialogRef}
        aria-labelledby={formTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={() => setFormOpen(false)}
        className="w-full max-w-md rounded-3xl"
      >
        <div className="bg-white rounded-3xl shadow-2xl border border-sky-100 overflow-hidden">
          <div className="bg-gradient-to-r from-[#EAF5FF] to-[#FFF2F7] px-6 py-4 flex items-center justify-between border-b border-sky-100">
            <h1 id={formTitleId} className="text-lg font-extrabold text-slate-800">
              {editingTask ? 'Edit Personal Task' : 'New Personal Task & Reminder'}
            </h1>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close modal"
              className="p-1.5 rounded-xl text-slate-500 hover:bg-white/80"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSaveTask(e)} className="p-6 space-y-4">
            {formError && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="pt-title" className="block text-xs font-bold text-slate-700 mb-1">
                Task Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="pt-title"
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Take medicine / Call friend"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
              />
            </div>

            <div>
              <label htmlFor="pt-desc" className="block text-xs font-bold text-slate-700 mb-1">
                Description (optional)
              </label>
              <textarea
                id="pt-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Any helpful details..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pt-date" className="block text-xs font-bold text-slate-700 mb-1">
                  Task Date <span className="text-rose-500">*</span>
                </label>
                <input
                  id="pt-date"
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
                />
              </div>
              <div>
                <label htmlFor="pt-time" className="block text-xs font-bold text-slate-700 mb-1">
                  Reminder Time <span className="text-rose-500">*</span>
                </label>
                <input
                  id="pt-time"
                  type="time"
                  required
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl bg-sky-50/70 px-3.5 py-2.5 text-xs font-bold text-slate-700 cursor-pointer">
              <span>Send notification &amp; Web Push alert</span>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="w-4 h-4 accent-sky-500"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white text-xs font-bold"
              >
                {submitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Reminder'}
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* "Remind Me Again" Time Machine Dialog */}
      <dialog
        ref={snoozeDialogRef}
        aria-labelledby={snoozeTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={() => setSnoozeTarget(null)}
        className="w-full max-w-md rounded-3xl"
      >
        {snoozeTarget && (
          <div className="bg-white rounded-3xl shadow-2xl border border-amber-200 overflow-hidden">
            <div className="bg-gradient-to-r from-[#FFFBEB] to-[#EAF5FF] px-6 py-4 flex items-center justify-between border-b border-amber-100">
              <h1 id={snoozeTitleId} className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
                <TimeMachineIcon className="w-5 h-5" />
                Remind Me Again
              </h1>
              <button
                type="button"
                onClick={() => setSnoozeTarget(null)}
                aria-label="Close remind again dialog"
                className="p-1.5 rounded-xl text-slate-500 hover:bg-white/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleConfirmSnooze(e)} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                Choose when Doraemon should remind you again for{' '}
                <strong className="text-slate-800">"{snoozeTarget.title}"</strong>:
              </p>

              <div className="flex flex-wrap gap-2">
                {[
                  { label: '+15 min', min: 15 },
                  { label: '+30 min', min: 30 },
                  { label: '+1 hour', min: 60 },
                  { label: '+2 hours', min: 120 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => void applyQuickSnooze(opt.min)}
                    className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-extrabold"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label htmlFor="sn-date" className="block text-xs font-bold text-slate-700 mb-1">
                    Custom Date
                  </label>
                  <input
                    id="sn-date"
                    type="date"
                    required
                    value={snoozeDate}
                    onChange={(e) => setSnoozeDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sn-time" className="block text-xs font-bold text-slate-700 mb-1">
                    Custom Time
                  </label>
                  <input
                    id="sn-time"
                    type="time"
                    required
                    value={snoozeTime}
                    onChange={(e) => setSnoozeTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSnoozeTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white text-xs font-bold"
                >
                  Save New Reminder
                </button>
              </div>
            </form>
          </div>
        )}
      </dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete personal reminder?"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) void deletePersonalTask(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
