/* ===========================================================
   dialog.js — la conversation de réveil
   -----------------------------------------------------------
   Étudié sur une vidéo d'alarme portugaise : l'alarme ne pose pas
   une question, elle ENGAGE une conversation, et elle la gagne.

     « Debout, cours de portugais, là, maintenant. »
     « T'es sérieux ? Je galère déjà en français… »
     « Ta gueule, je m'en fous. »
     « Comment on dit oui en portugais ? Vite vite vite. »
     « Euh… si ? »
     « SIM. Ha ha. Tu t'es prise pour Ronaldo ? »
     « Allez, je te coupe l'alarme. Ciao. »

   Ce qui fait le réveil, ce n'est pas la question : c'est le
   rythme. Réplique courte, on ne laisse pas le temps de répondre,
   on coupe la parole, on presse, on se moque, on raccroche au nez.

   Aucune IA ici : c'est un graphe de dialogue. Un état (le nœud),
   une humeur (patiente → pressée → moqueuse), et une machine qui
   avance selon ce qui a été entendu. Ça ne comprend pas, mais ça
   répond toujours juste — ce qui est exactement ce qu'on demande
   à 6 h du matin.
   =========================================================== */

import * as Ch from './challenges.js';

/* Les langues dans lesquelles on peut piéger quelqu'un au réveil */
export const LANGUAGES = {
  portugais: { word: 'oui', answer: 'sim', alt: ['sim', 'sin', 'simm', 'saint'], de: 'de portugais', flag: '🇵🇹', star: 'Ronaldo', tease: 'Tu t\'es pris pour Ronaldo ou quoi ?' },
  anglais:   { word: 'oui', answer: 'yes', alt: ['yes', 'yess', 'yès'], de: 'd\'anglais', flag: '🇬🇧', star: 'Beckham', tease: 'Beckham il parle mieux que toi, et il est vieux.' },
  espagnol:  { word: 'oui', answer: 'si', alt: ['si', 'sí', 'sii'], de: 'd\'espagnol', flag: '🇪🇸', star: 'Nadal', tease: 'Nadal, lui, il répond du premier coup.' },
  italien:   { word: 'oui', answer: 'si', alt: ['si', 'sì', 'sii'], de: 'd\'italien', flag: '🇮🇹', star: 'Balotelli', tease: 'Même Balotelli il aurait trouvé.' },
  allemand:  { word: 'oui', answer: 'ja', alt: ['ja', 'ya', 'jah'], de: 'd\'allemand', flag: '🇩🇪', star: 'Klopp', tease: 'Klopp il crie plus fort que toi, et il a raison.' },
  wolof:     { word: 'oui', answer: 'waaw', alt: ['waaw', 'waw', 'wao'], de: 'de wolof', flag: '🇸🇳', star: 'Sadio Mané', tease: 'Sadio Mané, lui, il marque. Toi tu bafouilles.' }
};

/* son humeur : elle change ses répliques, pas seulement son ton */
export const MOODS = ['patiente', 'pressee', 'moqueuse'];

const pick = a => a[Math.floor(Math.random() * a.length)];

/* ------------------------------------------------------------------
   LE SAC À VANNES
   ------------------------------------------------------------------
   Des répliques courtes, méchantes juste ce qu'il faut, pensées pour
   être DITES à voix haute à 6 h du matin. L'algorithme ne les récite
   pas dans l'ordre : il mélange un sac, le vide, le remplit autrement.
   Deux réveils de suite ne racontent donc jamais la même engueulade.
   ------------------------------------------------------------------ */
