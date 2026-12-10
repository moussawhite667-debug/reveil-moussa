/* ===========================================================
   voice.js — la voix de Gawa : grave, lente, imposante
   =========================================================== */
import * as Sound from './sound.js';

const synth = window.speechSynthesis || null;
let voices = [];
let ready = false;

/* ===========================================================
   CLIPS ENREGISTRÉS (la vraie voix de Gawa)
   voice/clips/*.mp3 — index dans voice/manifest.json
   =========================================================== */
const CLIP_DIR = 'voice/clips/';
let clipIndex = null;          // { phrases: {texte: id}, adresses: {id: {n0,n1}}, quiz: {question: id}, ... }
let clipReady = false;
let currentClip = null;        // HTMLAudioElement en cours

/* ===========================================================
   LE CANAL VOCAL
   -----------------------------------------------------------
   Un seul son parlé à la fois, et une seule chose à la fois :
   l'énoncé du défi, la vanne, le perroquet. Avant, trois morceaux
   pouvaient parler ensemble (question + réplique de lancement +
   cri du perroquet) : on n'entendait rien. Ici :

     seq(nom)  → chaque nouvelle réplique coupe la précédente
     lock()    → pendant qu'un défi parle, le reste attend
     duck()    → un cri du perroquet passe SOUS la voix, jamais dessus
   =========================================================== */
let speaking = false;
let token = 0;                 // numéro de la réplique en cours
let queue = [];                // ce qui attend la fin de la réplique
let holdUntil = 0;             // verrou : le défi parle, on se taît

export function isSpeaking() { return speaking; }

/** pose un verrou : la voix du défi a la parole pour `ms` */
export function hold(ms) { holdUntil = Math.max(holdUntil, Date.now() + (ms || 0)); }

export function release() { holdUntil = 0; flush(); }

export function busy() { return speaking || Date.now() < holdUntil; }

function flush() {
  if (busy()) return;
  const q = queue.splice(0, queue.length);
  q.forEach(fn => { try { fn(); } catch (e) {} });
}

/** exécute `fn` quand la parole est libre (tout de suite si elle l'est) */
export function whenFree(fn) {
  if (busy()) { queue.push(fn); setTimeout(flush, 400); return false; }
  try { fn(); } catch (e) {}
  return true;
}

/** coupe tout ce qui parle — clips ET synthèse — et vide l'attente */
export function silence() {
  token++;
  speaking = false;
  queue = [];
  holdUntil = 0;
  stopClip();
  if (synth) { try { synth.cancel(); } catch (e) {} }
}

export function setClipIndex(idx) {
  clipIndex = idx || null;
  clipReady = !!(clipIndex && idx.phrases);
}

