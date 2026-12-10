/* ===========================================================
   ring.js — l'écran d'alarme : défis, chrono, pénalités
   =========================================================== */
import * as Store from './store.js';
import * as Sound from './sound.js';
import * as Voice from './voice.js';
import * as Ch from './challenges.js';
import * as Notify from './notify.js';
import * as Proof from './proof.js';
import * as Brain from './brain.js';
import * as Bird from './bird.js';
import * as Dialog from './dialog.js';
import * as Serment from './serment.js';
import * as MyVoice from './myvoice.js';
import * as Taches from './taches.js';

const $ = s => document.querySelector(s);

let S = null;             // session
let motionHandler = null;
let tickTimer = null;
let snoozeTimer = null;
let countdownTimer = null;
let onFinished = null;

const el = {};
function bind() {
  if (el.ring) return;
  el.ring = $('#ring');
  el.label = $('#ring-label');
  el.clock = $('#ring-clock');
  el.avatar = $('#ring-avatar');
  el.progress = $('#ring-progress');
  el.status = $('#ring-status');
  el.bubble = $('#ring-bubble');
  el.q = $('#ring-q');
  el.hint = $('#ring-hint');
  el.zone = $('#ring-zone');
  el.foot = $('#ring-foot');
  el.snooze = $('#ring-snooze');
  el.quit = $('#ring-quit');
  el.timer = $('#ring-timer');
  el.timerBar = $('#ring-timer-bar');
  el.timerText = $('#ring-timer-text');
}
bind();