export const ZINGERS = {
  doux: [
    'T\'as rêvé de qui cette nuit ? Tu veux que je lui raconte ta tête, là, maintenant ?',
    'Tu parles encore. Je n\'ai rien demandé, moi.',
    'Ah, on est réveillé ? On ne dirait pas, à t\'entendre.',
    'Je t\'écoute. Enfin, je te supporte.',
    'Ça va, je peux continuer toute la matinée. Toi, non.'
  ],
  vache: [
    'La seule cruche ici, c\'est toi.',
    'Tu bafouilles. C\'est mignon, mais c\'est raté.',
    'Ma grand-mère répond plus vite, et elle dort.',
    'Il va découvrir ta vraie tête, sans mascara.',
    'Tu as le cerveau encore dans l\'oreiller.',
    'Là, tu es en train de perdre contre un réveil. Un réveil.',
    'Je connais ta voix de quand tu mens. C\'est celle-là.',
    'Six heures du matin et déjà un raté. Belle journée.',
    'Ne me remercie pas, j\'adore humilier les gens à jeun.',
    'Tu te bats contre une horloge. Et l\'horloge gagne.'
  ],
  mechante: [
    'Franchement, je ne sais pas comment tu fais pour être aussi mauvais.',
    'C\'est gênant. Vraiment gênant.',
    'Tu veux que je prévienne quelqu\'un ? Qu\'il vienne constater ?',
    'Tu étais meilleur hier. Hier aussi tu étais mauvais, remarque.',
    'Un bébé répondrait. Un bébé. Qui ne sait pas parler.',
    'Tu as réussi à me décevoir alors que je ne crois en rien.',
    'Je vais te le redire lentement, au cas où ton cerveau aurait fui.',
    'Ah, ça y est, tu réfléchis. Ça se voit, ça fait du bruit.'
  ],
  pompes: [
    'Tu as le temps de te tromper, mais pas de te lever ?',
    'Tu as une énergie folle pour mal répondre.',
    'J\'aime bien quand tu essaies. C\'est courageux. C\'est inutile, mais courageux.'
  ]
};

/** un mélange franc (Fisher-Yates) — le sac n'est jamais deux fois pareil */
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/**
 * Serviteur de vannes : un sac par niveau d'agressivité.
 * La vanne ne revient qu'une fois le sac vidé, et jamais deux fois de suite
 * la même que la précédente.
 */
export const zingerBag = (() => {
  const bags = {};
  let last = null;
  return {
    next(level) {
      const key = ZINGERS[level] ? level : 'vache';
      if (!bags[key] || !bags[key].length) bags[key] = shuffle(ZINGERS[key]);
      let v = bags[key].pop();
      if (v === last && bags[key].length) { bags[key].unshift(v); v = bags[key].pop(); }
      last = v;
      return v;
    },
    /** avec le prénom de la personne : « Moussa, tu bafouilles. » */
    nextFor(level, name) {
      const v = this.next(level);
      const n = String(name || '').trim();
      if (!n || Math.random() < 0.35) return v;
      return n + ', ' + v.charAt(0).toLowerCase() + v.slice(1);
    }
  };
})();

/* ------------------------------------------------------------------
   LE GRAPHE
   ------------------------------------------------------------------
   Chaque nœud : ce que l'alarme dit, ce qu'elle attend, ce qu'elle
   répond si c'est juste, si c'est faux, et si c'est le silence.
   `next` enchaîne. `need` = nombre de bonnes réponses exigées.
   ------------------------------------------------------------------ */

const OPENERS = [
  'Debout. Cours {de}, là, maintenant.',
  'Réveil. Aujourd\'hui, on parle {lang}.',
  'Debout debout. Leçon {de}, tout de suite.'
];

