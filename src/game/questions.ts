// ---------------------------------------------------------------------------
// Bulles de Savoir — générateur de questions
// 5 domaines : maths, français, géographie, nature, logique.
// Les maths et la logique sont générées à la volée, le reste vient de banques
// de questions vérifiées, filtrées par niveau.
// ---------------------------------------------------------------------------

export type Subject = 'maths' | 'francais' | 'geo' | 'nature' | 'logique';

export interface AnswerOption {
  label: string;
  correct: boolean;
}

export interface Question {
  id: string;
  subject: Subject;
  prompt: string;
  answers: AnswerOption[];
  tip?: string;
}

export const SUBJECT_META: Record<
  Subject,
  { label: string; color: string; softColor: string }
> = {
  maths: { label: 'Maths', color: '#38bdf8', softColor: '#e0f2fe' },
  francais: { label: 'Français', color: '#f472b6', softColor: '#fce7f3' },
  geo: { label: 'Monde', color: '#34d399', softColor: '#d1fae5' },
  nature: { label: 'Nature', color: '#fbbf24', softColor: '#fef3c7' },
  logique: { label: 'Logique', color: '#a78bfa', softColor: '#ede9fe' },
};

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** Construit 3 distracteurs numériques uniques autour de la bonne réponse. */
function numericDistractors(answer: number, min = 0): number[] {
  const out = new Set<number>([answer]);
  const deltas = shuffle([1, -1, 2, -2, 10, -10, 3, -3, 11, -11, 5, -5]);
  for (const d of deltas) {
    if (out.size >= 4) break;
    const v = answer + d;
    if (v >= min && !out.has(v)) out.add(v);
  }
  while (out.size < 4) out.add(answer + ri(4, 12) * (Math.random() < 0.5 ? 1 : -1) + 3);
  return [...out].filter((v) => v !== answer).slice(0, 3);
}

function makeNumericQuestion(
  subject: Subject,
  prompt: string,
  answer: number,
  counter: number,
  min = 0,
): Question {
  const options = shuffle([
    { label: String(answer), correct: true },
    ...numericDistractors(answer, min).map((n) => ({ label: String(n), correct: false })),
  ]);
  return { id: `${subject}-${counter}`, subject, prompt, answers: options };
}

// ---------------------------------------------------------------------------
// MATHS (générées)
// ---------------------------------------------------------------------------

function genMaths(level: number, counter: number): Question {
  const kinds: string[] = ['add', 'sub', 'compare'];
  if (level >= 2) kinds.push('mul');
  if (level >= 3) kinds.push('add', 'sub', 'mul', 'compareHard');
  const kind = pick(kinds);

  switch (kind) {
    default:
    case 'add': {
      let a: number, b: number;
      if (level <= 1) { a = ri(1, 9); b = ri(1, 9); }
      else if (level === 2) { a = ri(3, 19); b = ri(2, 11); }
      else if (level === 3) { a = ri(12, 49); b = ri(6, 21); }
      else { a = ri(25, 89); b = ri(12, 69); }
      return makeNumericQuestion('maths', `${a} + ${b} = ?`, a + b, counter);
    }
    case 'sub': {
      let a: number, b: number;
      if (level <= 1) { a = ri(4, 10); b = ri(1, a - 1); }
      else if (level === 2) { a = ri(12, 30); b = ri(2, a - 2); }
      else { a = ri(30, 99); b = ri(8, a - 3); }
      return makeNumericQuestion('maths', `${a} − ${b} = ?`, a - b, counter);
    }
    case 'mul': {
      let a: number, b: number;
      if (level === 2) { a = pick([2, 3, 4, 5]); b = ri(2, 5); }
      else if (level === 3) { a = ri(2, 9); b = ri(2, 9); }
      else { a = ri(3, 12); b = ri(3, 12); }
      return makeNumericQuestion('maths', `${a} × ${b} = ?`, a * b, counter);
    }
    case 'compare':
    case 'compareHard': {
      const wantsMax = Math.random() < 0.5;
      const range = level <= 1 ? 20 : level <= 3 ? 60 : 150;
      const nums = new Set<number>();
      while (nums.size < 4) nums.add(ri(2, range));
      const list = [...nums];
      const answer = wantsMax ? Math.max(...list) : Math.min(...list);
      return {
        id: `maths-${counter}`,
        subject: 'maths',
        prompt: wantsMax ? 'Quel est le nombre le plus grand ?' : 'Quel est le nombre le plus petit ?',
        answers: shuffle(list.map((n) => ({ label: String(n), correct: n === answer }))),
      };
    }
  }
}

// ---------------------------------------------------------------------------
// FRANÇAIS (banque)
// ---------------------------------------------------------------------------

