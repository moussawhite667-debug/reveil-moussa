/* ===========================================================
   brain.js — le cerveau de Gawa
   -----------------------------------------------------------
   Un seul endroit qui décide, pour chaque réveil :
     · quelle difficulté appliquer (celle d'hier + le contexte réel) ;
     · quels défis poser, dans quel ordre ;
     · quand exiger une photo ;
     · quand arrêter d'insister (« il est debout, ça suffit »).

   Il apprend de deux choses seulement, toutes deux mesurables :
     · les réveils passés (erreurs, reports, temps pour se lever) ;
     · l'heure à laquelle on se lève (plus tôt = plus dur).

   Rien d'aléatoire dans les décisions : les mêmes entrées donnent
   toujours la même sortie, ce qui rend le comportement explicable.
   =========================================================== */

import * as Ch from './challenges.js';
import { needsProof } from './challenges.js';

/* bornes : on ne dépasse jamais ce que l'app sait gérer */
const DIFF_MIN = 1, DIFF_MAX = 5;
const COUNT_MIN = 2, COUNT_MAX = 12;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** fiabilité d'un matin : 1 = réveil parfait, 0 = cauchemar */
export function morningScore(h) {
  if (!h) return 0.6;
  const errors = Math.min(12, h.errors || 0);
  const snoozes = Math.min(5, h.snoozes || 0);
  // une erreur coûte moins qu'un report : le report est le vrai ennemi
  let penalty = errors * 0.055 + snoozes * 0.16;
  // se faire avoir par le perroquet compte comme une erreur à moitié :
  // ce n'est pas grave, mais ça veut dire qu'on n'articulait pas encore
  if (h.parrotFails) penalty += Math.min(3, h.parrotFails) * 0.03;
  return clamp(1 - penalty, 0, 1);
}

/** les N derniers matins, du plus récent au plus ancien */
export function recent(history, n = 7) {
  return (history || []).slice(0, n);
}

/** moyenne pondérée : les matins récents comptent plus */
export function trend(history, n = 7) {
  const h = recent(history, n);
  if (!h.length) return null;
  let sum = 0, wsum = 0;
  h.forEach((m, i) => {
    const w = Math.pow(0.78, i);
    sum += morningScore(m) * w;
    wsum += w;
  });
  return sum / wsum;   // 0..1
}

/**
 * Contexte du réveil : heure, jour, historique.
 * Tout est déduit, rien n'est demandé à l'utilisateur.
 */
export function context(alarm, state, now = new Date()) {
  const hist = (state.stats && state.stats.history) || [];
  const t = trend(hist);
  const last = hist[0] || null;
  const hour = now.getHours();
  const minutes = hour * 60 + now.getMinutes();
  const weekend = now.getDay() === 0 || now.getDay() === 6;

  // réveil plus tôt que d'habitude = plus dur à tenir
  const times = hist.slice(0, 7)
    .map(h => {
      const d = h.t ? new Date(h.t) : null;
      return d && !isNaN(d) ? d.getHours() * 60 + d.getMinutes() : null;
    })
    .filter(v => v != null);
  const usual = times.length ? times.reduce((a, b) => a + b, 0) / times.length : minutes;
  const earlier = clamp((usual - minutes) / 60, -1.5, 1.5);  // + = plus tôt

  // un report la veille = on ne se laisse pas avoir deux fois
  const lastSnoozes = last ? (last.snoozes || 0) : 0;

  return {
    now, hour, weekend, score: t, last, lastSnoozes,
    earlier, usualMinutes: usual, history: hist,
    streak: (state.stats && state.stats.streak) || 0,
    hasHistory: hist.length >= 2
  };
}

/**
 * Niveau effectif : la difficulté choisie par l'utilisateur, corrigée
 * par ce que Gawa a appris. Ne change jamais de plus d'un cran par
 * réveil, et jamais plus vite que ce que l'historique justifie.
 */