/* le coup de la langue : la question est facile, l'accent non */
export function languageDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const names = Object.keys(LANGUAGES);
  const langName = pick(names);
  const L = LANGUAGES[langName];

  const nodes = {
    open: {
      say: pick(OPENERS).replace('{lang}', langName).replace('{de}', L.de),
      mood: 'patiente',
      auto: true,                 // elle ne laisse pas de temps : elle enchaîne
      next: 'protest'
    },
    protest: {
      // la personne vient de râler : l'alarme répond quand même
      say: pick([
        'Je m\'en fous. « {word} » en {lang}, vite.',
        'Ta gueule et réponds. « {word} », en {lang}. Vite vite vite.',
        'On ne discute pas. « {word} » en {lang}. Maintenant.'
      ]).replace('{word}', L.word).replace('{lang}', langName),
      mood: 'pressée',
      expect: L.answer,
      accept: L.alt,
      wait: Math.max(3000, 6200 - d * 550),     // elle presse : peu de temps
      good: 'badge',
      bad: 'wrong',
      silence: 'silence1'
    },
    wrong: {
      say: pick([
        'Non. « {word} », pas ça. « {word} ».',
        'Faux. Écoute bien : « {word} ». Répète.',
        'C\'est pas ça. « {word} ». « {word} ».'
      ]).replace(/\{word\}/g, L.word),
      mood: 'moqueuse',
      expect: L.answer,
      accept: L.alt,
      wait: Math.max(2800, 5600 - d * 500),
      good: 'badge',
      bad: 'wrong2',
      silence: 'silence1'
    },
    wrong2: {
      say: 'Bon. Je le dis une dernière fois : ' + L.answer + '. ' + L.answer + '.',
      mood: 'moqueuse',
      expect: L.answer,
      accept: L.alt,
      wait: Math.max(2600, 5000 - d * 480),
      good: 'badge',
      bad: 'giveup',
      silence: 'giveup'
    },
    silence1: {
      say: pick(['Tu dors ? Debout.', 'Allô ? Il est réveillé, là ?', 'Je t\'entends pas. Réveille-toi.']),
      mood: 'pressée',
      auto: true,
      next: 'protest'
    },
    badge: {
      say: pick([
        'Ha ha. Tu t\'es pris pour {star} ou quoi ?',
        '{word}. Voilà. C\'était pas si dur.',
        'Mouais. Correct. Tu Peux te lever.'
      ]).replace('{word}', L.answer.toUpperCase()) .replace('{star}', L.star),
      mood: 'moqueuse',
      auto: true,
      next: 'close'
    },
    giveup: {
      say: pick([
        'Bon. Lève-toi. On reprendra ça plus tard.',
        'J\'abandonne. Debout, et ne te rendors pas.'
      ]),
      mood: 'moqueuse',
      auto: true,
      next: 'close'
    },
    close: {
      say: pick([
        'Allez. Je te le coupe, mais tu es debout.',
        'C\'est bon. Je coupe. Debout pour de vrai.',
        'Terminé. On se voit demain, même heure.'
      ]),
      mood: 'moqueuse',
      auto: true,
      end: true
    }
  };

  return {
    type: 'dialog',
    category: 'dialog',
    q: 'Réponds à voix haute : « ' + L.word + ' » en ' + langName,
    answer: L.answer,
    phrase: langName,
    lang: langName,
    langWord: L.word,
    gap: Math.max(900, 2600 - d * 320),
    need: 1,
    mood: 'patiente',
    dialog: { nodes, start: 'open' }
  };
}

/* ------------------------------------------------------------------
   LA MACHINE
   ------------------------------------------------------------------
   Avance dans le graphe. Pas de « compréhension » : une réponse est
   classée en juste / fausse / silence, et ça suffit à faire vivre la
   conversation — c'est exactement ce que fait la vidéo.
   ------------------------------------------------------------------ */
export function startFlow(ch) {
  const d = ch && ch.dialog;
  if (!d) return null;
  return {
    nodes: d.nodes,
    at: d.start,
    depth: 0,
    wrongs: 0,
    silences: 0,
    said: [],
    done: false
  };
}

export function currentNode(flow) {
  if (!flow || flow.done) return null;
  return flow.nodes[flow.at] || null;
}

/**
 * Range ce qui a été dit dans une des trois cases du graphe.
 * @returns {'good'|'bad'|'silence'}
 */
export function classify(node, said) {
  const raw = Ch.normalize(String(said || '')).trim();
  if (!raw) return 'silence';
  if (!node || !node.expect) return 'silence';

  // les attentes spéciales : un prénom (n'importe lequel), n'importe quoi,
  // ou un « oui » sous toutes ses formes
  if (node.expect === '__any__') return 'good';
  if (node.expect === '__name__') {
    const words = raw.split(/[^a-z\u00e0-\u00ff]+/i).filter(w => w.length >= 2);
    return words.length ? 'good' : 'bad';
  }
  if (node.expect === '__yes__') {
    const yes = ['oui', 'ouais', 'yes', 'yep', 'ok', 'si', 'sim', 'waaw', 'ja', 'daccord', 'voila'];
    return yes.some(y => raw.includes(y)) ? 'good' : 'bad';
  }
  const accept = (node.accept || [node.expect]).map(a => Ch.normalize(a));
  if (accept.some(a => a && (raw === a || raw.includes(a) || a.includes(raw)))) return 'good';
  return 'bad';
}

/**
 * Fait avancer la conversation.
 * @returns {{node, verdict, ended}}
 */