const name = () => (Store.get().name || 'Moussa').trim() || 'Moussa';
const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
function withSass(t) {
  const st = Store.get();
  if (!st.settings.sass) return t;
  // une fois sur trois, la vanne est longue et vient du sac (elle tourne)
  const lvl = st.settings.zingLevel || 2;
  const level = lvl >= 3 ? 'mechante' : lvl === 2 ? 'vache' : 'doux';
  if (Math.random() < 0.34) return t + ' ' + Dialog.zingerBag.nextFor(level, name());
  return t + ' ' + Ch.pick(Store.LINES.sass) + '.';
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* l'horloge du haut : le perroquet y élit domicile quand c'est son défi */
function setClock(label) {
  if (!el.clock) return;
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const sub = String(label || 'RÉVEIL').toUpperCase();
  const bird = !!(S && S.list[S.index] && S.list[S.index].type === 'parrot') && Bird.enabled(Store.get());
  const poster = !!(S && S.parrotStage);
  el.clock.classList.toggle('no-clock', poster);
  el.clock.classList.toggle('is-bird', bird && !poster);
  if (bird && !poster) {
    el.clock.innerHTML = '<span class="clockbird">' + Bird.svgParrot(Bird.moodOf(Bird.state())) + '</span>';
  } else if (bird && poster) {
    el.clock.innerHTML = '';       // l'affiche se suffit à elle-même
  } else {
    el.clock.innerHTML = hh + '<small>' + escapeHtml(sub) + '</small>';
  }
}

/* ===========================================================
   DÉMARRAGE
   =========================================================== */
export async function start(alarm, cb, forced) {
  const st = Store.get();
  onFinished = cb || null;
  if (S) end(false);

  // le cerveau décide : niveau, nombre de défis, ordre, preuves
  const P = Brain.plan(alarm, st);
  // `forced` : liste imposée (test, diagnostic, rejeu d'un défi précis)
  const list = Array.isArray(forced) && forced.length ? forced : P.list;
  S = {
    alarm, list, index: 0, plan: P, snoozes: 0, startedAt: Date.now(),
    volume: st.settings.volume, resolved: 0, errors: 0,
    diff: alarm.difficulty || 2,
    strict: !!st.settings.strictMode || alarm.snoozeMax === 0,
    penalties: st.settings.penalties !== false,
    currentStart: 0, locked: false
  };

  S.note = Brain.announce(P);
  el.ring.classList.add('on');
  document.body.classList.add('no-scroll');
  el.label.textContent = (alarm.label || 'RÉVEIL').toUpperCase();
  el.avatar.style.fontSize = name().length > 8 ? '22px' : '30px';
  el.avatar.textContent = name().toUpperCase();

  const maxSnooze = alarm.snoozeMax != null ? alarm.snoozeMax : 2;
  el.snooze.classList.toggle('hidden', S.strict);
  el.snooze.innerHTML = 'Repousser · <span id="ring-snooze-count">0</span>/' + maxSnooze;
  el.snooze.onclick = onSnooze;

  renderProgress();

  await Sound.startAlarm(alarm.sound || 'soft', {
    volume: S.volume,
    gradual: alarm.gradualVolume !== false,
    vibrate: alarm.vibrate !== false
  });
  if (st.settings.keepAwake) Notify.keepAwake(true);
  Notify.show('Réveil Gawa — ' + (alarm.label || 'Debout'), 'Je suis là. Ouvre l\'app et relève les défis.', { tag: 'moussa-alarm' });

  setClock(alarm.label);
  tickTimer = setInterval(() => { if (S) setClock(S.alarm.label); }, 5000);

  // la sonnerie enregistrée par l'utilisateur passe avant tout le reste
  if (st.settings && st.settings.useMyVoice) {
    MyVoice.play('sonnerie', true).then(ok => {
      if (!ok) Sound.gong();
    });
  } else {
    Sound.gong();
  }
  const intro = Ch.pick(Store.LINES.wake).replace('Moussa', name());
  // le cerveau explique sa décision : « je te connais maintenant, on monte d'un cran »
  const note = S && S.note;
  el.q.textContent = intro;
  // Une seule chose à la fois : la réplique de lancement, puis l'annonce du
  // cerveau SEULEMENT quand la première a fini. Avant, les deux partaient à
  // 2,35 s d'écart et se marchaient dessus.
  // le défi ne démarre JAMAIS sur un minuteur : il attend que la voix se taise.
  // (C'était le chevauchement : la question tombait à 5,2 s pile, en plein
  // milieu de la réplique de lancement.)
  let started = false;
  let fallback = null;
  const begin = () => {
    if (started || !S) return;
    started = true;
    if (fallback) { clearTimeout(fallback); fallback = null; }
    // on laisse la voix finir de résonner avant de poser la question
    setTimeout(() => {
      if (!S) return;
      Voice.silence();          // aucune autre voix ne traîne
      showChallenge();
    }, 420);
  };

  setTimeout(() => {
    if (!S) return;
    Voice.say(intro, {
      voice: alarm.voice,
      settings: st.settings,
      duck: false,
      onEnd: () => {
        if (!S) return;
        if (!note) { begin(); return; }
        el.hint.textContent = note;
        Voice.say(note, {
          voice: alarm.voice,
          settings: st.settings,
          duck: false,
          onEnd: begin
        });
        fallback = setTimeout(begin, 9000);
      }
    });
  }, 850);
  // filet de sécurité : si la voix est muette, on ne reste pas bloqué
  // filet de sécurité : seulement si la voix n'a jamais rendu la parole
  fallback = setTimeout(() => { if (!started) begin(); }, note ? 12000 : 8000);

}

function renderProgress() {
  el.progress.innerHTML = S.list.map((_, i) =>
    '<i class="' + (i < S.index ? 'done' : i === S.index ? 'cur' : '') + '"></i>').join('');
  el.status.textContent = 'Défi ' + Math.min(S.index + 1, S.list.length) + ' sur ' + S.list.length +
    (S.snoozes ? ' · reporté ' + S.snoozes + '×' : '') +
    (S.errors ? ' · ' + S.errors + ' erreur' + (S.errors > 1 ? 's' : '') : '');
}

/* ===========================================================
   AFFICHAGE
   =========================================================== */
function showChallenge() {
  if (!S) return;
  const ch = S.list[S.index];
  if (!ch || ch.type !== 'dialog') el.bubble.classList.remove('dialog-mode');
  if (!ch || ch.type !== 'parrot') {
    S.parrotStage = false;
    try { el.ring.classList.remove('parrot-open'); } catch (e) {}
    el.bubble.classList.remove('parrot-mode');
  }
  if (!ch) return finish();
  S.currentStart = Date.now();
  S.locked = false;

  renderProgress();
  setClock(S.alarm.label);
  el.bubble.classList.remove('shake');
  el.hint.textContent = ch.hint || '';
  el.zone.innerHTML = '';
  if (ch.type !== 'parrot') el.q.textContent = ch.type === 'task'
    ? (ch.proof ? 'Photo à l\'appui : montre que c\'est fait.' : 'Coche ce que tu as vraiment fait.')
    : (ch.maskedQ || ch.q);

  startCountdown(ch);
  speakQuestion(ch);
  buildUI(ch);
}

function speakQuestion(ch) {
  const st = Store.get();
  if (S.alarm.voice === 'text') return;
  // l'énoncé a la parole : il coupe ce qui traîne, et le perroquet comme les
  // vannes attendent leur tour
  Voice.silence();
  Voice.hold(6500);

  // calcul mental : les nombres sont dits par la voix enregistrée (chiffre par
  // chiffre), le reste par la synthèse — mais la phrase est prononcée en entier
  if (ch.type === 'math') {
    // Pas de voix du tout sur ce téléphone : on n'affiche pas « ? ? + ? ? ? »
    // dans le vide. On montre le calcul. Un réveil muet et illisible, c'est
    // juste une sonnerie qu'on coupe.
    if (!Voice.canSpeak() && !Voice.clipCount()) {
      try {
        el.q.textContent = ch.q;
        el.hint.textContent = 'Pas de voix sur ce téléphone : le calcul est affiché.';
      } catch (e) {}
      return;
    }
    if (speakMathWithClips(ch, st)) return;
    if (Voice.sayDigits([ch.q], { voice: S.alarm.voice, settings: st.settings, duck: true, fallback: ch.q })) return;
    if (ch.speak && Voice.sayWords(ch.speak(), { duck: true, skipMissing: true, fallback: ch.q })) return;
    // ni clips ni synthèse : on annonce les nombres en bips, chiffre par chiffre
    if (ch.parts) {
      let at = 300;
      ch.parts.forEach(p => { at += beepNumber(p, at) + 200; });
      try { el.hint.textContent = 'Écoute les bips : chaque chiffre est un groupe de bips.'; } catch (e) {}
    }
  }

  // Toujours la phrase complète à la voix : l'écran peut masquer les nombres
  // (maskedQ), la bouche ne masque rien. Une alarme s'écoute.
  let line = ch.q;
  if (ch.type === 'parrot') {
    // il coupe la parole : c'est son rôle
    line = 'Et maintenant, le perroquet. ' + ch.q + '. Dis-le malgré lui.';
  } else if (ch.type === 'task') {
    line = 'Défi suivant. ' + ch.q + '.'
      + (ch.proof ? ' Et je veux une photo. Sors le téléphone et prouve-le.' : ' Fais-le vraiment.');
  }
  if (ch.type === 'stroop') line = 'Attention. Dis-moi la couleur de l\'encre, pas le mot.';
  if (ch.type === 'words') line = ch.q;
  Voice.say(line, { voice: S.alarm.voice, settings: st.settings });
}

/**
 * Énonce un calcul avec les clips enregistrés : « Combien font » + chiffres
 * + opérateur + chiffres. Chaque pièce est dite par la vraie voix de Gawa ;
 * si une pièce manque, on repasse à la synthèse pour cette pièce-là.
 */
function speakMathWithClips(ch, st) {
  if (!ch.parts) return false;
  const op = String(ch.q).match(/[+\u2212\u00d7\u00f7%]/);
  if (!op) return false;
  const idx = Voice.indexOf() || {};
  const chiffres = idx.chiffres || {};
  const loc = id => Voice.clipFor(id);      // la casse et les accents sont gérés

  // une seule chaîne de clips, construite d'avance : pas de relais, pas de
  // chevauchement, pas de risque de doubler une lecture
  const ids = [];
  const pushNum = n => {
    const digits = String(n).split('').map(c => chiffres[c]);
    if (digits.every(Boolean)) ids.push(...digits);
  };
  const word = { '+': 'plus', '\u2212': 'moins', '\u00d7': 'fois', '\u00f7': 'divisé par', '%': 'pour cent' }[op[0]];
  const head = loc('Combien font');
  const mid = loc(word);
  const [a, b] = ch.parts;
  const need = op[0] === '%' ? [b, a] : [a, b];

  if (!head || !mid) return false;
  const numIds = [];
  need.forEach(n => {
    const digits = String(n).split('').map(c => chiffres[c]);
    if (!digits.every(Boolean)) numIds.push(null);
    else numIds.push(...digits);
  });
  if (numIds.some(x => x === null)) return false;   // un chiffre manque : on laissera la synthèse

  ids.push(head, ...numIds.slice(0, String(need[0]).length), mid,
    ...numIds.slice(String(need[0]).length));
  // l'ordre exact : tête, chiffres de a, opérateur, chiffres de b
  const aIds = String(need[0]).split('').map(c => chiffres[c]);
  const bIds = String(need[1]).split('').map(c => chiffres[c]);
  const final = [head, ...aIds, mid, ...bIds];
  if (!final.every(Boolean)) return false;

  Voice.playIds(final, { onEnd: () => Voice.release() });
  return true;
}

/* ---------- chronomètre ---------- */
function startCountdown(ch) {
  stopCountdown();
  const total = ch.time || 0;
  if (!total) { el.timer.classList.add('hidden'); return; }
  el.timer.classList.remove('hidden');
  let left = total * 1000;
  const started = Date.now();
  const step = 100;
  el.timerBar.style.width = '100%';
  el.timer.classList.remove('danger');
  el.timerText.textContent = Math.ceil(left / 1000) + ' s';
  countdownTimer = setInterval(() => {
    if (!S || S.locked) return;
    left = total * 1000 - (Date.now() - started);
    if (left <= 0) {
      stopCountdown();
      onTimeout();
      return;
    }
    el.timerText.textContent = Math.ceil(left / 1000) + ' s';
    el.timerBar.style.width = Math.max(0, (left / (total * 1000)) * 100) + '%';
    el.timer.classList.toggle('danger', left < total * 330);
    if (left < 4000 && Math.abs(left % 1000) < 110) Sound.beep(880, 0.05, 'square', 0.2);
  }, step);
}
function stopCountdown() {
  if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
}

function onTimeout() {
  if (!S || S.locked) return;
  Sound.ui.bad();
  vibrate([120, 80, 120]);
  el.bubble.classList.add('shake');
  setTimeout(() => el.bubble.classList.remove('shake'), 360);
  S.errors++;
  const line = withSass('Trop lent.');
  el.hint.textContent = line;
  Voice.say(line, { voice: S.alarm.voice, settings: Store.get().settings });
  // pénalité : on ajoute des défis et on recommence le chrono
  addPenalty();
  S.currentStart = Date.now();
  startCountdown(S.list[S.index]);
  renderProgress();
}

/* ---------- pénalités ---------- */
function addPenalty() {
  if (!S.penalties) return;
  const D = Ch.DIFFICULTIES[S.diff] || { penalty: 0 };
  const n = D.penalty || 0;
  if (!n) return;
  const st = Store.get();
  for (let i = 0; i < n; i++) {
    const c = Ch.penaltyChallenge(S.alarm, st, S.list[S.index]);
    if (c) {
      c.time = D.timer;
      S.list.splice(Math.min(S.list.length, S.index + 1 + i), 0, c);
    }
  }
  renderProgress();
  Sound.ui.bad();
}

/* ---------- validation ---------- */
function good() {
  if (!S || S.locked) return;
  easeIfNeeded();
  S.locked = true;
  stopCountdown();
  Sound.ui.ok(); vibrate(45);
  const st = Store.get();
  st.stats.totalChallenges++;
  Store.save();
  S.resolved++;
  S.index++;
  setTimeout(() => {
    if (!S) return;
    if (S.index >= S.list.length) finish();
    else showChallenge();
  }, 290);
}

/** le cerveau retire des défis quand le réveil s'éternise */
function easeIfNeeded() {
  if (!S) return;
  const e = Brain.shouldEase(S);
  if (!e.ease) return;
  const drop = Math.min(e.drop, Math.max(0, S.list.length - S.index - 1));
  if (drop > 0) {
    S.list.splice(S.list.length - drop, drop);
    S.eased = e.why;
    try { renderProgress(); } catch (err) {}
    try {
      el.status.textContent = 'Défi ' + Math.min(S.index + 1, S.list.length) +
        ' sur ' + S.list.length + ' — ' + e.why;
    } catch (err) {}
  }
}

function bad(msg, keepAnswer) {
  if (!S) return;
  S.errors++;
  Sound.ui.bad(); vibrate([80, 60, 80]);
  el.bubble.classList.add('shake');
  setTimeout(() => el.bubble.classList.remove('shake'), 360);
  const st = Store.get();
  // on retient la catégorie qui pose problème : c'est la matière du cerveau
  if (S.list[S.index] && S.list[S.index].category) S.missed = S.list[S.index].category;
  // le perroquet garde la mémoire de ses moqueries
  if (S.list[S.index] && S.list[S.index].type === 'parrot') S.parrotFails = (S.parrotFails || 0) + 1;
  const line = withSass(msg || Ch.pick(Store.LINES.wrong));
  el.hint.textContent = line;
  // la vanne ne double jamais la question : elle attend son tour, et elle
  // remplace le perroquet au lieu de s'ajouter à lui
  Voice.whenFree(() => {
    if (!S) return;
    Voice.say(line, { voice: S.alarm.voice, settings: st.settings });
  });
  // le perroquet en rajoute une couche, avec sa voix aiguë
  const ch0 = S.list[S.index];
  if (ch0 && ch0.type === 'parrot' && ch0.parrot) {
    const jab = Bird.comment(false);
    setTimeout(() => {
      if (!S) return;
      Voice.say(jab, {
        voice: 'normal',
        settings: Object.assign({}, st.settings, { voicePitch: 1.5, voiceRate: 1.2 }),
        duck: false
      });
    }, 1400);
  }
  if (!keepAnswer) {
    const inp = el.zone.querySelector('input.answer');
    if (inp) { inp.value = ''; try { inp.focus(); } catch (e) {} }
  }
  addPenalty();
  renderProgress();
  // le chrono repart pour laisser une chance
  if (S.list[S.index] && S.list[S.index].time) {
    S.currentStart = Date.now();
    startCountdown(S.list[S.index]);
  }
}

/* ===========================================================
   INTERFACES
   =========================================================== */
function buildUI(ch) {
  switch (ch.type) {
    case 'math': case 'text': return uiText(ch);
    case 'mc': return uiChoice(ch);
    case 'memory': return uiMemoryCode(ch);
    case 'words': return uiWords(ch);
    case 'cats': return uiCats(ch);
    case 'sequence': return uiSequence(ch);
    case 'clock': return uiClock(ch);
    case 'speak': return uiSpeak(ch);
    case 'serment': return uiSerment(ch);
    case 'parrot': return uiParrot(ch);
    case 'dialog': return uiDialog(ch);
    case 'shake': return uiShake(ch);
    case 'order': return uiOrder(ch);
    case 'task': return uiTask(ch);
    default: return uiText(ch);
  }
}

/* ---------- annonce de l'énoncé d'un calcul quand la voix n'est pas
   disponible (téléphone sans moteur vocal) : on le donne en morse court,
   chiffre par chiffre. Mieux vaut un indice sonore qu'un « ? ? + ? ? ? »
   muet. ---------- */
function beepNumber(n, offsetMs) {
  // un bip bref par chiffre, plus aigu pour les grands chiffres : on peut
  // compter les bips même sans moteur vocal
  const digits = String(n);
  const ctx = Sound.context();
  digits.split('').forEach((c, i) => {
    const d = +c;
    for (let k = 0; k <= d; k++) {
      setTimeout(() => {
        if (!S) return;
        Sound.beep(560 + d * 45, 0.055, 'square', 0.2);
      }, offsetMs + i * 420 + k * 105);
    }
  });
  void ctx;
  return digits.length * 420 + 700;
}

/* ---------- la dictée vocale, réutilisable ----------
   Une seule mécanique pour tous les défis à réponse libre : on appuie sur
   le micro, on parle, la réponse est remplie (et validée si elle tombe
   juste). Si l'appareil n'a pas de reconnaissance vocale, le micro
   disparaît et il reste le clavier — jamais de blocage.
   ------------------------------------------------------------------ */
function dictate(opts) {
  const o = opts || {};
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const btn = o.btn;
  if (!SR) { if (btn) btn.style.display = 'none'; return null; }
  let rec = null, listening = false;

  const stop = () => {
    listening = false;
    if (btn) { btn.classList.remove('listening'); btn.textContent = o.label || '🎙 RÉPONDS'; }
  };

  const start = () => {
    if (listening) { try { rec.abort(); } catch (e) {} return; }
    try { rec = new SR(); } catch (e) { if (o.onFail) o.onFail('Micro indisponible.'); return; }
    rec.lang = 'fr-FR';
    rec.interimResults = false;
    rec.maxAlternatives = 4;
    listening = true;
    if (btn) { btn.classList.add('listening'); btn.textContent = '● J\'ÉCOUTE…'; }
    try { Sound.duck(6000); } catch (e) {}

    let done = false;
    const guard = setTimeout(() => {
      if (done) return; done = true; stop();
      if (o.onFail) o.onFail('Je n\'ai rien entendu.');
    }, o.timeout || 7000);

    rec.onresult = e => {
      done = true; clearTimeout(guard); stop();
      const alts = [...e.results[0]].map(x => x.transcript);
      if (o.onResult) o.onResult(alts);
    };
    rec.onerror = () => {
      done = true; clearTimeout(guard); stop();
      if (o.onFail) o.onFail('Micro refusé : tape la réponse.');
    };
    try { rec.start(); } catch (e) { stop(); if (o.onFail) o.onFail('Micro indisponible : tape la réponse.'); }
  };

  if (btn) btn.onclick = start;
  return { start, stop, available: true };
}

/** le meilleur candidat parmi les transcriptions, selon une fonction de score */
function bestOf(alts, scoreFn) {
  return alts
    .map(a => ({ a, s: scoreFn(a) }))
    .sort((x, y) => y.s - x.s)[0].a;
}

function uiText(ch) {
  const big = ch.category === 'spelling' ? ch.big : null;
  const numeric = ch.type === 'math' || ch.category === 'count' || ch.category === 'logic';
  el.zone.innerHTML =
    (big ? '<p class="small muted center" style="margin-bottom:10px">' + escapeHtml(big) + '</p>' : '') +
    '<input class="answer" id="ring-answer" ' +
    (numeric ? 'inputmode="decimal"' : 'inputmode="text"') +
    ' autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" ' +
    'placeholder="' + (numeric ? 'Ta réponse' : 'Écris ta réponse') + '">' +
    '<button class="talkbtn" id="ring-mic">🎙 RÉPONDS À VOIX HAUTE</button>' +
    '<button class="linkbtn" id="ring-ok">Valider au clavier</button>';
  const inp = $('#ring-answer');
  const mic = $('#ring-mic');
  const ok = $('#ring-ok');

  const check = () => {
    if (!inp.value.trim()) return;
    if (verify(ch, inp.value)) good(); else bad(null);
  };

  // --- reconnaissance vocale ---
  const listen = dictate({
    btn: mic,
    label: '🎙 RÉPONDS À VOIX HAUTE',
    onResult: alts => {
      const said = bestOf(alts, a => verify(ch, a) ? 1 : scoreAnswer(ch, a));
      inp.value = said;
      if (verify(ch, said)) { Sound.ui.ok(); setTimeout(good, 220); }
      else { bad('J\'ai entendu « ' + said + ' ».'); }
    },
    onFail: why => { try { el.hint.textContent = why; } catch (e) {} }
  });
  if (!listen) mic.style.display = 'none';
  else setTimeout(() => { try { listen.start(); } catch (e) {} }, 700);   // il écoute déjà

  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
  ok.onclick = check;
}

/**
 * Score d'une réponse parlée : on accepte les nombres dits en mots, et la
 * tolérance sur les fautes de la reconnaissance vocale.
 */
function scoreAnswer(ch, said) {
  const raw = String(said || '').trim();
  if (!raw) return 0;
  const num = Ch.wordsToNumber(raw);
  const target = parseFloat(String(ch.answer).replace(',', '.'));
  if (num != null && !isNaN(target) && num === target) return 1;
  const n = Ch.normalize(raw).replace(/[^\wàâäéèêëîïôöùûüç\s'-]/g, '').trim();
  if (!n) return 0;
  const answers = Array.isArray(ch.answer) ? ch.answer : [ch.answer];
  let best = 0;
  answers.forEach(a => {
    const t = Ch.normalize(String(a));
    if (!t) return;
    if (Ch.looseEqual(t, n)) best = Math.max(best, 1);
    else if (n.includes(t) || t.includes(n)) best = Math.max(best, 0.8);
    else {
      // proportion de lettres communes avec les mots de la réponse
      const tw = t.split(' ').filter(Boolean);
      const nw = n.split(' ').filter(Boolean);
      const hits = tw.filter(w => nw.some(x => x === w || x.includes(w) || w.includes(x))).length;
      best = Math.max(best, tw.length ? hits / tw.length : 0);
    }
  });
  return best;
}

function verify(ch, raw) {
  const val = Ch.normalize(raw);
  const target = Ch.normalize(ch.answer);
  if (!val) return false;
  if (ch.type === 'math' || ch.category === 'math' || ch.category === 'logic' || ch.category === 'count') {
    const nv = parseFloat(String(raw).replace(',', '.').replace(/[^\d.\-]/g, ''));
    const nt = parseFloat(String(ch.answer).replace(',', '.').replace(/[^\d.\-]/g, ''));
    return (!isNaN(nv) && !isNaN(nt) && nv === nt) || val === target;
  }
  if (val === target) return true;
  const strip = v => v.replace(/^(le |la |les |l |un |une |des |the |to )/, '');
  if (strip(val) === strip(target)) return true;
  return target.length > 4 && val.includes(target);
}

function uiChoice(ch) {
  if (ch.type === 'mc' && ch.word) {
    el.q.innerHTML = '<span style="color:' + ch.ink + ';font-size:34px;font-weight:900;letter-spacing:.02em">' +
      escapeHtml(ch.word) + '</span>';
  }
  ch.options.forEach(o => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.textContent = o;
    b.onclick = () => {
      if (Ch.normalize(o) === Ch.normalize(ch.answer)) { b.classList.add('good'); setTimeout(good, 220); }
      else { b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 700); bad(null); }
    };
    el.zone.appendChild(b);
  });

  // on peut aussi RÉPONDRE À LA VOIX : une des options est reconnue
  const mic = document.createElement('button');
  mic.className = 'linkbtn';
  mic.id = 'ring-mic';
  mic.textContent = '🎙 Répondre à voix haute';
  el.zone.appendChild(mic);
  const d = dictate({
    btn: mic,
    label: '🎙 Répondre à voix haute',
    onResult: alts => {
      const best = bestOf(alts, a => Math.max(...ch.options.map(o => scoreAnswer({ answer: o }, a))));
      const hit = ch.options.find(o => scoreAnswer({ answer: o }, best) >= 0.75);
      if (hit && Ch.normalize(hit) === Ch.normalize(ch.answer)) good();
      else if (hit) bad('J\'ai entendu « ' + best + ' ».');
      else bad('J\'ai entendu « ' + best + ' ».');
    },
    onFail: why => { try { el.hint.textContent = why; } catch (e) {} }
  });
  if (!d) mic.style.display = 'none';
}

function uiMemoryCode(ch) {
  el.zone.innerHTML =
    '<p class="small muted center" style="margin-bottom:6px">Retiens ce code…</p>' +
    '<div class="big mono" id="ring-code" style="font-size:' + (ch.answer.length > 6 ? '40px' : '52px') + '">' + ch.answer + '</div>' +
    '<input class="answer" id="ring-answer" inputmode="numeric" placeholder="Recopie le code" readonly style="margin-top:14px;opacity:.4">' +
    '<button class="btn primary" id="ring-ok" style="margin-top:10px" disabled>Valider</button>';
  const inp = $('#ring-answer'), ok = $('#ring-ok');
  setTimeout(() => {
    if (!S) return;
    const c = $('#ring-code');
    if (c) c.textContent = '•'.repeat(ch.answer.length);
    inp.readOnly = false; inp.style.opacity = '1'; ok.disabled = false;
    try { inp.focus(); } catch (e) {}
  }, ch.showMs || 1800);
  const check = () => {
    if (inp.value.replace(/\s/g, '') === ch.answer) good();
    else bad('Ce n\'était pas ça.');
  };
  ok.onclick = check;
  // on peut aussi le dire : les chiffres sont reconnus à la voix
  const mic = document.createElement('button');
  mic.className = 'linkbtn';
  mic.textContent = '🎙 Le dire à voix haute';
  el.zone.appendChild(mic);
  const dd = dictate({
    btn: mic, label: '🎙 Le dire à voix haute',
    onResult: alts => {
      const digits = alts.map(a => String(a).replace(/\D/g, ''));
      const words = alts.map(a => Ch.normalize(a).split(' ').map(w => {
        const n = Ch.wordsToNumber(w); return n == null ? '' : String(n);
      }).join(''));
      const best = digits.concat(words).sort((x, y) => y.length - x.length)[0] || '';
      if (best === ch.answer) good(); else bad('J\'ai entendu « ' + best + ' ».');
    }
  });
  if (!dd) mic.style.display = 'none';
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
}

function uiWords(ch) {
  el.zone.innerHTML =
    '<p class="small muted center" style="margin-bottom:8px">Retiens ces mots…</p>' +
    '<div id="ring-words" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">' +
    ch.answer.map(w => '<span class="tag" style="font-size:15px;padding:8px 13px">' + escapeHtml(w) + '</span>').join('') +
    '</div>' +
    '<input class="answer" id="ring-answer" placeholder="Les mots, séparés par un espace" readonly style="margin-top:14px;opacity:.4">' +
    '<button class="btn primary" id="ring-ok" style="margin-top:10px" disabled>Valider</button>';
  const inp = $('#ring-answer'), ok = $('#ring-ok');
  setTimeout(() => {
    if (!S) return;
    const w = $('#ring-words');
    if (w) w.innerHTML = '<span class="small muted">…</span>';
    inp.readOnly = false; inp.style.opacity = '1'; ok.disabled = false;
    try { inp.focus(); } catch (e) {}
  }, ch.showMs || 2200);
  const checkWords = raw => {
    const got = Ch.normalize(raw).split(' ').filter(Boolean);
    const want = ch.answer.map(w => Ch.normalize(w));
    return want.every(w => got.some(g => g === w || g.includes(w) || w.includes(g)));
  };
  const check = () => {
    if (checkWords(inp.value)) good(); else bad('Il manque des mots.');
  };
  ok.onclick = check;
  const mic = document.createElement('button');
  mic.className = 'linkbtn';
  mic.textContent = '🎙 Les redire à voix haute';
  el.zone.appendChild(mic);
  const dw = dictate({
    btn: mic, label: '🎙 Les redire à voix haute',
    onResult: alts => {
      const best = alts.find(a => checkWords(a)) || alts[0] || '';
      if (checkWords(best)) good(); else bad('J\'ai entendu « ' + best + ' ».');
    }
  });
  if (!dw) mic.style.display = 'none';
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
}

function uiCats(ch) {
  el.zone.innerHTML = '<p class="small muted center" style="margin-bottom:8px">Repère où sont les chats.</p>' +
    '<div class="memgrid" id="ring-grid">' +
    ch.answer.map((_, i) => '<button data-i="' + i + '"></button>').join('') + '</div>';
  const btns = [...el.zone.querySelectorAll('#ring-grid button')];
  btns.forEach((b, i) => { if (ch.answer[i]) b.textContent = '🐱'; });
  setTimeout(() => { if (S) btns.forEach(b => { if (!b.dataset.open) b.textContent = ''; }); }, ch.showMs || 1600);

  let found = 0, errors = 0;
  const total = ch.answer.filter(Boolean).length;
  btns.forEach((b, i) => {
    b.onclick = () => {
      if (b.dataset.open) return;
      b.dataset.open = '1';
      if (ch.answer[i]) {
        b.textContent = '🐱'; b.classList.add('hit'); Sound.ui.step(); found++;
        if (found === total) setTimeout(good, 200);
      } else {
        b.textContent = '💤'; b.classList.add('miss'); Sound.ui.bad(); errors++;
        setTimeout(() => { b.textContent = ''; b.classList.remove('miss'); delete b.dataset.open; }, 620);
        if (errors === 2) bad('Tu t\'es perdu.');
      }
    };
  });
}

function uiSequence(ch) {
  const seq = ch.answer;
  el.zone.innerHTML =
    '<div class="stage"><div class="big mono" id="ring-seq" style="font-size:44px;letter-spacing:.12em">—</div>' +
    '<p class="small muted" style="margin:0">Dis les chiffres dans le même ordre.</p>' +
    '<button class="talkbtn" id="ring-mic">🎙 JE LE DIS</button>' +
    '<button class="linkbtn" id="ring-key">Je préfère taper</button></div>';
  const out = $('#ring-seq');
  let i = 0, shown = false;

  const draw = () => { out.textContent = seq.map((d, k) => k < i ? d : '·').join(' '); };
  draw();
  const tick = setInterval(() => {
    if (!S) { clearInterval(tick); return; }
    draw();
    if (i < seq.length) Sound.ui.step();
    i++;
    if (i > seq.length) {
      clearInterval(tick);
      shown = true;
      out.textContent = '? ? ?';
      startListen();
    }
  }, ch.speed || 380);

  const check = saidList => {
    const got = String(saidList).replace(/[^0-9]/g, '').split('');
    return got.length >= seq.length && seq.every((d, k) => got[k] === String(d));
  };

  const startListen = () => {
    const mic = $('#ring-mic');
    if (!mic) return;
    const d = dictate({
      btn: mic,
      label: '🎙 JE LE DIS',
      onResult: alts => {
        // la reconnaissance vocale écrit les chiffres ou les mots : on récupère
        const asDigits = alts.map(a => String(a).replace(/\D/g, ''));
        const asWords = alts.map(a => Ch.normalize(a).split(' ')
          .map(w => { const n = Ch.wordsToNumber(w); return n == null ? '' : String(n); }).join(''));
        const best = asDigits.concat(asWords).sort((x, y) => y.length - x.length)[0] || '';
        if (check(best)) good(); else bad('J\'ai entendu « ' + best + ' ».' );
      },
      onFail: why => { try { el.hint.textContent = why; } catch (e) {} }
    });
    if (!d) { mic.style.display = 'none'; $('#ring-key').style.display = 'block'; return; }
    $('#ring-key').style.display = 'none';
    setTimeout(() => { try { d.start(); } catch (e) {} }, 400);
  };

  $('#ring-key').onclick = () => {
    clearInterval(tick);
    el.zone.innerHTML = '<input class="answer" id="ring-answer" inputmode="numeric" placeholder="Les chiffres, collés">' +
      '<button class="btn primary" id="ring-ok" style="margin-top:10px">Valider</button>';
    const inp = $('#ring-answer');
    const go = () => {
      const got = inp.value.replace(/\D/g, '');
      if (got === seq.join('')) good(); else bad(null);
    };
    $('#ring-ok').onclick = go;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    try { inp.focus(); } catch (e) {}
  };
  void shown;
}

/** lit une heure dite à voix haute : « cinq heures trente », « 5:30 », « 17 h 45 » */
function clockScore(ch, said) {
  const raw = String(said || '').toLowerCase().replace(/[^0-9a-zàâäéèêëîïôöùûüç\s:-]/g, ' ');
  // forme « 5:30 » / « 5 30 »
  const nums = raw.match(/\d+/g);
  if (nums && nums.length >= 2) {
    const h = +nums[0], m = +nums[1];
    if (h === ch.h && m === ch.m) return 1;
    if (h === ch.h) return 0.6;
  }
  if (nums && nums.length === 1 && +nums[0] === ch.h) return 0.5;
  // forme en mots : on traduit chaque mot en nombre, puis on prend h et m
  const words = raw.split(/[\s-]+/).filter(Boolean);
  const vals = words.map(w => Ch.wordsToNumber(w)).filter(v => v != null);
  if (vals.length >= 2) {
    const h = vals[0], m = vals[vals.length - 1];
    if (h === ch.h && m === ch.m) return 1;
    if (h === ch.h) return 0.6;
  }
  return 0;
}

function uiClock(ch) {
  // un vrai cadran : aiguilles dessinées, aucun chiffre affiché
  const H = ((ch.h % 12) * 30) + (ch.m / 60) * 30;
  const M = ch.m * 6;
  el.zone.innerHTML =
    '<div class="stage">' +
      '<div class="clockface"><svg viewBox="0 0 100 100" aria-hidden="true">' +
        '<circle cx="50" cy="50" r="46" fill="#101420" stroke="rgba(255,255,255,.2)" stroke-width="2"/>' +
        Array.from({ length: 12 }, (_, i) => {
          const a = (i * 30) * Math.PI / 180;
          const x1 = 50 + Math.sin(a) * 39, y1 = 50 - Math.cos(a) * 39;
          const x2 = 50 + Math.sin(a) * 44, y2 = 50 - Math.cos(a) * 44;
          return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) +
            '" y2="' + y2.toFixed(1) + '" stroke="rgba(255,255,255,.5)" stroke-width="' + (i % 3 === 0 ? 3 : 1.6) + '"/>';
        }).join('') +
        '<line x1="50" y1="50" x2="' + (50 + Math.sin(H * Math.PI / 180) * 22).toFixed(1) + '" y2="' +
          (50 - Math.cos(H * Math.PI / 180) * 22).toFixed(1) + '" stroke="#ffd166" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="50" y1="50" x2="' + (50 + Math.sin(M * Math.PI / 180) * 34).toFixed(1) + '" y2="' +
          (50 - Math.cos(M * Math.PI / 180) * 34).toFixed(1) + '" stroke="#ff2e54" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="50" cy="50" r="3" fill="#fff"/>' +
      '</svg></div>' +
      '<button class="talkbtn" id="ring-mic">🎙 JE LIS L\'HEURE</button>' +
      '<button class="linkbtn" id="ring-key">Je préfère taper</button>' +
    '</div>';

  const d = dictate({
    btn: $('#ring-mic'),
    label: '🎙 JE LIS L\'HEURE',
    onResult: alts => {
      const best = bestOf(alts, a => clockScore(ch, a));
      if (clockScore(ch, best) >= 0.9) good();
      else bad('J\'ai entendu « ' + best + ' ». Il est ' + ch.h + ' heures ' + ch.m + '.');
    },
    onFail: why => { try { el.hint.textContent = why; } catch (e) {} }
  });
  if (!d) { $('#ring-mic').style.display = 'none'; $('#ring-key').style.display = 'block'; }
  else setTimeout(() => { try { d.start(); } catch (e) {} }, 600);

  $('#ring-key').onclick = () => {
    el.zone.innerHTML = '<input class="answer" id="ring-answer" placeholder="Ex. 5:30">' +
      '<button class="btn primary" id="ring-ok" style="margin-top:10px">Valider</button>';
    const inp = $('#ring-answer');
    const go = () => {
      const m = String(inp.value).match(/(\d{1,2})\D+(\d{1,2})/) || [];
      if (+m[1] === ch.h && +m[2] === ch.m) good(); else bad(null);
    };
    $('#ring-ok').onclick = go;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    try { inp.focus(); } catch (e) {}
  };
}