/** normalise une phrase pour la retrouver dans l'index */
function key(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** joue les clips d'un tableau d'identifiants, l'un après l'autre */
function playChain(ids, o = {}, onFail) {
  // un clip déjà en train de jouer : on le laisse finir son mot, sinon chaque
  // nouvelle pièce coupe la précédente (c'était le « ka-ka-ka » du calcul)
  if (currentClip && !currentClip.paused && currentClip.readyState >= 2) {
    // même chaîne en cours : on ne relance pas
    return true;
  }
  stopClip();
  // jamais les deux ensemble — sauf quand on enchaîne volontairement
  if (synth && o.interrupt !== false) { try { synth.cancel(); } catch (e) {} }
  const myToken = ++token;
  speaking = true;
  const list = ids.filter(Boolean);
  if (!list.length) return false;
  let i = 0, played = 0;
  const next = () => {
    if (myToken !== token) { currentClip = null; return; }   // une autre réplique l'a emporté
    if (i >= list.length) {
      currentClip = null;
      speaking = false;
      if (o.onEnd) o.onEnd();
      flush();
      return;
    }
    const a = new Audio(CLIP_DIR + list[i++] + '.mp3');
    a.preload = 'auto';
    a.volume = o.volume == null ? 1 : Math.max(0, Math.min(1, o.volume));
    currentClip = a;
    const fail = () => {
      // un clip manquant ne doit jamais bloquer la sonnerie :
      // si rien n'a encore été joué, on repasse à la voix du téléphone
      currentClip = null;
      if (played === 0 && onFail) { speaking = false; onFail(); return; }
      if (i >= list.length) { speaking = false; o.onEnd && o.onEnd(); flush(); }
    };
    a.onended = () => { played++; next(); };
    a.onplaying = () => { played++; };
    a.onerror = fail;
    const pr = a.play();
    if (pr && pr.catch) pr.catch(fail);
  };
  next();
  return true;
}

function stopClip() {
  if (currentClip) {
    try { currentClip.pause(); } catch (e) {}
    try { currentClip.src = ''; } catch (e) {}
    currentClip = null;
  }
}

/** le texte a-t-il un clip enregistré ? */
export function hasClip(text) { return !!(clipIndex && clipIndex.phrases && clipIndex.phrases[key(text)]); }

export function clipCount() {
  return clipIndex && clipIndex.phrases ? Object.keys(clipIndex.phrases).length : 0;
}

/* Voix masculines françaises, des plus « autoritaires » aux plus neutres */
const MALE_FR = [
  'thomas', 'daniel', 'gilles', 'paul', 'henri', 'albert', 'male', 'homme',
  'microsoft paul', 'microsoft henri', 'microsoft alain', 'microsoft claude',
  'google français', 'aude', 'amélie'
];
const WARM_FR = ['thomas', 'gilles', 'paul', 'henri', 'albert'];

export function supported() { return !!synth; }

/* ===========================================================
   UNE SEULE VOIX
   -----------------------------------------------------------
   Le robot, c'était ça : la voix était choisie à chaque phrase,
   et le classement pouvait changer (voix féminine, voix par défaut
   du téléphone, « Google français » sans accent). Le même texte
   pouvait donc sortir avec deux timbres différents dans la même
   alerte. On la choisit UNE fois, on la garde, et on ne la change
   que si elle disparaît.
   =========================================================== */
let theVoice = null;
let theVoiceName = '';
let voicesChanged = false;
export function chosenName() { return theVoiceName; }

/** choisit la voix française définitive (une fois), la garde, la retourne */
export function theVoiceNow() {
  if (theVoice) return theVoice;
  const list = (synth && synth.getVoices()) || [];
  const fr = list.filter(v => /^fr/i.test(v.lang));
  if (!fr.length) return null;
  const prefer = ['thomas', 'daniel', 'gilles', 'paul', 'henri', 'albert', 'moussa'];
  let best = null, score = -1;
  fr.forEach(v => {
    const n = (v.name || '').toLowerCase();
    let s = 0;
    prefer.forEach((p, i) => { if (n.includes(p)) s = Math.max(s, 100 - i); });
    if (/fr[-_]fr/i.test(v.lang)) s += 6;
    if (/female|femme|amelie|audrey|marie|julie|aurelie/i.test(n)) s -= 40;
    if (/google/i.test(n)) s -= 12;                 // souvent la plus « robot »
    if (s > score) { score = s; best = v; }
  });
  theVoice = best || fr[0];
  theVoiceName = theVoice ? (theVoice.name + ' · ' + theVoice.lang) : '';
  return theVoice;
}

/** le nom de la voix utilisée, pour les réglages */
export function voiceName() {
  const v = theVoiceNow();
  return v ? v.name : '';
}

/** y a-t-il vraiment une voix pour parler ? (certains téléphones n'en ont aucune) */
export function canSpeak() {
  try {
    if (!synth) return false;
    return (synth.getVoices() || []).length > 0;
  } catch (e) { return false; }
}

export function loadVoices() {
  if (synth && synth.addEventListener) {
    try {
      synth.addEventListener('voiceschanged', () => {
        if (voicesChanged) return;  // on ne se re-choisit pas une voix à chaque fois
        voicesChanged = true;
        theVoice = null;            // la liste a changé : on re-choisit UNE fois
        theVoiceNow();
      });
    } catch (e) {}
  }
  // dès que la liste du système est prête, on fige notre voix
  setTimeout(() => { try { theVoice = null; theVoiceNow(); } catch (e) {} }, 300);
  if (!synth) return Promise.resolve([]);
  return new Promise(resolve => {
    const take = () => {
      voices = synth.getVoices() || [];
      if (voices.length) {
        ready = true;
        resolve(voices);
        return true;
      }
      return false;
    };
    if (take()) return;
    let tries = 0;
    const iv = setInterval(() => {
      if (take() || ++tries > 20) { clearInterval(iv); resolve(voices); }
    }, 120);
    try { synth.onvoiceschanged = () => { clearInterval(iv); take(); }; } catch (e) {}
  });
}

export function frenchVoices() {
  return voices.filter(v => /^fr/i.test(v.lang || ''));
}

function score(v) {
  const n = (v.name || '').toLowerCase();
  let s = 0;
  if (/^fr-fr/i.test(v.lang)) s += 40;
  else if (/^fr/i.test(v.lang)) s += 25;
  if (v.localService) s += 4;
  MALE_FR.forEach((m, i) => { if (n.includes(m)) s += (30 - i); });
  if (/female|femme|woman/i.test(n)) s -= 12;
  return s;
}

/** choisit la meilleure voix française « grave » disponible */
export function pickVoice(kind = 'deep') {
  const fr = frenchVoices();
  const pool = fr.length ? fr : voices;
  if (!pool.length) return null;
  const male = pool.slice().sort((a, b) => score(b) - score(a))[0];
  if (kind === 'normal') {
    const warm = pool.find(v => WARM_FR.some(m => (v.name || '').toLowerCase().includes(m))) || male;
    return warm;
  }
  return male;
}

/** réglages selon le profil */
function profile(kind, settings) {
  const base = { rate: 0.94, pitch: 0.55 };
  if (settings) {
    base.rate = settings.voiceRate != null ? settings.voiceRate : base.rate;
    base.pitch = settings.voicePitch != null ? settings.voicePitch : base.pitch;
  }
  if (kind === 'normal') return { rate: base.rate + 0.06, pitch: 0.95 };
  if (kind === 'deep') return { rate: base.rate, pitch: Math.max(0.1, base.pitch) };
  return base;
}

/**
 * Fait parler Gawa.
 * @param {string} text
 * @param {object} o {voice:'deep'|'normal'|'text', settings, interrupt, onEnd, duck}
 */
export function say(text, o = {}) {
  if (!text) return false;
  if (o.voice === 'text') { o.onEnd && setTimeout(o.onEnd, 900); return false; }

  const t = String(text);

  // 1) la vraie voix enregistrée, si la phrase exacte existe
  if (o.clips !== false && clipReady) {
    const id = clipIndex.phrases[key(t)];
    if (id) return playChain([id], o);
    // 2) sinon, phrase par phrase : les locutions enregistrées d'abord,
    //    la synthèse pour les morceaux manquants. On ne dit jamais deux fois
    //    la même chose : le découpage est exclusif.
    if (o.split !== false && /[.!?…]/.test(t)) {
      const parts = t.match(/[^.!?…]+[.!?…]*/g) || [];
      const seq = [];
      parts.forEach(raw => {
        const part = raw.trim();
        if (!part) return;
        const pid = clipIndex.phrases[key(part)] ||
          (clipIndex.locutions && clipIndex.locutions[key(part)]);
        seq.push(pid ? { clip: pid } : { words: part });
      });
      if (seq.some(x => x.clip)) return saySeq(seq, o);
    }
  }

  // 3) la synthèse du téléphone, si elle existe
  if (synth) { synthSay(t, o); return true; }

  // 4) aucune voix : on ne fait pas semblant
  if (o.onEnd) setTimeout(o.onEnd, 600);
  return false;
}

/* la voix du téléphone, dernier recours quand aucun clip ne couvre le texte */
let lastError = '';
export function lastSynthError() { return lastError; }

function synthSay(text, o = {}) {
  if (!synth) { if (o.onEnd) setTimeout(o.onEnd, 900); return; }

  stopClip();                                   // jamais les deux ensemble
  const myToken = ++token;
  speaking = true;
  if (o.interrupt !== false) { try { synth.cancel(); } catch (e) {} }
  if (o.duck !== false) Sound.duck(1400 + String(text).length * 45);
  // volume demandé (les cris du perroquet sont plus bas que la voix de Gawa)
  const vol = o.volume == null ? 1 : Math.max(0, Math.min(1, o.volume));

  const u = new SpeechSynthesisUtterance(String(text));
  const v = theVoiceNow();
  if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'fr-FR'; }
  const p = profile(o.voice, o.settings);
  // débit borné : au-delà de 1.25 la synthèse devient métallique
  u.rate = Math.max(0.7, Math.min(1.25, p.rate));
  u.pitch = Math.max(0.25, Math.min(1.6, p.pitch));
  u.volume = vol;

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    if (myToken === token) speaking = false;
    if (o.onEnd) o.onEnd();
    flush();
  };
  u.onend = finish;
  u.onerror = e => {
    // on dit pourquoi, au lieu de rendre la main comme si tout allait bien
    lastError = (e && e.error) || 'inconnu';
    finish();
  };
  try { synth.speak(u); } catch (e) { finish(); }
  // garde-fou : certains navigateurs n'appellent jamais onend
  setTimeout(finish, Math.min(16000, 1400 + String(text).length * 85));
}

