/* ===========================================================
   challenges.js — banque de défis, générateurs, difficulté
   17 catégories · 5 niveaux · chronomètre · pénalités
   =========================================================== */

const OPS_WORDS = { '+': 'plus', '\u2212': 'moins', '\u00d7': 'fois', '\u00f7': 'divisé par', '%': 'pour cent' };

/** les tâches qui demandent une photo (liste tenue à part, sans import circulaire) */
const PROOF_TASKS = [
  'Me lever', 'Boire un grand verre d\'eau', 'Me brosser les dents', 'Ouvrir les rideaux',
  'Poser le téléphone loin du lit', 'Me laver le visage à l\'eau froide', 'Faire mon lit',
  'Mettre mes chaussures', 'Ouvrir la fenêtre et respirer 3 fois',
  'Boire mon premier café ou mon thé', 'Prendre ma douche', 'Sortir de la chambre',
  'Aller jusqu\'à la porte d\'entrée', 'Faire 15 squats', 'Faire 10 pompes',
  'Regarder par la fenêtre et décrire le temps', 'Mettre mes habits de la journée',
  'Marcher 20 pas dans la pièce', 'Boire de l\'eau et me regarder dans le miroir'
];
export function needsProof(task) { return PROOF_TASKS.includes(task); }
export const PROOF_LIST = PROOF_TASKS;

import { parrotChallenge as _parrotChallenge } from './bird.js';
export { _parrotChallenge as parrotChallenge };

export const DIFFICULTIES = {
  1: { name: 'Facile',     timer: 0,  penalty: 0, extra: 0, hint: 'Sans chrono, erreurs gratuites' },
  2: { name: 'Normal',     timer: 0,  penalty: 0, extra: 0, hint: 'Sans chrono' },
  3: { name: 'Difficile',  timer: 30, penalty: 0, extra: 1, hint: '30 s par défi' },
  4: { name: 'Extrême',    timer: 20, penalty: 1, extra: 2, hint: '20 s et défi bonus à chaque erreur' },
  5: { name: 'Impossible', timer: 12, penalty: 2, extra: 3, hint: '12 s et 2 défis bonus à chaque erreur' }
};

export const CATEGORIES = {
  math:      { label: 'Calcul mental',        icon: '➗', hint: 'Opérations de plus en plus lourdes' },
  quiz:      { label: 'Culture générale',     icon: '🧠', hint: 'Capitales, histoire, sciences, sport' },
  memory:    { label: 'Mémoire chiffres',     icon: '🔢', hint: 'Un code s\'affiche puis disparaît' },
  words:     { label: 'Mémoire de mots',      icon: '📝', hint: 'Retenir 3 à 5 mots et les retaper' },
  cats:      { label: 'Les chats cachés',     icon: '🐱', hint: 'Retrouver les chats de mémoire' },
  sequence:  { label: 'Le serpent',           icon: '🐍', hint: 'Reproduire une séquence lumineuse' },
  anagram:   { label: 'Anagrammes',           icon: '🔀', hint: 'Remettre les lettres dans l\'ordre' },
  reverse:   { label: 'À l\'envers',          icon: '↔️', hint: 'Écrire le mot à l\'envers' },
  spelling:  { label: 'Orthographe',          icon: '✍️', hint: 'Recopier une phrase sans faute' },
  translation:{ label: 'Traduction',          icon: '🌍', hint: 'Français → anglais (ou l\'inverse)' },
  logic:     { label: 'Suites logiques',      icon: '🧩', hint: 'Trouver le nombre suivant' },
  stroop:    { label: 'Couleurs piégées',     icon: '🎨', hint: 'La couleur de l\'encre, pas le mot' },
  order:     { label: 'Remettre dans l\'ordre', icon: '🔢', hint: 'Taper les nombres du plus petit au plus grand' },
  count:     { label: 'Compter',              icon: '🔍', hint: 'Compter des lettres, des mots' },
  clock:     { label: 'Lire l\'heure',        icon: '🕐', hint: 'Remettre les aiguilles à l\'heure' },
  speak:     { label: 'Parler à voix haute',  icon: '🎙', hint: 'Le réveil t\'écoute (micro)' },
  parrot:    { label: 'Le perroquet',         icon: '🦜', hint: 'Répéter pendant qu\'il crie par-dessus' },
  dialog:    { label: 'La conversation',      icon: '🗣', hint: 'Une voix qui discute, coupe la parole et se moque' },
  serment:   { label: 'Le serment',           icon: '🕯', hint: 'Dire sa propre phrase, mot par mot, pour couper l\'alarme' },
  shake:     { label: 'Secouer le téléphone', icon: '📳', hint: 'Sortir du lit, littéralement' },
  tasks:     { label: 'Tâches du matin',      icon: '✅', hint: 'Cocher ce qui est vraiment fait' }
};