export function advance(flow, said) {
  if (!flow || flow.done) return { node: null, verdict: null, ended: true };
  const node = currentNode(flow);
  if (!node) { flow.done = true; return { node: null, verdict: null, ended: true }; }

  // réplique sans attente : elle enchaîne toute seule
  if (node.auto) {
    flow.at = node.next || (node.end ? null : flow.at);
    if (node.end) flow.done = true;
    return { node, verdict: 'auto', ended: !!node.end };
  }

  const verdict = classify(node, said);
  if (verdict !== 'silence') flow.silences = 0;
  flow.said.push({ at: flow.at, said: String(said || ''), verdict });
  if (verdict === 'good') {
    flow.at = node.good;
  } else if (verdict === 'bad') {
    flow.wrongs++;
    flow.at = node.bad;
  } else {
    flow.silences = (flow.silences || 0) + 1;
    // deux silences d'affilée : elle laisse tomber, comme dans la vidéo
    flow.at = flow.silences >= 2 ? 'giveup' : (node.silence || node.bad);
  }
  if (!flow.at) flow.done = true;
  return { node, verdict, ended: flow.done };
}

/** la réplique suivante à dire, ou null si on a raccroché */
export function nextLine(flow) {
  const n = currentNode(flow);
  return n ? n.say : null;
}

/** humeur courante : elle monte d'un cran à chaque raté */
export function moodOf(flow) {
  const n = currentNode(flow);
  if (!n) return 'moqueuse';
  if (flow.wrongs >= 2) return 'moqueuse';
  return n.mood || 'patiente';
}

/** pour l'écran d'activité : ce qu'on peut dire de cette conversation */
export function summary(state) {
  const s = (state && state.stats && state.stats.dialog) || { gagnees: 0, perdues: 0 };
  const total = s.gagnees + s.perdues;
  return {
    gagnees: s.gagnees,
    perdues: s.perdues,
    total,
    verdict: total === 0
      ? 'Aucune conversation encore.'
      : s.gagnees >= s.perdues
        ? 'Tu tiens la conversation. Il déteste ça.'
        : 'Il te coupe la parole à chaque fois.'
  };
}

export function remember(won) {
  return won ? { gagnees: 1, perdues: 0 } : { gagnees: 0, perdues: 1 };
}

/* ------------------------------------------------------------------
   LES AUTRES CONVERSATIONS
   ------------------------------------------------------------------
   Trois autres façons de se faire insulter au réveil, toutes inspirées
   de la même mécanique : on engage, on coupe, on presse, on se moque,
   on raccroche. Toujours un graphe — jamais de hasard qui décide seul.
   ------------------------------------------------------------------ */

const CRUSH_LINES = [
  { who: 'elle', say: 'T\'as rêvé de qui, cette nuit ?' },
  { who: 'lui',  say: 'Euh… de mon crush.' },
  { who: 'elle', say: 'Ah. Le crush. Bien sûr.' },
  { who: 'lui',  say: 'Quoi ? C\'est vrai en plus.' },
  { who: 'elle', say: 'Non mais je juge, continue.' }
];

/** le crush : elle veut un prénom, et elle ne lâche pas */
export function crushDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const nodes = {
    open: {
      say: 'Alors. Ce rêve. Il y avait qui dedans ?',
      mood: 'patiente',
      expect: '__name__',
      wait: Math.max(4000, 7000 - d * 600),
      good: 'judge',
      bad: 'noName',
      silence: 'insist'
    },
    noName: {
      say: 'Ce n\'est pas un prénom, ça. Un prénom. Vite.',
      mood: 'pressée',
      expect: '__name__',
      wait: Math.max(3500, 6000 - d * 550),
      good: 'judge',
      bad: 'noName2',
      silence: 'insist'
    },
    noName2: {
      say: 'Bon. Je vais faire semblant d\'avoir compris. Mais je note.',
      mood: 'moqueuse',
      auto: true,
      next: 'judge'
    },
    insist: {
      say: 'Tu dors encore ? Le prénom. Maintenant.',
      mood: 'pressée',
      expect: '__name__',
      wait: Math.max(3200, 5600 - d * 520),
      good: 'judge',
      bad: 'noName2',
      silence: 'noName2'
    },
    judge: {
      say: 'Ha. Celui-là. Tu veux que je lui dise, ou tu préfères mourir seul ?',
      mood: 'moqueuse',
      auto: true,
      next: 'threat'
    },
    threat: {
      say: 'Photo de toi, debout, maintenant. Et souris, je lui envoie.',
      mood: 'pressée',
      auto: true,
      next: 'close'
    },
    close: {
      say: 'C\'est ton dos. Ciao.',
      mood: 'moqueuse',
      auto: true,
      end: true
    }
  };
  return {
    type: 'dialog', category: 'dialog', kind: 'crush',
    q: 'Dis un prénom à voix haute',
    answer: '', gap: 1200, mood: 'patiente', need: 1,
    dialog: { nodes, start: 'open', name: '__name__' }
  };
}

