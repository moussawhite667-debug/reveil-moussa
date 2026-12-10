/* ===========================================================
   sound.js — moteur audio (samples WAV + synthèse de secours)
   =========================================================== */

const SR_DEFAULT = 44100;

let ctx = null;
let master = null;      // gain général de l'app
let alarmGain = null;   // gain dédié à l'alarme (pour le fondu)
let buffers = {};
let alarmSource = null;
let alarmTimer = null;
let tickTimer = null;
let tickSource = null;
let currentVolume = 0.9;

const FILES = {
  soft: 'audio/alarm-soft.wav',
  hard: 'audio/alarm-hard.wav',
  gong: 'audio/gong.wav',
  tick: 'audio/tick.wav',
  bell: 'audio/alarm-bell.wav',
  beeps: 'audio/alarm-beeps.wav',
  rise: 'audio/alarm-rise.wav',
  siren: 'audio/alarm-siren.wav',
  drum: 'audio/alarm-drum.wav'
}

/* les neuf sonneries, du plus doux au plus énergique — pour l'écran de choix */
export const SOUND_LIST = [
  { id: 'soft', label: 'Doux', note: 'une nappe qui monte' },
  { id: 'bell', label: 'Cloche', note: 'claire, franche' },
  { id: 'beeps', label: 'Bips', note: 'sec, trois temps' },
  { id: 'rise', label: 'Montée', note: 'six notes qui grimpent' },
  { id: 'gong', label: 'Gong', note: 'grave, long' },
  { id: 'drum', label: 'Tambour', note: 'un coup, puis un autre' },
  { id: 'hard', label: 'Fort', note: 'agressif tout de suite' },
  { id: 'siren', label: 'Sirène', note: 'impossible d\'ignorer' },
  { id: 'tick', label: 'Tic-tac', note: 'le temps qui passe' }
];;

export function context() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    alarmGain = ctx.createGain();
    alarmGain.gain.value = 0;
    alarmGain.connect(master);
  }
  return ctx;
}

export function setVolume(v) {
  currentVolume = Math.max(0, Math.min(1, +v || 0));
  if (master) master.gain.value = currentVolume;
}

/** À appeler sur un geste utilisateur : débloque l'audio sur iOS/Android */
export async function unlock() {
  const c = context();
  if (c.state === 'suspended') { try { await c.resume(); } catch (e) {} }
  // joue un silence pour valider la piste
  try {
    const b = c.createBuffer(1, 1, SR_DEFAULT);
    const s = c.createBufferSource(); s.buffer = b; s.connect(master); s.start(0);
  } catch (e) {}
  // précharge les sons (sans bloquer)
  preload();
  return c.state;
}

export function state() { return ctx ? ctx.state : 'closed'; }

/** décode un data URI base64 (version fichier unique) */
function decodeDataUri(c, uri) {
  return new Promise((resolve, reject) => {
    try {
      const b64 = uri.split(',')[1];
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      c.decodeAudioData(bytes.buffer, resolve, reject);
    } catch (e) { reject(e); }
  });
}

async function loadBuffer(name) {
  if (buffers[name]) return buffers[name];
  const c = context();
  // version fichier unique : les sons sont embarqués en base64
  if (window.__AUDIO__ && window.__AUDIO__[name]) {
    try {
      buffers[name] = await decodeDataUri(c, window.__AUDIO__[name]);
      return buffers[name];
    } catch (e) { buffers[name] = null; return null; }
  }
  // version web déployée : aucun échantillon embarqué, on passe direct à la synthèse
  if (window.__NO_SAMPLES__) { buffers[name] = null; return null; }
  try {
    const res = await fetch(FILES[name], { cache: 'force-cache' });
    if (!res.ok) throw new Error('http ' + res.status);
    const arr = await res.arrayBuffer();
    buffers[name] = await c.decodeAudioData(arr);
    return buffers[name];
  } catch (e) {
    buffers[name] = null;
    return null;
  }
}

export function preload() {
  Object.keys(FILES).forEach(n => { loadBuffer(n); });
}

/* ---------- bips de synthèse ---------- */
export function beep(freq = 880, dur = 0.12, type = 'square', vol = 0.4, target = null) {
  const c = context();
  if (c.state === 'suspended') c.resume().catch(() => {});
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = c.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g);
  g.connect(target || master);
  o.start(t);
  o.stop(t + dur + 0.04);
}

export function chord(freqs, dur = 0.6, vol = 0.18) {
  freqs.forEach(f => beep(f, dur, 'sine', vol));
}

/* ---------- alarme ---------- */
function synthPattern(intense) {
  if (!ctx) return;
  const base = intense ? 1180 : 820;
  beep(base, 0.1, 'square', 0.5, alarmGain);
  setTimeout(() => beep(base, 0.1, 'square', 0.5, alarmGain), 170);
  setTimeout(() => beep(base * 1.19, 0.14, 'square', 0.55, alarmGain), 340);
}

/**
 * Lance l'alarme.
 * @param {'soft'|'hard'} kind
 * @param {{volume?:number, gradual?:boolean, vibrate?:boolean}} opts
 */