import * as Dialog from './dialog.js';
import * as Serment from './serment.js';
import * as Taches from './taches.js';

/* ===========================================================
   QUESTIONS — 3 niveaux
   =========================================================== */
export const QUIZ = [
  // niveau 1
  { q: 'Quelle est la capitale du Sénégal ?', a: 'Dakar', lvl: 1 },
  { q: 'Quelle est la capitale de la Côte d\'Ivoire ?', a: 'Yamoussoukro', lvl: 1 },
  { q: 'Quelle est la capitale du Mali ?', a: 'Bamako', lvl: 1 },
  { q: 'Quelle est la capitale du Maroc ?', a: 'Rabat', lvl: 1 },
  { q: 'Quelle est la capitale du Cameroun ?', a: 'Yaoundé', lvl: 1 },
  { q: 'Quelle est la capitale du Ghana ?', a: 'Accra', lvl: 1 },
  { q: 'Combien de mois ont 31 jours ?', a: '7', lvl: 1 },
  { q: 'Combien de joueurs de champ dans une équipe de football ?', a: '10', lvl: 2 },
  { q: 'Quel organe pompe le sang ?', a: 'Le cœur', lvl: 1 },
  { q: 'Quelle planète est la plus proche du Soleil ?', a: 'Mercure', lvl: 1 },
  { q: 'Combien de lettres dans l\'alphabet français ?', a: '26', lvl: 1 },
  { q: 'Quel animal est le roi de la savane ?', a: 'Le lion', lvl: 1 },
  { q: 'Combien de jours dans une année non bissextile ?', a: '365', lvl: 1 },
  { q: 'Quel est le symbole chimique de l\'eau ?', a: 'H2O', lvl: 1 },
  { q: 'Combien de continents y a-t-il ?', a: '7', lvl: 1 },
  { q: 'Quelle est la monnaie du Sénégal ?', a: 'Le franc CFA', lvl: 1 },

  // niveau 2
  { q: 'Quelle est la capitale politique du Bénin ?', a: 'Porto-Novo', lvl: 2 },
  { q: 'Quelle est la capitale du Burkina Faso ?', a: 'Ouagadougou', lvl: 2 },
  { q: 'Quel pays a pour capitale Le Caire ?', a: 'Égypte', lvl: 2 },
  { q: 'Quel est le plus long fleuve d\'Afrique ?', a: 'Le Nil', lvl: 2 },
  { q: 'Quel océan borde Abidjan ?', a: 'L\'Atlantique', lvl: 2 },
  { q: 'Quel est le plus grand désert chaud du monde ?', a: 'Le Sahara', lvl: 2 },
  { q: 'Combien de secondes dans une heure ?', a: '3600', lvl: 2 },
  { q: 'Quel est l\'animal terrestre le plus rapide ?', a: 'Le guépard', lvl: 2 },
  { q: 'Combien de cordes a une guitare classique ?', a: '6', lvl: 2 },
  { q: 'Quel pays a remporté la Coupe du monde 2022 ?', a: 'L\'Argentine', lvl: 2 },
  { q: 'Quel est le plus grand océan du monde ?', a: 'Le Pacifique', lvl: 2 },
  { q: 'Quelle est la capitale de la Guinée ?', a: 'Conakry', lvl: 2 },
  { q: 'Quelle est la capitale du Togo ?', a: 'Lomé', lvl: 2 },
  { q: 'Quelle est la capitale du Niger ?', a: 'Niamey', lvl: 2 },
  { q: 'Combien d\'os compte le corps humain adulte ?', a: '206', lvl: 2 },
  { q: 'Quel est le plus grand pays d\'Afrique par la superficie ?', a: 'L\'Algérie', lvl: 2 },
  { q: 'Quel fleuve traverse l\'Égypte ?', a: 'Le Nil', lvl: 2 },
  { q: 'Combien de côtés a un hexagone ?', a: '6', lvl: 2 },
  { q: 'Quel est le métal le plus conducteur : cuivre ou plastique ?', a: 'Le cuivre', lvl: 2 },
  { q: 'Quelle est la capitale de la Tunisie ?', a: 'Tunis', lvl: 2 },

  // niveau 3
  { q: 'Qui a écrit « Le Petit Prince » ?', a: 'Saint-Exupéry', lvl: 3 },
  { q: 'En quelle année est tombé le mur de Berlin ?', a: '1989', lvl: 3 },
  { q: 'Quel est le plus petit pays du monde ?', a: 'Le Vatican', lvl: 3 },
  { q: 'Combien de touches a un piano standard ?', a: '88', lvl: 3 },
  { q: 'Quel organe produit l\'insuline ?', a: 'Le pancréas', lvl: 3 },
  { q: 'Quel est le pays le plus peuplé du monde en 2025 ?', a: 'L\'Inde', lvl: 3 },
  { q: 'Qui a peint la Joconde ?', a: 'Léonard de Vinci', lvl: 3 },
  { q: 'Quelle est la formule chimique du sel de table ?', a: 'NaCl', lvl: 3 },
  { q: 'Quel est le plus haut sommet d\'Afrique ?', a: 'Le Kilimandjaro', lvl: 3 },
  { q: 'Combien de fuseaux horaires en Russie ?', a: '11', lvl: 3 },
  { q: 'Quel pays a pour capitale Canberra ?', a: 'L\'Australie', lvl: 3 },
  { q: 'Quelle est la vitesse de la lumière (km/s, arrondie) ?', a: '300000', lvl: 3 },
  { q: 'Qui a inventé le téléphone ?', a: 'Bell', lvl: 3 },
  { q: 'Quel est l\'élément chimique de symbole Fe ?', a: 'Le fer', lvl: 3 },
  { q: 'Combien de points vaut un panier à trois points réussi ?', a: '3', lvl: 3 },
  { q: 'Quelle mer sépare l\'Europe de l\'Afrique ?', a: 'La Méditerranée', lvl: 3 },
  { q: 'En quelle année l\'homme a-t-il marché sur la Lune ?', a: '1969', lvl: 3 },
  { q: 'Quel est le plus grand mammifère du monde ?', a: 'La baleine bleue', lvl: 3 }
];

