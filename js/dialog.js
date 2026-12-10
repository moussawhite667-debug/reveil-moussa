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
  portugais: { word: 'oui', answer: 'sim', alt: ['sim', 'sin', 'simm', 'saint'], de: 'de portugais', flag: '🇵🇹', star: 'Ronaldo' },
  anglais:   { word: 'oui', answer: 'yes', alt: ['yes', 'yess', 'yès'], de: 'd\'anglais', flag: '🇬🇧', star: 'Beckham' },
  espagnol:  { word: 'oui', answer: 'si', alt: ['si', 'sí', 'sii'], de: 'd\'espagnol', flag: '🇪🇸', star: 'Nadal' },
  italien:   { word: 'oui', answer: 'si', alt: ['si', 'sì', 'sii'], de: 'd\'italien', flag: '🇮🇹', star: 'Balotelli' },
  allemand:  { word: 'oui', answer: 'ja', alt: ['ja', 'ya', 'jah'], de: 'd\'allemand', flag: '🇩🇪', star: 'Klopp' },
  wolof:     { word: 'oui', answer: 'waaw', alt: ['waaw', 'waw', 'wao'], de: 'de wolof', flag: '🇸🇳', star: 'Sadio Mané' }
};

/* son humeur : elle change ses répliques, pas seulement son ton */
export const MOODS = ['patiente', 'pressee', 'moqueuse'];

const pick = a => a[Math.floor(Math.random() * a.length)];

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