/** les anges : elle demande un truc impossible et se moque de la réponse */
export function angelsDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const nodes = {
    open: {
      say: 'Question du matin. Combien d\'anges peuvent tenir sur une tête d\'épingle ?',
      mood: 'patiente',
      expect: '__any__',
      wait: Math.max(4000, 7500 - d * 650),
      good: 'whatever',
      bad: 'whatever',
      silence: 'push'
    },
    push: {
      say: 'Pas de réponse ? Alors je réponds pour toi : aucun. Voilà. C\'était simple.',
      mood: 'pressée',
      auto: true,
      next: 'whatever'
    },
    whatever: {
      say: pick([
        'De toute façon c\'est faux. Mais continue, ça m\'occupe.',
        'J\'adore quand tu réfléchis. On dirait du calcul.',
        'Bien essayé. Nul, mais essayé.'
      ]),
      mood: 'moqueuse',
      auto: true,
      next: 'press'
    },
    press: {
      say: 'Allez, on accélère. Trois nombres à l\'envers, vite.',
      mood: 'pressée',
      auto: true,
      next: 'close'
    },
    close: {
      say: 'Fini. Debout, et arrête de penser aux anges.',
      mood: 'moqueuse',
      auto: true,
      end: true
    }
  };
  return {
    type: 'dialog', category: 'dialog', kind: 'anges',
    q: 'Réponds n\'importe quoi, mais réponds', answer: '', gap: 1100,
    mood: 'patiente', need: 1, dialog: { nodes, start: 'open' }
  };
}

/** la vanne à DM : le chantage affectif le plus court possible */
export function dmDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const names = ['ta mère', 'ton patron', 'ton ex', 'le groupe de la famille', 'ton crush'];
  const target = pick(names);
  const nodes = {
    open: {
      say: 'Tu sais que je peux écrire à ' + target + ' ? J\'ai le temps, moi.',
      mood: 'moqueuse',
      expect: '__yes__',
      wait: Math.max(3500, 6500 - d * 550),
      good: 'ok',
      bad: 'worse',
      silence: 'worse'
    },
    worse: {
      say: 'Tu ne réponds pas. J\'écris. Je commence par « il est 6 h et il dort ».',
      mood: 'pressée',
      expect: '__yes__',
      wait: Math.max(3200, 6000 - d * 500),
      good: 'ok',
      bad: 'close',
      silence: 'close'
    },
    ok: {
      say: 'Bon. Tu as sauvé ' + target + '. Pour cette fois.',
      mood: 'moqueuse',
      auto: true,
      next: 'close'
    },
    close: {
      say: 'Lève-toi. Et ne me tente pas.',
      mood: 'moqueuse',
      auto: true,
      end: true
    }
  };
  return {
    type: 'dialog', category: 'dialog', kind: 'dm',
    q: 'Dis « oui » à voix haute', answer: 'oui', gap: 1100,
    mood: 'moqueuse', need: 1, dialog: { nodes, start: 'open' }
  };
}

/** la vanne volante : une seule réplique, sans attente — pour le perroquet */
export function zingerLine(level, name) {
  return zingerBag.nextFor(level || 'vache', name);
}




/* ---------- LA VANNE À RÉPÉTER (tirée du sac) ---------- */
let chosenLevel = null;
export function setZingLevelSource(fn) { chosenLevel = typeof fn === 'function' ? fn : null; }

