import { useState } from 'react';
import { Award, Crown, Home, Medal, RotateCcw, Send, Sparkles, Target, Trophy } from 'lucide-react';
import type { ScoreEntry } from '../game/storage';
import { medalFor } from '../game/storage';
import { ScoreTable } from './ScoreTable';

export interface GameStats {
  score: number;
  level: number;
  correct: number;
  wrong: number;
  timeouts: number;
  bestStreak: number;
}

interface GameOverScreenProps {
  stats: GameStats;
  canSave: boolean;
  savedId: string | null;
  entries: ScoreEntry[];
  initialName: string;
  onSave: (name: string) => void;
  onRestart: () => void;
  onMenu: () => void;
}

const MEDAL_ICONS = { bronze: Medal, silver: Award, gold: Trophy, genius: Crown } as const;

export function GameOverScreen({
  stats, canSave, savedId, entries, initialName, onSave, onRestart, onMenu,
}: GameOverScreenProps) {
  const [name, setName] = useState(initialName);
  const medal = medalFor(stats.score);
  const MedalIcon = MEDAL_ICONS[medal.icon];
  const total = stats.correct + stats.wrong + stats.timeouts;
  const accuracy = total > 0 ? Math.round((stats.correct / total) * 100) : 0;

  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center overflow-y-auto px-4 py-6">
      <div className="glass-panel my-auto flex w-full max-w-md animate-pop-in flex-col items-center rounded-3xl p-5 sm:p-6">
        <h2 className="text-center font-display text-3xl font-extrabold text-violet-950 sm:text-4xl">
          Partie terminée !
        </h2>

        {/* Médaille */}
        <div className="mt-3 flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-100 to-purple-100 px-4 py-1.5">
          <MedalIcon className="h-5 w-5" style={{ color: medal.color }} />
          <span className="font-display text-base font-bold" style={{ color: medal.color }}>
            {medal.title}
          </span>
        </div>

        {/* Score */}
        <div className="mt-3 text-center">
          <span className="block font-body text-xs font-extrabold uppercase tracking-widest text-violet-900/60">
            Ton score
          </span>
          <span className="font-display text-6xl font-extrabold leading-none text-violet-900">
            {stats.score}
          </span>
        </div>

        {/* Statistiques */}
        <div className="mt-4 grid w-full grid-cols-4 gap-2 text-center">
          {[
            { v: String(stats.correct), l: 'Réussies', icon: Sparkles, c: '#10b981' },
            { v: `${accuracy}%`, l: 'Précision', icon: Target, c: '#0ea5e9' },
            { v: `x${stats.bestStreak}`, l: 'Série max', icon: Award, c: '#f59e0b' },
            { v: String(stats.level), l: 'Niveau', icon: Trophy, c: '#8b5cf6' },
          ].map(({ v, l, icon: Icon, c }) => (
            <div key={l} className="rounded-2xl bg-white/70 px-1 py-2.5">
              <Icon className="mx-auto h-4 w-4" style={{ color: c }} />
              <span className="mt-0.5 block font-display text-lg font-extrabold leading-none text-violet-950">{v}</span>
              <span className="block font-body text-[10px] font-extrabold uppercase tracking-wide text-violet-900/50">{l}</span>
            </div>
          ))}
        </div>

        {/* Enregistrement du score */}
        {canSave && !savedId && (
          <form
            className="mt-4 w-full animate-pop-in"
            onSubmit={(e) => { e.preventDefault(); onSave(name); }}
          >
            <p className="text-center font-body text-sm font-extrabold text-violet-900/80">
              Tu es dans les meilleurs ! Écris ton prénom :
            </p>
            <div className="mt-2 flex gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={14}
                placeholder="Ton prénom"
                autoFocus={false}
                className="min-w-0 flex-1 rounded-full border-2 border-violet-200 bg-white/90 px-4 py-2.5 font-body text-base font-extrabold text-violet-950 placeholder-violet-300 outline-none focus:border-violet-500"
              />
              <button
                type="submit"
                disabled={name.trim().length === 0}
                className="glossy-btn flex items-center gap-1.5 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 py-2.5 font-display text-base font-bold text-white transition-transform hover:scale-105 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                OK
              </button>
            </div>
          </form>
        )}

        {/* Tableau des scores */}
        <div className="mt-4 w-full">
          <h3 className="mb-2 text-center font-display text-base font-bold text-violet-950">
            Tableau des champions
          </h3>
          <ScoreTable entries={entries} highlightId={savedId ?? undefined} />
        </div>

        {/* Actions */}
        <div className="mt-5 flex w-full gap-2.5">
          <button
            onClick={onRestart}
            className="glossy-btn flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-amber-300 to-orange-500 px-4 py-3.5 font-display text-xl font-extrabold text-white transition-transform hover:scale-[1.03]"
          >
            <RotateCcw className="h-5 w-5" />
            Rejouer
          </button>
          <button
            onClick={onMenu}
            aria-label="Retour au menu"
            className="glossy-btn flex items-center justify-center rounded-full bg-gradient-to-b from-slate-400 to-slate-500 px-4 py-3.5 text-white transition-transform hover:scale-105"
          >
            <Home className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 font-body text-xs font-bold text-violet-900/50">
          Astuce : appuie sur Entrée pour rejouer tout de suite
        </p>
      </div>
    </div>
  );
}
