/* ===========================================================
   voice.js — la voix de Moussa : grave, lente, imposante
   =========================================================== */
import * as Sound from './sound.js';

const synth = window.speechSynthesis || null;
let voices = [];
let ready = false;

/* Voix masculines françaises, des plus « autoritaires » aux plus neutres */
const MALE_FR = [
  'thomas', 'daniel', 'gilles', 'paul', 'henri', 'albert', 'male', 'homme',
  'microsoft paul', 'microsoft henri', 'microsoft alain', 'microsoft claude',
  'google français', 'aude', 'amélie'
];
const WARM_FR = ['thomas', 'gilles', 'paul', 'henri', 'albert'];

export function supported() { return !!synth; }

export function loadVoices() {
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
 * Fait parler Moussa.
 * @param {string} text
 * @param {object} o {voice:'deep'|'normal'|'text', settings, interrupt, onEnd, duck}
 */
export function say(text, o = {}) {
  if (!text) return;
  if (o.voice === 'text' || !synth) { o.onEnd && setTimeout(o.onEnd, 900); return; }

  if (o.interrupt !== false) { try { synth.cancel(); } catch (e) {} }
  if (o.duck !== false) Sound.duck(1400 + text.length * 45);

  const u = new SpeechSynthesisUtterance(String(text));
  const v = pickVoice(o.voice === 'normal' ? 'normal' : 'deep');
  if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'fr-FR'; }
  const p = profile(o.voice, o.settings);
  u.rate = p.rate;
  u.pitch = p.pitch;      // grave = autorité
  u.volume = 1;

  let done = false;
  const finish = () => { if (!done) { done = true; o.onEnd && o.onEnd(); } };
  u.onend = finish;
  u.onerror = finish;

  try { synth.speak(u); } catch (e) { finish(); }
  // garde-fou : certains navigateurs n'appellent jamais onend
  setTimeout(finish, Math.min(16000, 1400 + text.length * 85));
}

export function stop() {
  if (!synth) return;
  try { synth.cancel(); } catch (e) {}
}

/** courte phrase d'ambiance avant la question, façon « autorité » */
export function sayWithGong(text, o = {}) {
  Sound.gong();
  setTimeout(() => say(text, o), 620);
}

/** la voix testée dans les réglages */
export function demo(kind, settings) {
  say('Moussa. Debout. Combien font sept fois huit ? Réponds vite.', {
    voice: kind, settings, duck: false
  });
}