function uiSpeak(ch) {
  el.zone.innerHTML =
    '<button class="talkbtn" id="ring-mic">🎙 DIS-LE</button>' +
    '<p class="small muted center" id="ring-mic-info" style="margin:10px 0 0">Dis la phrase à voix haute.</p>' +
    '<button class="linkbtn" id="ring-say-ok">Je l\'ai dit — valider</button>';
  const info = $('#ring-mic-info');
  $('#ring-say-ok').onclick = () => good();

  const d = dictate({
    btn: $('#ring-mic'),
    label: '🎙 DIS-LE',
    onResult: alts => {
      const best = bestOf(alts, a => Ch.looseEqual(ch.answer, a) ? 1 : scoreAnswer(ch, a));
      info.textContent = '« ' + best + ' »';
      if (scoreAnswer(ch, best) >= 0.75 || Ch.looseEqual(ch.answer, best)) good();
      else {
        try { el.hint.textContent = 'Ce n\'est pas la phrase.'; } catch (e) {}
        bad('J\'ai entendu « ' + best + ' ».', true);
      }
    },
    onFail: why => { info.textContent = why; }
  });
  if (!d) {
    info.textContent = 'Reconnaissance vocale indisponible ici : dis-le fort et valide.';
    $('#ring-mic').onclick = () => { info.textContent = 'Bien. Valide en dessous.'; };
  } else {
    setTimeout(() => { try { d.start(); } catch (e) {} }, 600);
  }
}