export const SPELLING = [
  'Je me lève tout de suite',
  'La vie est belle aujourd\'hui',
  'Réveille-toi, il est déjà tard',
  'Je vais boire un verre d\'eau',
  'Ce matin, je suis de bonne humeur',
  'Debout, la journée commence maintenant',
  'Mon réveil ne me laisse jamais dormir',
  'Le soleil se lève sur Abidjan',
  'J\'ai promis de ne plus jamais repousser',
  'Un effort maintenant, une bonne journée après',
  'Réveillé à l\'heure, fier de moi',
  'L\'eau fraîche réveille mieux que le café'
];

export const TRANSLATIONS = [
  { fr: 'bonjour', en: 'hello' },
  { fr: 'merci', en: 'thank you' },
  { fr: 'eau', en: 'water' },
  { fr: 'matin', en: 'morning' },
  { fr: 'lit', en: 'bed' },
  { fr: 'réveil', en: 'alarm' },
  { fr: 'travail', en: 'work' },
  { fr: 'école', en: 'school' },
  { fr: 'ami', en: 'friend' },
  { fr: 'soleil', en: 'sun' },
  { fr: 'café', en: 'coffee' },
  { fr: 'dormir', en: 'to sleep' },
  { fr: 'lever', en: 'to get up' },
  { fr: 'temps', en: 'time' },
  { fr: 'argent', en: 'money' },
  { fr: 'maison', en: 'house' }
];

export const WORDS = [
  'REVEIL', 'MOUSSA', 'MATIN', 'SOLEIL', 'CAFE', 'TRAVAIL', 'ECOLE', 'MAISON',
  'LUMIERE', 'CHEMIN', 'BATEAU', 'MUSIQUE', 'CUISINE', 'VOITURE', 'JARDIN',
  'FENETRE', 'COURAGE', 'SOMMEIL', 'BOUTEILLE', 'HORLOGE', 'CHANSON', 'MARCHE'
];

