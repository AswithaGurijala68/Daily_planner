import {
  Check,
  Coffee,
  GripHorizontal,
  Plus,
  Repeat,
  Utensils,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { usePlanner } from '../context/PlannerContext';
import type { TaskOccurrence } from '../types';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  formatHourLabel,
  formatTime12h,
  getContrastTextColor,
  minutesToTimeHHMM,
  parsePlainDate,
  timeToMinutes,
} from '../utils/date';
import { ConfirmDialog } from './ConfirmDialog';
import type { TaskModalInitialState } from './TaskModal';

interface TimetableGridProps {
  dates: string[]; // 7 YYYY-MM-DD strings (Sun..Sat)
  startHour?: number; // default 6 (6:00 AM)
  endMinutes?: number; // default 24 * 60 (12:00 AM midnight)
  selectedCategoryId?: string | null;
  highlightMonth?: number; // 1..12 for Monthly Planner to subtly dim out-of-month padding dates
  onOpenModal: (initial: TaskModalInitialState) => void;
}

const PIXELS_PER_HOUR = 60;
const SNAP_MINUTES = 5;
const MIN_DURATION_MINUTES = 10;

type DragInteraction =
  | {
      kind: 'create';
      dayIdx: number;
      anchorMin: number;
      currentMin: number;
    }
  | {
      kind: 'move';
      task: TaskOccurrence;
      durationMin: number;
      targetDayIdx: number;
      targetStartMin: number;
      pointerOffsetMin: number;
      startX: number;
      startY: number;
      activated: boolean;
    }
  | {
      kind: 'resize-bottom';
      task: TaskOccurrence;
      dayIdx: number;
      startMin: number;
      targetEndMin: number;
    }
  | {
      kind: 'resize-top';
      task: TaskOccurrence;
      dayIdx: number;
      targetStartMin: number;
      endMin: number;
    };