const CONTRAIRES: [string, string][] = [
  ['chaud', 'froid'], ['grand', 'petit'], ['haut', 'bas'], ['vite', 'lentement'],
  ['le jour', 'la nuit'], ['gauche', 'droite'], ['heureux', 'triste'], ['plein', 'vide'],
  ['blanc', 'noir'], ['avant', 'après'], ['dedans', 'dehors'], ['ouvert', 'fermé'],
  ['arriver', 'partir'], ['gagner', 'perdre'], ['fort', 'faible'], ['clair', 'sombre'],
];

const INTRUS: { set: string[]; outsider: string }[] = [
  { set: ['la pomme', 'la banane', 'la fraise', 'la poire'], outsider: 'la carotte' },
  { set: ['la carotte', 'la tomate', 'la salade', 'le poireau'], outsider: 'la fraise' },
  { set: ['le chien', 'le chat', 'le lapin', 'le renard'], outsider: 'la table' },
  { set: ['rouge', 'bleu', 'vert', 'jaune'], outsider: 'le chien' },
  { set: ['le pull', 'le manteau', "l'écharpe", 'la chaussure'], outsider: 'le crayon' },
  { set: ['le médecin', 'le facteur', 'le boulanger', 'le pompier'], outsider: 'la souris' },
  { set: ['la voiture', 'le train', "l'avion", 'le vélo'], outsider: 'la maison' },
  { set: ['la table', 'la chaise', "l'armoire", 'le lit'], outsider: 'la tomate' },
];

const PLURIELS: [string, string][] = [
  ['un cheval', 'des chevaux'], ['un œil', 'des yeux'], ['un genou', 'des genoux'],
  ['un journal', 'des journaux'], ['un château', 'des châteaux'], ['un animal', 'des animaux'],
  ['un chapeau', 'des chapeaux'], ['un camion', 'des camions'], ['un héros', 'des héros'],
  ['un bateau', 'des bateaux'], ['un couteau', 'des couteaux'], ['un jeu', 'des jeux'],
];

const ORTHO: { word: string; wrongs: string[] }[] = [
  { word: 'un chien', wrongs: ['un chient', 'un chen', 'un chiens'] },
  { word: 'une école', wrongs: ['une ecole', 'une ékol', 'une écolle'] },
  { word: 'une maison', wrongs: ['une méson', 'une maizon', 'une mézon'] },
  { word: 'le soleil', wrongs: ['le soleille', 'le solé', 'le soleilh'] },
  { word: 'un lapin', wrongs: ['un lapain', 'un lappin', 'un lapan'] },
  { word: 'un oiseau', wrongs: ['un ouazo', 'un oiseault', 'un oisseau'] },
  { word: 'une grenouille', wrongs: ['une grenouie', 'une grenouil', 'une grenouye'] },
  { word: 'le fromage', wrongs: ['le frommage', 'le fromaje', 'le fromag'] },
  { word: 'le chocolat', wrongs: ['le choco', 'le chocola', 'le choclat'] },
  { word: 'un papillon', wrongs: ['un papion', 'un pappillon', 'un papiyon'] },
  { word: 'une fenêtre', wrongs: ['une fenéte', 'une fenetre', 'une fenetrait'] },
];

function genFrancais(level: number, counter: number): Question {
  const kinds = level >= 2 ? ['contraire', 'intrus', 'pluriel', 'ortho'] : ['contraire', 'intrus'];
  const kind = pick(kinds);

  if (kind === 'contraire') {
    const pair = pick(CONTRAIRES);
    const wrongs = shuffle(CONTRAIRES.filter((p) => p !== pair).map((p) => p[1])).slice(0, 3);
    return {
      id: `fr-${counter}`,
      subject: 'francais',
      prompt: `Quel est le contraire de « ${pair[0]} » ?`,
      answers: shuffle([
        { label: pair[1], correct: true },
        ...wrongs.map((w) => ({ label: w, correct: false })),
      ]),
    };
  }

  if (kind === 'intrus') {
    const g = pick(INTRUS);
    const inSet = shuffle(g.set).slice(0, 3);
    return {
      id: `fr-${counter}`,
      subject: 'francais',
      prompt: "Quel mot n'appartient pas au groupe ?",
      answers: shuffle([
        { label: g.outsider, correct: true },
        ...inSet.map((w) => ({ label: w, correct: false })),
      ]),
    };
  }

  if (kind === 'pluriel') {
    const pair = pick(PLURIELS);
    const base = pair[0].split(' ').slice(1).join(' ');
    const candidates: string[] = [
      pair[1],
      `des ${base}s`,
      `des ${base}x`,
      `des ${base}es`,
      `des ${base}aux`,
    ];
    const wrongs = [...new Set(candidates.filter((c) => c !== pair[1]))].slice(0, 3);
    return {
      id: `fr-${counter}`,
      subject: 'francais',
      prompt: `Quel est le pluriel de « ${pair[0]} » ?`,
      answers: shuffle([
        { label: pair[1], correct: true },
        ...wrongs.map((w) => ({ label: w, correct: false })),
      ]),
    };
  }

  // ortho
  const o = pick(ORTHO);
  return {
    id: `fr-${counter}`,
    subject: 'francais',
    prompt: 'Trouve le mot bien écrit !',
    answers: shuffle([
      { label: o.word, correct: true },
      ...o.wrongs.map((w) => ({ label: w, correct: false })),
    ]),
  };
}