export const COLORS = [
  { name: 'ROUGE', hex: '#ff2e54' },
  { name: 'VERT', hex: '#2fd48a' },
  { name: 'BLEU', hex: '#5b8cff' },
  { name: 'JAUNE', hex: '#ffc857' },
  { name: 'VIOLET', hex: '#a78bfa' },
  { name: 'ORANGE', hex: '#ff8a3d' }
];

/* ---------- outils ---------- */
export function normalize(s) {
  return String(s == null ? '' : s)
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
export const rnd = n => Math.floor(Math.random() * n);
export const pick = a => a[rnd(a.length)];
export function shuffle(a) {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = rnd(i + 1); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
function digits(n) { let s = ''; for (let i = 0; i < n; i++) s += rnd(10); return s; }

/* ===========================================================
   GÉNÉRATEURS
   =========================================================== */
export function mathChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const ops = d === 1 ? ['+']
    : d === 2 ? ['+', '×']
    : d === 3 ? ['+', '−', '×']
    : d === 4 ? ['+', '−', '×', '÷']
    : ['×', '÷', '×', '−', '%'];
  const op = pick(ops);
  let a, b, res, q;
  if (op === '+') {
    a = 12 + rnd(11 * d * 2); b = 9 + rnd(9 * d * 2); res = a + b;
  } else if (op === '−') {
    a = 40 + rnd(24 * d); b = 5 + rnd(29 + d * 6); res = a - b;
  } else if (op === '×') {
    a = (d <= 2 ? 3 : 6) + rnd(4 * d); b = (d <= 2 ? 4 : 7) + rnd(3 * d); res = a * b;
  } else if (op === '÷') {
    b = 3 + rnd(6 + d * 2); res = 3 + rnd(8 + d * 2); a = b * res;
  } else {
    const pct = pick([10, 15, 20, 25, 40, 50]);
    const base = (2 + rnd(9)) * 20; res = Math.round(base * pct / 100); a = base; b = pct;
    q = `Combien font ${pct} % de ${base} ?`;
  }
  // version parlée : la voix énonce les nombres, l'écran les masque
  const speak = () => {
    if (op === '%') return ['Combien font', String(b), 'pour cent de', String(a)];
    return ['Combien font', String(a), OPS_WORDS[op], String(b)];
  };
  return {
    type: 'math', category: 'math',
    q: q || `Combien font ${a} ${op} ${b} ?`,
    // À l'écran : des points d'interrogation, pas des puces (qui donnaient
    // « Combien font •• + ••• ? » et pas même le bon nombre de chiffres).
    // ET la phrase complète est toujours prononcée : c'est une alarme, on ne
    // la lit pas, on l'écoute.
    maskedQ: op === '%'
      ? `Combien font ${b} % de ? ? ? ?`
      : `Combien font ? ? ${op} ? ? ?`,
    speak,
    parts: op === '%' ? [b, a] : [a, b],       // pour les bips, si pas de voix
    answer: String(res)
  };
}

export function quizChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const maxLvl = d <= 2 ? 1 : d === 3 ? 2 : 3;
  const pool = QUIZ.filter(x => x.lvl <= maxLvl);
  const src = pick(pool.length ? pool : QUIZ);
  // à partir de « Difficile », une chance sur deux en choix multiples
  if (d >= 3 && Math.random() < 0.5) {
    const others = shuffle(QUIZ.filter(x => x.a !== src.a)).slice(0, 3).map(x => x.a);
    return { type: 'mc', category: 'quiz', q: src.q, answer: src.a, options: shuffle([src.a, ...others]) };
  }
  return { type: 'text', category: 'quiz', q: src.q, answer: src.a };
}

export function memoryCode(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const n = 3 + d;                       // 4 → 8 chiffres
  const code = digits(n);
  return {
    type: 'memory', category: 'memory',
    q: `Retiens ce code de ${n} chiffres.`,
    answer: code,
    showMs: Math.max(900, 2400 - d * 260)
  };
}

export function memoryWords(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const n = 2 + d;                       // 3 → 7 mots
  const words = shuffle(WORDS).slice(0, n).map(w => w.toLowerCase());
  return {
    type: 'words', category: 'words',
    q: `Retiens ces ${n} mots, puis retape-les tous.`,
    answer: words,
    showMs: 2600 - d * 240
  };
}

