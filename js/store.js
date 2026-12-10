/* ===========================================================
   store.js — état, persistance versionnée, migrations
   =========================================================== */
export const LS_KEY = 'reveil-moussa:v1';
export const SCHEMA = 1;

export const DEFAULT_TASKS = [
  'Me lever',
  'Boire un grand verre d\'eau',
  'Me brosser les dents',
  'Ouvrir les rideaux',
  'Faire 10 étirements',
  'Poser le téléphone loin du lit',
  'Me laver le visage à l\'eau froide',
  'Faire mon lit',
  'Mettre mes chaussures',
  'Ouvrir la fenêtre et respirer 3 fois',
  'Boire mon premier café ou mon thé',
  'Manger quelque chose',
  'Prendre ma douche',
  'Me coiffer',
  'Mettre mon déodorant',
  'Sortir de la chambre',
  'Aller jusqu\'à la porte d\'entrée',
  'Faire 15 squats',
  'Faire 10 pompes',
  'Boire un deuxième verre d\'eau',
  'Dire bonjour à quelqu\'un à voix haute',
  'Sourire pendant 10 secondes',
  'Regarder par la fenêtre et décrire le temps',
  'Écrire sur un papier trois choses du jour',
  'Vérifier l\'heure sur une horloge, pas sur le téléphone',
  'Éteindre toutes les lumières inutiles',
  'Ranger une chose qui traîne',
  'Mettre mes habits de la journée',
  'Étirer mon cou 20 secondes',
  'Marcher 20 pas dans la pièce',
  'Boire de l\'eau et me regarder dans le miroir',
  'Dire « je suis réveillé » à voix haute, 2 fois'
];

export const WEEKDAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

/* la voix grave et imposante de l'alarme */
export const LINES = {
  wake: [
    'Moussa. C\'est moi. Tu ne vas pas rester dans ce lit une minute de plus.',
    'Debout Moussa. Je compte jusqu\'à trois, et je ne suis pas patient.',
    'Moussa, ta journée commence et tu es encore sous la couette. On arrête ça.',
    'Moussa. Debout. Tu sais très bien que je ne vais pas te lâcher.',
    'Moussa ! Le lit ne te rapportera rien ce matin.',
    'Je m\'appelle Gawa et je suis ton réveil. On ne dort pas quand je parle.',
    'Moussa, tu as trois secondes pour te réveiller correctement.',
    'Debout Moussa. C\'est reparti pour un tour.'
  ],
  sass: [
    'la patate', 'la marmotte', 'le loir', 'la boulette', 'le zombie', 'le roi du snooze',
    'le champion du bouton', 'l\'expert en excuses', 'la star du matelas', 'le roi de la couette',
    'la cruche', 'le sac de sable', 'la limace', 'le rôti', 'la larve', 'le burrito',
    'la chaussette', 'le mollusque', 'l\'omelette', 'le plot de chantier'
  ],
  wrong: [
    'Faux.', 'Non.', 'Raté.', 'Ce n\'est pas ça.', 'Pas du tout.',
    'Tu rêves encore.', 'C\'est le lit qui parle.', 'Même endormi tu fais mieux.'
  ],
  right: [
    'Bien.', 'Voilà.', 'C\'est ça.', 'Correct.'
  ],
  close: [
    'C\'est bon Moussa. Tu es réveillé, tu peux y aller. Je te libère.',
    'Terminé Moussa. Tu as mérité ta journée. Lève-toi maintenant.',
    'Allez Moussa, je t\'ouvre la journée. Ne me refais pas le coup de rester au lit.'
  ],
  snooze: [
    'Je te donne une minute. Pas une de plus.',
    'Une minute. Et je reviens plus fort.',
    'D\'accord. Une minute. Tu connais la suite.'
  ]
};

export function newAlarm(overrides = {}) {
  return Object.assign({
    id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    time: '06:30',
    label: 'Réveil du matin',
    enabled: true,
    days: [1, 2, 3, 4, 5],          // 0 = dimanche
    difficulty: 2,                   // 1..5
    challengeCount: 3,               // 1..12
    voice: 'deep',                   // deep | normal | text
    sound: 'soft',                   // 9 sonneries : soft, bell, beeps, rise, gong, drum, hard, siren, tick
    categories: {
      math: true, quiz: true, memory: false, words: false, cats: false,
      sequence: false, anagram: false, reverse: false, spelling: false,
      translation: false, logic: false, stroop: false, order: false,
      count: false, clock: false, speak: false, shake: false, tasks: true,
      parrot: true, dialog: true, serment: true
    },
    tasks: [],
    serment: '',            // phrase propre à ce réveil (facultatif)
    serments: {},           // une phrase par jour de la semaine { '0': '…', '1': '…' }
    snoozeMax: 2,
    snoozeMin: 1,
    vibrate: true,
    gradualVolume: true,
    lastFired: null,
    lastFiredDay: null
  }, overrides);
}

