import { ChevronLeft, ChevronRight, Coffee, Filter, Plus, RotateCcw, Utensils } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { TaskModalInitialState } from '../components/TaskModal';
import { TimetableGrid } from '../components/TimetableGrid';
import { usePlanner } from '../context/PlannerContext';
import { addDays, formatReadableDate, getSundayOfWeek, getWeekDates } from '../utils/date';

export function WeeklyPlannerPage({
  onOpenTaskModal,
}: {
  onOpenTaskModal: (initial: TaskModalInitialState) => void;
}) {
  const { categories, liveNow, loadRange } = usePlanner();
  const [weekStart, setWeekStart] = useState<string>(() => getSundayOfWeek(liveNow.date));
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const dates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const weekEnd = dates[6];

  useEffect(() => {
    void loadRange(weekStart, weekEnd);
  }, [weekStart, weekEnd, loadRange]);

  return (
    <div className="space-y-4">
      {/* Weekly Controls Toolbar */}
      <div className="rounded-3xl bg-white border border-sky-100 shadow-sm p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">Weekly Timetable</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {formatReadableDate(weekStart)} – {formatReadableDate(weekEnd)} • Click or drag on any time slot (8:00 AM – 10:30 PM)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-2xl bg-sky-50 border border-sky-100 p-1">
              <button
                type="button"
                onClick={() => setWeekStart((w) => addDays(w, -7))}
                aria-label="Previous week"
                className="p-2 rounded-xl text-slate-600 hover:bg-white hover:text-sky-700 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekStart(getSundayOfWeek(liveNow.date))}
                className="px-3 py-1.5 rounded-xl text-xs font-extrabold text-sky-700 hover:bg-white transition-colors inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Today
              </button>
              <button
                type="button"
                onClick={() => setWeekStart((w) => addDays(w, 7))}
                aria-label="Next week"
                className="p-2 rounded-xl text-slate-600 hover:bg-white hover:text-sky-700 transition-colors"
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
                  startTime: '12:30',
                  endTime: '13:30',
                  defaultKind: 'lunch',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold"
            >
              <Utensils className="w-3.5 h-3.5" />
              Lunch
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenTaskModal({
                  mode: 'create',
                  startDate: liveNow.date,
                  startTime: '16:00',
                  endTime: '16:30',
                  defaultKind: 'break',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 text-xs font-bold"
            >
              <Coffee className="w-3.5 h-3.5" />
              Break
            </button>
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3B9AE1] hover:bg-[#2B86D6] text-white text-xs font-bold shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 mr-1 shrink-0">
            <Filter className="w-3.5 h-3.5" />
            Filter:
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategoryId(null)}
            className={`px-3 py-1 rounded-full text-xs font-bold border shrink-0 transition-colors ${
              selectedCategoryId === null
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            All
          </button>
          {categories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(active ? null : cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shrink-0 transition-all ${
                  active
                    ? 'border-slate-800 ring-2 ring-sky-200'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
                style={{ backgroundColor: active ? cat.color : `${cat.color}40` }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-slate-800">{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Original Interactive Weekly Timetable (8:00 AM – 10:30 PM) */}
      <TimetableGrid
        dates={dates}
        startHour={8}
        endMinutes={22 * 60 + 30}
        selectedCategoryId={selectedCategoryId}
        onOpenModal={onOpenTaskModal}
      />
    </div>
  );
}