/* ===========================================================
   LE SERMENT — la phrase qu'on a écrite, à dire pour être libre
   -----------------------------------------------------------
   Les mots s'allument un par un. La barre avance. On ne peut pas
   valider à la main : il faut que les mots soient dits — sauf au
   clavier, qui est le plan B assumé (et plus lent).
   =========================================================== */
function uiSerment(ch) {
  const phrase = ch.phrase || ch.answer || '';
  const target = Serment.words(phrase).filter(w => !['le','la','les','un','une','des','de','du','et'].includes(w));
  const rest = phrase.split(/\s+/);

  // chaque mot devient un <b>, les petits mots restent en gris clair
  const html = rest.map((w, i) => {
    const clean = Serment.words(w)[0] || '';
    const heavy = clean && target.includes(clean);
    return '<b data-i="' + i + '"' + (heavy ? '' : ' class="soft"') + '>' + escapeHtml(w) + '</b>';
  }).join(' ');

  el.zone.innerHTML =
    '<div class="serment" id="srm">' +
      '<div class="lg">Ton serment</div>' +
      '<div class="phrase" id="srm-phrase">' + html + '</div>' +
      '<div class="serment-bar"><i id="srm-bar"></i></div>' +
      '<div class="serment-count" id="srm-count">Dire la phrase pour couper l\'alarme</div>' +
    '</div>' +
    '<button class="talkbtn" id="srm-mic">🎙 JE LE DIS</button>' +
    '<p class="small muted center" id="srm-heard" style="min-height:18px;margin:8px 0 0">Tu appuies quand tu es prêt. Rien n\'écoute en attendant.</p>' +
    '<button class="linkbtn" id="srm-kb">Je ne peux pas parler — écrire la phrase</button>';

  const box = $('#srm'), phraseEl = $('#srm-phrase'), bar = $('#srm-bar'),
    count = $('#srm-count'), heard = $('#srm-heard'), mic = $('#srm-mic');

  let dead = false;
  let rec = null;
  let timer = null;
  let relances = 0;
  let heardSomething = false;
  let best = { hits: [], ratio: 0, said: 0, need: 1, done: false };

  const paint = pr => {
    // les <b> sont construits sur les mots affichés ; `hits` porte sur les mots
    // normalisés → on aligne les deux listes par position
    const bs = phraseEl.querySelectorAll('b');
    const shown = Array.prototype.map.call(bs, b => Serment.words(b.textContent)[0] || '');
    const full = Serment.words(phrase);
    bs.forEach((b, i) => {
      let k = -1;
      for (let j = 0; j < full.length; j++) {
        if (full[j] === shown[i]) { k = j; break; }
      }
      b.classList.toggle('said', !!(pr && pr.hits && k >= 0 && pr.hits[k]));
      b.classList.remove('here');
    });
    const pct = Math.min(100, Math.round((pr ? pr.ratio : 0) * 100));
    if (bar) bar.style.width = pct + '%';
    if (count) {
      count.textContent = pr && pr.done
        ? 'Serment tenu.'
        : (pr ? pr.said + ' / ' + pr.need + ' mots essentiels' : 'Dire la phrase pour couper l\'alarme');
    }
  };
  paint(null);

  const win = () => {
    if (dead) return;
    dead = true;
    if (timer) clearTimeout(timer);
    try { if (rec) rec.abort(); } catch (e) {}
    box.classList.add('done');
    count.textContent = 'Serment tenu.';
    bar.style.width = '100%';
    try { Serment.rememberSerment(phrase); } catch (e) {}
    Sound.ui.ok(); vibrate(40);
    Voice.say('Bien. Tu as dit ta phrase. Je te libère.', { settings: Store.get().settings, duck: true });
    setTimeout(() => { if (S && S.list[S.index] === ch) good(); }, 1200);
  };

  const judge = said => {
    if (dead) return;
    const pr = Serment.progress(phrase, said);
    if (pr.ratio > (best.ratio || 0)) best = pr;
    paint(pr);
    if (said) heard.textContent = '« ' + said.slice(-70) + ' »';
    if (pr.done) { win(); return; }
    // il manque des mots : on relance l'écoute, on ne punit pas
    const missing = Serment.words(phrase).filter((w, i) => !pr.hits[i] && !['le','la','les','un','une','des','de','du','et'].includes(w));
    if (missing.length) {
      heard.textContent = 'Il manque : « ' + missing.slice(0, 3).join(' ') + ' »';
      let relance = false;
      try { if (rec) { rec.start(); relance = true; } } catch (e) { relance = false; }
      if (!relance) {
        Voice.say('Il manque : ' + missing.slice(0, 3).join(', ') + '.', {
          settings: Store.get().settings, duck: true
        });
      }
    }
  };

  const startMic = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { heard.textContent = 'Micro indisponible ici : utilise le clavier en dessous.'; return; }
    try { rec = new SR(); } catch (e) { return; }
    rec.lang = 'fr-FR';
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 3;
    mic.classList.add('listening');
    mic.textContent = "● J'ÉCOUTE…";
    let last = '';
    rec.onresult = e => {
      let txt = '';
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript + ' ';
      last = txt.trim();
      if (last) heardSomething = true;
      judge(last);
    };
    rec.onerror = () => { mic.classList.remove('listening'); mic.textContent = '🎙 JE LE DIS'; };
    rec.onend = () => {
      mic.classList.remove('listening');
      mic.textContent = '🎙 JE LE DIS';
      // on relance UNE seule fois, et seulement si tu avais ouvert le micro
      // ET si tu as dit quelque chose. Un silence ne justifie pas de rouvrir
      // le micro : c'est comme ça qu'il finissait par tourner tout seul.
      if (!dead && mic.dataset.armed === '1' && heardSomething && ++relances < 2) {
        timer = setTimeout(() => { try { rec.start(); } catch (e) {} }, 500);
      } else if (!dead) {
        mic.dataset.armed = '0';
        if (heard) heard.textContent = 'Le micro est fermé. Appuie à nouveau pour reparler.';
      }
    };
    mic.dataset.armed = '1';
    relances = 0;
    heardSomething = false;
    try { rec.start(); timer = 0; } catch (e) { timer = null; }
  };

  mic.onclick = () => { if (!dead) startMic(); };
  // plus de micro qui se réveille seul : on annonce, et c'est toi qui ouvres
  setTimeout(() => {
    if (dead) return;
    Voice.say('Dis ta phrase, ou appuie sur le micro.', { settings: Store.get().settings, duck: true });
  }, 500);

  // plan B assumé : recopier la phrase, sans les petits mots — plus lent que parler
  $('#srm-kb').onclick = () => {
    if (dead) return;
    const attendu = Serment.keyboardLine(phrase);
    el.zone.innerHTML =
      '<div class="serment"><div class="lg">Au clavier</div>' +
      '<div class="phrase" style="color:#ffd166;font-size:20px">' + escapeHtml(attendu) + '</div></div>' +
      '<input class="answer" id="srm-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Recopie la phrase">' +
      '<button class="talkbtn" id="srm-ok" style="margin-top:10px">VALIDER</button>';
    const input = $('#srm-input');
    input.focus();
    $('#srm-ok').onclick = () => {
      const pr = Serment.progress(phrase, input.value);
      if (pr.done) win();
      else {
        input.style.borderColor = 'var(--red)';
        try { el.hint.textContent = 'Il manque des mots.'; } catch (e) {}
        Sound.ui.bad();
      }
    };
  };
}