export async function startAlarm(kind = 'soft', opts = {}) {
  const c = context();
  if (c.state === 'suspended') { try { await c.resume(); } catch (e) {} }

  stopAlarm(true);
  const target = Math.max(0.02, Math.min(1, opts.volume != null ? opts.volume : currentVolume));
  const now = c.currentTime;
  alarmGain.gain.cancelScheduledValues(now);
  if (opts.gradual === false) {
    alarmGain.gain.setValueAtTime(target, now);
  } else {
    alarmGain.gain.setValueAtTime(target * 0.15, now);
    alarmGain.gain.linearRampToValueAtTime(target, now + 12); // monte sur 12 s
  }

  const buf = await loadBuffer(kind === 'hard' ? 'hard' : 'soft');
  if (buf) {
    alarmSource = c.createBufferSource();
    alarmSource.buffer = buf;
    alarmSource.loop = true;
    alarmSource.connect(alarmGain);
    alarmSource.start();
  } else {
    // secours : motif synthétisé en boucle
    let n = 0;
    synthPattern(false);
    alarmTimer = setInterval(() => { synthPattern(++n % 4 === 0); }, 1200);
  }

  if (opts.vibrate !== false && navigator.vibrate) {
    const pattern = [420, 220, 420, 900];
    try { navigator.vibrate(pattern); } catch (e) {}
    if (vibrateLoop) clearInterval(vibrateLoop);
    vibrateLoop = setInterval(() => { try { navigator.vibrate(pattern); } catch (e) {} }, 2200);
  }
}
let vibrateLoop = null;

export function isPlaying() {
  return !!(alarmSource || alarmTimer);
}

export function stopAlarm(keepGain = false) {
  if (alarmSource) {
    try { alarmSource.stop(); } catch (e) {}
    try { alarmSource.disconnect(); } catch (e) {}
    alarmSource = null;
  }
  if (alarmTimer) { clearInterval(alarmTimer); alarmTimer = null; }
  if (vibrateLoop) { clearInterval(vibrateLoop); vibrateLoop = null; }
  if (navigator.vibrate) { try { navigator.vibrate(0); } catch (e) {} }
  if (alarmGain && !keepGain && ctx) {
    try { alarmGain.gain.cancelScheduledValues(ctx.currentTime); alarmGain.gain.value = 0; } catch (e) {}
  }
}

/** petite baisse temporaire du son (mode « je parle ») */
/* le niveau de la sonnerie pendant qu'une voix parle */
let duckLevel = 0.18;
export function setDuckLevel(v) { duckLevel = Math.max(0, Math.min(0.6, v)); }

export function duck(ms = 1600) {
  if (!alarmGain || !ctx) return;
  const t = ctx.currentTime;
  const cur = alarmGain.gain.value;
  alarmGain.gain.cancelScheduledValues(t);
  // la sonnerie descend franchement sous la voix (18 % par défaut), puis
  // remonte doucement : on doit entendre les mots, pas le bourdonnement
  alarmGain.gain.setValueAtTime(cur * duckLevel, t);
  alarmGain.gain.linearRampToValueAtTime(cur, t + ms / 1000);
}

/* ---------- gong d'autorité ---------- */
export async function gong() {
  const c = context();
  const buf = await loadBuffer('gong');
  if (buf) {
    const s = c.createBufferSource();
    const g = c.createGain(); g.gain.value = 0.9;
    s.buffer = buf; s.connect(g); g.connect(master); s.start();
  } else {
    chord([58, 87, 116, 174], 2.2, 0.14);
  }
}

/* ---------- tic-tac discret ---------- */
export async function ticks(on) {
  if (!on) {
    if (tickSource) { try { tickSource.stop(); } catch (e) {} tickSource = null; }
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    return;
  }
  const c = context();
  const buf = await loadBuffer('tick');
  if (buf) {
    if (tickSource) return;
    tickSource = c.createBufferSource();
    const g = c.createGain(); g.gain.value = 0.35;
    tickSource.buffer = buf; tickSource.loop = true;
    tickSource.connect(g); g.connect(master); tickSource.start();
  } else if (!tickTimer) {
    tickTimer = setInterval(() => beep(1300, 0.03, 'triangle', 0.12), 1000);
  }
}

/* ---------- sons d'interface ---------- */
export const ui = {
  ok() { beep(1046, 0.09, 'sine', 0.32); setTimeout(() => beep(1318, 0.1, 'sine', 0.3), 100); },
  bad() { beep(196, 0.22, 'sawtooth', 0.4); },
  step() { beep(660, 0.05, 'triangle', 0.18); },
  done() { chord([523, 659, 784, 1046], 1.5, 0.2); },
  tap() { beep(320, 0.04, 'square', 0.22); }
};

/** le téléphone redevient audible : on relance l'alarme si le contexte a dormi */
export function resume() {
  const c = context();
  if (c.state === 'suspended') return c.resume().catch(() => {});
  return Promise.resolve();
}