export function memoryCats(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const grid = 9;
  const cats = 2 + Math.min(3, d);
  const cells = new Array(grid).fill(false);
  let placed = 0;
  while (placed < cats) { const k = rnd(grid); if (!cells[k]) { cells[k] = true; placed++; } }
  return {
    type: 'cats', category: 'cats',
    q: 'Repère où sont les chats.',
    answer: cells,
    showMs: Math.max(800, 2200 - d * 220)
  };
}

export function sequenceChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const len = 2 + d + (d >= 4 ? 1 : 0);
  const seq = Array.from({ length: len }, () => 1 + rnd(4));
  return { type: 'sequence', category: 'sequence', q: 'Regarde bien, puis reproduis la séquence.', answer: seq, speed: Math.max(240, 470 - d * 45) };
}

export function anagramChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const pool = WORDS.filter(w => (d <= 2 ? w.length <= 6 : w.length >= 5));
  const word = pick(pool.length ? pool : WORDS);
  let mix = shuffle(word.split('')).join('');
  if (mix === word) mix = word.split('').reverse().join('');
  return {
    type: 'text', category: 'anagram',
    q: `Remets les lettres dans l'ordre : « ${mix} »`,
    answer: word,
    hint: `Indice : ${word.length} lettres`
  };
}

export function reverseChallenge() {
  const word = pick(WORDS);
  return { type: 'text', category: 'reverse', q: `Écris « ${word} » à l'envers.`, answer: word.split('').reverse().join('') };
}

export function spellingChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const pool = SPELLING.filter(p => (d <= 2 ? p.length <= 30 : p.length > 24));
  const phrase = pick(pool.length ? pool : SPELLING);
  return { type: 'text', category: 'spelling', q: 'Recopie cette phrase sans faute :', answer: phrase, big: phrase };
}

export function translationChallenge() {
  const t = pick(TRANSLATIONS);
  const toEnglish = Math.random() < 0.6;
  return toEnglish
    ? { type: 'text', category: 'translation', q: `Comment dit-on « ${t.fr} » en anglais ?`, answer: t.en }
    : { type: 'text', category: 'translation', q: `Comment dit-on « ${t.en} » en français ?`, answer: t.fr };
}

export function logicChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const kind = 1 + rnd(d >= 3 ? 4 : 3);
  let seq = [], next = 0, rule = '';
  if (kind === 1) {                       // +n
    const step = 2 + rnd(3 + d * 2); const start = 1 + rnd(9);
    seq = [0, 1, 2, 3].map(i => start + i * step); next = start + 4 * step;
    rule = `+${step}`;
  } else if (kind === 2) {                // ×2
    const start = 1 + rnd(4);
    seq = [0, 1, 2, 3].map(i => start * Math.pow(2, i)); next = start * 16;
    rule = '×2';
  } else if (kind === 3) {                // carrés
    const start = 1 + rnd(4);
    seq = [0, 1, 2, 3].map(i => Math.pow(start + i, 2)); next = Math.pow(start + 4, 2);
    rule = 'carrés';
  } else {                                // Fibonacci-like
    const a = 1 + rnd(5), b = 1 + rnd(6);
    seq = [a, b, a + b, a + 2 * b]; next = seq[2] + seq[3];
    rule = 'somme des deux précédents';
  }
  return {
    type: 'text', category: 'logic',
    q: `Suite : ${seq.join(' · ')} · ?`,
    answer: String(next),
    hint: `Indice : ${rule}`
  };
}

export function stroopChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const target = pick(COLORS);
  const others = shuffle(COLORS.filter(c => c.name !== target.name)).slice(0, d >= 4 ? 4 : 2);
  // le mot écrit est une AUTRE couleur, l'encre est la couleur cible
  const written = pick(others).name;
  const options = shuffle([target.name, ...others.map(c => c.name)]);
  return {
    type: 'mc', category: 'stroop',
    q: 'Quelle est la COULEUR de l\'encre ? (pas le mot)',
    word: written, ink: target.hex, inkName: target.name,
    answer: target.name, options
  };
}

