import {
  ArrowRight,
  Bell,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  Coffee,
  Flame,
  ListTodo,
  Plus,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AnywhereDoorIcon,
  MissPravsAvatar,
  PocketBellIcon,
  TakeCopterIcon,
} from '../components/DoraemonDecor';
import { SessionCountdownCard } from '../components/SessionCountdownCard';
import type { TaskModalInitialState } from '../components/TaskModal';
import { useAuth } from '../context/AuthContext';
import { usePlanner } from '../context/PlannerContext';
import { DAY_NAMES_SHORT, formatFullDate, formatTime12h } from '../utils/date';

export function DashboardPage({
  onOpenTaskModal,
}: {
  onOpenTaskModal: (initial: TaskModalInitialState) => void;
}) {
  const { user } = useAuth();
  const {
    todayTasks,
    personalTasks,
    dailyProgress,
    weeklyProgress,
    liveNow,
    toggleCompletion,
  } = usePlanner();

  const greeting =
    liveNow.hours < 12
      ? 'Good morning'
      : liveNow.hours < 17
      ? 'Good afternoon'
      : 'Good evening';

  const dailyPct = dailyProgress?.percentage ?? 0;
  const completedCount = dailyProgress?.completedApplicable ?? 0;
  const totalCount = dailyProgress?.totalApplicable ?? 0;
  const upcomingPersonal = personalTasks.filter((t) => t.status === 'pending').slice(0, 4);

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-5">
      {/* MissPravs Hero Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-[#EAF5FF] via-white to-[#FFF0F6] border-2 border-sky-100 shadow-sm p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <MissPravsAvatar character="doraemon" className="w-16 h-16 sm:w-20 sm:h-20 animate-float-soft" />
            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border border-amber-200 flex items-center justify-center shadow-xs">
              <TakeCopterIcon className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-sky-100 text-xs font-bold text-sky-600 shadow-2xs">
              <PocketBellIcon className="w-4 h-4" />
              <span>{formatFullDate(liveNow.date)}</span>
              <span>•</span>
              <span>{liveNow.time12hWithSec}</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-800">
              {greeting}, {user?.displayName}!
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
              <span className="font-bold text-pink-500">MissPravs — Me ❤️ Doraemon</span>
              {' • '}
              {user?.studyGoal || 'Plan calmly, celebrate every session, and stay consistent.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/weekly"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#3B9AE1] to-[#56B4F9] hover:from-[#2478CC] hover:to-[#3B9AE1] text-white text-xs sm:text-sm font-bold shadow-sm shadow-sky-200"
          >
            <CalendarDays className="w-4 h-4" />
            Weekly Planner
          </Link>
          <Link
            to="/monthly"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs sm:text-sm font-bold"
          >
            <CalendarRange className="w-4 h-4" />
            Yearly Overview
          </Link>
          <Link
            to="/personal"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white hover:bg-pink-50 text-pink-600 border border-pink-200 text-xs sm:text-sm font-bold"
          >
            <ListTodo className="w-4 h-4" />
            Personal Tasks
          </Link>
          <Link
            to="/pending"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white hover:bg-amber-50 text-amber-700 border border-amber-200 text-xs sm:text-sm font-bold"
          >
            <CheckSquare className="w-4 h-4" />
            Pending Tasks
          </Link>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white hover:bg-sky-50 text-slate-600 border border-slate-200 text-xs sm:text-sm font-bold"
          >
            <Bell className="w-4 h-4" />
            Alerts
          </Link>
        </div>
      </section>

      {/* Main Grid: Live Countdown + Daily/Weekly Progress */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7">
          <SessionCountdownCard />
        </div>

        <div className="xl:col-span-5 space-y-5">
          {/* Daily Progress */}
          <section
            aria-label="Daily progress"
            className="rounded-3xl bg-white border border-sky-100 shadow-sm p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-800">Today's Progress</h2>
              <span className="text-2xl font-extrabold text-[#2478CC]">{dailyPct}%</span>
            </div>

            <div className="mt-3 h-3.5 w-full rounded-full bg-sky-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#56B4F9] via-[#7DD3FC] to-[#FF8FB8] transition-all duration-500"
                style={{ width: `${dailyPct}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-[#F0F8FF] p-3">
                <p className="text-lg font-extrabold text-slate-800">
                  {completedCount}/{totalCount}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">Completed</p>
              </div>
              <div className="rounded-2xl bg-[#FFFDF2] p-3">
                <p className="text-lg font-extrabold text-amber-700">
                  {dailyProgress?.pendingApplicable ?? 0}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">Pending</p>
              </div>
              <div className="rounded-2xl bg-[#FFF5F8] p-3">
                <p className="text-lg font-extrabold text-pink-600">
                  {dailyProgress?.breaksTotal ?? 0}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">Breaks/Lunch</p>
              </div>
            </div>

            {dailyProgress?.allCompleted && (
              <p className="mt-3 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 shrink-0" />
                All study tasks completed today — wonderful consistency!
              </p>
            )}
          </section>

          {/* Weekly Summary & Streak */}
          <section
            aria-label="Weekly productivity summary"
            className="rounded-3xl bg-white border border-sky-100 shadow-sm p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-800">Weekly Consistency</h2>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                {weeklyProgress?.streakDays ?? 0} day streak
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between text-xs text-slate-600">
              <span>
                Weekly completion:{' '}
                <strong className="text-slate-800">
                  {weeklyProgress?.completedApplicable ?? 0} / {weeklyProgress?.totalApplicable ?? 0}
                </strong>{' '}
                tasks
              </span>
              <span className="font-extrabold text-sky-600">
                {weeklyProgress?.percentage ?? 0}%
              </span>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1.5">
              {(weeklyProgress?.days || []).map((day, idx) => (
                <div key={day.date} className="flex flex-col items-center gap-1.5">
                  <div className="w-full h-14 rounded-xl bg-sky-50 border border-sky-100 flex items-end overflow-hidden p-0.5">
                    <div
                      className="w-full rounded-lg bg-[#56B4F9] transition-all duration-500"
                      style={{
                        height: `${day.totalApplicable === 0 ? 8 : Math.max(12, day.percentage)}%`,
                        opacity: day.totalApplicable === 0 ? 0.25 : 1,
                      }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-bold ${
                      day.date === liveNow.date ? 'text-sky-600' : 'text-slate-400'
                    }`}
                  >
                    {DAY_NAMES_SHORT[idx]}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Row: Today View + Personal Reminders Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          aria-label="Today's schedule"
          className="lg:col-span-8 rounded-3xl bg-white border border-sky-100 shadow-sm p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-800">Today View</h2>
              <p className="text-xs text-slate-500">
                Check off sessions to trigger your Doraemon friend celebration!
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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
                Add Lunch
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
                Add Break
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3B9AE1] hover:bg-[#2478CC] text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Session
              </button>
            </div>
          </div>

          {todayTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-sky-200 bg-[#F9FCFF] p-8 text-center">
              <p className="text-sm font-bold text-slate-700">Your schedule for today is open!</p>
              <Link
                to="/weekly"
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold"
              >
                <AnywhereDoorIcon className="w-4 h-4" />
                Open Weekly Planner <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {todayTasks.map((task) => (
                <li
                  key={task.occurrenceId}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-sky-50/40 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={(e) => void toggleCompletion(task, e.target.checked)}
                      aria-label={`Mark ${task.title} completed`}
                      className="w-5 h-5 accent-emerald-500 rounded-md cursor-pointer shrink-0"
                    />
                    <span
                      className="w-3 h-8 rounded-full shrink-0"
                      style={{ backgroundColor: task.color }}
                    />
                    <button
                      type="button"
                      onClick={() => onOpenTaskModal({ mode: 'edit', task })}
                      className="text-left min-w-0"
                    >
                      <p
                        className={`text-sm font-bold text-slate-800 truncate ${
                          task.completed ? 'line-through opacity-60' : ''
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatTime12h(task.startTime)} – {formatTime12h(task.endTime)}
                        {task.categoryName ? ` • ${task.categoryName}` : ''}
                      </p>
                    </button>
                  </div>

                  {task.completed && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      Done
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-label="Personal reminders preview"
          className="lg:col-span-4 rounded-3xl bg-white border border-pink-100 shadow-sm p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-800">Personal Reminders</h2>
              <Link to="/personal" className="text-xs font-bold text-pink-600 hover:underline">
                View all
              </Link>
            </div>
            {upcomingPersonal.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">
                No upcoming personal reminders. Add things like medicine, calls, or water breaks!
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {upcomingPersonal.map((p) => (
                  <li
                    key={p.id}
                    className="rounded-2xl bg-[#FFF6FA] border border-pink-100 px-3 py-2.5"
                  >
                    <p className="text-xs font-extrabold text-slate-800 truncate">{p.title}</p>
                    <p className="text-[11px] text-pink-600 font-semibold">
                      {p.dueDate} • {formatTime12h(p.reminderTime)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            to="/personal"
            className="w-full py-2.5 px-4 rounded-2xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-xs font-extrabold text-center"
          >
            Manage Personal Tasks
          </Link>
        </section>
      </div>
    </div>
  );
}
