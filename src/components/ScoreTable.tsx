import { Crown, Medal, Trophy } from 'lucide-react';
import type { ScoreEntry } from '../game/storage';

interface ScoreTableProps {
  entries: ScoreEntry[];
  highlightId?: string;
  compact?: boolean;
}

export function ScoreTable({ entries, highlightId, compact }: ScoreTableProps) {
  if (entries.length === 0) {
    return (
      <p className="py-3 text-center font-body text-sm font-semibold text-violet-900/60">
        Aucun score pour l'instant — sois le premier champion !
      </p>
    );
  }

  const shown = compact ? entries.slice(0, 5) : entries;

  return (
    <ul className="w-full space-y-1.5">
      {shown.map((e, i) => (
        <li
          key={e.id}
          className={
            'flex items-center gap-3 rounded-2xl px-3.5 py-2 transition-transform ' +
            (e.id === highlightId
              ? 'animate-pop-in bg-violet-100 ring-2 ring-violet-400'
              : 'bg-white/60')
          }
        >
          <span className="flex h-7 w-7 items-center justify-center">
            {i === 0 ? (
              <Crown className="h-5 w-5 fill-amber-300 text-amber-500" />
            ) : i === 1 ? (
              <Trophy className="h-4.5 w-4.5 text-slate-400" />
            ) : i === 2 ? (
              <Medal className="h-4.5 w-4.5 text-amber-700" />
            ) : (
              <span className="font-display text-sm font-bold text-violet-900/50">{i + 1}</span>
            )}
          </span>
          <span className="min-w-0 flex-1 truncate font-body text-sm font-extrabold text-violet-950">
            {e.name}
          </span>
          <span className="rounded-full bg-violet-600/10 px-2 py-0.5 font-body text-[11px] font-extrabold text-violet-700">
            Niv. {e.level}
          </span>
          <span className="font-display text-base font-bold text-violet-900">{e.score}</span>
        </li>
      ))}
    </ul>
  );
}
