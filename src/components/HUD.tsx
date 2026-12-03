import { Flame, Heart, Pause, Star, Volume2, VolumeX } from 'lucide-react';

interface HUDProps {
  score: number;
  hearts: number;
  maxHearts: number;
  level: number;
  mult: number;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

export function HUD({ score, hearts, maxHearts, level, mult, muted, onPause, onToggleMute }: HUDProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
      <div className="mx-auto flex max-w-4xl items-center gap-2 px-3 pt-3 sm:gap-3">
        {/* Score */}
        <div className="chip-shadow flex items-center gap-2 rounded-full bg-white/85 px-4 py-2 backdrop-blur-md">
          <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
          <span className="font-display text-xl font-bold leading-none text-violet-900">
            {score}
          </span>
        </div>

        {/* Cœurs */}
        <div className="chip-shadow flex items-center gap-1 rounded-full bg-white/85 px-3 py-2 backdrop-blur-md">
          {Array.from({ length: maxHearts }).map((_, i) => (
            <Heart
              key={i}
              className={
                'h-4 w-4 transition-all duration-300 sm:h-5 sm:w-5 ' +
                (i < hearts ? 'fill-rose-500 text-rose-500 scale-100' : 'fill-slate-200 text-slate-300 scale-75')
              }
            />
          ))}
        </div>

        {/* Niveau */}
        <div className="chip-shadow hidden items-center rounded-full bg-violet-600/90 px-3.5 py-2 backdrop-blur-md min-[400px]:flex">
          <span className="font-display text-sm font-bold leading-none text-white">
            Niv. {level}
          </span>
        </div>

        {/* Multiplicateur de combo */}
        {mult >= 2 && (
          <div className="chip-shadow flex animate-pop-in items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-3.5 py-2 backdrop-blur-md">
            <Flame className="h-4 w-4 fill-amber-300 text-amber-300" />
            <span className="font-display text-sm font-bold leading-none text-white">x{mult}</span>
          </div>
        )}

        <div className="flex-1" />

        {/* Boutons */}
        <div className="pointer-events-auto flex gap-2">
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            className="chip-shadow flex h-10 w-10 items-center justify-center rounded-full bg-white/85 text-violet-800 backdrop-blur-md transition-transform hover:scale-105 active:scale-95"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            onClick={onPause}
            aria-label="Mettre en pause"
            className="chip-shadow flex h-10 w-10 items-center justify-center rounded-full bg-white/85 text-violet-800 backdrop-blur-md transition-transform hover:scale-105 active:scale-95"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