export function vanneDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const lvl = (chosenLevel && chosenLevel()) || 'vache';
  const first = zingerBag.nextFor(lvl, '');
  const second = zingerBag.next(lvl);
  const words = String(first).replace(/[^a-zA-Zà-ÿ' ]/g, ' ').split(/\s+/)
    .filter(w => w.length >= 5).sort((a, b) => b.length - a.length);
  const key = (words[0] || 'debout').toLowerCase();
  const nodes = {
    open: { say: first, mood: 'moqueuse', expect: key, accept: [key],
      wait: Math.max(3200, 6200 - d * 520), good: 'again', bad: 'repeat', silence: 'repeat' },
    repeat: { say: 'Non. Répète après moi, lentement : « ' + key + ' ».', mood: 'pressée',
      expect: key, accept: [key], wait: Math.max(3000, 5800 - d * 500),
      good: 'again', bad: 'close', silence: 'close' },
    again: { say: second, mood: 'moqueuse', auto: true, next: 'close' },
    close: { say: pick(['Voilà. Tu répètes mes insultes. C\'est beau, le matin.',
      'Bien. Tu sais encore parler. Debout.', 'C\'est bon. Je te lâche. Pour aujourd\'hui.']),
      mood: 'moqueuse', auto: true, end: true }
  };
  return { type: 'dialog', category: 'dialog', kind: 'vanne',
    q: 'Répète le mot à voix haute', answer: key, gap: 1100,
    mood: 'moqueuse', need: 1, dialog: { nodes, start: 'open' } };
}

/* ==================================================================
   LA LOGIQUE DES VIDÉOS
   ------------------------------------------------------------------
   Dix vidéos du profil ont été dépouillées. On y retrouve toujours
   les mêmes cinq temps, quel que soit le prétexte :

     1. l'alarme ANNONCE un truc absurde, sans bonjour
     2. elle COUPE la parole (« ta gueule, je m'en fous »)
     3. elle PRESSE (« vite vite vite »)
     4. elle SE MOQUE de la réponse, juste ou fausse (« patate »)
     5. elle RACROCHE au nez (« ciao », « Zubi », « on s'attrape demain »)

   Et cinq prétextes reviennent : la langue, l'énigme, l'animal,
   l'aveu (action ou vérité, body count, argent), et le réveil qui
   se prend pour quelqu'un (bébé, père Noël, ta mère).

   Tout est ici, en graphes. Aucun modèle de langue n'est appelé.
   ================================================================== */

const CUT = ['Ta gueule, je m\'en fous.', 'Je m\'en fous, réponds.', 'On ne discute pas.'];
const PRESS = ['Vite vite vite.', 'Plus vite que ça.', 'Trois secondes. Deux.'];
const MOCK = ['Patate.', 'Faux, la patate.', 'Ha ha. Nul.'];
const BYE = ['Allez, je te coupe l\'alarme. Ciao.', 'Je coupe. Zubi.', 'On s\'attrape demain. Ciao.'];

/* ---------- 1. LA DEVINETTE QUI N\'A AUCUN SENS (Père Noël) ---------- */
export function noelDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const q = pick([
    'C\'est quoi le vrai prénom du Père Noël ? Vite, dis-le.',
    'Combien de rennes il a, le Père Noël, pour son traîneau ?',
    'Et sa femme, elle s\'appelle comment ? Réponds.'
  ]);
  const nodes = {
    open: { say: q, mood: 'pressée', expect: '__any__',
      wait: Math.max(4000, 7000 - d * 600), good: 'trap', bad: 'trap', silence: 'push' },
    push: { say: pick(CUT) + ' Réponds, je compte.', mood: 'pressée', expect: '__any__',
      wait: Math.max(3200, 6000 - d * 550), good: 'trap', bad: 'trap', silence: 'trap' },
    trap: { say: pick([
      'Ha ha. Donc le père, c\'est son nom de famille, et la mère c\'est Noël mère ?',
      'Ha ha. Rodolphe il tire le traîneau tout seul ? Le pauvre, il est en burnout.',
      'Ha ha. C\'est faux, mais j\'adore te voir chercher.'
    ]), mood: 'moqueuse', auto: true, next: 'reveal' },
    reveal: { say: pick(['C\'était évident. Bon. T\'es réveillé, je coupe.', 'Voilà. Tu es réveillé, et toujours aussi nul.']),
      mood: 'moqueuse', auto: true, next: 'close' },
    close: { say: pick(BYE), mood: 'moqueuse', auto: true, end: true }
  };
  return { type: 'dialog', category: 'dialog', kind: 'noel',
    q: 'Réponds n\'importe quoi, mais réponds', answer: '', gap: 1100,
    mood: 'pressée', need: 1, dialog: { nodes, start: 'open' } };
}

