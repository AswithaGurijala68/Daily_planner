import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnywhereDoorIcon, MissPravsAvatar } from '../components/DoraemonDecor';
import type { TaskModalInitialState } from '../components/TaskModal';
import { usePlanner } from '../context/PlannerContext';
import type { TaskOccurrence } from '../types';
import {
  addDays,
  formatFullDate,
  formatReadableDate,
  formatTime12h,
  getSundayOfWeek,
  timeToMinutes,
} from '../utils/date';

export function PendingTasksPage({
  onOpenTaskModal,
}: {
  onOpenTaskModal: (initial: TaskModalInitialState) => void;
}) {
  const { tasks, liveNow, loadRange, toggleCompletion } = usePlanner();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [rangeWindow, setRangeWindow] = useState<'30d' | '90d'>('30d');

  // Load past 30 days through upcoming 30/90 days from unified MySQL tasks
  const startDate = useMemo(() => addDays(liveNow.date, -30), [liveNow.date]);
  const endDate = useMemo(
    () => addDays(liveNow.date, rangeWindow === '30d' ? 30 : 90),
    [liveNow.date, rangeWindow],
  );

  useEffect(() => {
    void loadRange(startDate, endDate);
  }, [startDate, endDate, loadRange]);

  const pendingTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.completed)
      .sort((a, b) => {
        if (a.occurrenceDate !== b.occurrenceDate) {
          return a.occurrenceDate.localeCompare(b.occurrenceDate);
        }
        return a.startTime.localeCompare(b.startTime);
      });
  }, [tasks]);

  const isTaskOverdue = (t: TaskOccurrence): boolean => {
    if (t.occurrenceDate < liveNow.date) return true;
    if (t.occurrenceDate === liveNow.date && timeToMinutes(t.endTime) <= liveNow.totalMinutes) {
      return true;
    }
    return false;
  };

  // Group Day-wise
  const dayGroups = useMemo(() => {
    const map = new Map<string, TaskOccurrence[]>();
    for (const t of pendingTasks) {
      const arr = map.get(t.occurrenceDate) || [];
      arr.push(t);
      map.set(t.occurrenceDate, arr);
    }
    return Array.from(map.entries()).map(([date, items]) => ({
      date,
      label: formatFullDate(date),
      items,
      overdueCount: items.filter(isTaskOverdue).length,
    }));
  }, [pendingTasks, liveNow.date, liveNow.totalMinutes]);

  // Group Week-wise (Sunday..Saturday weeks)
  const weekGroups = useMemo(() => {
    const map = new Map<string, TaskOccurrence[]>();
    for (const t of pendingTasks) {
      const sunday = getSundayOfWeek(t.occurrenceDate);
      const arr = map.get(sunday) || [];
      arr.push(t);
      map.set(sunday, arr);
    }
    return Array.from(map.entries()).map(([weekStart, items], idx) => {
      const weekEnd = addDays(weekStart, 6);
      return {
        weekNumber: idx + 1,
        weekStart,
        weekEnd,
        items,
        overdueCount: items.filter(isTaskOverdue).length,
      };
    });
  }, [pendingTasks, liveNow.date, liveNow.totalMinutes]);

  const totalOverdue = pendingTasks.filter(isTaskOverdue).length;

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto space-y-5">
      {/* Header Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-[#EAF5FF] via-white to-[#FFF2F7] border border-sky-100 shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <MissPravsAvatar character="nobita" className="w-14 h-14 shrink-0" />
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">
              Pending Tasks Tracker
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {pendingTasks.length} unfinished {pendingTasks.length === 1 ? 'task' : 'tasks'}
              {totalOverdue > 0 ? ` (${totalOverdue} overdue/missed)` : ''} • Synchronized live with Weekly &amp; Monthly Planners
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-sky-50 border border-sky-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                viewMode === 'day'
                  ? 'bg-[#56B4F9] text-white shadow-xs'
                  : 'text-slate-600 hover:text-sky-700'
              }`}
            >
              Day-wise List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                viewMode === 'week'
                  ? 'bg-[#56B4F9] text-white shadow-xs'
                  : 'text-slate-600 hover:text-sky-700'
              }`}
            >
              Week-wise List
            </button>
          </div>

          <select
            aria-label="Date horizon"
            value={rangeWindow}
            onChange={(e) => setRangeWindow(e.target.value as '30d' | '90d')}
            className="px-3 py-2 rounded-xl bg-white border border-sky-100 text-xs font-bold text-slate-700"
          >
            <option value="30d">± 30 Days</option>
            <option value="90d">Past 30d + Next 90d</option>
          </select>
        </div>
      </section>

      {pendingTasks.length === 0 ? (
        <div className="rounded-3xl bg-white border border-sky-100 shadow-sm p-10 text-center space-y-3">
          <MissPravsAvatar character="doraemon" className="w-20 h-20 mx-auto" />
          <h2 className="text-lg font-extrabold text-slate-800">
            Zero pending tasks in this window!
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Everything scheduled is checked off. Take a well-deserved break or plan next week!
          </p>
          <button
            type="button"
            onClick={() => navigate('/weekly')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#3B9AE1] text-white text-xs font-bold"
          >
            <CalendarDays className="w-4 h-4" />
            Open Weekly Planner
          </button>
        </div>
      ) : viewMode === 'day' ? (
        /* Day-wise Pending List */
        <div className="space-y-4">
          {dayGroups.map((group) => (
            <section
              key={group.date}
              className="rounded-3xl bg-white border border-sky-100 shadow-sm p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-slate-800">{group.label}</h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold">
                    {group.items.length} Pending {group.items.length === 1 ? 'Task' : 'Tasks'}
                  </span>
                  {group.overdueCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-extrabold">
                      <AlertTriangle className="w-3 h-3" />
                      {group.overdueCount} Overdue
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/weekly?date=${group.date}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-xs font-bold"
                >
                  <AnywhereDoorIcon className="w-3.5 h-3.5" />
                  Jump to Day
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              <ul className="divide-y divide-slate-100">
                {group.items.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <li
                      key={task.occurrenceId}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-8 rounded-full shrink-0"
                          style={{ backgroundColor: task.color }}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-800 truncate">
                              {task.title}
                            </p>
                            {overdue ? (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                                Missed / Overdue
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                                Pending
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 inline-flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            {formatTime12h(task.startTime)} – {formatTime12h(task.endTime)}
                            {task.categoryName ? ` • ${task.categoryName}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void toggleCompletion(task, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenTaskModal({ mode: 'edit', task })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit / Reschedule
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        /* Week-wise Pending List */
        <div className="space-y-4">
          {weekGroups.map((group) => (
            <section
              key={group.weekStart}
              className="rounded-3xl bg-white border border-sky-100 shadow-sm p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-slate-800">
                    Week {group.weekNumber} ({formatReadableDate(group.weekStart)} –{' '}
                    {formatReadableDate(group.weekEnd)})
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold">
                    {group.items.length} Pending {group.items.length === 1 ? 'Task' : 'Tasks'}
                  </span>
                  {group.overdueCount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-extrabold">
                      {group.overdueCount} Overdue
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/weekly?date=${group.weekStart}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-xs font-bold"
                >
                  <AnywhereDoorIcon className="w-3.5 h-3.5" />
                  Open Week in Planner
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              <ul className="divide-y divide-slate-100">
                {group.items.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <li
                      key={task.occurrenceId}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-8 rounded-full shrink-0"
                          style={{ backgroundColor: task.color }}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-800 truncate">
                              {task.title}
                            </p>
                            {overdue && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                                Overdue
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {formatReadableDate(task.occurrenceDate)} • {formatTime12h(task.startTime)} –{' '}
                            {formatTime12h(task.endTime)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void toggleCompletion(task, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenTaskModal({ mode: 'edit', task })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Reschedule
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