/**
 * Joue une suite mixte {clip} / {words}, une pièce après l'autre.
 * C'est le seul endroit où clips et synthèse alternent, et ils ne se
 * chevauchent jamais : chaque pièce attend la fin de la précédente.
 */
function saySeq(seq, o = {}) {
  const myToken = ++token;
  speaking = true;
  let i = 0;
  const next = () => {
    if (myToken !== token) return;
    if (i >= seq.length) { speaking = false; if (o.onEnd) o.onEnd(); flush(); return; }
    const item = seq[i++];
    if (item.clip) {
      playChain([item.clip], Object.assign({}, o, { onEnd: next, split: false }));
    } else {
      if (synth) {
        stopClip();
        synthSay(item.words, Object.assign({}, o, { onEnd: next, interrupt: false }));
      } else {
        next();
      }
    }
  };
  next();
  return true;
}

export function stop() { silence(); }

/** l'identifiant de clip d'un texte, quelle que soit sa casse/ponctuation */
export function clipFor(text) {
  if (!clipReady) return null;
  const k = key(text);
  return (clipIndex.locutions && clipIndex.locutions[k]) ||
    (clipIndex.mots && clipIndex.mots[k]) ||
    (clipIndex.phrases && clipIndex.phrases[k]) || null;
}

/** joue une suite d'identifiants de clips dans le canal vocal (une seule voix) */
export function playIds(ids, o = {}) {
  const list = (ids || []).filter(Boolean);
  if (!list.length) return false;
  return playChain(list, o);
}

