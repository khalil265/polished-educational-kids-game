import { useCallback, useEffect, useRef, useState } from 'react';
import { BubbleEngine } from './game/engine';
import { generateQuestion, PRAISE, ENCOURAGE, SUBJECT_META, type Question } from './game/questions';
import { loadScores, qualifies, saveScore, loadLastName, saveLastName, type ScoreEntry } from './game/storage';
import {
  isMuted, setMuted, unlockAudio,
  sfxPop, sfxCorrect, sfxWrong, sfxTimeout, sfxTick, sfxLevelUp, sfxGameOver, sfxClick, sfxHeart,
} from './game/audio';
import { HUD } from './components/HUD';
import { StartScreen } from './components/StartScreen';
import { PauseOverlay } from './components/PauseOverlay';
import { GameOverScreen, type GameStats } from './components/GameOverScreen';

type Phase = 'menu' | 'playing' | 'gameover';

interface Feedback {
  text: string;
  kind: 'good' | 'bad';
  key: number;
}

const MAX_HEARTS = 5;
const timeForLevel = (level: number) => Math.max(4, 9.5 - (level - 1) * 0.7);
const pickOne = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export function Game() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BubbleEngine | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  // ------ état logique mutable (lu par les callbacks de l'engine) ------
  const g = useRef({
    phase: 'menu' as Phase,
    paused: false,
    question: null as Question | null,
    timerActive: false,
    timeLeft: 0,
    timeMax: 8,
    lastTickSec: 99,
    hearts: 3,
    level: 1,
    streak: 0,
    mult: 1,
    correct: 0,
    wrong: 0,
    timedOut: 0,
    bestStreak: 0,
    score: 0,
  });

  // ------ état affiché ------
  const [phase, setPhase] = useState<Phase>('menu');
  const [paused, setPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [level, setLevel] = useState(1);
  const [mult, setMult] = useState(1);
  const [question, setQuestion] = useState<Question | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [levelBanner, setLevelBanner] = useState<number | null>(null);
  const [mutedState, setMutedState] = useState(isMuted());
  const [entries, setEntries] = useState<ScoreEntry[]>(() => loadScores());
  const [gameStats, setGameStats] = useState<GameStats | null>(null);
  const [canSave, setCanSave] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const cbRef = useRef({
    onBubble: (_i: number) => {},
    onTick: (_dt: number) => {},
    onBubblesReady: () => {},
  });

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };
  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const resetBar = () => {
    const el = barRef.current;
    if (el) {
      el.style.transform = 'scaleX(1)';
      el.style.background = 'linear-gradient(90deg,#34d399,#38bdf8,#a78bfa)';
    }
  };

  // -----------------------------------------------------------------------
  // Cycle de vie des questions
  // -----------------------------------------------------------------------

  const nextQuestion = useCallback(() => {
    const gg = g.current;
    if (gg.phase !== 'playing') return;
    const q = generateQuestion(gg.level);
    gg.question = q;
    gg.timerActive = false;
    gg.timeMax = timeForLevel(gg.level);
    gg.timeLeft = gg.timeMax;
    gg.lastTickSec = 99;
    setQuestion(q);
    setFeedback(null);
    resetBar();
    engineRef.current?.spawnAnswers(q.answers);
  }, []);

  const endGame = useCallback(() => {
    const gg = g.current;
    clearTimers();
    gg.phase = 'gameover';
    gg.timerActive = false;
    gg.paused = false;
    if (engineRef.current) {
      engineRef.current.paused = false;
      engineRef.current.clearBubbles();
      engineRef.current.setMode('idle');
    }
    setPaused(false);
    sfxGameOver();
    setGameStats({
      score: gg.score,
      level: gg.level,
      correct: gg.correct,
      wrong: gg.wrong,
      timeouts: gg.timedOut,
      bestStreak: gg.bestStreak,
    });
    setCanSave(qualifies(gg.score));
    setSavedId(null);
    setEntries(loadScores());
    setPhase('gameover');
  }, []);

  const onCorrect = useCallback((i: number) => {
    const gg = g.current;
    const engine = engineRef.current;
    gg.streak += 1;
    gg.correct += 1;
    gg.bestStreak = Math.max(gg.bestStreak, gg.streak);
    gg.mult = Math.min(5, 1 + Math.floor(gg.streak / 4));
    const pts = Math.round(((100 + gg.timeLeft * 12) * gg.mult) / 10) * 10;
    gg.score += pts;

    sfxPop();
    sfxCorrect();
    engine?.resolveCorrect(i, `+${pts}`);
    if (gg.mult >= 2) {
      engine?.floatText(`COMBO x${gg.mult} !`, window.innerWidth / 2, window.innerHeight * 0.3, '#fde047', 24);
    }

    setScore(gg.score);
    setMult(gg.mult);
    setFeedback({ text: pickOne(PRAISE), kind: 'good', key: Date.now() });

    // Cœur bonus toutes les 12 bonnes réponses
    if (gg.correct % 12 === 0 && gg.hearts < MAX_HEARTS) {
      gg.hearts += 1;
      setHearts(gg.hearts);
      sfxHeart();
      engine?.floatText('+1 cœur !', window.innerWidth / 2, window.innerHeight * 0.42, '#fda4af', 26);
    }

    // Niveau supérieur tous les 5 succès
    const newLevel = Math.floor(gg.correct / 5) + 1;
    if (newLevel > gg.level) {
      gg.level = newLevel;
      setLevel(newLevel);
      engine?.celebrate();
      sfxLevelUp();
      setLevelBanner(newLevel);
      schedule(() => setLevelBanner(null), 1500);
    }

    schedule(nextQuestion, 950);
  }, [nextQuestion]);

  const onWrong = useCallback((i: number, correctIdx: number) => {
    const gg = g.current;
    gg.wrong += 1;
    gg.streak = 0;
    gg.mult = 1;
    gg.hearts -= 1;

    sfxWrong();
    engineRef.current?.resolveWrong(i, correctIdx);
    setHearts(Math.max(0, gg.hearts));
    setMult(1);
    setFeedback({ text: pickOne(ENCOURAGE), kind: 'bad', key: Date.now() });

    if (gg.hearts <= 0) schedule(endGame, 1150);
    else schedule(nextQuestion, 1050);
  }, [endGame, nextQuestion]);

  const onTimeout = useCallback(() => {
    const gg = g.current;
    if (!gg.question) return;
    const correctIdx = gg.question.answers.findIndex((a) => a.correct);
    gg.timedOut += 1;
    gg.streak = 0;
    gg.mult = 1;
    gg.hearts -= 1;

    sfxTimeout();
    engineRef.current?.resolveTimeout(correctIdx);
    setHearts(Math.max(0, gg.hearts));
    setMult(1);
    setFeedback({ text: 'Le temps est écoulé !', kind: 'bad', key: Date.now() });

    if (gg.hearts <= 0) schedule(endGame, 1150);
    else schedule(nextQuestion, 1050);
  }, [endGame, nextQuestion]);

  // -----------------------------------------------------------------------
  // Contrôles de partie
  // -----------------------------------------------------------------------

  const startGame = useCallback(() => {
    const engine = engineRef.current;
    unlockAudio();
    clearTimers();
    const gg = g.current;
    Object.assign(gg, {
      phase: 'playing', paused: false, timerActive: false, timeLeft: 0, timeMax: 8,
      lastTickSec: 99, hearts: 3, level: 1, streak: 0, mult: 1,
      correct: 0, wrong: 0, timedOut: 0, bestStreak: 0, score: 0, question: null,
    });
    if (engine) {
      engine.paused = false;
      engine.setMode('game');
    }
    setScore(0); setHearts(3); setLevel(1); setMult(1);
    setFeedback(null); setPaused(false);
    setPhase('playing');
    gg.phase = 'playing';
    // petite respiration avant la première question
    schedule(nextQuestion, 350);
  }, [nextQuestion]);

  const togglePause = useCallback((value?: boolean) => {
    const gg = g.current;
    if (gg.phase !== 'playing') return;
    const next = value ?? !gg.paused;
    gg.paused = next;
    if (engineRef.current) engineRef.current.paused = next;
    setPaused(next);
    sfxClick();
  }, []);

  const goMenu = useCallback(() => {
    const gg = g.current;
    clearTimers();
    gg.phase = 'menu';
    gg.paused = false;
    gg.timerActive = false;
    const engine = engineRef.current;
    if (engine) {
      engine.paused = false;
      engine.clearBubbles();
      engine.setMode('idle');
    }
    setPaused(false);
    setEntries(loadScores());
    setPhase('menu');
  }, []);

  const toggleMute = useCallback(() => {
    const next = !mutedState;
    setMuted(next);
    setMutedState(next);
  }, [mutedState]);

  const handleSave = useCallback((name: string) => {
    const gg = g.current;
    const result = saveScore(name, gg.score, gg.level);
    saveLastName(name);
    setEntries(result.entries);
    setSavedId(result.entry.id);
    setCanSave(false);
    sfxLevelUp();
  }, []);

  // -----------------------------------------------------------------------
  // Engine : création + callbacks
  // -----------------------------------------------------------------------

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new BubbleEngine(canvas, {
      onBubble: (i) => cbRef.current.onBubble(i),
      onTick: (dt) => cbRef.current.onTick(dt),
      onBubblesReady: () => cbRef.current.onBubblesReady(),
    });
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Raccordement des callbacks à chaque rendu (fermetures à jour)
  cbRef.current.onBubble = (i: number) => {
    const gg = g.current;
    if (gg.phase !== 'playing' || !gg.question) return;
    gg.timerActive = false;
    const correctIdx = gg.question.answers.findIndex((a) => a.correct);
    if (i === correctIdx) onCorrect(i);
    else onWrong(i, correctIdx);
  };

  cbRef.current.onTick = (dt: number) => {
    const gg = g.current;
    if (gg.phase !== 'playing' || gg.paused || !gg.timerActive) return;
    gg.timeLeft -= dt;
    const p = Math.max(0, gg.timeLeft / gg.timeMax);
    const el = barRef.current;
    if (el) {
      el.style.transform = `scaleX(${p})`;
      el.style.background = p < 0.28 ? '#ef4444' : 'linear-gradient(90deg,#34d399,#38bdf8,#a78bfa)';
    }
    if (gg.timeLeft <= 3.5 && gg.timeLeft > 0) {
      const sec = Math.ceil(gg.timeLeft);
      if (sec !== gg.lastTickSec) {
        gg.lastTickSec = sec;
        sfxTick();
      }
    }
    if (gg.timeLeft <= 0) {
      gg.timerActive = false;
      onTimeout();
    }
  };

  cbRef.current.onBubblesReady = () => {
    const gg = g.current;
    if (gg.phase === 'playing') gg.timerActive = true;
  };

  // -----------------------------------------------------------------------
  // Clavier + mise en pause automatique
  // -----------------------------------------------------------------------

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      const gg = g.current;
      const target = e.target as HTMLElement | null;
      const typing = !!target && target.tagName === 'INPUT';

      if (gg.phase === 'playing') {
        if (gg.paused) {
          if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
            e.preventDefault();
            togglePause(false);
          }
          return;
        }
        if (!engine) return;
        switch (e.key) {
          case 'ArrowLeft':
          case 'ArrowUp':
            e.preventDefault();
            engine.moveSelection(-1);
            break;
          case 'ArrowRight':
          case 'ArrowDown':
            e.preventDefault();
            engine.moveSelection(1);
            break;
          case 'Enter':
          case ' ':
            e.preventDefault();
            engine.confirmSelection();
            break;
          case '1': case '2': case '3': case '4':
            engine.pressIndex(Number(e.key) - 1);
            break;
          case 'p': case 'P': case 'Escape':
            togglePause();
            break;
          default:
            break;
        }
      } else if (gg.phase === 'menu') {
        if ((e.key === 'Enter' || e.key === ' ') && !typing) {
          e.preventDefault();
          startGame();
        }
      } else if (gg.phase === 'gameover') {
        if (!typing && e.key === 'Enter') {
          e.preventDefault();
          startGame();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [startGame, togglePause]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && g.current.phase === 'playing' && !g.current.paused) {
        togglePause(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [togglePause]);

  // -----------------------------------------------------------------------
  // Rendu
  // -----------------------------------------------------------------------

  const subjectMeta = question ? SUBJECT_META[question.subject] : null;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden font-body">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        style={{ touchAction: 'none' }}
      />

      {phase === 'playing' && (
        <>
          <HUD
            score={score}
            hearts={hearts}
            maxHearts={Math.max(3, hearts)}
            level={level}
            mult={mult}
            muted={mutedState}
            onPause={() => togglePause(true)}
            onToggleMute={toggleMute}
          />

          {/* Carte question + chrono */}
          <div className="pointer-events-none absolute inset-x-0 top-14 z-10 px-3 sm:top-16">
            <div className="mx-auto max-w-xl">
              {question && subjectMeta && (
                <div
                  key={question.id}
                  className="glass-panel animate-pop-in rounded-3xl px-4 py-2.5 text-center sm:px-6 sm:py-3"
                >
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-body text-[11px] font-extrabold uppercase tracking-wider text-white"
                    style={{ background: subjectMeta.color }}
                  >
                    {subjectMeta.label}
                  </span>
                  <p className="mt-1 font-display text-xl font-extrabold leading-snug text-violet-950 sm:text-2xl">
                    {question.prompt}
                  </p>
                  {/* barre de temps */}
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-violet-950/10">
                    <div
                      ref={barRef}
                      className="h-full w-full origin-left rounded-full will-change-transform"
                      style={{ transform: 'scaleX(1)', background: 'linear-gradient(90deg,#34d399,#38bdf8,#a78bfa)' }}
                    />
                  </div>
                </div>
              )}

              {/* message d'encouragement */}
              {feedback && (
                <p
                  key={feedback.key}
                  className={
                    'mt-2 animate-feedback text-center font-display text-2xl font-extrabold sm:text-3xl ' +
                    (feedback.kind === 'good' ? 'text-emerald-500' : 'text-rose-500')
                  }
                  style={{ textShadow: '0 2px 0 rgba(255,255,255,0.7), 0 6px 18px rgba(76,29,149,0.35)' }}
                >
                  {feedback.text}
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {/* Bannière de niveau */}
      {levelBanner !== null && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="animate-banner text-center">
            <p
              className="font-display text-5xl font-extrabold text-white sm:text-7xl"
              style={{ textShadow: '0 4px 0 rgba(76,29,149,0.6), 0 14px 40px rgba(76,29,149,0.5)' }}
            >
              NIVEAU {levelBanner} !
            </p>
            <p className="mt-2 font-body text-sm font-extrabold uppercase tracking-widest text-violet-100">
              Les questions deviennent plus rapides !
            </p>
          </div>
        </div>
      )}

      {phase === 'menu' && (
        <StartScreen
          entries={entries}
          muted={mutedState}
          onStart={startGame}
          onToggleMute={toggleMute}
        />
      )}

      {phase === 'playing' && paused && (
        <PauseOverlay
          onResume={() => togglePause(false)}
          onRestart={startGame}
          onMenu={goMenu}
        />
      )}

      {phase === 'gameover' && gameStats && (
        <GameOverScreen
          stats={gameStats}
          canSave={canSave}
          savedId={savedId}
          entries={entries}
          initialName={loadLastName()}
          onSave={handleSave}
          onRestart={startGame}
          onMenu={goMenu}
        />
      )}
    </div>
  );
}