export function orderChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const n = 3 + d;
  const nums = shuffle(Array.from({ length: 30 }, (_, i) => i + 1)).slice(0, n);
  return { type: 'order', category: 'order', q: 'Tape les nombres du plus petit au plus grand.', answer: nums.slice().sort((a, b) => a - b), numbers: shuffle(nums) };
}

export function countChallenge() {
  const phrase = pick(SPELLING);
  const letter = pick(['e', 'a', 'i', 's', 't']);
  const count = (phrase.toLowerCase().match(new RegExp(letter, 'g')) || []).length;
  return {
    type: 'text', category: 'count',
    q: `Combien de fois la lettre « ${letter} » dans : « ${phrase} » ?`,
    answer: String(count)
  };
}

export function clockChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const steps = d >= 4 ? [1, 2, 3, 4, 6, 7, 8, 9, 11, 12] : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  const h = 5 + rnd(5), m = pick(steps);
  // on LIT l'heure sur le cadran (dessiné, sans chiffres) et on la dit.
  // Avant, la question donnait l'heure : le défi n'avait aucun intérêt.
  return {
    type: 'clock', category: 'clock',
    q: 'Quelle heure est-il sur le cadran ?',
    answer: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    h, m, steps
  };
}

export function speakChallenge() {
  const phrases = ['Bonjour', 'Je me lève', 'Ça va bien', 'Je suis réveillé', 'Bonne journée',
    'Debout Moussa', 'Je ne dormirai plus', 'C\'est parti pour la journée'];
  const w = pick(phrases);
  return { type: 'speak', category: 'speak', q: `Dis à voix haute : « ${w} »`, answer: w };
}

export function shakeChallenge(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const n = 8 + d * 5;
  return { type: 'shake', category: 'shake', q: `Secoue le téléphone ${n} fois.`, answer: n };
}

export function taskChallenge(task, opts = {}) {
  return {
    type: 'task', category: 'tasks', q: task, answer: 'done',
    proof: opts.proof !== undefined ? !!opts.proof : needsProof(task)
  };
}

export function fromCustom(c, proofAllowed = true) {
  if (c.type === 'mc') {
    return { type: 'mc', category: 'quiz', q: c.q, answer: c.a, options: shuffle([c.a, ...(c.opts || [])]) };
  }
  if (c.type === 'task') return taskChallenge(c.q, { proof: proofAllowed });
  if (c.type === 'math') return { type: 'math', category: 'math', q: c.q, answer: c.a };
  return { type: 'text', category: 'quiz', q: c.q, answer: c.a };
}

/* ===========================================================
   CONSTRUCTION DE LA SESSION
   =========================================================== */