// ---------------------------------------------------------------------------
// GÉOGRAPHIE & NATURE (banques)
// ---------------------------------------------------------------------------

interface BankItem {
  prompt: string;
  correct: string;
  wrongs: string[];
  minLevel: number;
}

const GEO_BANK: BankItem[] = [
  { prompt: 'Quelle est la capitale de la France ?', correct: 'Paris', wrongs: ['Lyon', 'Marseille', 'Lille'], minLevel: 1 },
  { prompt: "Quelle est la capitale de l'Espagne ?", correct: 'Madrid', wrongs: ['Barcelone', 'Séville', 'Valence'], minLevel: 1 },
  { prompt: "Quelle est la capitale de l'Italie ?", correct: 'Rome', wrongs: ['Milan', 'Naples', 'Venise'], minLevel: 2 },
  { prompt: "Quelle est la capitale de l'Allemagne ?", correct: 'Berlin', wrongs: ['Munich', 'Hambourg', 'Francfort'], minLevel: 2 },
  { prompt: 'Quelle est la capitale de la Belgique ?', correct: 'Bruxelles', wrongs: ['Anvers', 'Liège', 'Gand'], minLevel: 3 },
  { prompt: "Quelle est la capitale de l'Angleterre ?", correct: 'Londres', wrongs: ['Liverpool', 'Manchester', 'Oxford'], minLevel: 2 },
  { prompt: 'Sur quel continent se trouve la France ?', correct: "l'Europe", wrongs: ["l'Asie", "l'Afrique", "l'Amérique"], minLevel: 2 },
  { prompt: 'Quel pays a la forme d’une botte ?', correct: "l'Italie", wrongs: ["l'Espagne", 'la France', 'la Suisse'], minLevel: 2 },
  { prompt: 'Quelle grande mer borde le sud de la France ?', correct: 'la Méditerranée', wrongs: ["l'Atlantique", 'la Manche', 'la mer du Nord'], minLevel: 3 },
];

const NATURE_BANK: BankItem[] = [
  { prompt: 'Quel animal pond des œufs ?', correct: 'la poule', wrongs: ['le chien', 'le chat', 'la vache'], minLevel: 1 },
  { prompt: 'Combien de pattes a une araignée ?', correct: '8', wrongs: ['6', '4', '10'], minLevel: 1 },
  { prompt: 'Combien de pattes a une fourmi ?', correct: '6', wrongs: ['8', '4', '10'], minLevel: 2 },
  { prompt: 'Où vit le poisson ?', correct: "dans l'eau", wrongs: ['dans un trou', 'dans un nid', 'dans une étable'], minLevel: 1 },
  { prompt: 'Quel animal dit « miaou » ?', correct: 'le chat', wrongs: ['le chien', 'le coq', 'la vache'], minLevel: 1 },
  { prompt: 'Que mange surtout le petit lapin ?', correct: 'des carottes', wrongs: ['du poisson', 'des saucisses', 'du chocolat'], minLevel: 1 },
  { prompt: "De quoi une plante a-t-elle besoin pour grandir ?", correct: "d'eau et de soleil", wrongs: ['de bonbons', 'de télévision', 'de jouets'], minLevel: 2 },
  { prompt: 'Le Soleil est…', correct: 'une étoile', wrongs: ['une planète', 'un satellite', 'un nuage'], minLevel: 3 },
  { prompt: "Quelle saison vient après l'été ?", correct: "l'automne", wrongs: ['le printemps', "l'hiver", 'le matin'], minLevel: 1 },
  { prompt: "Les dinosaures, aujourd'hui…", correct: 'ont disparu', wrongs: ['vivent en ville', 'volent partout', 'dorment en classe'], minLevel: 2 },
  { prompt: 'Combien y a-t-il de couleurs dans un arc-en-ciel ?', correct: '7', wrongs: ['3', '5', '10'], minLevel: 2 },
  { prompt: 'Sur quelle planète vivons-nous ?', correct: 'la Terre', wrongs: ['Mars', 'Saturne', 'la Lune'], minLevel: 2 },
];