/** joue une locution enregistrée (« Combien font », « plus »…) si elle existe */
export function sayPart(text, o = {}) {
  if (!clipReady) return false;
  const k = key(text);
  const id = (clipIndex.locutions && clipIndex.locutions[k]) ||
             (clipIndex.mots && clipIndex.mots[k]) ||
             (clipIndex.phrases && clipIndex.phrases[k]);
  if (!id) return false;
  return playChain([id], o);
}

/** joue un clip précis (numéro de question, chiffre, mot…) */
export function sayClip(ids, o = {}) {
  if (!clipReady) return false;
  return playChain([].concat(ids), o, () => { if (o.fallback) synthSay(o.fallback, o); });
}

/** dit un mot isolé (chiffre, opérateur) s'il a un clip, sinon false */
export function sayWord(word, o = {}) {
  if (!clipReady || !clipIndex.mots) return false;
  const id = clipIndex.mots[key(word)];
  if (!id) return false;
  return playChain([id], o);
}

/**
 * dit une suite de mots.
 * o.skipMissing : ignore les mots sans clip (« Combien font », « plus »…)
 * au lieu d'abandonner — l'arithmétique parle alors chiffre par chiffre.
 * @returns {boolean} true si au moins un clip a été joué
 */
export function sayWords(words, o = {}) {
  if (!clipReady || !clipIndex.mots) return false;
  const ids = [];
  const chiffres = clipIndex.chiffres || {};
  for (const w of words) {
    const raw = String(w);
    // un nombre se dit chiffre par chiffre : 304 -> trois, zéro, quatre
    if (/^\d+$/.test(raw)) {
      const parts = raw.split('').map(c => chiffres[c]);
      if (parts.every(Boolean)) { ids.push(...parts); continue; }
      if (!o.skipMissing) return false;
      continue;
    }
    const id = clipIndex.mots[key(raw)];
    if (id) ids.push(id);
    else if (!o.skipMissing) return false;
  }
  if (!ids.length) return false;
  return playChain(ids, o, () => { if (o.fallback) synthSay(o.fallback, o); });
}