export function build(alarm, state) {
  const cats = alarm.categories || {};
  const diff = Math.max(1, Math.min(5, alarm.difficulty || 2));
  const D = DIFFICULTIES[diff];
  const want = Math.max(1, Math.min(12, alarm.challengeCount || 3));
  const custom = state.custom || [];
  const tasks = (alarm.tasks && alarm.tasks.length ? alarm.tasks : state.tasks) || [];
  const pool = [];

  const add = (fn, times = 1) => { for (let i = 0; i < times; i++) pool.push(fn()); };
  const pushCustom = cat => custom.filter(c => c.category === cat)
    .forEach(c => pool.push(fromCustom(c, !(state.settings && state.settings.proof === false))));

  if (cats.math) { add(() => mathChallenge(diff), 3); pushCustom('math'); }
  if (cats.quiz) { add(() => quizChallenge(diff), 2); pushCustom('quiz'); }
  if (cats.memory) add(() => memoryCode(diff), 2);
  if (cats.words) add(() => memoryWords(diff), 2);
  if (cats.cats) add(() => memoryCats(diff), 1);
  if (cats.sequence) { add(() => sequenceChallenge(diff), 2); add(() => sequenceChallenge(diff + 1), 1); }
  if (cats.anagram) add(() => anagramChallenge(diff), 2);
  if (cats.reverse) add(() => reverseChallenge(), 2);
  if (cats.spelling) add(() => spellingChallenge(diff), 2);
  if (cats.translation) add(() => translationChallenge(), 2);
  if (cats.logic) add(() => logicChallenge(diff), 2);
  if (cats.stroop) add(() => stroopChallenge(diff), 2);
  if (cats.order) add(() => orderChallenge(diff), 2);
  if (cats.count) add(() => countChallenge(), 2);
  if (cats.clock) { add(() => clockChallenge(diff), 2); }
  if (cats.speak) add(() => speakChallenge(), 2);
  // le perroquet : un défi qui fait parler à voix haute pendant qu'il crie
  if (cats.parrot && (state.settings ? state.settings.parrot !== false : true)) {
    add(() => _parrotChallenge(diff, state), 2);
  }
  if (cats.dialog) { add(() => Dialog.pickDialog(diff), 2); }
  if (cats.serment) { add(() => sermentChallenge(state_), 3); }
  if (cats.shake) add(() => shakeChallenge(diff), 1);
  // les tâches avec preuve photo n'entrent que si le réglage est actif
  const proofOn = !(state.settings && state.settings.proof === false);
  if (cats.tasks) shuffle(tasks).slice(0, 4)
    .forEach(t => pool.push(taskChallenge(t, { proof: proofOn && needsProof(t) })));

  if (!pool.length) pool.push(mathChallenge(diff));

  // Le perroquet fait partie de l'alarme par défaut : le cerveau l'invite
  // quand la catégorie vocale est active et qu'il est autorisé. C'est le
  // défi qui réveille le mieux (il faut parler), il ne doit pas dépendre
  // d'une case cochée par hasard.
  if (cats.parrot && (state.settings ? state.settings.parrot !== false : true)) {
    if (!pool.some(c => c.type === 'parrot')) add(() => _parrotChallenge(diff, state), 2);
  }

  // pas de doublons
  const seen = new Set();
  const unique = [];
  shuffle(pool).forEach(c => {
    const key = c.type + '|' + normalize(c.q);
    if (seen.has(key)) return;
    seen.add(key);
    unique.push(c);
  });

  let list = unique.slice(0, want);

  // Le perroquet mérite sa place : s'il est autorisé, il passe toujours dans
  // les deux premiers défis. C'est lui qui fait lever : sans lui, il
  // n'apparaissait qu'une fois sur six tirages.
  // strict : si l'utilisateur n'a pas coché le perroquet, il ne vient pas.
  const parrotOn = !!(alarm.categories && alarm.categories.parrot) &&
    (state.settings ? state.settings.parrot !== false : true);

  // La conversation est le deuxième temps fort : si elle est active, elle
  // passe aussi dans les trois premiers défis. Deux voix, deux mécaniques.
  const dialogOn = !!(alarm.categories && alarm.categories.dialog);
  if (dialogOn && !list.some(c => c.type === 'dialog')) {
    const dc = unique.find(c => c.type === 'dialog') || Dialog.pickDialog(diff);
    if (dc) {
      if (list.length >= 3) list[2] = dc;
      else list.push(dc);
    }
  }
  if (parrotOn && !list.some(c => c.type === 'parrot')) {
    const pc = unique.find(c => c.type === 'parrot') || _parrotChallenge(diff, state);
    if (pc) {
      if (list.length >= 2) list[1] = pc;
      else list.push(pc);
    }
  }

  // on évite de commencer par une tâche : on veut une question qui réveille
  if (list.length > 1 && list[0].type === 'task') {
    const i = list.findIndex(c => c.type !== 'task');
    if (i > 0) { [list[0], list[i]] = [list[i], list[0]]; }
  }

  // difficulté : nombre mini de défis et chrono
  if (diff >= 4 && list.length < 5) list = list.concat(unique.slice(list.length, 5));
  list = list.slice(0, 12);

  list.forEach(c => { c.time = D.timer; });
  return list;
}

/** défi bonus ajouté en cas d'erreur (niveaux Extrême et Impossible) */
export function penaltyChallenge(alarm, state, exclude) {
  const diff = Math.max(1, Math.min(5, alarm.difficulty || 2));
  const cats = alarm.categories || {};
  const makers = [];
  if (cats.math) makers.push(() => mathChallenge(diff));
  if (cats.quiz) makers.push(() => quizChallenge(diff));
  if (cats.logic) makers.push(() => logicChallenge(diff));
  if (cats.anagram) makers.push(() => anagramChallenge(diff));
  if (cats.words) makers.push(() => memoryWords(diff));
  if (cats.reverse) makers.push(() => reverseChallenge());
  if (cats.count) makers.push(() => countChallenge());
  if (cats.translation) makers.push(() => translationChallenge());
  if (cats.order) makers.push(() => orderChallenge(diff));
  if (!makers.length) makers.push(() => mathChallenge(diff));
  let c = pick(makers)();
  let guard = 0;
  while (exclude && normalize(c.q) === normalize(exclude.q) && guard++ < 6) c = pick(makers)();
  c.time = DIFFICULTIES[diff].timer;
  c.penalty = true;
  return c;
}