/* ===========================================================
   LE PERROQUET — l'affiche, et rien d'autre
   -----------------------------------------------------------
   Le modèle : un oiseau cadré serré, une phrase en gros, un cri,
   un bouton. Pas de menu, pas de réglage : on répète, ou il se
   moque. Il n'y a donc plus les boutons caresser / nourrir /
   asticoter — il réagit tout seul, avec son humeur.
   =========================================================== */
function uiParrot(ch) {
  const target = ch.need || 1;
  const D = (S && S.plan && S.plan.level) || (S && S.alarm && S.alarm.difficulty) || 2;
  let ok = 0;
  let yelling = null;
  let calmUntil = 0;

  const p0 = Bird.state();
  const mood0 = Bird.moodOf(p0);

  S.parrotStage = true;
  el.ring.classList.add('parrot-open');
  el.bubble.classList.add('parrot-mode');
  el.q.innerHTML = '« ' + escapeHtml(ch.phrase) + ' »';
  el.hint.textContent = target > 1
    ? 'Dis-le ' + target + ' fois, à voix haute, malgré lui.'
    : 'Dis-le à voix haute. Malgré lui.';

  el.zone.innerHTML =
    '<div class="parrotstage" id="parrot-stage">' +
      '<div class="stagebird" id="parrot-bird">' + Bird.svgParrotFront(mood0) + '</div>' +
      '<div class="stagecry" id="parrot-cry">…</div>' +
      '<div class="moodtag" id="parrot-mood">' + Bird.face(mood0) + ' ' + Bird.MOODS[mood0].label + '</div>' +
    '</div>' +
    '<div class="parrotcount" id="parrot-count"></div>' +
    '<button class="talkbtn" id="parrot-mic">🎙 ' + (target > 1 ? 'RÉPÈTE (' + target + ' fois)' : 'RÉPÈTE') + '</button>' +
    '<button class="linkbtn" id="parrot-manual">Je l\'ai dit — valider</button>';

  const cry = $('#parrot-cry');
  const birdEl = $('#parrot-bird');
  const moodEl = $('#parrot-mood');
  const countEl = $('#parrot-count');
  const mic = $('#parrot-mic');
  const manual = $('#parrot-manual');

  const drawCount = () => {
    countEl.innerHTML = Array.from({ length: target }, (_, i) =>
      '<i class="' + (i < ok ? 'on' : '') + '"></i>').join('');
  };
  drawCount();

  const setMood = (m) => {
    birdEl.innerHTML = Bird.svgParrotFront(m);
    moodEl.textContent = Bird.face(m) + ' ' + Bird.MOODS[m].label;
    moodEl.classList.remove('bump');
    void moodEl.offsetWidth;
    moodEl.classList.add('bump');
  };

  const flap = () => {
    birdEl.classList.remove('flap');
    void birdEl.offsetWidth;
    birdEl.classList.add('flap');
  };

  const pop = (line, pitch) => {
    cry.textContent = line;
    cry.classList.remove('pop');
    void cry.offsetWidth;
    cry.classList.add('pop');
    try {
      const sv = birdEl.querySelector('svg');
      if (sv) { sv.classList.remove('talk'); void sv.getBoundingClientRect(); sv.classList.add('talk'); }
    } catch (e) {}
    // Il crie PENDANT le défi. Deux règles :
    //   - jamais deux voix en même temps : si la voix de Gawa parle, il se
    //     contente de crier à l'écran ;
    //   - jamais avec la voix de Gawa : il a la sienne (les clips du
    //     perroquet s'il existe, sinon la synthèse, plus basse et plus petite).
    try {
      if (!Voice.busy() && ch.parrot) {
        const clip = Voice.clipFor(line);
        if (clip) {
          // sa vraie voix : un clip enregistré, plus bas que Gawa, et il
          // baisse la sonnerie le temps de son cri
          try { Sound.duck(900); } catch (e) {}
          Voice.playIds([clip], { volume: 0.5 });
        } else if (Voice.canSpeak()) {
          Voice.say(line, {
            voice: 'normal',
            volume: 0.4,
            settings: Object.assign({}, Store.get().settings, { voicePitch: pitch || 1.35, voiceRate: 1.05 }),
            duck: false
          });
        }
        // sinon : il crie à l'écran, sans voix. Mieux vaut son cri écrit
        // qu'une deuxième voix robotique par-dessus celle de Gawa.
      }
    } catch (e) {}
  };

  // ses cris : c'est le bruit qui empêche de se rendormir
  const shout = () => {
    if (!S) return;
    flap();
    if (Date.now() < calmUntil) return;
    pop(Bird.noise());
  };
  const restartYelling = (gap) => {
    if (yelling) clearInterval(yelling);
    yelling = null;
    if (!ch.parrot) return;
    yelling = setInterval(shout, gap || ch.gap);
  };
  if (ch.parrot) {
    setTimeout(shout, 600);
    restartYelling(ch.gap);
    if (ch.mood && Bird.MOODS[ch.mood]) setMood(ch.mood);
  } else {
    cry.textContent = '(le perroquet est parti)';
  }
  const stopYelling = () => { if (yelling) { clearInterval(yelling); yelling = null; } };

  const success = () => {
    if (!S) return;
    ok++;
    drawCount();
    Sound.ui.ok(); vibrate(35);
    if (ok >= target) {
      stopYelling();
      mic.disabled = true; mic.style.opacity = '.5';
      manual.disabled = true; manual.style.opacity = '.5';
      setMood('vaniteux');
      pop(Bird.comment(true), 1.4);
      Bird.remember(true);
      setTimeout(() => { if (S && S.list[S.index] === ch) good(); }, 900);
    } else {
      cry.textContent = 'Encore. ' + (target - ok) + ' fois.';
    }
  };

  const fail = (why) => {
    if (!S) return;
    stopYelling();
    const sass = Bird.comment(false);
    setMood('fache');
    cry.textContent = sass;
    Bird.remember(false);
    try { el.hint.textContent = sass; } catch (e) {}
    bad(why || 'Le perroquet n\'a rien entendu de correct.', true);
    if (ch.parrot) setTimeout(() => { if (S && yelling === null && S.list[S.index] === ch) restartYelling(); }, 1200);
  };

  // le toucher reste : taper sur l'oiseau le calme deux secondes, sans menu
  birdEl.onclick = () => {
    const r = Bird.touch('pet');
    setMood(r.mood);
    flap();
    pop(r.phrase, 1.5);
    vibrate(20);
    calmUntil = Date.now() + 2600;
  };

  // --- la reconnaissance vocale ---
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    mic.onclick = () => { cry.textContent = 'Pas de micro ici : valide en dessous.'; };
    manual.onclick = () => success();
    return;
  }

  let rec = null, listening = false;
  mic.onclick = () => {
    if (!S) return;
    if (listening) { try { rec.abort(); } catch (e) {} }
    try { rec = new SR(); } catch (e) { cry.textContent = 'Micro indisponible.'; return; }
    rec.lang = 'fr-FR';
    rec.interimResults = false;
    rec.maxAlternatives = 4;
    listening = true;
    mic.classList.add('listening');
    mic.textContent = '● J\'ÉCOUTE…';
    Sound.duck(6000);
    calmUntil = Date.now() + 5000;

    let done = false;
    const guard = setTimeout(() => {
      if (done) return;
      done = true; listening = false;
      mic.classList.remove('listening'); mic.textContent = '🎙 RÉPÈTE';
      fail('Je n\'ai rien entendu.');
    }, 7000);

    rec.onresult = e => {
      done = true; clearTimeout(guard);
      listening = false; mic.classList.remove('listening');
      mic.textContent = '🎙 RÉPÈTE';
      const alts = [...e.results[0]].map(x => x.transcript);
      const best = alts.map(a => ({ a, s: Bird.scores(ch.phrase, a) })).sort((x, y) => y.s - x.s)[0];
      cry.textContent = '« ' + (best.a || '…') + ' »';
      if (Bird.judge(ch.phrase, best.a, D)) success();
      else fail('Ce n\'est pas la phrase.');
    };
    rec.onerror = () => {
      done = true; clearTimeout(guard);
      listening = false; mic.classList.remove('listening');
      mic.textContent = '🎙 RÉPÈTE';
      cry.textContent = 'Micro refusé : valide en dessous.';
    };
    try { rec.start(); } catch (e) { cry.textContent = 'Micro indisponible : valide en dessous.'; }
  };

  manual.onclick = () => success();
}

