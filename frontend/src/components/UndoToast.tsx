import { RotateCcw, X } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';

export function UndoToast() {
  const { undoInfo, undoLastCompletion, dismissUndo } = usePlanner();

  if (!undoInfo) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700/80 max-w-[calc(100vw-2rem)]"
    >
      <span className="text-sm font-medium truncate">
        Completed <strong className="font-semibold text-sky-300">{undoInfo.task.title}</strong>
      </span>
      <button
        type="button"
        onClick={() => void undoLastCompletion()}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold transition-colors shrink-0"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Undo
      </button>
      <button
        type="button"
        onClick={dismissUndo}
        aria-label="Dismiss undo notice"
        className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