/** le total de défis peut changer : utilisé pour le compteur de série */
export function difficultyName(d) {
  return (DIFFICULTIES[d] && DIFFICULTIES[d].name) || 'Normal';
}


/* ==================================================================
   LA RÉPONSE À LA VOIX
   ------------------------------------------------------------------
   On ne tape pas sa réponse à 6 h du matin : on la dit. Ce module
   transforme ce qui a été entendu en réponse comparable, puis vérifie.
   Les nombres sont convertis en chiffres (« douze » → 12) pour que le
   calcul mental marche à la voix comme au clavier.
   ================================================================== */
const NUM_WORDS = {
  zero: 0, 'zéro': 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5,
  six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13,
  quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40,
  cinquante: 50, soixante: 60, 'soixante-dix': 70, quatrevingt: 80,
  'quatre-vingt': 80, 'quatre-vingts': 80, 'quatre-vingt-dix': 90, cent: 100,
  cents: 100, mille: 1000
};

/** « douze », « quatre-vingt-dix », « vingt et un » → 12, 90, 21 */
export function wordsToNumber(raw) {
  const t = String(raw).toLowerCase()
    .replace(/[^a-zàâäéèêëîïôöùûüç\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return null;
  const parts = t.split(' ').filter(w => w !== 'et' && w !== 'et' && w);
  let total = 0, current = 0;
  for (const part of parts) {
    const clean = part.replace(/^-+|-+$/g, '');
    if (NUM_WORDS[clean] != null) {
      const v = NUM_WORDS[clean];
      if (v === 100) current = (current || 1) * 100;
      else if (v === 1000) { total += (current || 1) * 1000; current = 0; }
      else current += v;
      continue;
    }
    // « vingt-deux », « quatre-vingt-dix »
    const bits = clean.split('-').filter(Boolean);
    if (bits.length > 1 && bits.every(b => NUM_WORDS[b] != null)) {
      let sub = 0;
      bits.forEach(b => {
        const v = NUM_WORDS[b];
        if (v === 100) sub = (sub || 1) * 100;
        else if (v === 1000) { total += (sub || 1) * 1000; sub = 0; }
        else sub += v;
      });
      current += sub;
      continue;
    }
    return null;      // un mot inconnu : ce n'est pas un nombre
  }
  return total + current;
}

/** comparaison souple : casse, accents, articles, fautes de reconnaissance */
export function looseEqual(cible, dit) {
  const n = v => normalize(v).replace(/^(le |la |les |l |un |une |des |du |the |to )/, '');
  const a = n(cible), b = n(dit);
  if (!b) return false;
  if (a === b) return true;
  if (a.replace(/[\s'-]/g, '') === b.replace(/[\s'-]/g, '')) return true;
  // « Paris » vs « paris. » ou « parie » : tolérance de 1 caractère sur les mots longs
  if (a.length > 4 && b.length > 4) {
    const d = Math.abs(a.length - b.length);
    if (d <= 1 && (a.includes(b) || b.includes(a))) return true;
  }
  return false;
}

/**
 * Étiquette de réponse : ce qu'on écrit sous la question pour dire qu'on
 * attend une réponse parlée (et non tapée).
 */
export function voiceHint(ch) {
  if (!ch) return '';
  if (ch.type === 'math') return 'Réponds à voix haute, ou tape le nombre.';
  if (ch.category === 'translation') return 'Dis la traduction à voix haute.';
  if (ch.category === 'count' || ch.category === 'logic') return 'Dis le nombre à voix haute.';
  return 'Réponds à voix haute.';
}

/* LE SERMENT : la phrase de la personne, celle du jour, ou celle du réveil */
export function sermentChallenge(state_) {
  const st = state_ || {};
  const phrase = Serment.sermentFor(st.alarm || {}, new Date());
  return {
    type: 'serment', category: 'serment',
    q: 'Dis ton serment pour couper l\'alarme',
    phrase, answer: phrase, need: 1
  };
}
