/* ===========================================================
   myvoice.js — TA VOIX
   -----------------------------------------------------------
   Enregistrer sa propre voix, la garder sur le téléphone, et
   s'en servir comme sonnerie ou comme voix du réveil.

   Pourquoi IndexedDB et pas localStorage : un enregistrement de
   dix secondes fait ~150 Ko, et localStorage plafonne à 5 Mo en
   texte. Ici on garde des blobs, en local, sans réseau.

   Rien ne part ailleurs. Aucune permission réseau n'est utilisée.
   =========================================================== */

const DB = 'moussa_voice';
const STORE = 'clips';

let dbp = null;

function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('pas d\u2019IndexedDB')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error || new Error('ouverture impossible'));
  });
  return dbp;
}

function tx(mode) {
  return db().then(d => d.transaction(STORE, mode).objectStore(STORE));
}

/** le téléphone sait-il enregistrer ? */
export function supported() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia
    && (window.MediaRecorder || window.webkitMediaRecorder));
}

export function recorder() {
  const R = window.MediaRecorder || window.webkitMediaRecorder;
  return R || null;
}

/* ------------------------------------------------------------------
   L'ENREGISTREMENT
   ------------------------------------------------------------------ */
let stream = null;
let rec = null;
let chunks = [];
let startedAt = 0;

/**
 * Démarre une prise. Renvoie un « contrôleur » :
 *   stop() → Promise<{blob, ms, mime}>
 *   cancel()
 *   level() → 0..1 (niveau du micro, pour l'animation)
 */
export async function start() {
  if (!supported()) throw new Error('Ce navigateur ne sait pas enregistrer.');
  const R = recorder();
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
  });
  // un format que le WebView Android lit à coup sûr
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  let mime = '';
  for (const t of types) { try { if (!R.isTypeSupported || R.isTypeSupported(t)) { mime = t; break; } } catch (e) {} }
  rec = mime ? new R(stream, { mimeType: mime }) : new R(stream);
  chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  startedAt = Date.now();
  rec.start();

  // analyse du niveau (barre qui bouge) — sans garder aucun échantillon
  let analyser = null, ctx = null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    const src = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
  } catch (e) { analyser = null; }

  return {
    level() {
      if (!analyser) return 0;
      const buf = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      return Math.min(1, Math.sqrt(sum / buf.length) * 3);
    },
    stop() {
      return new Promise(resolve => {
        const ms = Date.now() - startedAt;
        const fin = () => {
          const blob = new Blob(chunks, { type: chunks[0] ? chunks[0].type : 'audio/webm' });
          nettoyer();
          resolve({ blob, ms, mime: blob.type });
        };
        try { rec.onstop = fin; rec.stop(); } catch (e) { fin(); }
      });
    },
    cancel() {
      try { rec.stop(); } catch (e) {}
      nettoyer();
    }
  };

  function nettoyer() {
    try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { if (ctx) ctx.close(); } catch (e) {}
    stream = null; rec = null;
  }
}

/* ------------------------------------------------------------------
   LE STOCKAGE
   ------------------------------------------------------------------ */
export async function save(key, blob) {
  const o = await tx('readwrite');
  return new Promise((res, rej) => {
    const r = o.put({ blob, at: Date.now() }, key);
    r.onsuccess = () => res(true);
    r.onerror = () => rej(r.error);
  });
}

export async function get(key) {
  try {
    const o = await tx('readonly');
    return await new Promise((res, rej) => {
      const r = o.get(key);
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => rej(r.error);
    });
  } catch (e) { return null; }
}

export async function remove(key) {
  try {
    const o = await tx('readwrite');
    o.delete(key);
    return true;
  } catch (e) { return false; }
}

export async function keys() {
  try {
    const o = await tx('readonly');
    return await new Promise((res, rej) => {
      const r = o.getAllKeys();
      r.onsuccess = () => res(r.result || []);
      r.onerror = () => rej(r.error);
    });
  } catch (e) { return []; }
}

/* ------------------------------------------------------------------
   LA LECTURE
   ------------------------------------------------------------------ */
let audio = null;

export async function play(key, loop) {
  const item = await get(key);
  if (!item || !item.blob) return false;
  stop();
  const url = URL.createObjectURL(item.blob);
  audio = new Audio(url);
  audio.loop = !!loop;
  audio.volume = 1;
  audio.onended = () => { try { URL.revokeObjectURL(url); } catch (e) {} };
  try { await audio.play(); return true; } catch (e) { return false; }
}

export function stop() {
  if (audio) {
    try { audio.pause(); audio.currentTime = 0; } catch (e) {}
    audio = null;
  }
}

export function isPlaying() { return !!(audio && !audio.paused); }

/** durée lisible : 7.4 s */
export function secs(ms) { return (Math.max(0, ms) / 1000).toFixed(1) + ' s'; }
