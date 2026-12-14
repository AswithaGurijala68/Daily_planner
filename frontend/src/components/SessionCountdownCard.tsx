import { CheckCircle2, Clock, Coffee, PlayCircle, Utensils } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { formatTime12h, timeToMinutes } from '../utils/date';
import { GoldenBellBadge } from './DoraemonDecor';

function formatRemaining(secondsLeft: number): { label: string; minutesOnly: number } {
  const safe = Math.max(0, secondsLeft);
  const mins = Math.ceil(safe / 60);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return { label: `${h}h ${m}m ${String(s).padStart(2, '0')}s`, minutesOnly: mins };
  }
  return { label: `${m}m ${String(s).padStart(2, '0')}s`, minutesOnly: mins };
}

export function SessionCountdownCard() {
  const { todayTasks, liveNow, toggleCompletion } = usePlanner();

  const sortedToday = [...todayTasks].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const nowSec = liveNow.totalSeconds;

  const activeSession = sortedToday.find((t) => {
    const startSec = timeToMinutes(t.startTime) * 60;
    const endSec = timeToMinutes(t.endTime) * 60;
    return !t.completed && nowSec >= startSec && nowSec < endSec;
  });

  const nextSession = sortedToday.find((t) => {
    const startSec = timeToMinutes(t.startTime) * 60;
    return !t.completed && startSec > nowSec;
  });

  const missedCount = sortedToday.filter((t) => {
    if (t.completed || t.sessionKind !== 'work') return false;
    return nowSec >= timeToMinutes(t.endTime) * 60;
  }).length;

  const activeTotalSec = activeSession
    ? (timeToMinutes(activeSession.endTime) - timeToMinutes(activeSession.startTime)) * 60
    : 0;
  const activeElapsedSec = activeSession
    ? Math.max(0, nowSec - timeToMinutes(activeSession.startTime) * 60)
    : 0;
  const activeRemainingSec = activeSession
    ? Math.max(0, timeToMinutes(activeSession.endTime) * 60 - nowSec)
    : 0;
  const activeProgressPct =
    activeTotalSec > 0 ? Math.min(100, Math.round((activeElapsedSec / activeTotalSec) * 100)) : 0;

  const nextCountdownSec = nextSession
    ? Math.max(0, timeToMinutes(nextSession.startTime) * 60 - nowSec)
    : 0;

  const remFormatted = formatRemaining(activeRemainingSec);
  const nextFormatted = formatRemaining(nextCountdownSec);

  return (
    <section
      aria-label="Live session countdown"
      className="rounded-3xl bg-white border border-sky-100 shadow-sm p-5 md:p-6 flex flex-col justify-between gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <GoldenBellBadge className="w-5 h-5" />
          <h2 className="text-base font-bold text-slate-800">Current Focus &amp; Countdown</h2>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-100">
          {liveNow.time12hWithSec}
        </span>
      </div>

      {activeSession ? (
        <div className="rounded-2xl p-4 border border-sky-100 bg-gradient-to-br from-[#F0F8FF] to-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: activeSession.color }}
                />
                <span className="text-xs font-bold uppercase tracking-wider text-sky-600">
                  {activeSession.sessionKind === 'lunch'
                    ? 'Lunch Time'
                    : activeSession.sessionKind === 'break'
                    ? 'Break Time'
                    : activeSession.categoryName || 'Active Session'}
                </span>
              </div>
              <h3 className="mt-1 text-xl font-extrabold text-slate-800 truncate">
                {activeSession.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatTime12h(activeSession.startTime)} – {formatTime12h(activeSession.endTime)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void toggleCompletion(activeSession, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" />
              Mark Done
            </button>
          </div>

          {activeSession.sessionKind === 'lunch' && (
            <p className="mt-2.5 text-xs font-medium text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5">
              <Utensils className="w-3.5 h-3.5" />
              It's time for your lunch! Take rest and recharge!
            </p>
          )}
          {activeSession.sessionKind === 'break' && (
            <p className="mt-2.5 text-xs font-medium text-sky-700 bg-sky-50 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5">
              <Coffee className="w-3.5 h-3.5" />
              Doraemon says: Take a small break. Your brain deserves some rest!
            </p>
          )}

          <div className="mt-4 flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-slate-700">
              Time left for this session:{' '}
              <span className="text-sky-600 font-extrabold">{remFormatted.minutesOnly} minutes</span>
            </p>
            <span className="text-xs font-mono font-bold text-slate-500">{remFormatted.label}</span>
          </div>

          <div className="mt-2 h-2.5 w-full rounded-full bg-sky-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#62B6F5] to-[#FF8FB1] transition-all duration-700"
              style={{ width: `${activeProgressPct}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-2xl p-4 border border-dashed border-sky-200 bg-[#F8FBFF] flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-700">No session running right now</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {nextSession
                ? 'Relax or review your notes before your next scheduled block.'
                : sortedToday.length > 0
                ? 'All scheduled sessions for today are finished or past!'
                : 'Click any time slot in your Weekly or Monthly Planner to add a session.'}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="rounded-2xl bg-[#FFF7FA] border border-pink-100 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-pink-600">
            <PlayCircle className="w-4 h-4" />
            <span>Next Upcoming Session</span>
          </div>
          {nextSession ? (
            <div className="mt-1.5">
              <p className="text-sm font-bold text-slate-800 truncate">{nextSession.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatTime12h(nextSession.startTime)} • Starts in{' '}
                <strong className="text-pink-600">{nextFormatted.label}</strong>
              </p>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500">No more sessions left today</p>
          )}
        </div>

        <div className="rounded-2xl bg-[#FFFDF2] border border-amber-100 p-3.5 flex flex-col justify-center">
          <p className="text-xs font-bold text-amber-700">Today's Schedule Status</p>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {sortedToday.filter((t) => t.completed).length} of {sortedToday.length} blocks checked
          </p>
          {missedCount > 0 && (
            <p className="text-xs text-slate-500 mt-0.5">
              {missedCount} earlier {missedCount === 1 ? 'session' : 'sessions'} missed — you can reschedule anytime!
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
