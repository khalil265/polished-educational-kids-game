import { Home, Play, RotateCcw } from 'lucide-react';

interface PauseOverlayProps {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

export function PauseOverlay({ onResume, onRestart, onMenu }: PauseOverlayProps) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-violet-950/45 px-4 backdrop-blur-[6px]">
      <div className="glass-panel w-full max-w-sm animate-pop-in rounded-3xl p-6 text-center">
        <h2 className="font-display text-3xl font-extrabold text-violet-950">Pause</h2>
        <p className="mt-1 font-body text-sm font-bold text-violet-900/70">
          Petite sieste ? La partie t'attend !
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="glossy-btn flex items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 px-6 py-3.5 font-display text-xl font-bold text-white transition-transform hover:scale-[1.03]"
          >
            <Play className="h-5 w-5 fill-white" />
            Reprendre
          </button>
          <button
            onClick={onRestart}
            className="glossy-btn flex items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-400 to-sky-600 px-6 py-3 font-display text-lg font-bold text-white transition-transform hover:scale-[1.03]"
          >
            <RotateCcw className="h-5 w-5" />
            Recommencer
          </button>
          <button
            onClick={onMenu}
            className="glossy-btn flex items-center justify-center gap-2 rounded-full bg-gradient-to-b from-slate-400 to-slate-500 px-6 py-3 font-display text-lg font-bold text-white transition-transform hover:scale-[1.03]"
          >
            <Home className="h-5 w-5" />
            Menu
          </button>
        </div>

        <p className="mt-4 font-body text-xs font-bold text-violet-900/50">
          Touche P ou Échap pour reprendre
        </p>
      </div>
    </div>
  );
}