/* ---------- 2. L\'ANIMAL (fais-moi la vache) ---------- */
export function animalDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const animals = [
    { n: 'la vache', ok: ['meuh', 'meu', 'mheu'], rate: 'la vache ça fait coin coin ? Patate.' },
    { n: 'l\'âne', ok: ['hi han', 'hihan', 'i a', 'hia'], rate: 'l\'âne ça fait mieux que ça. Patate.' },
    { n: 'le coq', ok: ['cocorico', 'coco rico'], rate: 'Le coq, pas la poule. Patate.' },
    { n: 'le loup', ok: ['hou', 'aou', 'houuu'], rate: 'Un loup, pas un chihuahua. Patate.' }
  ];
  const A = pick(animals);
  const nodes = {
    open: { say: 'Ton défi pour couper l\'alarme : fais-moi ' + A.n + '. Maintenant.', mood: 'pressée',
      expect: A.ok[0], accept: A.ok, wait: Math.max(3500, 6500 - d * 550),
      good: 'mock2', bad: 'better', silence: 'better' },
    better: { say: A.rate + ' Recommence, et mets-y du cœur.', mood: 'moqueuse',
      expect: A.ok[0], accept: A.ok, wait: Math.max(3200, 6000 - d * 500),
      good: 'mock2', bad: 'close', silence: 'close' },
    mock2: { say: pick([
      'Ha ha. On dirait un animal blessé. Ça suffit, t\'es réveillé.',
      'Ha ha. Bravo. Tu fais mieux l\'animal que l\'humain.'
    ]), mood: 'moqueuse', auto: true, next: 'close' },
    close: { say: pick(BYE), mood: 'moqueuse', auto: true, end: true }
  };
  return { type: 'dialog', category: 'dialog', kind: 'animal',
    q: 'Fais le bruit de l\'animal, à voix haute', answer: A.ok[0], gap: 1000,
    mood: 'pressée', need: 1, dialog: { nodes, start: 'open' } };
}

/* ---------- 3. L\'AVEU (action ou vérité, body count, argent) ---------- */
export function aveuDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const asks = [
    { q: 'Action ou vérité. Choisis. Vite.', expect: '__any__' },
    { q: 'C\'est quoi ton body count ?', expect: '__any__' },
    { q: 'T\'arrives à faire de l\'argent dans GTA, toi ?', expect: '__any__' },
    { q: 'T\'es à découvert, hein ? La Kardashian du Lidl.', expect: '__any__' }
  ];
  const ask = pick(asks);
  const after = pick([
    'Ha ha. Ça se dit pas, ça, à six heures du matin.',
    'Millionnaire à six heures, fauché à huit. La belle vie.',
    'Ha ha. Et sur ton vrai compte, ça donne quoi ?',
    'Je note. Je dirai rien. Peut-être.'
  ]);
  const nodes = {
    open: { say: ask.q, mood: 'pressée', expect: ask.expect,
      wait: Math.max(3800, 6800 - d * 580), good: 'trap', bad: 'insist', silence: 'insist' },
    insist: { say: pick(CUT) + ' Sinon je ne coupe rien.', mood: 'pressée', expect: '__any__',
      wait: Math.max(3400, 6200 - d * 540), good: 'trap', bad: 'trap', silence: 'trap' },
    trap: { say: after, mood: 'moqueuse', auto: true, next: 'close' },
    close: { say: pick(BYE), mood: 'moqueuse', auto: true, end: true }
  };
  return { type: 'dialog', category: 'dialog', kind: 'aveu',
    q: 'Réponds à voix haute, même mal', answer: '', gap: 1000,
    mood: 'pressée', need: 1, dialog: { nodes, start: 'open' } };
}