/**
 * Dit des nombres avec les clips, et prononce TOUT le reste avec la voix du
 * téléphone. Combiné : `sayDigits(['Combien font 12 plus 6 ?'], o)` — les
 * nombres sont dits par la voix enregistrée, les mots par la synthèse.
 * Un nombre qui n'est pas dans les clips est dit par la synthèse.
 * @returns {boolean} true si quelque chose a été joué
 */
export function sayDigits(text, o = {}) {
  const parts = String(text).match(/\d+|[^\d]+/g) || [];
  const seq = [];
  const chiffres = (clipIndex && clipIndex.chiffres) || {};
  for (const raw of parts) {
    if (/^\d+$/.test(raw)) {
      const clips = raw.split('').map(c => chiffres[c]);
      if (clips.every(Boolean)) { seq.push({ clips }); continue; }
      seq.push({ words: raw });
    } else {
      const t = raw.trim();
      if (t) seq.push({ words: t });
    }
  }
  if (!seq.length) return false;

  let i = 0;
  const next = () => {
    if (i >= seq.length) { if (o.onend) o.onend(); return; }
    const item = seq[i++];
    if (item.clips) {
      // onEnd (et non onend) : c'est la casse de playChain et de say()
      playChain(item.clips, Object.assign({}, o, { onEnd: next }), next);
    } else {
      // relais : la synthèse prononce le fragment, puis on reprend les clips
      synthSay(item.words, Object.assign({}, o, { onEnd: next }));
    }
  };
  next();
  return true;
}

/** adresse d'une question de calcul : clips n000 + chiffres */
export function sayAddress(addr, o = {}) {
  if (!clipIndex || !clipIndex.adresses) return false;
  const set = clipIndex.adresses[addr];
  if (!set) return false;
  return playChain([].concat(set), o, () => { if (o.fallback) synthSay(o.fallback, o); });
}

export function indexOf() { return clipIndex; }

/** courte phrase d'ambiance avant la question, façon « autorité » */
export function sayWithGong(text, o = {}) {
  Sound.gong();
  setTimeout(() => say(text, o), 620);
}

/** la voix testée dans les réglages */
export function demo(kind, settings) {
  say('Gawa. Debout. Combien font sept fois huit ? Réponds vite.', {
    voice: kind, settings, duck: false
  });
}
