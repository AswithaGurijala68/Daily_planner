import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AnywhereDoorIcon, TimeMachineIcon } from '../components/DoraemonDecor';
import type { TaskModalInitialState } from '../components/TaskModal';
import { usePlanner } from '../context/PlannerContext';
import type { TaskOccurrence } from '../types';
import {
  formatReadableDate,
  formatTime12h,
  getCalendarWeeksForMonthInYear,
  MONTH_NAMES,
  parsePlainDate,
  type MonthCalendarWeek,
} from '../utils/date';

interface ExpandedWeekCell {
  monthIndex: number; // 1..12
  monthName: string;
  week: MonthCalendarWeek;
}

export function MonthlyPlannerPage({
  onOpenTaskModal,
}: {
  onOpenTaskModal: (initial: TaskModalInitialState) => void;
}) {
  const { tasks, liveNow, loadRange, toggleCompletion, deleteTask } = usePlanner();
  const navigate = useNavigate();

  const initialYear = parsePlainDate(liveNow.date).year;
  const [year, setYear] = useState<number>(initialYear);
  const [expandedCell, setExpandedCell] = useState<ExpandedWeekCell | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskOccurrence | null>(null);

  const weekDialogRef = useRef<HTMLDialogElement>(null);
  const weekDialogTitleId = useId();

  useEffect(() => {
    void loadRange(`${year}-01-01`, `${year}-12-31`);
  }, [year, loadRange]);

  useEffect(() => {
    const dialog = weekDialogRef.current;
    if (!dialog) return;
    if (expandedCell && !dialog.open) {
      dialog.showModal();
    } else if (!expandedCell && dialog.open) {
      dialog.close();
    }
  }, [expandedCell]);

  // Compute calendar weeks for all 12 months of `year`
  const monthsWeeks = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => ({
      monthNumber: i + 1,
      monthName: MONTH_NAMES[i],
      weeks: getCalendarWeeksForMonthInYear(year, i + 1),
    }));
  }, [year]);

  // Dynamically determine max number of weeks (4, 5, or 6) across all 12 months in this year
  const maxWeeksInYear = useMemo(() => {
    return Math.max(4, ...monthsWeeks.map((m) => m.weeks.length));
  }, [monthsWeeks]);

  // Index tasks by date YYYY-MM-DD for O(1) lookup across 12 x 5/6 cells
  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskOccurrence[]>();
    for (const t of tasks) {
      const arr = map.get(t.occurrenceDate) || [];
      arr.push(t);
      map.set(t.occurrenceDate, arr);
    }
    return map;
  }, [tasks]);

  const yearOptions = useMemo(() => {
    const arr: number[] = [];
    for (let y = initialYear - 3; y <= initialYear + 5; y += 1) {
      arr.push(y);
    }
    return arr;
  }, [initialYear]);

  const getTasksForWeekCell = (week: MonthCalendarWeek): TaskOccurrence[] => {
    const items: TaskOccurrence[] = [];
    for (const d of week.datesInMonth) {
      const list = tasksByDate.get(d);
      if (list) items.push(...list);
    }
    return items;
  };

  const expandedWeekTasks = expandedCell ? getTasksForWeekCell(expandedCell.week) : [];

  return (
    <div className="flex-1 flex flex-col gap-3 min-h-0">
      {/* Compact Top Year Controls */}
      <div className="rounded-2xl bg-white/95 border border-sky-100 shadow-xs px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
            <TimeMachineIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-800 leading-tight">
              Monthly Yearly Overview — {year}
            </h1>
            <p className="text-[11px] text-slate-500">
              All 12 months (Week 1–{maxWeeksInYear}) • Click any cell to manage tasks or jump to its Weekly Timetable
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-sky-50 border border-sky-100 p-0.5">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              aria-label="Previous year"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:text-sky-700"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              aria-label="Select year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="px-2.5 py-1 rounded-lg bg-white border border-sky-100 text-xs font-extrabold text-slate-800"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              aria-label="Next year"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:text-sky-700"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              onOpenTaskModal({
                mode: 'create',
                startDate: liveNow.date,
                startTime: '09:00',
                endTime: '10:00',
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Task
          </button>
        </div>
      </div>

      {/* Yearly 12-Month x Week 1..4/5/6 Overview Table */}
      <div className="flex-1 rounded-2xl bg-white border border-sky-100 shadow-sm overflow-hidden flex flex-col min-h-0">
        <div className="flex-1 overflow-auto planner-scroll">
          <table className="w-full border-collapse min-w-[1440px] text-left">
            <caption className="visually-hidden">
              {year} Yearly Monthly Overview across January to December and Weeks 1 to {maxWeeksInYear}
            </caption>
            <thead className="sticky top-0 z-20 bg-gradient-to-r from-[#EAF5FF] via-[#F7FBFF] to-[#FFF2F7] border-b border-sky-200">
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-30 bg-[#EAF5FF] px-3 py-3 text-xs font-extrabold text-sky-900 uppercase tracking-wider border-r border-sky-200 w-24"
                >
                  Week
                </th>
                {monthsWeeks.map((m) => (
                  <th
                    key={m.monthNumber}
                    scope="col"
                    className="px-3 py-3 text-xs font-extrabold text-slate-800 border-r border-sky-100 min-w-[165px]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span>{m.monthName}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-sky-600 border border-sky-100">
                        {m.weeks.length}w
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100">
              {Array.from({ length: maxWeeksInYear }, (_, rowIdx) => {
                const weekNum = rowIdx + 1;
                return (
                  <tr key={weekNum} className="align-top hover:bg-sky-50/20">
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-[#F8FBFF] px-3 py-3 text-xs font-extrabold text-sky-800 border-r border-sky-200 whitespace-nowrap"
                    >
                      Week {weekNum}
                    </th>
                    {monthsWeeks.map((m) => {
                      const week = m.weeks[rowIdx];
                      if (!week) {
                        return (
                          <td
                            key={`${m.monthNumber}-${weekNum}`}
                            className="px-2.5 py-3 border-r border-slate-100 bg-slate-50/60 text-[11px] text-slate-300 text-center align-middle"
                          >
                            —
                          </td>
                        );
                      }

                      const cellTasks = getTasksForWeekCell(week);
                      const isCurrentWeek =
                        liveNow.date >= week.startDate && liveNow.date <= week.endDate;

                      return (
                        <td
                          key={`${m.monthNumber}-${weekNum}`}
                          className={`p-2 border-r border-slate-100 transition-colors ${
                            isCurrentWeek ? 'bg-[#EAF5FF]/60' : 'bg-white'
                          }`}
                        >
                          <div className="flex flex-col gap-1.5 min-h-[112px]">
                            <div className="flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCell({
                                    monthIndex: m.monthNumber,
                                    monthName: m.monthName,
                                    week,
                                  })
                                }
                                className="text-[11px] font-extrabold text-sky-700 hover:text-sky-900 hover:underline text-left"
                              >
                                Week {week.weekNumber} – {week.rangeLabel}
                              </button>
                              <button
                                type="button"
                                aria-label={`Add task in ${m.monthName} Week ${week.weekNumber}`}
                                onClick={() =>
                                  onOpenTaskModal({
                                    mode: 'create',
                                    startDate: week.startDate,
                                    startTime: '09:00',
                                    endTime: '10:00',
                                  })
                                }
                                className="p-1 rounded-lg text-sky-600 hover:bg-sky-100 transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {cellTasks.length === 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCell({
                                    monthIndex: m.monthNumber,
                                    monthName: m.monthName,
                                    week,
                                  })
                                }
                                className="flex-1 rounded-xl border border-dashed border-slate-200 hover:border-sky-300 text-[11px] text-slate-400 hover:text-sky-600 flex items-center justify-center p-2 transition-colors"
                              >
                                No tasks • Open week
                              </button>
                            ) : (
                              <ul className="space-y-1">
                                {cellTasks.slice(0, 4).map((t) => (
                                  <li
                                    key={t.occurrenceId}
                                    className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 border border-slate-100 text-[11px] bg-white shadow-2xs"
                                  >
                                    <button
                                      type="button"
                                      aria-label={`Toggle ${t.title}`}
                                      onClick={() => void toggleCompletion(t, !t.completed)}
                                      className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                                        t.completed
                                          ? 'bg-emerald-500 border-emerald-600 text-white'
                                          : 'border-slate-300 bg-white'
                                      }`}
                                    >
                                      {t.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                    </button>
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: t.color }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onOpenTaskModal({ mode: 'edit', task: t })}
                                      className={`truncate text-left flex-1 font-semibold ${
                                        t.completed ? 'line-through text-slate-400' : 'text-slate-700'
                                      }`}
                                    >
                                      {t.title}
                                    </button>
                                  </li>
                                ))}
                                {cellTasks.length > 4 && (
                                  <li>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedCell({
                                          monthIndex: m.monthNumber,
                                          monthName: m.monthName,
                                          week,
                                        })
                                      }
                                      className="w-full text-left px-1.5 py-0.5 text-[10px] font-bold text-pink-600 hover:underline"
                                    >
                                      +{cellTasks.length - 4} more tasks...
                                    </button>
                                  </li>
                                )}
                              </ul>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCell({
                                  monthIndex: m.monthNumber,
                                  monthName: m.monthName,
                                  week,
                                })
                              }
                              className="mt-auto text-[10px] font-bold text-slate-400 hover:text-sky-600 text-left"
                            >
                              {cellTasks.length} {cellTasks.length === 1 ? 'task' : 'tasks'} • Expand
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expanded Week Detail Native Dialog */}
      <dialog
        ref={weekDialogRef}
        aria-labelledby={weekDialogTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={() => setExpandedCell(null)}
        className="w-full max-w-2xl rounded-3xl"
      >
        {expandedCell && (
          <div className="bg-white rounded-3xl shadow-2xl border border-sky-100 overflow-hidden">
            <div className="bg-gradient-to-r from-[#EAF5FF] to-[#FFF2F7] px-6 py-4 flex items-center justify-between border-b border-sky-100">
              <div>
                <h1 id={weekDialogTitleId} className="text-lg font-extrabold text-slate-800">
                  {expandedCell.monthName} {year} — Week {expandedCell.week.weekNumber} (
                  {expandedCell.week.rangeLabel})
                </h1>
                <p className="text-xs text-slate-500">
                  Manage tasks for this week directly or open the full Sunday–Saturday timetable.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedCell(null)}
                aria-label="Close week details"
                className="p-2 rounded-xl text-slate-500 hover:bg-white/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70dvh] overflow-y-auto planner-scroll">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetSunday = expandedCell.week.calendarWeekSunday;
                    setExpandedCell(null);
                    navigate(`/weekly?date=${targetSunday}`);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-xs font-extrabold"
                >
                  <AnywhereDoorIcon className="w-4 h-4" />
                  Open Detailed Weekly Timetable
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onOpenTaskModal({
                      mode: 'create',
                      startDate: expandedCell.week.startDate,
                      startTime: '09:00',
                      endTime: '10:00',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  Add Task to Week
                </button>
              </div>

              {expandedWeekTasks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-sky-200 bg-[#F9FCFF] p-8 text-center text-sm text-slate-500">
                  No tasks scheduled during {expandedCell.week.rangeLabel}. Click "Add Task to Week" to schedule one!
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {expandedWeekTasks.map((t) => (
                    <li key={t.occurrenceId} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={t.completed}
                          onChange={(e) => void toggleCompletion(t, e.target.checked)}
                          aria-label={`Mark ${t.title} completed`}
                          className="w-4 h-4 accent-emerald-500 rounded shrink-0"
                        />
                        <span
                          className="w-3 h-8 rounded-full shrink-0"
                          style={{ backgroundColor: t.color }}
                        />
                        <button
                          type="button"
                          onClick={() => onOpenTaskModal({ mode: 'edit', task: t })}
                          className="text-left min-w-0"
                        >
                          <p
                            className={`text-sm font-bold truncate ${
                              t.completed ? 'line-through text-slate-400' : 'text-slate-800'
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatReadableDate(t.occurrenceDate)} • {formatTime12h(t.startTime)} –{' '}
                            {formatTime12h(t.endTime)}
                          </p>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenTaskModal({ mode: 'edit', task: t })}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          aria-label={`Delete ${t.title}`}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this task?"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel={deleteTarget?.isRecurring ? 'Delete Entire Series' : 'Delete Task'}
        secondaryAction={
          deleteTarget?.isRecurring
            ? {
                label: 'Delete Only This Date',
                onClick: () => {
                  const target = deleteTarget;
                  setDeleteTarget(null);
                  if (target) void deleteTask(target.taskId, 'single', target.occurrenceDate);
                },
              }
            : undefined
        }
        onConfirm={() => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (target) {
            void deleteTask(
              target.taskId,
              target.isRecurring ? 'series' : 'single',
              target.occurrenceDate,
            );
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