export function level(alarm, state, ctx = context(alarm, state)) {
  const base = clamp(alarm.difficulty || 2, DIFF_MIN, DIFF_MAX);
  if (!ctx.hasHistory) return { level: base, reason: 'premiers matins, on prend ta difficulté telle quelle' };

  const score = ctx.score;           // null si pas d'historique
  let delta = 0;

  if (score != null) {
    if (score > 0.88 && ctx.lastSnoozes === 0) delta += 1;   // trop facile pour lui
    if (score < 0.55) delta -= 1;                            // il souffre déjà
    if (score < 0.35) delta -= 1;                            // et vraiment beaucoup
  }
  // il a repoussé : on serre — sauf s'il est déjà au bout du rouleau
  if (ctx.lastSnoozes >= 1 && (score == null || score >= 0.45)) delta += 1;
  if (ctx.earlier > 0.4) delta += 1;       // réveil plus tôt que d'habitude
  if (ctx.earlier < -0.8) delta -= 1;      // réveil tardif : inutile d'écraser
  if (ctx.streak >= 7) delta += 1;         // une série : il peut encaisser
  if (ctx.weekend) delta -= 1;             // le samedi n'est pas un lundi

  const lvl = clamp(base + clamp(delta, -2, 2), DIFF_MIN, DIFF_MAX);

  let reason;
  if (lvl > base) reason = 'tu as été trop rapide, je monte d\'un cran';
  else if (lvl < base) reason = 'je te laisse un peu d\'air ce matin';
  else reason = 'je garde le même niveau que d\'habitude';

  return { level: lvl, base, delta, reason, score };
}

/** nombre de défis : suit le niveau et le nombre d'erreurs récentes */
export function count(alarm, state, ctx = context(alarm, state), lvl = level(alarm, state, ctx).level) {
  const base = clamp(alarm.challengeCount || 3, COUNT_MIN, COUNT_MAX);
  let n = base + (lvl - (alarm.difficulty || 2));
  if (ctx.hasHistory && ctx.score != null) {
    if (ctx.score < 0.5) n -= 1;          // il galère : moins de défis, mais stricts
    if (ctx.lastSnoozes >= 2) n += 1;     // il a repoussé deux fois : un défi de plus
  }
  return clamp(Math.round(n), COUNT_MIN, COUNT_MAX);
}

/** catégories jugées trop faciles pour lui, déduites des matins passés */
export function weakSpots(history) {
  const tally = {};
  recent(history, 10).forEach(h => {
    ((h && h.cats) || []).forEach(c => { tally[c] = (tally[c] || 0) + 1; });
  });
  return tally;
}

/**
 * Le plan complet d'un réveil : la liste des défis, déjà ordonnée.
 * C'est la seule fonction que ring.js appelle.
 */