export function defaults() {
  const t = new Date();
  t.setHours(t.getHours() + 1, 30, 0, 0);
  const hh = String(t.getHours()).padStart(2, '0');
  const mm = String(t.getMinutes()).padStart(2, '0');
  return {
    schema: SCHEMA,
    installed: false,
    onboarded: false,
    name: 'Moussa',
    theme: 'dark',
    alarms: [newAlarm({ time: `${hh}:${mm}` })],
    custom: [],                      // défis perso {type,q,a,opts,category}
    tasks: [...DEFAULT_TASKS],
    settings: {
      voiceRate: 0.94,
      voicePitch: 0.55,
      volume: 0.9,
      hardMode: false,
      penalties: true,
      sass: true,
      zingLevel: 2,
      serment: '',            // la phrase à prononcer pour couper l'alarme
      proof: true,
      parrot: true,
      perroquet: { amitie: 50, caresses: 0, graines: 0, taquineries: 0, mood: 'curieux', last: 0, said: '…' },
      listenMic: false,
      keepAwake: true,
      vibrate: true,
      notifications: false,
      checkInterval: 15,             // secondes
      strictMode: false              // pas de snooze du tout
    },
    stats: {
      streak: 0,
      bestStreak: 0,
      totalChallenges: 0,
      totalWakeups: 0,
      snoozesUsed: 0,
      last: null,
      history: []                    // {t, label, challenges, snoozes}
    }
  };
}

let state = null;
const listeners = new Set();

export function get() {
  if (!state) load();
  return state;
}

export function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { raw = null; }
  if (!raw || typeof raw !== 'object') {
    state = defaults();
  } else {
    state = migrate(raw);
  }
  return state;
}

function migrate(s) {
  const d = defaults();
  const out = Object.assign({}, d, s);
  out.settings = Object.assign({}, d.settings, s.settings || {});
  out.stats = Object.assign({}, d.stats, s.stats || {});
  if (!Array.isArray(out.alarms) || !out.alarms.length) out.alarms = d.alarms;
  out.alarms = out.alarms.map(a => Object.assign(newAlarm(), a, {
    categories: Object.assign({}, newAlarm().categories, a.categories || {}),
    difficulty: Math.min(5, Math.max(1, a.difficulty || 2)),
    challengeCount: Math.min(12, Math.max(1, a.challengeCount || 3))
  }));
  // on garde les tâches de l'utilisateur ET on ajoute les nouvelles tâches par défaut
  const userTasks = Array.isArray(out.tasks) && out.tasks.length ? out.tasks : [];
  const merged = [...userTasks];
  DEFAULT_TASKS.forEach(t => { if (!merged.includes(t)) merged.push(t); });
  out.tasks = merged;
  if (!Array.isArray(out.custom)) out.custom = [];
  if (!Array.isArray(out.stats.history)) out.stats.history = [];
  out.schema = SCHEMA;
  return out;
}

export function save() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch (e) {
    /* stockage indisponible (aperçu sandboxé) : on garde en mémoire */
  }
  listeners.forEach(fn => { try { fn(state); } catch (e) {} });
  if ('BroadcastChannel' in window) {
    try {
      bc = bc || new BroadcastChannel('reveil-moussa');
      bc.postMessage({ type: 'state', state: { stats: state.stats, alarms: state.alarms } });
    } catch (e) {}
  }
}

let bc = null;
export function onRemoteChange(cb) {
  if (!('BroadcastChannel' in window)) return;
  try {
    bc = bc || new BroadcastChannel('reveil-moussa');
    bc.onmessage = ev => { if (ev.data && ev.data.type === 'state') { load(); cb(); } };
  } catch (e) {}
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function reset() {
  state = defaults();
  save();
}

/* ---------- helpers de temps ---------- */
export function nextOccurrence(alarm, from = new Date()) {
  const [H, M] = alarm.time.split(':').map(Number);
  for (let i = 0; i < 8; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    d.setHours(H, M, 0, 0);
    if (d <= from) continue;
    if (!alarm.days || !alarm.days.length) return d;   // une seule fois
    if (alarm.days.includes(d.getDay())) return d;
  }
  const d = new Date(from);
  d.setDate(d.getDate() + 1);
  d.setHours(H, M, 0, 0);
  return d;
}

export function countdownText(target, now = new Date()) {
  let ms = target - now;
  if (ms < 0) return 'maintenant';
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'dans moins d\'une minute';
  if (min < 60) return `dans ${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  if (h < 24) return `dans ${h} h ${String(m).padStart(2, '0')}`;
  const d = Math.floor(h / 24);
  return `dans ${d} jour${d > 1 ? 's' : ''} ${h % 24} h`;
}

export function fmtTime(hm, style = 'short') {
  const [H, M] = hm.split(':').map(Number);
  if (style === 'fr') return `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`;
  const h12 = H % 12 === 0 ? 12 : H % 12;
  const ap = H >= 12 ? 'PM' : 'AM';
  return { h: h12, m: String(M).padStart(2, '0'), ap };
}

export function daysLabel(days) {
  if (!days || !days.length) return 'Une seule fois';
  if (days.length === 7) return 'Tous les jours';
  const w = [1, 2, 3, 4, 5];
  if (days.length === 5 && w.every(d => days.includes(d))) return 'En semaine';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Le week-end';
  return days.slice().sort().map(d => WEEKDAYS[d]).join(' · ');
}
