import confetti from 'canvas-confetti';
import { Sparkles, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { usePlanner } from '../context/PlannerContext';
import { MissPravsAvatar, PocketBellIcon } from './DoraemonDecor';

export function CelebrationModal() {
  const { celebration, closeCelebration } = usePlanner();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (celebration?.open && !dialog.open) {
      dialog.showModal();
      try {
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 },
          colors: ['#56B4F9', '#FF8FB8', '#FFD95A', '#86EFAC', '#C4B5FD'],
        });
      } catch {
        // ignore confetti canvas issues
      }
    } else if (!celebration?.open && dialog.open) {
      dialog.close();
    }
  }, [celebration]);

  if (!celebration) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={closeCelebration}
      className="w-full max-w-md rounded-3xl"
    >
      <div className="relative bg-gradient-to-b from-[#EAF5FF] via-white to-[#FFF2F7] rounded-3xl shadow-2xl border-2 border-sky-200 p-7 text-center overflow-hidden">
        <button
          type="button"
          onClick={closeCelebration}
          aria-label="Close celebration"
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-white/80 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mx-auto w-24 h-24 rounded-full bg-white shadow-md border-2 border-sky-200 flex items-center justify-center animate-character-dance overflow-hidden">
          <MissPravsAvatar character="doraemon" className="w-24 h-24" />
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
          <PocketBellIcon className="w-4 h-4" />
          <span>100% Daily Goal Achieved</span>
        </div>

        <h1 id={titleId} className="mt-3 text-2xl font-extrabold text-slate-800">
          Amazing work today!
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          You completed all <strong className="text-sky-600">{celebration.completedCount}</strong>{' '}
          planned {celebration.completedCount === 1 ? 'session' : 'sessions'} for{' '}
          <span className="font-semibold">{celebration.date}</span>.
        </p>

        <blockquote className="mt-5 p-4 rounded-2xl bg-white/90 border border-pink-100 shadow-sm text-slate-700 font-medium text-sm leading-relaxed">
          <Sparkles className="w-4 h-4 text-pink-400 inline mr-1.5 -mt-0.5" />
          "{celebration.quote}"
        </blockquote>

        <button
          type="button"
          autoFocus
          onClick={closeCelebration}
          className="mt-6 w-full py-3 px-5 rounded-2xl bg-[#56B4F9] hover:bg-[#2478CC] text-white font-bold text-sm shadow-md shadow-sky-200 transition-all"
        >
          Keep Shining Tomorrow!
        </button>
      </div>
    </dialog>
  );
}