export function plan(alarm, state, now = new Date()) {
  const ctx = context(alarm, state, now);
  const lv = level(alarm, state, ctx);
  const n = count(alarm, state, ctx, lv.level);

  // l'alarme effective : difficulté, nombre et preuve pilotés par le cerveau
  const proofOn = !(state.settings && state.settings.proof === false);
  const eff = Object.assign({}, alarm, {
    difficulty: lv.level,
    challengeCount: n
  });

  let list = [];
  try {
    list = Ch.build(eff, Object.assign({}, state, {
      settings: Object.assign({}, state.settings, { proof: proofOn })
    }));
  } catch (e) {
    list = [];
  }

  // la preuve photo est tranchée ici, définitivement, pour chaque tâche
  list.forEach(ch => {
    if (ch.type === 'task') ch.proof = proofOn && needsProof(ch.q);
  });

  // ordre : on ne commence pas par une tâche (il faut d'abord le réveiller),
  // et les défis les plus « réveillants » passent devant.
  // Le serment, lui, passe TOUJOURS en premier : c'est l'engagement qu'on a
  // pris la veille, avant tout le reste. S'il est déjà dans la liste, on le
  // remonte ; s'il manque et que la catégorie est active, on l'ajoute.
  const wantsSerment = !!(alarm.categories && alarm.categories.serment);
  if (wantsSerment && !list.some(ch => ch.type === 'serment')) {
    try { list.unshift(Ch.sermentChallenge({ alarm, settings: state.settings })); } catch (e) { }
  }
  if (list.some(ch => ch.type === 'serment')) {
    const i = list.findIndex(ch => ch.type === 'serment');
    if (i > 0) { const [srm] = list.splice(i, 1); list.unshift(srm); }
  }

  const weight = ch => {
    if (ch.type === 'serment') return 0;
    if (ch.type === 'task') return 9;
    if (ch.type === 'shake') return 1;
    if (ch.type === 'math') return 2;
    if (ch.type === 'memory' || ch.type === 'sequence') return 3;
    return 5;
  };
  // on garde le serment en tête s'il existe : il n'entre pas dans le tri
  const hasSrm = list.length && list[0].type === 'serment';
  const srm = hasSrm ? [list.shift()] : [];
  const first = list.findIndex(ch => ch.type !== 'task');
  if (first > 0) {
    const [t] = list.splice(first, 1);
    list.unshift(t);
  }
  // tri stable du reste par poids, sans casser l'ordre voulu par les défis
  const head = list.slice(0, 1);
  const tail = list.slice(1).map((ch, i) => ({ ch, i, w: weight(ch) }))
    .sort((a, b) => (a.w - b.w) || (a.i - b.i))
    .map(o => o.ch);

  list = srm.concat(head, tail);

  return {
    list,
    level: lv.level,
    base: lv.base,
    count: list.length,
    reason: lv.reason,
    ctx,
    score: ctx.score
  };
}

/** phrase dite au démarrage, qui explique la décision (utile et honnête) */
export function announce(p) {
  if (!p) return '';
  if (!p.ctx.hasHistory) return '';
  if (p.level > p.base) return 'Je te connais maintenant. On monte d\'un cran.';
  if (p.level < p.base) return 'Je te laisse un peu d\'air ce matin.';
  return '';
}

/**
 * Faut-il relâcher la pression en cours de route ?
 * Oui si le réveil s'éternise : insister au-delà ne réveille plus,
 * ça énerve. Mieux vaut finir par une victoire que par un abandon.
 */
export function shouldEase(state, now = Date.now()) {
  const s = state;
  if (!s) return { ease: false };
  const elapsedMin = (now - s.startedAt) / 60000;
  const manyErrors = (s.errors || 0) >= 6;
  const long = elapsedMin >= 6;
  const fewLeft = (s.list.length - s.index) <= 2;
  if (fewLeft) return { ease: false };
  if (long && manyErrors) {
    return { ease: true, drop: 2, why: 'tu es debout depuis longtemps, je raccourcis' };
  }
  if (long || manyErrors) {
    return { ease: true, drop: 1, why: 'je te laisse finir plus vite' };
  }
  return { ease: false };
}

/** résumé lisible pour les réglages : ce que le cerveau a appris */
export function summary(state) {
  const hist = (state.stats && state.stats.history) || [];
  const t = trend(hist);
  const ctx = context({ difficulty: 2 }, state, new Date());
  let label;
  if (!hist.length) label = 'Gawa n\'a encore rien appris : premier réveil à venir.';
  else if (t == null) label = 'Trop peu de matins pour juger.';
  else if (t > 0.88) label = 'Tu te lèves proprement. Gawa va serrer la vis.';
  else if (t > 0.7) label = 'Bon rythme, quelques erreurs. Gawa suit.';
  else if (t > 0.5) label = 'Matins laborieux. Gawa reste ferme mais t\'écoute.';
  else label = 'Réveils difficiles. Gawa allège pour ne pas te décourager.';

  return {
    score: t == null ? null : Math.round(t * 100),
    mornings: hist.length,
    streak: (state.stats && state.stats.streak) || 0,
    usualHour: Math.floor(ctx.usualMinutes / 60) || null,
    label
  };
}
