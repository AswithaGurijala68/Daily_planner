import confetti from 'canvas-confetti';
import { Heart, Sparkles, X } from 'lucide-react';
import { useEffect } from 'react';
import { usePlanner } from '../context/PlannerContext';
import { MissPravsAvatar, PocketBellIcon } from './DoraemonDecor';

/**
 * Special full-day celebration shown for ~5 seconds when every scheduled
 * task for today has been completed. Non-blocking so user can keep working.
 */
export function CelebrationModal() {
  const { celebration, closeCelebration } = usePlanner();

  useEffect(() => {
    if (!celebration?.open) return;

    try {
      confetti({
        particleCount: 95,
        spread: 85,
        origin: { x: 0.25, y: 0.65 },
        colors: ['#56B4F9', '#FF8FB8', '#FFD95A', '#86EFAC', '#C4B5FD'],
      });
      confetti({
        particleCount: 95,
        spread: 85,
        origin: { x: 0.75, y: 0.65 },
        colors: ['#56B4F9', '#FF8FB8', '#FFD95A', '#86EFAC', '#C4B5FD'],
      });
    } catch {
      // ignore confetti canvas issues
    }

    const timer = window.setTimeout(() => {
      closeCelebration();
    }, 5200);

    return () => window.clearTimeout(timer);
  }, [celebration, closeCelebration]);

  if (!celebration?.open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none w-[calc(100vw-2rem)] max-w-lg"
    >
      <div className="pointer-events-auto relative bg-gradient-to-br from-[#EAF5FF] via-white to-[#FFF0F6] rounded-3xl shadow-2xl border-2 border-pink-200 p-6 text-center overflow-hidden">
        <button
          type="button"
          onClick={closeCelebration}
          aria-label="Close daily celebration"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-white/80 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Full Doraemon Crew Cheering Together */}
        <div className="flex items-center justify-center gap-2 pt-1">
          <div className="animate-character-dance">
            <MissPravsAvatar character="nobita" className="w-12 h-12 sm:w-14 sm:h-14" />
          </div>
          <div className="animate-character-dance">
            <MissPravsAvatar character="doraemon" className="w-16 h-16 sm:w-20 sm:h-20 border-sky-300 shadow-md" />
          </div>
          <div className="animate-character-dance">
            <MissPravsAvatar character="dorami" className="w-14 h-14 sm:w-16 sm:h-16 border-amber-300 shadow-sm" />
          </div>
          <div className="animate-character-dance">
            <MissPravsAvatar character="shizuka" className="w-12 h-12 sm:w-14 sm:h-14 border-pink-300" />
          </div>
        </div>

        <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold shadow-2xs">
          <PocketBellIcon className="w-4 h-4" />
          <span>100% Daily Plan Complete!</span>
          <Heart className="w-3.5 h-3.5 fill-pink-500 text-pink-500" aria-hidden="true" />
        </div>

        <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold text-slate-800">
          Every Single Task Finished Today!
        </h2>

        <p className="mt-1 text-xs sm:text-sm text-slate-600">
          You completed all <strong className="text-sky-600">{celebration.completedCount}</strong>{' '}
          scheduled {celebration.completedCount === 1 ? 'task' : 'tasks'} for{' '}
          <span className="font-semibold">{celebration.date}</span>!
        </p>

        <blockquote className="mt-3.5 p-3 rounded-2xl bg-white/90 border border-pink-100 shadow-2xs text-slate-700 font-semibold text-xs sm:text-sm leading-relaxed">
          <Sparkles className="w-4 h-4 text-pink-400 inline mr-1.5 -mt-0.5" />
          "{celebration.quote}"
        </blockquote>
      </div>
    </div>
  );
}
