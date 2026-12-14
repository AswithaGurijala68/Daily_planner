import { ChevronLeft, ChevronRight, Filter, Layers, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { TaskModalInitialState } from '../components/TaskModal';
import { TimetableGrid } from '../components/TimetableGrid';
import { usePlanner } from '../context/PlannerContext';
import {
  formatReadableDate,
  getMonthWeekSections,
  MONTH_NAMES,
  parsePlainDate,
} from '../utils/date';

export function MonthlyPlannerPage({
  onOpenTaskModal,
}: {
  onOpenTaskModal: (initial: TaskModalInitialState) => void;
}) {
  const { categories, liveNow, loadRange } = usePlanner();
  const initialDate = parsePlainDate(liveNow.date);

  const [year, setYear] = useState<number>(initialDate.year);
  const [month, setMonth] = useState<number>(initialDate.month); // 1..12
  const [activeWeekTab, setActiveWeekTab] = useState<number | 'all'>(1);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const weekSections = useMemo(() => getMonthWeekSections(year, month), [year, month]);

  const monthRangeStart = weekSections[0].weekStart;
  const monthRangeEnd = weekSections[weekSections.length - 1].weekEnd;

  useEffect(() => {
    void loadRange(monthRangeStart, monthRangeEnd);
  }, [monthRangeStart, monthRangeEnd, loadRange]);

  // Keep activeWeekTab valid when switching between 4-week and 5/6-week months
  useEffect(() => {
    if (activeWeekTab !== 'all' && activeWeekTab > weekSections.length) {
      setActiveWeekTab(weekSections.length);
    }
  }, [weekSections.length, activeWeekTab]);

  const goPrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const yearOptions = useMemo(() => {
    const arr: number[] = [];
    for (let y = initialDate.year - 2; y <= initialDate.year + 5; y += 1) {
      arr.push(y);
    }
    return arr;
  }, [initialDate.year]);

  const visibleSections =
    activeWeekTab === 'all'
      ? weekSections
      : weekSections.filter((s) => s.weekNumber === activeWeekTab);

  return (
    <div className="space-y-5">
      {/* Monthly Header & Selectors */}
      <div className="rounded-3xl bg-white border border-sky-100 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">
              Monthly Timetable Planner
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Plan {MONTH_NAMES[month - 1]} {year} across {weekSections.length} calendar weeks (8:00 AM – 11:00 PM). Syncs directly with your Weekly Planner.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-sky-50 border border-sky-100 p-1">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="p-2 rounded-xl text-slate-600 hover:bg-white hover:text-sky-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                aria-label="Select month"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-sky-100 text-xs font-extrabold text-slate-800"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Select year"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-sky-100 text-xs font-extrabold text-slate-800"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="p-2 rounded-xl text-slate-600 hover:bg-white hover:text-sky-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenTaskModal({
                  mode: 'create',
                  startDate:
                    visibleSections[0]?.dates.find((d) => parsePlainDate(d).month === month) ||
                    liveNow.date,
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

        {/* Week 1..Week 4 (+ Week 5/6) Tabs & All Weeks Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
          <div role="tablist" aria-label="Month weeks" className="flex flex-wrap items-center gap-1.5">
            {weekSections.map((sec) => {
              const active = activeWeekTab === sec.weekNumber;
              return (
                <button
                  key={sec.weekNumber}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setActiveWeekTab(sec.weekNumber)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                    active
                      ? 'bg-[#3B9AE1] text-white border-[#3B9AE1] shadow-xs'
                      : 'bg-sky-50/70 text-slate-700 border-sky-100 hover:bg-sky-100'
                  }`}
                >
                  {sec.label}
                  <span className="ml-1.5 opacity-80 font-semibold hidden sm:inline">
                    ({formatReadableDate(sec.weekStart)} – {formatReadableDate(sec.weekEnd)})
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setActiveWeekTab('all')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                activeWeekTab === 'all'
                  ? 'bg-pink-500 text-white border-pink-500 shadow-xs'
                  : 'bg-pink-50 text-pink-700 border-pink-200 hover:bg-pink-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              All {weekSections.length} Weeks
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button
              type="button"
              onClick={() => setSelectedCategoryId(null)}
              className={`px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 ${
                selectedCategoryId === null
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  setSelectedCategoryId(selectedCategoryId === cat.id ? null : cat.id)
                }
                className={`px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 ${
                  selectedCategoryId === cat.id ? 'border-slate-800' : 'border-slate-200'
                }`}
                style={{
                  backgroundColor:
                    selectedCategoryId === cat.id ? cat.color : `${cat.color}40`,
                }}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Render Selected Week Section(s) */}
      <div className="space-y-8">
        {visibleSections.map((sec) => (
          <section key={`${year}-${month}-w${sec.weekNumber}`} className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5">
                <span className="px-3 py-1 rounded-full bg-[#3B9AE1] text-white text-xs font-extrabold">
                  {sec.label}
                </span>
                <h2 className="text-base font-extrabold text-slate-800">
                  {formatReadableDate(sec.weekStart)} – {formatReadableDate(sec.weekEnd)}
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                Dimmed dates belong to adjacent month
              </span>
            </div>

            <TimetableGrid
              dates={sec.dates}
              startHour={8}
              endMinutes={23 * 60}
              highlightMonth={month}
              selectedCategoryId={selectedCategoryId}
              onOpenModal={onOpenTaskModal}
            />
          </section>
        ))}
      </div>
    </div>
  );
}