function genFromBank(bank: BankItem[], level: number, subject: Subject, counter: number): Question {
  const available = bank.filter((b) => b.minLevel <= level);
  const item = pick(available.length > 0 ? available : bank);
  return {
    id: `${subject}-${counter}`,
    subject,
    prompt: item.prompt,
    answers: shuffle([
      { label: item.correct, correct: true },
      ...item.wrongs.map((w) => ({ label: w, correct: false })),
    ]),
  };
}

// ---------------------------------------------------------------------------
// LOGIQUE (générée)
// ---------------------------------------------------------------------------

const LETTER_WORDS = ['SOLEIL', 'ÉCOLE', 'MAISON', 'CHEVAL', 'FROMAGE', 'ÉLÉPHANT', 'JARDIN', 'POMMIER'];

function genLogique(level: number, counter: number): Question {
  const roll = Math.random();

  if (roll < 0.45) {
    // Suite de nombres
    const step = level <= 1 ? pick([1, 2]) : level === 2 ? pick([2, 3]) : pick([3, 5, 10]);
    const descending = level >= 3 && Math.random() < 0.35;
    const start = descending ? ri(40, 90) : level <= 2 ? ri(0, 10) : ri(0, 40);
    const terms = [0, 1, 2, 3].map((k) => (descending ? start - k * step : start + k * step));
    const answer = descending ? start - 4 * step : start + 4 * step;
    return makeNumericQuestion(
      'logique',
      `Quel nombre continue la suite ? ${terms.join(', ')}, …`,
      answer,
      counter,
      0,
    );
  }

  if (roll < 0.7 && level >= 2) {
    // Compter les lettres
    const word = pick(LETTER_WORDS);
    return makeNumericQuestion(
      'logique',
      `Combien y a-t-il de lettres dans « ${word} » ?`,
      word.length,
      counter,
      1,
    );
  }

  // Pair ou impair
  if (Math.random() < 0.5) {
    const evens = new Set<number>();
    const odds = new Set<number>();
    while (evens.size < 1) evens.add(ri(1, 25) * 2);
    while (odds.size < 3) odds.add(ri(1, 25) * 2 + 1);
    const correct = [...evens][0];
    return {
      id: `logique-${counter}`,
      subject: 'logique',
      prompt: 'Quel nombre est PAIR ?',
      answers: shuffle([
        { label: String(correct), correct: true },
        ...[...odds].map((n) => ({ label: String(n), correct: false })),
      ]),
    };
  }
  const odds = new Set<number>();
  const evens = new Set<number>();
  while (odds.size < 1) odds.add(ri(1, 25) * 2 + 1);
  while (evens.size < 3) evens.add(ri(1, 25) * 2);
  const correct = [...odds][0];
  return {
    id: `logique-${counter}`,
    subject: 'logique',
    prompt: 'Quel nombre est IMPAIR ?',
    answers: shuffle([
      { label: String(correct), correct: true },
      ...[...evens].map((n) => ({ label: String(n), correct: false })),
    ]),
  };
}

// ---------------------------------------------------------------------------
// API publique
// ---------------------------------------------------------------------------

let counter = 0;
let lastSignature = '';
let streakSignatureCount = 0;

export function generateQuestion(level: number): Question {
  counter += 1;
  const subjects: Subject[] = ['maths', 'francais', 'geo', 'nature', 'logique'];
  // évite deux fois le même domaine d'affilée trop souvent
  let subject = pick(subjects);
  if (subject === lastSignature && streakSignatureCount >= 1) {
    subject = pick(subjects.filter((s) => s !== lastSignature));
  }
  streakSignatureCount = subject === lastSignature ? streakSignatureCount + 1 : 0;
  lastSignature = subject;

  switch (subject) {
    case 'maths': return genMaths(level, counter);
    case 'francais': return genFrancais(level, counter);
    case 'geo': return genFromBank(GEO_BANK, level, 'geo', counter);
    case 'nature': return genFromBank(NATURE_BANK, level, 'nature', counter);
    case 'logique': return genLogique(level, counter);
  }
}

export const PRAISE = [
  'Bravo !', 'Super !', 'Génial !', 'Excellent !', 'Fantastique !',
  'Waouh !', 'Champion !', 'Magnifique !', 'Impressionnant !',
];

export const ENCOURAGE = [
  'Oups ! Presque…', 'Pas grave, continue !', 'Tu vas y arriver !', 'Courage, petit génie !',
];
