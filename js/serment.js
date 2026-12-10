/* ===========================================================
   serment.js — LE SERMENT
   -----------------------------------------------------------
   Ce qui manquait, et qui fait la différence entre « un réveil
   chiant » et « un réveil qu'on a décidé de tenir ».

   Le modèle (Gallus, App Store) : l'alarme ne se coupe qu'après
   avoir prononcé SA phrase, celle qu'on a écrite soi-même, et
   dont les mots s'allument un par un pendant qu'on parle.

   Ce qu'on garde de mieux : en plus du serment, les défis. Le
   serment ouvre la porte, les défis la referment.

   Aucune IA ici : la phrase est celle de la personne, la
   reconnaissance est celle du système, mot par mot.
   =========================================================== */

import * as Store from './store.js';

/* La bibliothèque : des phrases qui font décider, pas des phrases jolies.
   Trois familles, parce qu'on ne se lève pas pour la même raison
   tous les matins. */
export const SERMENTS = {
  motivation: [
    'Je me lève maintenant parce que ma journée ne m\u2019attendra pas',
    'Je me lève parce que je préfère ma vie à mon oreiller',
    'Je me lève et je commence, même mal, même fatigué',
    'Je me lève pour ce que je veux devenir, pas pour ce que je fuis',
    'Je me lève parce que personne ne le fera à ma place'
  ],
  discipline: [
    'Je tiens ma parole même quand personne ne regarde',
    'Je me lève à l\u2019heure que j\u2019ai décidée hier soir',
    'Ma parole vaut plus que cinq minutes de sommeil',
    'Je fais ce que j\u2019ai dit, c\u2019est tout',
    'Je ne négocie pas avec moi-même le matin'
  ],
  identite: [
    'Je suis quelqu\u2019un qui se lève quand il l\u2019a décidé',
    'Je suis la personne qui tient ses engagements',
    'Je suis du genre à commencer avant d\u2019avoir envie',
    'Je suis debout, et c\u2019est déjà une victoire',
    'Je suis celui qui ne se rendort pas'
  ]
};

export const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

/** phrases courtes pour les jours où on n'a rien écrit */
export function defaultSerment(name) {
  const n = (name || 'Moussa').trim() || 'Moussa';
  return 'Je me lève, ' + n + ', et je tiens ma parole';
}

/** la phrase du jour : celle assignée au jour de la semaine, sinon la principale */
export function sermentFor(alarm, date) {
  const a = alarm || {};
  const st = Store.get();
  const byDay = (a.serments && a.serments[String((date || new Date()).getDay())]) || '';
  if (byDay.trim()) return byDay.trim();
  if (a.serment && a.serment.trim()) return a.serment.trim();
  const s = (st.settings && st.settings.serment) || '';
  return s.trim() || defaultSerment(st.name);
}

/* ------------------------------------------------------------------
   LA COMPARAISON, MOT PAR MOT
   ------------------------------------------------------------------
   On ne demande pas une prononciation parfaite : on demande que
   chaque mot important ait été dit. Les petits mots (le, la, de,
   et…) sont facultatifs ; les autres pèsent.
   ------------------------------------------------------------------ */

const SMALL = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'et', 'à', 'a',
  'au', 'aux', 'en', 'ce', 'cet', 'cette', 'que', 'qui', 'pour', 'par', 'dans', 'sur',
  'je', 'tu', 'il', 'elle', 'on', 'me', 'te', 'se', 'y', 'ne', 'pas', 'plus']);

/** découpe en mots comparables (sans accents, sans ponctuation) */
export function words(phrase) {
  return String(phrase || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function close(a, b) {
  if (a === b) return true;
  // tolère une faute de reconnaissance sur les mots longs
  if (a.length >= 5 && b.length >= 5) {
    const d = lev(a, b, 2);
    return d <= Math.floor(Math.min(a.length, b.length) / 4);
  }
  return false;
}

function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
  }
  return prev[b.length];
}

/**
 * Où en est la personne : quels mots de la phrase ont été dits.
 * @returns {{hits: boolean[], ratio: number, done: boolean, need: number, said: number}}
 */
export function progress(phrase, said) {
  const target = words(phrase);
  const spoken = words(said);
  const hits = target.map(() => false);
  let cursor = 0;
  for (let i = 0; i < target.length; i++) {
    const w = target[i];
    // on cherche le mot dans ce qui a été dit, à partir de l'avancement
    for (let j = cursor; j < spoken.length; j++) {
      if (close(w, spoken[j])) { hits[i] = true; cursor = j + 1; break; }
    }
  }
  const heavy = target.filter(w => !SMALL.has(w));
  const heavySaid = target.filter((w, i) => !SMALL.has(w) && hits[i]);
  const need = Math.max(1, heavy.length);
  const ratio = heavy.length ? heavySaid.length / heavy.length : 0;
  return {
    hits,
    ratio,
    done: heavySaid.length >= need,
    need,
    said: heavySaid.length
  };
}

/* ------------------------------------------------------------------
   LE CLIP : quand on ne peut pas parler (angine, colocataire, bébé)
   ------------------------------------------------------------------
   Le plan B n'est pas un bouton « snooze » déguisé : c'est un
   exercice de frappe qui prend plus de temps que de dire la phrase.
   ------------------------------------------------------------------ */
export function keyboardLine(phrase) {
  return words(phrase).slice(0, 14).join(' ');
}

export function rememberSerment(phrase) {
  try {
    const st = Store.get();
    const key = 'serments_tenus';
    st.stats[key] = (st.stats[key] || 0) + 1;
    st.stats.lastSerment = { at: Date.now(), phrase };
    Store.save();
  } catch (e) { }
}

export function stats(st) {
  const s = (st && st.stats) || {};
  return { tenus: s.serments_tenus || 0, dernier: s.lastSerment || null };
}