/* ===========================================================
   LA CONVERSATION
   -----------------------------------------------------------
   La voix parle, on répond, elle enchaîne — sans bouton à presser.
   Le micro s'arme tout seul à la fin de chaque réplique, avec une
   fenêtre courte : c'est ce qui crée la pression de la vidéo.
   =========================================================== */
function uiDialog(ch) {
  let flow = Dialog.startFlow(ch);
  let rec = null;
  let armed = null;
  let autoMic = false;
  try { autoMic = Store.get().settings.listenMic === true; } catch (e) {}
  let dead = false;

  el.bubble.classList.add('dialog-mode');
  el.q.textContent = ch.q;

  el.zone.innerHTML =
    '<div class="dialogbox" id="dlg-box">' +
      '<div class="dlg-mood" id="dlg-mood">patiente</div>' +
      '<div class="dlg-line" id="dlg-line">…</div>' +
      '<div class="dlg-wave" id="dlg-wave"><i></i><i></i><i></i><i></i><i></i></div>' +
    '</div>' +
    '<p class="small muted center" id="dlg-heard" style="min-height:18px">Appuie sur le micro pour répondre. Rien n\'écoute en attendant.</p>' +
    '<button class="talkbtn" id="dlg-mic">🎙 JE RÉPONDS</button>' +
    '<button class="linkbtn" id="dlg-manual">Passer cette conversation</button>';

  const box = $('#dlg-box'), line = $('#dlg-line'), wave = $('#dlg-wave'),
    mood = $('#dlg-mood'), heard = $('#dlg-heard'), mic = $('#dlg-mic');

  const stopListening = () => {
    if (armed) { clearTimeout(armed); armed = null; }
    if (rec) { try { rec.abort(); } catch (e) {} rec = null; }
    mic.classList.remove('listening');
    mic.textContent = '🎙 JE RÉPONDS';
    wave.classList.remove('on');
  };

  /** l'alarme dit sa réplique, puis écoute (ou enchaîne) */
  const sayNode = node => {
    if (dead || !S) return;
    mood.textContent = node.mood || Dialog.moodOf(flow);
    box.classList.remove('pulse');
    void box.offsetWidth;
    box.classList.add('pulse');
    line.textContent = node.say;

    const st = Store.get();
    // une réplique = une prise de parole : elle coupe la précédente, et le
    // micro n'est armé qu'à la fin de la phrase
    const ms = Math.min(9000, 900 + node.say.length * 55);
    Voice.silence();
    Voice.hold(ms + 400);
    Voice.say(node.say, {
      voice: S.alarm.voice,
      settings: Object.assign({}, st.settings, { voiceRate: node.mood === 'pressée' ? 1.12 : 1 }),
      duck: false,
      onEnd: () => setTimeout(() => Voice.release(), 220)
    });

    // durée estimée : le temps de la phrase + ce que le nœud autorise
    const wait = node.auto ? ms + 250 : Math.max(ms + 1200, node.wait || 4000);

    // une réplique sans réponse attendue avance toute seule
    if (node.auto) {
      armed = setTimeout(() => {
        if (dead || !S) return;
        const r = Dialog.advance(flow, '');
        const next = Dialog.currentNode(flow);
        if (next) sayNode(next);
        else finishDialog(true);
        void r;
      }, wait);
      return;
    }

    // sinon : on tend le micro, mais c'est TOI qui appuies — sauf si tu as
    // coché « le micro s'ouvre tout seul » dans les réglages. Par défaut : non.
    mic.textContent = '🎙 RÉPONDS';
    mic.classList.remove('listening');
    if (autoMic) { listen(node); return; }
    armed = setTimeout(() => {
      if (dead || !S) return;
      if (mic.dataset.armed === '1') return;   // tu es en train de parler : on te laisse
      // la fenêtre se referme sans réponse : c'est un silence, pas une écoute
      const r = Dialog.advance(flow, '');
      const next = Dialog.currentNode(flow);
      if (r.verdict === 'bad') Sound.ui.bad();
      if (next) sayNode(next); else finishDialog(r.verdict === 'good');
    }, node.wait || 12000);
  };

  /** écoute pendant `node.wait` ms, puis juge */
  const listen = node => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      heard.textContent = 'Pas de micro : la conversation continue, réponds à voix haute.';
      // sans micro, on ne bloque pas : on compte comme un silence court
      armed = setTimeout(() => {
        const r = Dialog.advance(flow, '');
        const next = Dialog.currentNode(flow);
        if (next) sayNode(next); else finishDialog(false);
        void r;
      }, node.wait || 4000);
      return;
    }
    try { rec = new SR(); } catch (e) { return; }
    rec.lang = 'fr-FR';
    rec.interimResults = false;
    rec.maxAlternatives = 5;
    mic.classList.add('listening');
    mic.textContent = '● J\'ÉCOUTE…';
    wave.classList.add('on');
    Sound.duck((node.wait || 4000) + 800);

    let done = false;
    const judge = said => {
      if (done || dead) return;
      done = true;
      stopListening();
      if (said) heard.textContent = '« ' + said + ' »';
      const r = Dialog.advance(flow, said || '');
      const next = Dialog.currentNode(flow);
      mic.dataset.armed = '0';   // une écoute = un appui, jamais une boucle
      if (r.verdict === 'good') { Sound.ui.ok(); vibrate(30); }
      else if (r.verdict === 'bad') { Sound.ui.bad(); vibrate(40); }
      if (next) setTimeout(() => sayNode(next), 260);
      else finishDialog(r.verdict === 'good');
    };

    rec.onresult = e => {
      const alts = [...e.results[0]].map(x => x.transcript);
      // le meilleur candidat : celui que le graphe accepterait
      const good = alts.find(a => Dialog.classify(node, a) === 'good');
      judge(good || alts.sort((x, y) => y.length - x.length)[0]);
    };
    rec.onerror = () => judge('');
    mic.dataset.armed = '1';
    try { rec.start(); } catch (e) { judge(''); }

    // la fenêtre se referme : silence comptabilisé
    armed = setTimeout(() => judge(''), node.wait || 7000);
  };

  const finishDialog = won => {
    if (dead) return;
    dead = true;
    stopListening();
    mic.dataset.armed = '0';
    // la mémoire de la conversation
    try {
      const st = Store.get();
      if (!st.stats.dialog) st.stats.dialog = { gagnees: 0, perdues: 0 };
      const r = Dialog.remember(won);
      st.stats.dialog.gagnees += r.gagnees;
      st.stats.dialog.perdues += r.perdues;
      Store.save();
    } catch (e) {}
    setTimeout(() => {
      if (S && S.list[S.index] === ch) {
        el.bubble.classList.remove('dialog-mode');
        good();
      }
    }, won ? 700 : 1500);
  };

  // on peut répondre au micro à la main si l'armement automatique rate
  mic.onclick = () => {
    const node = Dialog.currentNode(flow);
    if (!node) return;
    stopListening();
    listen(node);
  };
  $('#dlg-manual').onclick = () => {
    const node = Dialog.currentNode(flow);
    Dialog.advance(flow, node && node.expect ? node.expect : '');
    dead = true;
    stopListening();
    el.bubble.classList.remove('dialog-mode');
    if (S && S.list[S.index] === ch) good();
  };

  // départ : la première réplique
  setTimeout(() => {
    const node = Dialog.currentNode(flow);
    if (node) sayNode(node);
  }, 700);
}

