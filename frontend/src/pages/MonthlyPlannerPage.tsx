import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TimeMachineIcon } from '../components/DoraemonDecor';
import { usePlanner } from '../context/PlannerContext';
import type { MonthlyTask } from '../types';
import {
  getCalendarWeeksForMonthInYear,
  MONTH_NAMES,
  parsePlainDate,
  type MonthCalendarWeek,
} from '../utils/date';

interface ExpandedWeekCell {
  monthNumber: number; // 1..12
  monthName: string;
  week: MonthCalendarWeek;
}

const MONTHLY_COLORS = [
  '#93C5FD',
  '#7DD3FC',
  '#F9A8D4',
  '#FDE68A',
  '#86EFAC',
  '#C4B5FD',
  '#FDA4AF',
  '#FED7AA',
];

export function MonthlyPlannerPage() {
  const {
    monthlyTasks,
    liveNow,
    loadMonthlyTasks,
    createMonthlyTask,
    updateMonthlyTask,
    toggleMonthlyTaskStatus,
    deleteMonthlyTask,
  } = usePlanner();

  const initialYear = parsePlainDate(liveNow.date).year;
  const [year, setYear] = useState<number>(initialYear);
  const [expandedCell, setExpandedCell] = useState<ExpandedWeekCell | null>(null);

  // Add / Edit independent Monthly Task form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MonthlyTask | null>(null);
  const [formMonth, setFormMonth] = useState<number>(1);
  const [formWeek, setFormWeek] = useState<number>(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#93C5FD');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<MonthlyTask | null>(null);

  const weekDialogRef = useRef<HTMLDialogElement>(null);
  const formDialogRef = useRef<HTMLDialogElement>(null);
  const weekDialogTitleId = useId();
  const formDialogTitleId = useId();

  useEffect(() => {
    void loadMonthlyTasks(year);
  }, [year, loadMonthlyTasks]);

  useEffect(() => {
    const dialog = weekDialogRef.current;
    if (!dialog) return;
    if (expandedCell && !dialog.open) dialog.showModal();
    else if (!expandedCell && dialog.open) dialog.close();
  }, [expandedCell]);

  useEffect(() => {
    const dialog = formDialogRef.current;
    if (!dialog) return;
    if (formOpen && !dialog.open) dialog.showModal();
    else if (!formOpen && dialog.open) dialog.close();
  }, [formOpen]);

  const monthsWeeks = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => ({
      monthNumber: i + 1,
      monthName: MONTH_NAMES[i],
      weeks: getCalendarWeeksForMonthInYear(year, i + 1),
    }));
  }, [year]);

  const maxWeeksInYear = useMemo(() => {
    return Math.max(4, ...monthsWeeks.map((m) => m.weeks.length));
  }, [monthsWeeks]);

  // Index independent monthly tasks by `${month}-${weekNumber}`
  const tasksByMonthWeek = useMemo(() => {
    const map = new Map<string, MonthlyTask[]>();
    for (const item of monthlyTasks) {
      if (item.year !== year) continue;
      const key = `${item.month}-${item.weekNumber}`;
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    }
    return map;
  }, [monthlyTasks, year]);

  const yearOptions = useMemo(() => {
    const arr: number[] = [];
    for (let y = initialYear - 3; y <= initialYear + 5; y += 1) {
      arr.push(y);
    }
    return arr;
  }, [initialYear]);

  const openCreateForCell = (monthNumber: number, weekNumber: number) => {
    setEditingItem(null);
    setFormMonth(monthNumber);
    setFormWeek(weekNumber);
    setTitle('');
    setDescription('');
    setColor('#93C5FD');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForItem = (item: MonthlyTask) => {
    setEditingItem(item);
    setFormMonth(item.month);
    setFormWeek(item.weekNumber);
    setTitle(item.title);
    setDescription(item.description || '');
    setColor(item.color);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveMonthlyItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a monthly task title.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      if (editingItem) {
        await updateMonthlyTask(editingItem.id, {
          year,
          month: formMonth,
          weekNumber: formWeek,
          title: title.trim(),
          description: description.trim() || null,
          color,
        });
      } else {
        await createMonthlyTask({
          year,
          month: formMonth,
          weekNumber: formWeek,
          title: title.trim(),
          description: description.trim() || null,
          color,
        });
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save monthly task.');
    } finally {
      setSubmitting(false);
    }
  };

  const expandedWeekTasks = expandedCell
    ? tasksByMonthWeek.get(`${expandedCell.monthNumber}-${expandedCell.week.weekNumber}`) || []
    : [];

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
              Independent monthly goals &amp; lists across all 12 months (Week 1–{maxWeeksInYear}) • Saved separately in MySQL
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
            onClick={() => openCreateForCell(parsePlainDate(liveNow.date).month, 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Monthly Item
          </button>
        </div>
      </div>

      {/* Yearly 12-Month x Week 1..4/5/6 Overview Table */}
      <div className="flex-1 rounded-2xl bg-white border border-sky-100 shadow-sm overflow-hidden flex flex-col min-h-0">
        <div className="flex-1 overflow-auto planner-scroll">
          <table className="w-full border-collapse min-w-[1440px] text-left">
            <caption className="visually-hidden">
              {year} Independent Monthly Yearly Overview across January to December and Weeks 1 to {maxWeeksInYear}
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

                      const cellTasks =
                        tasksByMonthWeek.get(`${m.monthNumber}-${week.weekNumber}`) || [];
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
                                    monthNumber: m.monthNumber,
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
                                aria-label={`Add item in ${m.monthName} Week ${week.weekNumber}`}
                                onClick={() => openCreateForCell(m.monthNumber, week.weekNumber)}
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
                                    monthNumber: m.monthNumber,
                                    monthName: m.monthName,
                                    week,
                                  })
                                }
                                className="flex-1 rounded-xl border border-dashed border-slate-200 hover:border-sky-300 text-[11px] text-slate-400 hover:text-sky-600 flex items-center justify-center p-2 transition-colors"
                              >
                                No items • Manage week
                              </button>
                            ) : (
                              <ul className="space-y-1">
                                {cellTasks.slice(0, 4).map((item) => {
                                  const completed = item.status === 'completed';
                                  return (
                                    <li
                                      key={item.id}
                                      className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 border border-slate-100 text-[11px] bg-white shadow-2xs"
                                    >
                                      <button
                                        type="button"
                                        aria-label={`Toggle ${item.title}`}
                                        onClick={() =>
                                          void toggleMonthlyTaskStatus(
                                            item.id,
                                            completed ? 'pending' : 'completed',
                                          )
                                        }
                                        className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                                          completed
                                            ? 'bg-emerald-500 border-emerald-600 text-white'
                                            : 'border-slate-300 bg-white'
                                        }`}
                                      >
                                        {completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                      </button>
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: item.color }}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => openEditForItem(item)}
                                        className={`truncate text-left flex-1 font-semibold ${
                                          completed ? 'line-through text-slate-400' : 'text-slate-700'
                                        }`}
                                      >
                                        {item.title}
                                      </button>
                                    </li>
                                  );
                                })}
                                {cellTasks.length > 4 && (
                                  <li>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedCell({
                                          monthNumber: m.monthNumber,
                                          monthName: m.monthName,
                                          week,
                                        })
                                      }
                                      className="w-full text-left px-1.5 py-0.5 text-[10px] font-bold text-pink-600 hover:underline"
                                    >
                                      +{cellTasks.length - 4} more items...
                                    </button>
                                  </li>
                                )}
                              </ul>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCell({
                                  monthNumber: m.monthNumber,
                                  monthName: m.monthName,
                                  week,
                                })
                              }
                              className="mt-auto text-[10px] font-bold text-slate-400 hover:text-sky-600 text-left"
                            >
                              {cellTasks.length} {cellTasks.length === 1 ? 'item' : 'items'} • Manage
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

      {/* Expanded Week Monthly List Modal */}
      <dialog
        ref={weekDialogRef}
        aria-labelledby={weekDialogTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={() => setExpandedCell(null)}
        className="w-full max-w-xl rounded-3xl"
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
                  Independent monthly goals for this week (does not alter Weekly Timetable).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedCell(null)}
                aria-label="Close week list"
                className="p-2 rounded-xl text-slate-500 hover:bg-white/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70dvh] overflow-y-auto planner-scroll">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    openCreateForCell(expandedCell.monthNumber, expandedCell.week.weekNumber)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  Add Item to Week {expandedCell.week.weekNumber}
                </button>
              </div>

              {expandedWeekTasks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-sky-200 bg-[#F9FCFF] p-8 text-center text-sm text-slate-500">
                  No monthly items planned for {expandedCell.week.rangeLabel}.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {expandedWeekTasks.map((item) => {
                    const completed = item.status === 'completed';
                    return (
                      <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={completed}
                            onChange={(e) =>
                              void toggleMonthlyTaskStatus(
                                item.id,
                                e.target.checked ? 'completed' : 'pending',
                              )
                            }
                            aria-label={`Mark ${item.title} completed`}
                            className="w-4 h-4 accent-emerald-500 rounded shrink-0"
                          />
                          <span
                            className="w-3 h-7 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-bold truncate ${
                                completed ? 'line-through text-slate-400' : 'text-slate-800'
                              }`}
                            >
                              {item.title}
                            </p>
                            {item.description && (
                              <p className="text-xs text-slate-500 truncate">{item.description}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForItem(item)}
                            aria-label={`Edit ${item.title}`}
                            className="p-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Delete ${item.title}`}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </dialog>

      {/* Add / Edit Independent Monthly Task Modal */}
      <dialog
        ref={formDialogRef}
        aria-labelledby={formDialogTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={() => setFormOpen(false)}
        className="w-full max-w-md rounded-3xl"
      >
        <div className="bg-white rounded-3xl shadow-2xl border border-sky-100 overflow-hidden">
          <div className="bg-gradient-to-r from-[#EAF5FF] to-[#FFF2F7] px-6 py-4 flex items-center justify-between border-b border-sky-100">
            <h1 id={formDialogTitleId} className="text-lg font-extrabold text-slate-800">
              {editingItem ? 'Edit Monthly Item' : 'Add Monthly Plan Item'}
            </h1>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close monthly task form"
              className="p-1.5 rounded-xl text-slate-500 hover:bg-white/80"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSaveMonthlyItem(e)} className="p-6 space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"
              >
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mt-month" className="block text-xs font-bold text-slate-700 mb-1">
                  Month ({year})
                </label>
                <select
                  id="mt-month"
                  value={formMonth}
                  onChange={(e) => setFormMonth(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mt-week" className="block text-xs font-bold text-slate-700 mb-1">
                  Week
                </label>
                <select
                  id="mt-week"
                  value={formWeek}
                  onChange={(e) => setFormWeek(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm font-semibold"
                >
                  {Array.from(
                    { length: getCalendarWeeksForMonthInYear(year, formMonth).length },
                    (_, i) => i + 1,
                  ).map((wk) => (
                    <option key={wk} value={wk}>
                      Week {wk}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="mt-title" className="block text-xs font-bold text-slate-700 mb-1">
                Task / Goal Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="mt-title"
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Finish Physics Unit 3"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
              />
            </div>

            <div>
              <label htmlFor="mt-desc" className="block text-xs font-bold text-slate-700 mb-1">
                Notes (optional)
              </label>
              <textarea
                id="mt-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Chapters, milestones, or checklist notes..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
              />
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">Tag Color</span>
              <div className="flex flex-wrap gap-2">
                {MONTHLY_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Select color ${hex}`}
                    onClick={() => setColor(hex)}
                    className={`w-6 h-6 rounded-full border-2 ${
                      color === hex ? 'border-slate-800 scale-110' : 'border-white shadow-xs'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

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
                {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Add to Month'}
              </button>
            </div>
          </form>
        </div>
      </dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete monthly item?"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) void deleteMonthlyTask(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
