import confetti from 'canvas-confetti';
import { Heart, Pause, Play, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePlanner } from '../context/PlannerContext';

export function TaskCelebrationOverlay() {
  const { taskCelebration, dismissTaskCelebration } = usePlanner();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!taskCelebration) return;
    setPaused(false);
    try {
      confetti({
        particleCount: 55,
        spread: 70,
        origin: { x: 0.88, y: 0.82 },
        colors: ['#56B4F9', '#FF8FB8', '#FFD95A', '#86EFAC', '#C4B5FD'],
      });
    } catch {
      // ignore canvas errors
    }
  }, [taskCelebration]);

  if (!taskCelebration) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 lg:bottom-5 right-4 z-50 pointer-events-none max-w-sm w-[calc(100vw-2rem)]"
    >
      <div
        className="pointer-events-auto relative rounded-3xl bg-white/95 backdrop-blur-md border-2 shadow-2xl p-4 flex items-center gap-3.5 overflow-hidden"
        style={{ borderColor: taskCelebration.character.accentColor }}
      >
        {/* Floating sparkles & hearts */}
        <Sparkles
          className={`w-4 h-4 text-amber-400 absolute top-2.5 left-3 ${
            paused ? '' : 'animate-sparkle-pop'
          }`}
          aria-hidden="true"
        />
        <Heart
          className={`w-3.5 h-3.5 text-pink-400 fill-pink-400 absolute top-2.5 right-16 ${
            paused ? '' : 'animate-sparkle-pop'
          }`}
          aria-hidden="true"
        />
        <Sparkles
          className={`w-3.5 h-3.5 text-sky-400 absolute bottom-3 left-20 ${
            paused ? '' : 'animate-sparkle-pop'
          }`}
          aria-hidden="true"
        />

        <div className="relative shrink-0">
          <div
            className={`w-20 h-20 rounded-2xl overflow-hidden border-2 shadow-md ${
              paused ? '' : 'animate-character-dance'
            }`}
            style={{ borderColor: taskCelebration.character.accentColor }}
          >
            <img
              src={taskCelebration.character.imageUrl}
              alt={`${taskCelebration.character.name} celebrating`}
              className="w-full h-full object-cover"
            />
          </div>
          <span
            className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-slate-900 shadow-xs whitespace-nowrap"
            style={{ backgroundColor: taskCelebration.character.accentColor }}
          >
            {taskCelebration.character.name}
          </span>
        </div>

        <div className="flex-1 min-w-0 pr-6">
          <p className="text-xs font-extrabold text-pink-500 uppercase tracking-wide flex items-center gap-1">
            <span>Task Completed!</span>
            <Heart className="w-3 h-3 fill-pink-500 text-pink-500" aria-hidden="true" />
          </p>
          <p className="mt-0.5 text-sm font-extrabold text-slate-800 leading-snug">
            {taskCelebration.message}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-slate-500 truncate">
            Finished: {taskCelebration.taskTitle}
          </p>
        </div>

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play celebration animation' : 'Pause celebration animation'}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={dismissTaskCelebration}
            aria-label="Dismiss celebration"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