function uiShake(ch) {
  const target = +ch.answer;
  let count = 0;
  el.zone.innerHTML =
    '<div class="stage"><div class="big" id="ring-shake">0</div>' +
    '<p class="small muted" style="margin:0">sur ' + target + '</p>' +
    '<div class="bar"><i id="ring-bar"></i></div>' +
    '<p class="small muted" style="margin:8px 0 0">Secoue le téléphone, ou tape.</p>' +
    '<button class="tapzone" id="ring-tap">TAP · TAP · TAP</button></div>';
  const bump = () => {
    count++;
    Sound.ui.tap(); vibrate(26);
    const n = $('#ring-shake'), b = $('#ring-bar');
    if (n) n.textContent = count;
    if (b) b.style.width = Math.min(100, (count / target) * 100) + '%';
    if (count === target) good();
  };
  $('#ring-tap').onclick = bump;
  clearMotion();
  motionHandler = e => {
    const a = e.accelerationIncludingGravity || {};
    const mag = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
    if (mag > 30) bump();
  };
  window.addEventListener('devicemotion', motionHandler, { passive: true });
}

function uiTask(ch) {
  if (ch.proof) { uiTaskProof(ch); return; }

  // une tâche que le capteur peut confirmer : on ne se contente pas d'une case
  const sensor = Taches.sansPhoto(ch.q);
  if (sensor) { uiTaskSensor(ch, sensor); return; }

  el.zone.innerHTML =
    '<div class="taskrow" id="ring-task"><div class="cb">✓</div><span>' + escapeHtml(ch.q) + '</span></div>' +
    '<p class="small muted center" style="margin:8px 0 12px">Coche quand c\'est vraiment fait.</p>' +
    '<button class="btn primary" id="ring-ok" disabled style="opacity:.45">Continuer</button>';
  const row = $('#ring-task'), ok = $('#ring-ok');
  row.onclick = () => {
    const done = row.classList.toggle('done');
    ok.disabled = !done;
    ok.style.opacity = done ? '1' : '.45';
    Sound.ui.tap();
  };
  ok.onclick = () => good();
}

/* tâche confirmée par le capteur de mouvement : il faut vraiment bouger */
function uiTaskSensor(ch, sensor) {
  el.zone.innerHTML =
    '<div class="taskrow"><div class="cb">📳</div><span>' + escapeHtml(ch.q) + '</span></div>' +
    '<p class="small center" style="margin:10px 0 4px;color:#ffd166;font-weight:800">' + escapeHtml(sensor.ask) + '</p>' +
    '<div class="serment-bar" style="margin:14px 6px"><i id="mv-progress" style="width:0"></i></div>' +
    '<p class="small muted center" id="mv-sensor" style="min-height:18px">En attente du mouvement…</p>' +
    '<button class="btn primary" id="ring-ok" disabled style="opacity:.45;margin-top:8px">Continuer</button>';

  const track = Taches.suiviMouvement();
  const ok = $('#ring-ok'), bar = $('#mv-progress'), info = $('#mv-sensor');
  let done = false;
  const tick = setInterval(() => {
    const v = Math.min(1, track.max / 14);
    if (bar) bar.style.width = Math.round(v * 100) + '%';
    if (info) info.textContent = track.moved ? 'Ça bouge. Continue.' : 'En attente du mouvement…';
    if (track.moved && !done) {
      done = true;
      clearInterval(tick);
      track.stop();
      ok.disabled = false;
      ok.style.opacity = '1';
      if (info) info.textContent = 'Bien. Le capteur confirme.';
      if (bar) bar.style.width = '100%';
      Sound.ui.ok();
    }
  }, 220);

  ok.onclick = () => { clearInterval(tick); track.stop(); good(); };
}

/* tâche avec preuve photo : la case ne suffit plus, et la photo est vérifiée */
function uiTaskProof(ch) {
  const preuve = Taches.preuvePour(ch.q);
  const ask = preuve ? preuve.ask : 'Prends la photo une fois la tâche faite. Elle reste sur ton téléphone.';
  const hint = preuve ? preuve.hint : '';

  el.zone.innerHTML =
    '<div class="taskrow"><div class="cb">📷</div><span>' + escapeHtml(ch.q) + '</span></div>' +
    '<div class="proofconsigne"><b>' + escapeHtml(ask) + '</b>' +
      (hint ? '<span>' + escapeHtml(hint) + '</span>' : '') + '</div>' +
    '<div id="proof-slot" class="proofslot"></div>' +
    '<p class="small center" id="proof-verdict" style="min-height:18px;margin:6px 0"></p>' +
    '<button class="btn primary" id="proof-cam">📷 Prendre la photo</button>' +
    '<button class="btn primary" id="ring-ok" disabled style="opacity:.45;margin-top:8px">Continuer</button>';

  const ok = $('#ring-ok'), verdict = $('#proof-verdict'), cam = $('#proof-cam');
  // on mesure le mouvement ET l'orientation pendant que la tâche se fait
  const track = Taches.suiviMouvement();
  let tentatives = 0;

  cam.onclick = async () => {
    Sound.ui.tap();
    tentatives++;
    try {
      const ori = await Taches.orientation();
      const shot = await Proof.capture();
      $('#proof-slot').innerHTML = Proof.thumbHTML(shot);
      verdict.textContent = 'Vérification…';
      const a = await Taches.analyse(shot);
      const v = Taches.verdict(preuve, a, { moved: track.moved, upright: ori.upright });
      if (v.ok) {
        verdict.textContent = 'Preuve acceptée.';
        verdict.style.color = '#7ff0bd';
        ok.disabled = false;
        ok.style.opacity = '1';
        cam.textContent = '📷 Refaire la photo';
        Sound.ui.ok();
        Voice.sayClip(['n018'], { duck: false });   // « Bien. »
      } else {
        const dernier = tentatives >= 3;
        verdict.textContent = v.why + (dernier ? ' Je débloque, mais tu triches.' : ' Refaire la photo.');
        verdict.style.color = '#ff9b8a';
        // refusée : on ne débloque pas. Sauf à la 3e, pour ne pas enfermer
        // quelqu'un dont la caméra est cassée — il faut alors cocher à la main.
        ok.disabled = !dernier;
        ok.style.opacity = dernier ? '1' : '.45';
        Sound.ui.bad();
        // l'alarme le dit à voix haute : ce n'est pas qu'un texte
        try { el.hint.textContent = v.why; } catch (e) {}
      }
    } catch (e) {
      if (String(e.message) === 'annulé') return;
      verdict.textContent = e.message;
      verdict.style.color = '#ff9b8a';
    }
  };
  ok.onclick = () => { track.stop(); good(); };
}

