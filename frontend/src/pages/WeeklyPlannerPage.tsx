import { ChevronLeft, ChevronRight, Coffee, Filter, Plus, RotateCcw, Utensils } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TakeCopterIcon } from '../components/DoraemonDecor';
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
  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get('date');

  const [weekStart, setWeekStart] = useState<string>(() =>
    getSundayOfWeek(dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : liveNow.date),
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  useEffect(() => {
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      setWeekStart(getSundayOfWeek(dateParam));
    }
  }, [dateParam]);

  const dates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const weekEnd = dates[6];

  useEffect(() => {
    void loadRange(weekStart, weekEnd);
  }, [weekStart, weekEnd, loadRange]);

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Compact Full-Width Weekly Controls Toolbar */}
      <div className="rounded-2xl bg-white/95 border border-sky-100 shadow-xs px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <TakeCopterIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold text-slate-800 leading-tight">
              Weekly Timetable{' '}
              <span className="text-xs font-bold text-sky-600 ml-1">
                ({formatReadableDate(weekStart)} – {formatReadableDate(weekEnd)})
              </span>
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              6:00 AM – 12:00 AM Midnight • Click or drag across slots • 5-minute precision
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-sky-50 border border-sky-100 p-0.5">
            <button
              type="button"
              onClick={() => setWeekStart((w) => addDays(w, -7))}
              aria-label="Previous week"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:text-sky-700 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekStart(getSundayOfWeek(liveNow.date))}
              className="px-2.5 py-1 rounded-lg text-xs font-extrabold text-sky-700 hover:bg-white transition-colors inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Today
            </button>
            <button
              type="button"
              onClick={() => setWeekStart((w) => addDays(w, 7))}
              aria-label="Next week"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-white hover:text-sky-700 transition-colors"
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold"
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 text-xs font-bold"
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
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Task
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="w-full flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-100">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 mr-1 shrink-0">
            <Filter className="w-3 h-3" />
            Filter:
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategoryId(null)}
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 transition-colors ${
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
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 transition-all ${
                  active
                    ? 'border-slate-800 ring-2 ring-sky-200'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
                style={{ backgroundColor: active ? cat.color : `${cat.color}45` }}
              >
                <span
                  className="w-2 h-2 rounded-full border border-black/15"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-slate-800">{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full-Window Weekly Timetable (6:00 AM – 12:00 AM Midnight) */}
      <TimetableGrid
        dates={dates}
        startHour={6}
        endMinutes={24 * 60}
        selectedCategoryId={selectedCategoryId}
        onOpenModal={onOpenTaskModal}
      />
    </div>
  );
}
