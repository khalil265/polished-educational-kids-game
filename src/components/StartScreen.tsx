import { BookOpen, Calculator, Eye, Globe, Hand, Keyboard, Leaf, Play, Puzzle, Volume2, VolumeX, Zap } from 'lucide-react';
import type { ScoreEntry } from '../game/storage';
import { ScoreTable } from './ScoreTable';

interface StartScreenProps {
  entries: ScoreEntry[];
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

const SUBJECTS = [
  { icon: Calculator, label: 'Maths', bg: '#0ea5e9' },
  { icon: BookOpen, label: 'Français', bg: '#ec4899' },
  { icon: Globe, label: 'Monde', bg: '#10b981' },
  { icon: Leaf, label: 'Nature', bg: '#f59e0b' },
  { icon: Puzzle, label: 'Logique', bg: '#8b5cf6' },
];

export function StartScreen({ entries, muted, onStart, onToggleMute }: StartScreenProps) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center overflow-y-auto px-4 py-6">
      <button
        onClick={onToggleMute}
        aria-label={muted ? 'Activer le son' : 'Couper le son'}
        className="chip-shadow absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/85 text-violet-800 transition-transform hover:scale-105 active:scale-95"
      >
        {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>

      <div className="my-auto flex w-full max-w-2xl flex-col items-center">
        {/* Mascotte */}
        <div className="relative animate-float-y">
          <div className="absolute inset-0 rounded-full bg-white/50 blur-2xl" />
          <img
            src="/mascot.png"
            alt="Professeur Chouette"
            className="relative h-28 w-28 rounded-full object-cover ring-4 ring-white/80 shadow-2xl sm:h-36 sm:w-36"
            draggable={false}
          />
        </div>

        {/* Titre */}
        <h1 className="mt-4 text-center font-display text-5xl font-extrabold leading-none tracking-tight text-white sm:text-6xl"
          style={{ textShadow: '0 3px 0 rgba(76,29,149,0.55), 0 10px 30px rgba(76,29,149,0.45)' }}>
          Bulles de Savoir
        </h1>
        <p className="mt-3 max-w-md text-center font-body text-base font-extrabold text-violet-950/80 sm:text-lg">
          Fais éclater les bonnes réponses et deviens un champion dans toutes les matières !
        </p>

        {/* Matières */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {SUBJECTS.map(({ icon: Icon, label, bg }) => (
            <span
              key={label}
              className="chip-shadow flex items-center gap-1.5 rounded-full px-3 py-1.5 font-body text-xs font-extrabold text-white sm:text-sm"
              style={{ background: bg }}
            >
              <Icon className="h-4 w-4" />
              {label}
            </span>
          ))}
        </div>

        {/* Bouton jouer */}
        <button
          onClick={onStart}
          className="glossy-btn group relative mt-7 flex items-center gap-3 rounded-full bg-gradient-to-b from-amber-300 to-orange-500 px-12 py-5 font-display text-3xl font-extrabold text-white transition-transform duration-150 hover:scale-105 focus:outline-none"
        >
          <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-orange-400" />
          <Play className="h-8 w-8 fill-white transition-transform group-hover:scale-110" />
          Jouer&nbsp;!
        </button>
        <p className="mt-3 flex items-center gap-1.5 font-body text-xs font-bold text-violet-950/70">
          <Keyboard className="h-4 w-4" />
          Astuce clavier : touches 1-4 ou flèches + Entrée • P = pause
        </p>

        {/* Comment jouer */}
        <div className="glass-panel mt-6 grid w-full grid-cols-1 gap-3 rounded-3xl p-4 min-[560px]:grid-cols-3">
          {[
            { icon: Eye, title: '1. Lis la question', text: 'Elle arrive en haut de l’écran.' },
            { icon: Hand, title: '2. Touche la bulle', text: 'Éclate la bonne réponse du doigt !' },
            { icon: Zap, title: '3. Sois rapide', text: 'Enchaîne les combos avant la fin du temps.' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3 rounded-2xl bg-white/60 p-3 text-left">
              <span className="chip-shadow flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-violet-500 to-purple-700 text-white">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span>
                <span className="block font-display text-sm font-bold text-violet-950">{title}</span>
                <span className="block font-body text-xs font-bold text-violet-900/70">{text}</span>
              </span>
            </div>
          ))}
        </div>

        {/* Meilleurs scores */}
        {entries.length > 0 && (
          <div className="glass-panel mt-4 w-full max-w-md rounded-3xl p-4">
            <h2 className="mb-2 text-center font-display text-lg font-bold text-violet-950">
              Tableau des champions
            </h2>
            <ScoreTable entries={entries} compact />
          </div>
        )}
      </div>
    </div>
  );
}