/* ===========================================================
   REPORT
   =========================================================== */
function onSnooze() {
  if (!S) return;
  const st = Store.get();
  const max = S.alarm.snoozeMax != null ? S.alarm.snoozeMax : 2;
  if (st.settings.strictMode || max === 0 || S.snoozes >= max) {
    bad('Pas question. Termine d\'abord.');
    return;
  }
  S.snoozes++;
  st.stats.snoozesUsed++;
  Store.save();
  document.querySelector('#ring-snooze-count').textContent = S.snoozes;
  stopCountdown();
  Sound.stopAlarm(); Voice.stop(); Sound.ticks(false);
  clearTimeout(snoozeTimer);
  const secs = (S.alarm.snoozeMin || 1) * 60;
  let left = secs;
  el.q.textContent = Ch.pick(Store.LINES.snooze);
  el.hint.textContent = '';
  Voice.say(el.q.textContent, { voice: S.alarm.voice, settings: st.settings, duck: false });
  el.zone.innerHTML = '<div class="stage"><div class="big" id="ring-snz">' + left + '</div>' +
    '<p class="small muted">secondes de répit. Pas une de plus.</p></div>';
  const iv = setInterval(() => {
    if (!S) { clearInterval(iv); return; }
    left--;
    const n = $('#ring-snz');
    if (n) n.textContent = Math.max(0, left);
    if (left <= 0) clearInterval(iv);
  }, 1000);
  snoozeTimer = setTimeout(() => {
    if (!S) return;
    Sound.startAlarm(S.alarm.sound || 'soft', {
      volume: Math.min(1, st.settings.volume + 0.1), gradual: false, vibrate: S.alarm.vibrate !== false
    });
    // la sonnerie enregistrée par l'utilisateur passe avant tout le reste
  if (st.settings && st.settings.useMyVoice) {
    MyVoice.play('sonnerie', true).then(ok => {
      if (!ok) Sound.gong();
    });
  } else {
    Sound.gong();
  }
    const line = Ch.pick(Store.LINES.wake).replace('Moussa', name());
    el.q.textContent = line;
    el.zone.innerHTML = '';
    // la question attend la fin de la réplique, jamais un minuteur
    let done = false;
    const go = () => { if (done || !S) return; done = true; Voice.silence(); showChallenge(); };
    Voice.say(line, { voice: S.alarm.voice, settings: st.settings, duck: false, onEnd: go });
    setTimeout(go, 6000);
  }, secs * 1000);
}

/* ===========================================================
   FIN
   =========================================================== */
function finish() {
  if (!S) return;
  const st = Store.get();
  stopCountdown();
  Sound.stopAlarm(); Sound.ticks(false); clearMotion();
  if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
  el.bubble.classList.remove('shake');
  el.hint.textContent = '';
  el.timer.classList.add('hidden');
  const line = Ch.pick(Store.LINES.close).replace('Moussa', name());
  el.q.textContent = line;
  el.zone.innerHTML =
    '<div class="stage"><div class="big" style="color:var(--ok)">✓</div>' +
    '<p class="small muted center" style="margin:0">Tous les défis sont relevés' +
    (S.errors ? ' — avec ' + S.errors + ' erreur' + (S.errors > 1 ? 's' : '') : '') + '.</p>' +
    '<button class="btn primary" id="ring-done" style="margin-top:8px">Terminer</button></div>';
  Sound.ui.done();
  Voice.say(line, { voice: S.alarm.voice, settings: st.settings, duck: false });
  el.progress.innerHTML = S.list.map(() => '<i class="done"></i>').join('');
  el.status.textContent = 'Réveil terminé';

  const now = new Date();
  const dayKey = now.toDateString();
  const last = st.stats.last ? new Date(st.stats.last) : null;
  const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
  if (!last || last.toDateString() !== dayKey) {
    st.stats.streak = (last && last.toDateString() === yesterday.toDateString()) ? st.stats.streak + 1 : 1;
    st.stats.bestStreak = Math.max(st.stats.bestStreak, st.stats.streak);
  }
  st.stats.totalWakeups++;
  st.stats.last = now.toISOString();
  st.stats.history.unshift({
    t: now.toISOString(), label: S.alarm.label || 'Réveil',
    challenges: S.list.length, snoozes: S.snoozes, errors: S.errors,
    level: S.plan ? S.plan.level : (S.alarm.difficulty || 2),
    cats: S.missed ? [S.missed] : [],
    eased: !!S.eased,
    parrotFails: S.parrotFails || 0,
    secs: Math.round((Date.now() - S.startedAt) / 1000)
  });
  st.stats.history = st.stats.history.slice(0, 60);
  Store.save();

  $('#ring-done').onclick = () => end(true);
}

function end(completed) {
  try { MyVoice.stop(); } catch (e) {}
  stopCountdown();
  Sound.stopAlarm(); Sound.ticks(false); Voice.stop(); clearMotion();
  clearTimeout(snoozeTimer);
  if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
  el.ring.classList.remove('on');
  document.body.classList.remove('no-scroll');
  S = null;
  Notify.keepAwake(false);
  if (onFinished) { try { onFinished(!!completed); } catch (e) {} }
}

el.quit.onclick = () => { if (S) askQuit(); };

function askQuit() {
  stopCountdown();
  el.q.textContent = 'Tu veux vraiment abandonner ? Les défis restants seront comptés comme non réussis.';
  Voice.say('Tu veux vraiment abandonner ?', { voice: S.alarm.voice, settings: Store.get().settings, duck: false });
  el.zone.innerHTML =
    '<button class="btn danger" id="ring-abandon" style="margin-bottom:9px">Abandonner</button>' +
    '<button class="btn" id="ring-stay">Non, je continue</button>';
  $('#ring-abandon').onclick = () => {
    // on abandonne, mais l'alarme ne s'arrête pas : elle revient dans 20 s.
    end(false);
    relancer(20);
  };
  $('#ring-stay').onclick = () => showChallenge();
}

/* ===========================================================
   LA RELANCE — fermer l'alarme ne sert à rien
   -----------------------------------------------------------
   Le modèle (Gallus) : « Close the app? It rings back every 20
   seconds ». On ne peut pas empêcher un téléphone de fermer une
   app, mais on peut refuser de considérer ça comme une victoire.
   =========================================================== */
let relanceTimer = null;

export function relancer(seconds) {
  const delai = Math.max(5, Math.round(seconds || 20));
  try { if (relanceTimer) clearTimeout(relanceTimer); } catch (e) {}
  enregistrerRelance(Date.now() + delai * 1000);
  relanceTimer = setTimeout(() => {
    relanceTimer = null;
    const st = Store.get();
    const a = (st.alarms.find(x => x.enabled) || st.alarms[0] || Store.newAlarm());
    // on revient en force : mêmes défis, même niveau
    start(a, () => { try { renderAllAfterRing(); } catch (e) {} });
  }, delai * 1000);
  return delai;
}

export function relanceDue() {
  try { return JSON.parse(localStorage.getItem('reveil-moussa:relance') || 'null'); } catch (e) { return null; }
}

function enregistrerRelance(at) {
  try { localStorage.setItem('reveil-moussa:relance', JSON.stringify({ at })); } catch (e) {}
}

function renderAllAfterRing() {
  try { if (onFinished) onFinished(); } catch (e) {}
}

/** au démarrage de l'app : une relance était-elle prévue pendant qu'on était fermé ? */
export function checkRelance() {
  const r = relanceDue();
  if (!r || !r.at) return false;
  if (Date.now() < r.at - 500) {
    // encore en avance : on la programme
    const s = Math.max(3, Math.round((r.at - Date.now()) / 1000));
    try { if (relanceTimer) clearTimeout(relanceTimer); } catch (e) {}
    relanceTimer = setTimeout(() => { relanceTimer = null; checkRelance(); }, s * 1000);
    return false;
  }
  enregistrerRelance(0);
  const st = Store.get();
  const a = (st.alarms.find(x => x.enabled) || st.alarms[0]);
  if (!a || !S) {
    try { start(a || Store.newAlarm()); } catch (e) {}
  }
  return true;
}

export function clearMotion() {
  if (motionHandler) {
    window.removeEventListener('devicemotion', motionHandler);
    motionHandler = null;
  }
}
export function isOpen() { return !!S; }
export function current() { return S; }
export function stopIfOpen() { if (S) end(false); }

document.addEventListener('visibilitychange', () => {
  if (!S) { try { checkRelance(); } catch (e) {} return; }
  if (document.visibilityState === 'visible') {
    Sound.resume().then(() => {
      if (S && !Sound.isPlaying()) Sound.startAlarm(S.alarm.sound || 'soft', { volume: S.volume, gradual: false });
    });
  }
});