/* ---------- 4. LE RÉVEIL QUI SE PREND POUR QUELQU\'UN (bébé) ---------- */
export function bebeDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const nodes = {
    open: { say: 'Bébé. Réveille-toi. T\'es trop belle quand tu dors.', mood: 'patiente',
      auto: true, next: 'calin' },
    calin: { say: 'Fais-moi un câlin, bébé. S\'il te plaît.', mood: 'patiente',
      expect: '__yes__', wait: Math.max(3500, 6200 - d * 520),
      good: 'bisou', bad: 'reveal', silence: 'reveal' },
    bisou: { say: 'Et un bisou ? Allez. Un bisou.', mood: 'patiente',
      expect: '__yes__', wait: Math.max(3200, 5800 - d * 500),
      good: 'reveal', bad: 'teeth', silence: 'teeth' },
    teeth: { say: 'Va te brosser les dents, s\'il te plaît.', mood: 'moqueuse', auto: true, next: 'reveal' },
    reveal: { say: 'Ha ! Mais t\'allais vraiment me faire un bisou ? Tu pues de la bouche en plus.', mood: 'moqueuse',
      auto: true, next: 'close' },
    close: { say: 'C\'est ton réveil. Allez. Debout. Ciao.', mood: 'moqueuse', auto: true, end: true }
  };
  return { type: 'dialog', category: 'dialog', kind: 'bebe',
    q: 'Réponds « oui » à voix haute', answer: 'oui', gap: 1100,
    mood: 'patiente', need: 1, dialog: { nodes, start: 'open' } };
}

/* ---------- 5. L\'ÉNIGME (qui n\'a qu\'une bonne réponse) ---------- */
export function enigmeDialog(diff = 2) {
  const d = Math.max(1, Math.min(5, diff));
  const riddles = [
    { q: 'Dans une course, tu doubles le deuxième. T\'es à quelle place ?',
      ok: ['deuxieme', '2', 'seconde', 'deux'], bad: 'Non. Tu prends sa place : deuxième. Patate.' },
    { q: 'C\'est quoi le plus lourd : un kilo de plumes ou un kilo de tacos ?',
      ok: ['pareil', 'la meme chose', 'identique', 'meme poids'], bad: 'Un kilo, c\'est un kilo. Patate.' },
    { q: 'Combien de mois ont 28 jours ?',
      ok: ['tous', '12', 'douze'], bad: 'Tous les mois ont au moins 28 jours. Patate.' }
  ];
  const R = pick(riddles);
  const nodes = {
    open: { say: 'Énigme du matin. ' + R.q, mood: 'pressée', expect: R.ok[0], accept: R.ok,
      wait: Math.max(4200, 7600 - d * 620), good: 'bravo', bad: 'wrong', silence: 'wrong' },
    wrong: { say: R.bad + ' Réfléchis, sinon je ne coupe pas.', mood: 'moqueuse',
      expect: R.ok[0], accept: R.ok, wait: Math.max(3600, 6600 - d * 560),
      good: 'bravo', bad: 'close', silence: 'close' },
    bravo: { say: pick(['Bravo. La patate est réveillée.', 'Bien. Tu sais encore penser. Bravo.']),
      mood: 'moqueuse', auto: true, next: 'close' },
    close: { say: pick(BYE), mood: 'moqueuse', auto: true, end: true }
  };
  return { type: 'dialog', category: 'dialog', kind: 'enigme',
    q: 'Réponds à l\'énigme, à voix haute', answer: R.ok[0], gap: 1100,
    mood: 'pressée', need: 1, dialog: { nodes, start: 'open' } };
}

/* ------------------------------------------------------------------
   LE SÉLECTEUR — il tourne, il ne répète pas deux fois le même genre
   ------------------------------------------------------------------ */
let lastKind = null;

export function pickDialog(diff = 2) {
  const kinds = ['langue', 'langue', 'crush', 'anges', 'dm', 'vanne',
    'noel', 'animal', 'aveu', 'bebe', 'enigme'];
  let kind = kinds[Math.floor(Math.random() * kinds.length)];
  if (kind === lastKind) kind = kinds[(kinds.indexOf(kind) + 1) % kinds.length];
  lastKind = kind;
  switch (kind) {
    case 'crush': return crushDialog(diff);
    case 'anges': return angelsDialog(diff);
    case 'dm': return dmDialog(diff);
    case 'vanne': return vanneDialog(diff);
    case 'noel': return noelDialog(diff);
    case 'animal': return animalDialog(diff);
    case 'aveu': return aveuDialog(diff);
    case 'bebe': return bebeDialog(diff);
    case 'enigme': return enigmeDialog(diff);
    default: return languageDialog(diff);
  }
}