export function TimetableGrid({
  dates,
  startHour = 6,
  endMinutes = 24 * 60,
  selectedCategoryId = null,
  highlightMonth,
  onOpenModal,
}: TimetableGridProps) {
  const { tasks, liveNow, updateTask, toggleCompletion } = usePlanner();
  const desktopGridBodyRef = useRef<HTMLDivElement>(null);
  const mobileGridBodyRef = useRef<HTMLDivElement>(null);

  const [drag, setDrag] = useState<DragInteraction | null>(null);
  const [overlapWarning, setOverlapWarning] = useState<string | null>(null);
  const [mobileDayIdx, setMobileDayIdx] = useState<number>(() => {
    const todayIdx = dates.indexOf(liveNow.date);
    return todayIdx >= 0 ? todayIdx : 0;
  });
  const [mobileOverviewMode, setMobileOverviewMode] = useState(false);

  // If moving/resizing a recurring template, let user choose single vs series cleanly
  const [pendingRecurringEdit, setPendingRecurringEdit] = useState<{
    task: TaskOccurrence;
    newDate: string;
    newStart: string;
    newEnd: string;
  } | null>(null);

  const startMinutes = startHour * 60;
  const totalMinutes = endMinutes - startMinutes;
  const totalHeightPx = (totalMinutes / 60) * PIXELS_PER_HOUR;

  const hourMarks = useMemo(() => {
    const marks: number[] = [];
    for (let h = startHour; h * 60 < endMinutes; h += 1) {
      marks.push(h);
    }
    return marks;
  }, [startHour, endMinutes]);

  const halfHourLines = useMemo(() => {
    const lines: number[] = [];
    for (let m = startMinutes; m < endMinutes; m += 30) {
      lines.push(m);
    }
    return lines;
  }, [startMinutes, endMinutes]);

  const filteredTasks = useMemo(() => {
    const setDates = new Set(dates);
    return tasks.filter((t) => {
      if (!setDates.has(t.occurrenceDate)) return false;
      if (selectedCategoryId && t.categoryId !== selectedCategoryId) return false;
      return true;
    });
  }, [tasks, dates, selectedCategoryId]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskOccurrence[]>();
    for (const d of dates) map.set(d, []);
    for (const t of filteredTasks) {
      const arr = map.get(t.occurrenceDate);
      if (arr) arr.push(t);
    }
    return map;
  }, [filteredTasks, dates]);

  const checkOverlapLocal = (
    dateStr: string,
    candStartMin: number,
    candEndMin: number,
    excludeTaskId?: string,
  ): TaskOccurrence | null => {
    const dayList = tasks.filter((t) => t.occurrenceDate === dateStr);
    for (const t of dayList) {
      if (excludeTaskId && t.taskId === excludeTaskId) continue;
      const s = timeToMinutes(t.startTime);
      const e = timeToMinutes(t.endTime);
      if (candStartMin < e && candEndMin > s) {
        return t;
      }
    }
    return null;
  };

  const snapMinutes = (rawMin: number): number => {
    return Math.round(rawMin / SNAP_MINUTES) * SNAP_MINUTES;
  };

  const yToMinutes = (clientY: number, isMobile = false): number => {
    const el = isMobile ? mobileGridBodyRef.current : desktopGridBodyRef.current;
    if (!el) return startMinutes;
    const rect = el.getBoundingClientRect();
    const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const minutesOffset = (relY / PIXELS_PER_HOUR) * 60;
    return Math.max(startMinutes, Math.min(endMinutes, startMinutes + snapMinutes(minutesOffset)));
  };

  const xToDayIdx = (clientX: number, singleDayFallback?: number): number => {
    if (singleDayFallback !== undefined) return singleDayFallback;
    const el = desktopGridBodyRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
    const colWidth = rect.width / dates.length;
    return Math.max(0, Math.min(dates.length - 1, Math.floor(relX / colWidth)));
  };

  const minutesToTopPx = (m: number): number => ((m - startMinutes) / 60) * PIXELS_PER_HOUR;

  const commitMoveOrResize = async (
    task: TaskOccurrence,
    newDate: string,
    newStart: string,
    newEnd: string,
  ) => {
    if (
      newDate === task.occurrenceDate &&
      newStart === task.startTime &&
      newEnd === task.endTime
    ) {
      return;
    }

    if (task.isRecurring) {
      setPendingRecurringEdit({ task, newDate, newStart, newEnd });
      return;
    }

    try {
      await updateTask(task.taskId, {
        startDate: newDate,
        endDate: newDate,
        startTime: newStart,
        endTime: newEnd,
      });
    } catch (err) {
      setOverlapWarning(err instanceof Error ? err.message : 'Could not update session.');
      window.setTimeout(() => setOverlapWarning(null), 4000);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>, singleDayIdx?: number) => {
    if (!drag) return;
    const isMobile = singleDayIdx !== undefined;

    if (drag.kind === 'create') {
      const m = yToMinutes(e.clientY, isMobile);
      setDrag({ ...drag, currentMin: m });
      return;
    }

    if (drag.kind === 'move') {
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      const activated = drag.activated || dist > 6;
      if (!activated) return;

      const dayIdx = xToDayIdx(e.clientX, singleDayIdx);
      const pointerMin = yToMinutes(e.clientY, isMobile);
      let newStart = snapMinutes(pointerMin - drag.pointerOffsetMin);
      newStart = Math.max(startMinutes, Math.min(endMinutes - drag.durationMin, newStart));
      setDrag({
        ...drag,
        activated: true,
        targetDayIdx: dayIdx,
        targetStartMin: newStart,
      });
      return;
    }

    if (drag.kind === 'resize-bottom') {
      const m = yToMinutes(e.clientY, isMobile);
      const nextEnd = Math.max(drag.startMin + MIN_DURATION_MINUTES, Math.min(endMinutes, m));
      setDrag({ ...drag, targetEndMin: nextEnd });
      return;
    }

    if (drag.kind === 'resize-top') {
      const m = yToMinutes(e.clientY, isMobile);
      const nextStart = Math.min(drag.endMin - MIN_DURATION_MINUTES, Math.max(startMinutes, m));
      setDrag({ ...drag, targetStartMin: nextStart });
    }
  };

  const handlePointerUp = async () => {
    if (!drag) return;
    const current = drag;
    setDrag(null);

    if (current.kind === 'create') {
      const dateStr = dates[current.dayIdx];
      let sMin = Math.min(current.anchorMin, current.currentMin);
      let eMin = Math.max(current.anchorMin, current.currentMin);
      if (eMin - sMin < MIN_DURATION_MINUTES) {
        // Click on empty slot -> default 1 hour duration
        sMin = Math.min(current.anchorMin, endMinutes - 60);
        eMin = Math.min(endMinutes, sMin + 60);
      }

      const conflict = checkOverlapLocal(dateStr, sMin, eMin);
      if (conflict) {
        setOverlapWarning(
          `That slot overlaps with "${conflict.title}" (${formatTime12h(conflict.startTime)}–${formatTime12h(conflict.endTime)}).`,
        );
        window.setTimeout(() => setOverlapWarning(null), 4000);
        return;
      }

      onOpenModal({
        mode: 'create',
        startDate: dateStr,
        startTime: minutesToTimeHHMM(sMin),
        endTime: minutesToTimeHHMM(eMin),
      });
      return;
    }

    if (current.kind === 'move') {
      if (!current.activated) {
        onOpenModal({ mode: 'edit', task: current.task });
        return;
      }
      const targetDate = dates[current.targetDayIdx];
      const newStartMin = current.targetStartMin;
      const newEndMin = newStartMin + current.durationMin;

      if (!current.task.allowOverlap) {
        const conflict = checkOverlapLocal(
          targetDate,
          newStartMin,
          newEndMin,
          current.task.taskId,
        );
        if (conflict) {
          setOverlapWarning(
            `Cannot move: overlaps with "${conflict.title}" (${formatTime12h(conflict.startTime)}–${formatTime12h(conflict.endTime)}).`,
          );
          window.setTimeout(() => setOverlapWarning(null), 4000);
          return;
        }
      }

      await commitMoveOrResize(
        current.task,
        targetDate,
        minutesToTimeHHMM(newStartMin),
        minutesToTimeHHMM(newEndMin),
      );
      return;
    }

    if (current.kind === 'resize-bottom') {
      const dateStr = dates[current.dayIdx];
      if (!current.task.allowOverlap) {
        const conflict = checkOverlapLocal(
          dateStr,
          current.startMin,
          current.targetEndMin,
          current.task.taskId,
        );
        if (conflict) {
          setOverlapWarning(
            `Cannot resize: overlaps with "${conflict.title}" (${formatTime12h(conflict.startTime)}–${formatTime12h(conflict.endTime)}).`,
          );
          window.setTimeout(() => setOverlapWarning(null), 4000);
          return;
        }
      }
      await commitMoveOrResize(
        current.task,
        dateStr,
        minutesToTimeHHMM(current.startMin),
        minutesToTimeHHMM(current.targetEndMin),
      );
      return;
    }

    if (current.kind === 'resize-top') {
      const dateStr = dates[current.dayIdx];
      if (!current.task.allowOverlap) {
        const conflict = checkOverlapLocal(
          dateStr,
          current.targetStartMin,
          current.endMin,
          current.task.taskId,
        );
        if (conflict) {
          setOverlapWarning(
            `Cannot resize: overlaps with "${conflict.title}" (${formatTime12h(conflict.startTime)}–${formatTime12h(conflict.endTime)}).`,
          );
          window.setTimeout(() => setOverlapWarning(null), 4000);
          return;
        }
      }
      await commitMoveOrResize(
        current.task,
        dateStr,
        minutesToTimeHHMM(current.targetStartMin),
        minutesToTimeHHMM(current.endMin),
      );
    }
  };

  // Compute current time indicator line position
  const nowIndicatorTop =
    liveNow.totalMinutes >= startMinutes && liveNow.totalMinutes <= endMinutes
      ? minutesToTopPx(liveNow.totalMinutes)
      : null;

  const renderGhostPreview = (dayIdx: number) => {
    if (!drag) return null;

    let gStart = 0;
    let gEnd = 0;
    let label = '';
    let isConflict = false;

    if (drag.kind === 'create' && drag.dayIdx === dayIdx) {
      gStart = Math.min(drag.anchorMin, drag.currentMin);
      gEnd = Math.max(drag.anchorMin, drag.currentMin);
      if (gEnd - gStart < MIN_DURATION_MINUTES) {
        gStart = Math.min(drag.anchorMin, endMinutes - 60);
        gEnd = Math.min(endMinutes, gStart + 60);
      }
      isConflict = Boolean(checkOverlapLocal(dates[dayIdx], gStart, gEnd));
      label = `${formatTime12h(minutesToTimeHHMM(gStart))} – ${formatTime12h(minutesToTimeHHMM(gEnd))}`;
    } else if (drag.kind === 'move' && drag.activated && drag.targetDayIdx === dayIdx) {
      gStart = drag.targetStartMin;
      gEnd = gStart + drag.durationMin;
      isConflict =
        !drag.task.allowOverlap &&
        Boolean(checkOverlapLocal(dates[dayIdx], gStart, gEnd, drag.task.taskId));
      label = `${drag.task.title} (${formatTime12h(minutesToTimeHHMM(gStart))})`;
    } else if (drag.kind === 'resize-bottom' && drag.dayIdx === dayIdx) {
      gStart = drag.startMin;
      gEnd = drag.targetEndMin;
      isConflict =
        !drag.task.allowOverlap &&
        Boolean(checkOverlapLocal(dates[dayIdx], gStart, gEnd, drag.task.taskId));
      label = `${formatTime12h(minutesToTimeHHMM(gStart))} – ${formatTime12h(minutesToTimeHHMM(gEnd))}`;
    } else if (drag.kind === 'resize-top' && drag.dayIdx === dayIdx) {
      gStart = drag.targetStartMin;
      gEnd = drag.endMin;
      isConflict =
        !drag.task.allowOverlap &&
        Boolean(checkOverlapLocal(dates[dayIdx], gStart, gEnd, drag.task.taskId));
      label = `${formatTime12h(minutesToTimeHHMM(gStart))} – ${formatTime12h(minutesToTimeHHMM(gEnd))}`;
    } else {
      return null;
    }

    const top = minutesToTopPx(gStart);
    const height = Math.max(24, minutesToTopPx(gEnd) - top);

    return (
      <div
        aria-hidden="true"
        className={`absolute left-1 right-1 rounded-xl border-2 border-dashed z-30 pointer-events-none px-2 py-1 text-xs font-bold flex flex-col justify-between transition-colors ${
          isConflict
            ? 'bg-rose-100/80 border-rose-500 text-rose-700'
            : 'bg-sky-100/85 border-sky-500 text-sky-800'
        }`}
        style={{ top: `${top}px`, height: `${height}px` }}
      >
        <span className="truncate">{isConflict ? `Overlap: ${label}` : label}</span>
        {height >= 40 && (
          <span className="text-[10px] opacity-80">{Math.round(gEnd - gStart)} min</span>
        )}
      </div>
    );
  };

  const renderTaskBlock = (task: TaskOccurrence, dayIdx: number, isMobile = false) => {
    const tStart = Math.max(startMinutes, timeToMinutes(task.startTime));
    const tEnd = Math.min(endMinutes, timeToMinutes(task.endTime));
    if (tEnd <= tStart) return null;

    const top = minutesToTopPx(tStart);
    const height = Math.max(24, minutesToTopPx(tEnd) - top);
    const textColor = getContrastTextColor(task.color);
    const isBeingDragged =
      drag &&
      ((drag.kind === 'move' && drag.activated && drag.task.occurrenceId === task.occurrenceId) ||
        ((drag.kind === 'resize-bottom' || drag.kind === 'resize-top') &&
          drag.task.occurrenceId === task.occurrenceId));

    const isLunch = task.sessionKind === 'lunch';
    const isBreak = task.sessionKind === 'break';

    return (
      <div
        key={task.occurrenceId}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, input, [data-resize-handle]')) return;
          e.stopPropagation();
          const pointerMin = yToMinutes(e.clientY, isMobile);
          const taskStartMin = timeToMinutes(task.startTime);
          setDrag({
            kind: 'move',
            task,
            durationMin: timeToMinutes(task.endTime) - taskStartMin,
            targetDayIdx: dayIdx,
            targetStartMin: taskStartMin,
            pointerOffsetMin: Math.max(0, pointerMin - taskStartMin),
            startX: e.clientX,
            startY: e.clientY,
            activated: false,
          });
        }}
        style={{
          top: `${top + 1}px`,
          height: `${height - 2}px`,
          backgroundColor: task.completed ? '#F1F5F9' : task.color,
          color: task.completed ? '#64748B' : textColor,
          borderLeft: `4px solid ${task.completed ? '#10B981' : 'rgba(15,23,42,0.22)'}`,
          backgroundImage:
            isLunch || isBreak
              ? 'repeating-linear-gradient(135deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.28) 6px, transparent 6px, transparent 12px)'
              : undefined,
        }}
        className={`group absolute left-1 right-1 rounded-xl shadow-xs border border-black/10 px-2 py-1 select-none cursor-grab active:cursor-grabbing transition-all hover:shadow-md z-10 flex flex-col justify-between overflow-hidden ${
          task.completed ? 'opacity-80' : ''
        } ${isBeingDragged ? 'opacity-35' : ''}`}
      >
        {/* Top resize handle */}
        <div
          data-resize-handle="top"
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
            setDrag({
              kind: 'resize-top',
              task,
              dayIdx,
              targetStartMin: timeToMinutes(task.startTime),
              endMin: timeToMinutes(task.endTime),
            });
          }}
          className="absolute top-0 left-2 right-2 h-2 cursor-ns-resize opacity-0 group-hover:opacity-100 flex items-center justify-center"
          title="Drag to adjust start time"
        >
          <span className="w-6 h-0.5 rounded-full bg-current opacity-50" />
        </div>

        <div className="flex items-start gap-1.5 min-w-0">
          <button
            type="button"
            aria-label={task.completed ? `Unmark ${task.title}` : `Mark ${task.title} completed`}
            aria-pressed={task.completed}
            onClick={(e) => {
              e.stopPropagation();
              void toggleCompletion(task, !task.completed);
            }}
            className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
              task.completed
                ? 'bg-emerald-500 border-emerald-600 text-white'
                : 'bg-white/85 border-slate-400/70 text-transparent hover:border-slate-700'
            }`}
          >
            <Check className="w-3 h-3 stroke-[3]" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 min-w-0">
              {isLunch && <Utensils className="w-3 h-3 shrink-0 opacity-80" />}
              {isBreak && <Coffee className="w-3 h-3 shrink-0 opacity-80" />}
              {task.isRecurring && <Repeat className="w-3 h-3 shrink-0 opacity-75" />}
              <span
                className={`text-xs font-bold leading-tight truncate ${
                  task.completed ? 'line-through' : ''
                }`}
              >
                {task.title}
              </span>
            </div>
            {height >= 40 && (
              <p className="text-[10px] font-semibold opacity-80 truncate mt-0.5">
                {formatTime12h(task.startTime)} – {formatTime12h(task.endTime)}
              </p>
            )}
          </div>
        </div>

        {height >= 64 && task.categoryName && (
          <span className="text-[10px] font-bold opacity-75 truncate">
            {task.categoryName}
          </span>
        )}

        {/* Bottom resize handle */}
        <div
          data-resize-handle="bottom"
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
            setDrag({
              kind: 'resize-bottom',
              task,
              dayIdx,
              startMin: timeToMinutes(task.startTime),
              targetEndMin: timeToMinutes(task.endTime),
            });
          }}
          className="absolute bottom-0 left-1 right-1 h-2.5 cursor-ns-resize flex items-center justify-center opacity-0 group-hover:opacity-100 touch-none"
          title="Drag to resize duration"
        >
          <GripHorizontal className="w-4 h-3 opacity-60" />
        </div>
      </div>
    );
  };

  const activeMobileDate = dates[mobileDayIdx] || dates[0];

  return (
    <div className="space-y-3">
      {overlapWarning && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-700"
        >
          {overlapWarning}
        </div>
      )}

      {/* Mobile Day Switcher + Weekly Overview Toggle (< md) */}
      <div className="md:hidden space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1 overflow-x-auto pb-1 flex-1">
            {dates.map((dateStr, idx) => {
              const { day } = parsePlainDate(dateStr);
              const isToday = dateStr === liveNow.date;
              const active = !mobileOverviewMode && mobileDayIdx === idx;
              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => {
                    setMobileOverviewMode(false);
                    setMobileDayIdx(idx);
                  }}
                  className={`flex flex-col items-center px-2.5 py-1.5 rounded-xl text-xs font-bold shrink-0 border transition-colors ${
                    active
                      ? 'bg-[#3B9AE1] text-white border-[#3B9AE1]'
                      : isToday
                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  <span>{DAY_NAMES_SHORT[idx]}</span>
                  <span className="text-[11px] opacity-90">{day}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setMobileOverviewMode((v) => !v)}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-pink-50 text-pink-600 border border-pink-200 shrink-0"
          >
            {mobileOverviewMode ? 'Day Grid' : 'Week List'}
          </button>
        </div>

        {mobileOverviewMode ? (
          <div className="space-y-2.5">
            {dates.map((dateStr, idx) => {
              const dayTasks = tasksByDate.get(dateStr) || [];
              const { day } = parsePlainDate(dateStr);
              return (
                <div
                  key={dateStr}
                  className="rounded-2xl bg-white border border-sky-100 p-3.5 shadow-sm"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-800">
                      {DAY_NAMES_FULL[idx]} ({day})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenModal({
                          mode: 'create',
                          startDate: dateStr,
                          startTime: '09:00',
                          endTime: '10:00',
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold text-sky-600"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                  {dayTasks.length === 0 ? (
                    <p className="text-xs text-slate-400">No sessions scheduled</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {dayTasks.map((t) => (
                        <li
                          key={t.occurrenceId}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 border border-slate-100"
                          style={{ backgroundColor: `${t.color}55` }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={t.completed}
                              onChange={(e) => void toggleCompletion(t, e.target.checked)}
                              aria-label={`Mark ${t.title} completed`}
                              className="w-4 h-4 accent-emerald-500 rounded shrink-0"
                            />
                            <button
                              type="button"
                              onClick={() => onOpenModal({ mode: 'edit', task: t })}
                              className="text-left min-w-0"
                            >
                              <p
                                className={`text-xs font-bold text-slate-800 truncate ${
                                  t.completed ? 'line-through opacity-60' : ''
                                }`}
                              >
                                {t.title}
                              </p>
                              <p className="text-[11px] text-slate-600">
                                {formatTime12h(t.startTime)} – {formatTime12h(t.endTime)}
                              </p>
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Single-day interactive timetable on mobile */
          <div className="rounded-3xl bg-white border border-sky-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#F0F8FF] border-b border-sky-100">
              <span className="text-sm font-bold text-slate-800">
                {DAY_NAMES_FULL[mobileDayIdx]} — {activeMobileDate}
              </span>
              <button
                type="button"
                onClick={() =>
                  onOpenModal({
                    mode: 'create',
                    startDate: activeMobileDate,
                    startTime: '09:00',
                    endTime: '10:00',
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#3B9AE1] text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            <div className="flex max-h-[65dvh] overflow-y-auto planner-scroll">
              <div className="w-16 shrink-0 bg-[#FAFBFD] border-r border-slate-100 relative" style={{ height: `${totalHeightPx}px` }}>
                {hourMarks.map((h) => (
                  <div
                    key={h}
                    className="absolute left-0 right-1 text-right text-[10px] font-semibold text-slate-400 -translate-y-2 pr-1"
                    style={{ top: `${minutesToTopPx(h * 60)}px` }}
                  >
                    {formatHourLabel(h)}
                  </div>
                ))}
              </div>

              <div
                ref={mobileGridBodyRef}
                className="flex-1 relative"
                style={{ height: `${totalHeightPx}px` }}
                onPointerMove={(e) => handlePointerMove(e, mobileDayIdx)}
                onPointerUp={() => void handlePointerUp()}
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button, input, [data-resize-handle]')) return;
                  const m = yToMinutes(e.clientY, true);
                  setDrag({ kind: 'create', dayIdx: mobileDayIdx, anchorMin: m, currentMin: m });
                }}
              >
                {halfHourLines.map((m) => (
                  <div
                    key={m}
                    className={`absolute left-0 right-0 border-t ${
                      m % 60 === 0 ? 'border-slate-200/80' : 'border-dashed border-slate-100'
                    }`}
                    style={{ top: `${minutesToTopPx(m)}px` }}
                  />
                ))}
                {activeMobileDate === liveNow.date && nowIndicatorTop !== null && (
                  <div
                    className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                    style={{ top: `${nowIndicatorTop}px` }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-pink-500 -ml-1" />
                    <span className="flex-1 h-0.5 bg-pink-500" />
                  </div>
                )}
                {(tasksByDate.get(activeMobileDate) || []).map((t) =>
                  renderTaskBlock(t, mobileDayIdx, true),
                )}
                {renderGhostPreview(mobileDayIdx)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Desktop / Tablet Full 7-Column Sunday–Saturday Interactive Grid */}
      <div className="hidden md:block rounded-3xl bg-white border border-sky-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto planner-scroll">
          <div className="min-w-[780px]">
            {/* Sticky Day Headers */}
            <div className="grid grid-cols-[76px_repeat(7,minmax(0,1fr))] bg-gradient-to-b from-[#F0F8FF] to-white border-b border-sky-100">
              <div className="p-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-end justify-end pr-2">
                Time
              </div>
              {dates.map((dateStr, idx) => {
                const { month, day } = parsePlainDate(dateStr);
                const isToday = dateStr === liveNow.date;
                const isOutsideMonth = highlightMonth !== undefined && month !== highlightMonth;
                return (
                  <div
                    key={dateStr}
                    className={`py-3 px-2 text-center border-l border-slate-100 transition-colors ${
                      isToday
                        ? 'bg-[#EBF6FF]'
                        : isOutsideMonth
                        ? 'bg-slate-50/70 opacity-65'
                        : ''
                    }`}
                  >
                    <p
                      className={`text-xs font-bold uppercase tracking-wide ${
                        isToday ? 'text-sky-600' : 'text-slate-500'
                      }`}
                    >
                      {DAY_NAMES_SHORT[idx]}
                    </p>
                    <div className="mt-1 flex items-center justify-center gap-1">
                      <span
                        className={`inline-flex items-center justify-center min-w-7 h-7 px-2 rounded-full text-sm font-extrabold ${
                          isToday
                            ? 'bg-[#3B9AE1] text-white shadow-sm'
                            : 'text-slate-800'
                        }`}
                      >
                        {isOutsideMonth ? `${month}/${day}` : day}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Scrollable Full-Window Timetable Body */}
            <div className="h-[calc(100dvh-195px)] min-h-[460px] overflow-y-auto planner-scroll">
              <div className="grid grid-cols-[76px_repeat(7,minmax(0,1fr))]">
                {/* Time Labels Column */}
                <div
                  className="relative bg-[#FAFBFD] border-r border-slate-100 select-none"
                  style={{ height: `${totalHeightPx}px` }}
                >
                  {hourMarks.map((h) => (
                    <div
                      key={h}
                      className="absolute right-2 text-[11px] font-semibold text-slate-400 -translate-y-2"
                      style={{ top: `${minutesToTopPx(h * 60)}px` }}
                    >
                      {formatHourLabel(h)}
                    </div>
                  ))}
                  {endMinutes % 60 !== 0 && (
                    <div
                      className="absolute right-2 text-[10px] font-semibold text-slate-400 -translate-y-3"
                      style={{ top: `${totalHeightPx}px` }}
                    >
                      {formatTime12h(minutesToTimeHHMM(endMinutes))}
                    </div>
                  )}
                </div>

                {/* 7 Day Columns */}
                <div
                  ref={desktopGridBodyRef}
                  className="col-span-7 grid grid-cols-7 relative"
                  style={{ height: `${totalHeightPx}px` }}
                  onPointerMove={(e) => handlePointerMove(e)}
                  onPointerUp={() => void handlePointerUp()}
                  onPointerLeave={() => {
                    if (drag?.kind === 'create') {
                      void handlePointerUp();
                    }
                  }}
                >
                  {/* Background horizontal 1h / 30m grid lines across all 7 columns */}
                  <div className="absolute inset-0 pointer-events-none">
                    {halfHourLines.map((m) => (
                      <div
                        key={m}
                        className={`absolute left-0 right-0 border-t ${
                          m % 60 === 0 ? 'border-slate-200/80' : 'border-dashed border-slate-100'
                        }`}
                        style={{ top: `${minutesToTopPx(m)}px` }}
                      />
                    ))}
                  </div>

                  {dates.map((dateStr, dayIdx) => {
                    const { month } = parsePlainDate(dateStr);
                    const isToday = dateStr === liveNow.date;
                    const isOutsideMonth = highlightMonth !== undefined && month !== highlightMonth;
                    const dayTasks = tasksByDate.get(dateStr) || [];

                    return (
                      <div
                        key={dateStr}
                        onPointerDown={(e) => {
                          if (
                            (e.target as HTMLElement).closest('button, input, [data-resize-handle]')
                          ) {
                            return;
                          }
                          const m = yToMinutes(e.clientY);
                          setDrag({
                            kind: 'create',
                            dayIdx,
                            anchorMin: m,
                            currentMin: m,
                          });
                        }}
                        className={`relative border-l border-slate-100 cursor-crosshair ${
                          isToday
                            ? 'bg-sky-50/35'
                            : isOutsideMonth
                            ? 'bg-slate-50/60'
                            : 'hover:bg-sky-50/15'
                        }`}
                      >
                        {/* Live current time line */}
                        {isToday && nowIndicatorTop !== null && (
                          <div
                            aria-hidden="true"
                            className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                            style={{ top: `${nowIndicatorTop}px` }}
                          >
                            <span className="w-2.5 h-2.5 rounded-full bg-pink-500 -ml-1 shadow-sm" />
                            <span className="flex-1 h-[2px] bg-pink-500" />
                          </div>
                        )}

                        {dayTasks.map((t) => renderTaskBlock(t, dayIdx))}
                        {renderGhostPreview(dayIdx)}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation dialog when dragging/resizing a recurring session */}
      <ConfirmDialog
        open={Boolean(pendingRecurringEdit)}
        danger={false}
        title="Update recurring session?"
        message={
          pendingRecurringEdit
            ? `Do you want to apply this time/day change only to ${pendingRecurringEdit.task.occurrenceDate}, or to the entire recurring series?`
            : ''
        }
        confirmLabel="Only This Date"
        secondaryAction={{
          label: 'Entire Series',
          onClick: () => {
            if (!pendingRecurringEdit) return;
            const p = pendingRecurringEdit;
            setPendingRecurringEdit(null);
            void updateTask(p.task.taskId, {
              startDate: p.newDate,
              endDate: p.newDate,
              startTime: p.newStart,
              endTime: p.newEnd,
              editScope: 'series',
            }).catch((err) => {
              setOverlapWarning(err instanceof Error ? err.message : 'Update failed.');
            });
          },
        }}
        onConfirm={() => {
          if (!pendingRecurringEdit) return;
          const p = pendingRecurringEdit;
          setPendingRecurringEdit(null);
          void updateTask(p.task.taskId, {
            startDate: p.newDate,
            endDate: p.newDate,
            startTime: p.newStart,
            endTime: p.newEnd,
            editScope: 'single',
            occurrenceDate: p.task.occurrenceDate,
          }).catch((err) => {
            setOverlapWarning(err instanceof Error ? err.message : 'Update failed.');
          });
        }}
        onCancel={() => setPendingRecurringEdit(null)}
      />
    </div>
  );
}
