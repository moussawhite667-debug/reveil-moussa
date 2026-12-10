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
  return st.settings.sass ? t + ' ' + Ch.pick(Store.LINES.sass) + '.' : t;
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
export async function start(alarm, cb) {
  const st = Store.get();
  onFinished = cb || null;
  if (S) end(false);

  // le cerveau décide : niveau, nombre de défis, ordre, preuves
  const P = Brain.plan(alarm, st);
  const list = P.list;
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
  Notify.show('Réveil Moussa — ' + (alarm.label || 'Debout'), 'Je suis là. Ouvre l\'app et relève les défis.', { tag: 'moussa-alarm' });

  setClock(alarm.label);
  tickTimer = setInterval(() => { if (S) setClock(S.alarm.label); }, 5000);

  Sound.gong();
  const intro = Ch.pick(Store.LINES.wake).replace('Moussa', name());
  // le cerveau explique sa décision : « je te connais maintenant, on monte d'un cran »
  const note = S && S.note;
  el.q.textContent = intro;
  setTimeout(() => {
    if (!S) return;
    Voice.say(intro, { voice: alarm.voice, settings: st.settings, duck: false });
  }, 850);
  if (note) {
    setTimeout(() => {
      if (!S) return;
      el.hint.textContent = note;
      Voice.say(note, { voice: alarm.voice, settings: st.settings, duck: false });
    }, 3200);
  }

  setTimeout(() => { if (S) showChallenge(); }, note ? 5200 : 2600);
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

  // calcul mental : on parle les nombres, la réponse ne doit pas être lisible
  if (ch.type === 'math' && ch.speak) {
    const words = ch.speak();
    if (Voice.sayWords(words, { duck: true, skipMissing: true, fallback: ch.q })) return;
  }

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
  Voice.say(line, { voice: S.alarm.voice, settings: st.settings });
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
    case 'parrot': return uiParrot(ch);
    case 'shake': return uiShake(ch);
    case 'order': return uiOrder(ch);
    case 'task': return uiTask(ch);
    default: return uiText(ch);
  }
}

function uiText(ch) {
  const big = ch.category === 'spelling' ? ch.big : null;
  el.zone.innerHTML =
    (big ? '<p class="small muted center" style="margin-bottom:10px">' + escapeHtml(big) + '</p>' : '') +
    '<input class="answer" id="ring-answer" ' +
    (ch.type === 'math' ? 'inputmode="decimal"' : 'inputmode="text"') +
    ' autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" ' +
    'placeholder="' + (ch.type === 'math' ? 'Ta réponse' : 'Écris ta réponse') + '">' +
    '<button class="btn primary" id="ring-ok" style="margin-top:10px">Valider</button>';
  const inp = $('#ring-answer');
  setTimeout(() => { try { inp.focus(); } catch (e) {} }, 240);
  const check = () => {
    if (!inp.value.trim()) return;
    if (verify(ch, inp.value)) good(); else bad(null);
  };
  $('#ring-ok').onclick = check;
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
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
  const check = () => {
    const got = Ch.normalize(inp.value).split(' ').filter(Boolean);
    const want = ch.answer.map(w => Ch.normalize(w));
    const okAll = want.every(w => got.includes(w)) && got.length >= want.length;
    if (okAll) good(); else bad('Il manque des mots.');
  };
  ok.onclick = check;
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
  const speed = ch.speed || 460;
  el.zone.innerHTML =
    '<p class="small muted center" style="margin-bottom:8px">Observe…</p>' +
    '<div class="dots" id="ring-dots">' + [1, 2, 3, 4].map(() => '<b></b>').join('') + '</div>' +
    '<div class="memgrid" id="ring-seq" style="margin-top:14px">' +
    [1, 2, 3, 4].map(n => '<button data-n="' + n + '">' + n + '</button>').join('') + '</div>';
  const dots = [...el.zone.querySelectorAll('#ring-dots b')];
  const btns = [...el.zone.querySelectorAll('#ring-seq button')];
  btns.forEach(b => b.style.opacity = '.45');

  function demo() {
    dots.forEach(d => d.classList.remove('on'));
    seq.forEach((n, k) => {
      setTimeout(() => {
        if (!S) return;
        const d = dots[n - 1];
        d.classList.add('on');
        Sound.beep(420 + n * 130, 0.13, 'sine', 0.35);
        setTimeout(() => d.classList.remove('on'), speed * 0.66);
      }, 340 + k * speed);
    });
    setTimeout(() => { if (S) btns.forEach(b => b.style.opacity = '1'); }, 340 + seq.length * speed);
  }
  let idx = 0;
  setTimeout(demo, 260);

  btns.forEach(b => {
    b.onclick = () => {
      const n = +b.dataset.n;
      if (n === seq[idx]) {
        b.classList.add('hit'); Sound.beep(520 + n * 140, 0.1, 'sine', 0.3);
        setTimeout(() => b.classList.remove('hit'), 190);
        idx++;
        if (idx >= seq.length) setTimeout(good, 180);
      } else {
        b.classList.add('miss');
        setTimeout(() => b.classList.remove('miss'), 250);
        bad('Séquence ratée.');
        idx = 0;
        setTimeout(() => { if (S) demo(); }, 900);
      }
    };
  });
}

function uiOrder(ch) {
  const chosen = [];
  el.zone.innerHTML = '<p class="small muted center" style="margin-bottom:10px">Du plus petit au plus grand.</p>' +
    '<div class="dialgrid" id="ring-order">' +
    ch.numbers.map(n => '<button data-n="' + n + '">' + n + '</button>').join('') + '</div>' +
    '<p class="center small muted" id="ring-order-state" style="margin-top:10px">—</p>';
  const state = $('#ring-order-state');
  el.zone.querySelectorAll('#ring-order button').forEach(b => {
    b.onclick = () => {
      if (b.disabled) return;
      b.disabled = true;
      b.style.opacity = '.35';
      chosen.push(+b.dataset.n);
      state.textContent = chosen.join(' · ');
      Sound.ui.tap();
      if (chosen.length === ch.answer.length) {
        const ok = chosen.every((v, i) => v === ch.answer[i]);
        if (ok) good();
        else {
          bad('Mauvais ordre.');
          setTimeout(() => {
            chosen.length = 0;
            el.zone.querySelectorAll('#ring-order button').forEach(x => { x.disabled = false; x.style.opacity = '1'; });
            if (state) state.textContent = '—';
          }, 500);
        }
      }
    };
  });
}

function uiClock(ch) {
  const steps = ch.steps || [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  el.zone.innerHTML =
    '<div class="clockq" id="ring-cq">-- : --</div>' +
    '<p class="small muted center" style="margin:6px 0 10px">Fais défiler les heures et les minutes.</p>' +
    '<div class="dialrow">' +
    '<select id="ring-h">' + Array.from({ length: 24 }, (_, i) =>
      '<option value="' + i + '">' + String(i).padStart(2, '0') + ' h</option>').join('') + '</select>' +
    '<select id="ring-m">' + steps.map(i =>
      '<option value="' + i + '">' + String(i).padStart(2, '0') + '</option>').join('') + '</select>' +
    '</div>' +
    '<button class="btn primary" id="ring-ok" style="margin-top:12px">Valider</button>';
  const h = $('#ring-h'), m = $('#ring-m');
  const upd = () => {
    $('#ring-cq').textContent = String(+h.value).padStart(2, '0') + ' : ' + String(+m.value).padStart(2, '0');
  };
  h.onchange = upd; m.onchange = upd; upd();
  $('#ring-ok').onclick = () => {
    const target = ch.h * 60 + ch.m;
    const got = (+h.value) * 60 + (+m.value);
    if (Math.abs(target - got) <= 3) good(); else bad('Ce n\'est pas l\'heure.');
  };
}

function uiSpeak(ch) {
  el.zone.innerHTML =
    '<button class="tapzone" id="ring-say">🎙 DIS-LE<br><span style="font-size:13px;font-weight:600;opacity:.7">Appuie puis parle</span></button>' +
    '<p class="small muted center" id="ring-mic" style="margin:10px 0 0">Le micro est optionnel.</p>' +
    '<button class="btn" id="ring-say-ok" style="margin-top:10px">Je l\'ai dit — valider</button>';
  const btn = $('#ring-say'), info = $('#ring-mic'), manual = $('#ring-say-ok');
  manual.onclick = () => good();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    info.textContent = 'Reconnaissance vocale indisponible ici : dis-le fort et valide.';
    btn.onclick = () => { info.textContent = 'Bien. Valide en dessous.'; };
    return;
  }
  let rec = null;
  btn.onclick = () => {
    if (rec) { try { rec.abort(); } catch (e) {} }
    try { rec = new SR(); } catch (e) { info.textContent = 'Micro indisponible.'; return; }
    rec.lang = 'fr-FR'; rec.interimResults = false; rec.maxAlternatives = 3;
    info.textContent = 'Je t\'écoute…';
    Sound.duck(5000);
    let done = false;
    const fallback = setTimeout(() => {
      if (done) return;
      done = true;
      info.textContent = 'Je n\'ai rien entendu : valide à la main.';
      try { rec.abort(); } catch (e) {}
    }, 6500);
    rec.onresult = e => {
      done = true; clearTimeout(fallback);
      const said = [...e.results[0]].map(x => Ch.normalize(x.transcript)).join(' ');
      info.textContent = '« ' + said + ' »';
      const target = Ch.normalize(ch.answer);
      if (said.includes(target) || target.includes(said.split(' ')[0] || '')) good();
      else bad('Je n\'ai pas entendu ça.', true);
    };
    rec.onerror = () => { done = true; clearTimeout(fallback); info.textContent = 'Micro refusé : valide en dessous.'; };
    rec.onend = () => clearTimeout(fallback);
    try { rec.start(); } catch (e) { info.textContent = 'Micro indisponible : valide en dessous.'; }
  };
}

/* ===========================================================
   LE PERROQUET
   =========================================================== */
/* ===========================================================
   LE PERROQUET — en grand, sur son perchoir, et interactif
   -----------------------------------------------------------
   Trois choses en même temps :
     1. il crie toutes les `ch.gap` ms (le bruit qui empêche le
        demi-sommeil) ;
     2. on peut le toucher pendant le défi — le caresser calme
        ses cris (le jeu devient possible), l'asticoter les
        redouble (et il se venge) ;
     3. la phrase doit être dite à voix haute malgré lui.
   =========================================================== */
function uiParrot(ch) {
  const target = ch.need || 1;
  const D = (S && S.plan && S.plan.level) || (S && S.alarm && S.alarm.difficulty) || 2;
  let ok = 0;               // combien de fois la phrase a été dite correctement
  let yelling = null;       // le minuteur des cris
  let rec = null;
  let listening = false;
  let calmUntil = 0;        // caresse = quelques secondes de répit

  const p0 = Bird.state();
  const mood0 = Bird.moodOf(p0);

  // Le défi devient une affiche : il n'y a plus de bulle de question en
  // haut, la phrase EST le titre, et l'oiseau remplit l'écran.
  S.parrotStage = true;
  el.ring.classList.add('parrot-open');
  el.bubble.classList.add('parrot-mode');
  el.q.innerHTML = '« ' + escapeHtml(ch.phrase) + ' »';
  el.hint.textContent = target > 1 ? 'Dis-le ' + target + ' fois, à voix haute, malgré lui.' : 'Dis-le à voix haute. Malgré lui.';

  el.zone.innerHTML =
    '<div class="parrotstage" id="parrot-stage">' +
      '<div class="stagebird" id="parrot-bird">' + Bird.svgParrotFront(mood0) + '</div>' +
      '<div class="stagecry" id="parrot-cry">…</div>' +
      '<div class="moodtag" id="parrot-mood">' + Bird.face(mood0) + ' ' + Bird.MOODS[mood0].label + '</div>' +
    '</div>' +
    '<div class="birdrow">' +
      '<button class="birdbtn" id="parrot-pet">🤲 Caresser</button>' +
      '<button class="birdbtn" id="parrot-feed">🌰 Nourrir</button>' +
      '<button class="birdbtn tease" id="parrot-tease">👉 Asticoter</button>' +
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
  const stage = $('#parrot-stage');

  const drawCount = () => {
    countEl.innerHTML = Array.from({ length: target }, (_, i) =>
      '<i class="' + (i < ok ? 'on' : '') + '"></i>').join('');
  };
  drawCount();

  const setMood = (m, label) => {
    birdEl.innerHTML = Bird.svgParrotFront(m);
    moodEl.textContent = Bird.face(m) + ' ' + (label || Bird.MOODS[m].label);
    moodEl.classList.remove('bump');
    void moodEl.offsetWidth;
    moodEl.classList.add('bump');
    try { setClock(S && S.alarm && S.alarm.label); } catch (e) {}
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
    try {
      Voice.say(line, {
        voice: 'normal',
        settings: Object.assign({}, Store.get().settings, { voicePitch: pitch || 1.5, voiceRate: 1.15 }),
        duck: false
      });
    } catch (e) {}
  };

  // --- les cris : le perroquet hurle par-dessus, de plus en plus fort ---
  const shout = () => {
    if (!S) return;
    flap();
    if (Date.now() < calmUntil) return;      // caressé : il se tait un instant
    pop(Bird.noise());
  };

  const restartYelling = (gap) => {
    if (yelling) clearInterval(yelling);
    yelling = null;
    if (!ch.parrot) return;
    yelling = setInterval(shout, gap || ch.gap);
  };

  if (ch.parrot) {
    setTimeout(shout, 400);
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
      const praise = Bird.comment(true);
      setMood('vaniteux');
      pop(praise, 1.4);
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
    if (ch.parrot) setTimeout(() => { if (S && yelling === null) restartYelling(); }, 1200);
  };

  /* --- le toucher : caresser, nourrir, asticoter ------------------- */
  const interact = kind => {
    const r = Bird.touch(kind);
    setMood(r.mood);
    flap();
    pop(r.phrase, kind === 'tease' ? 1.7 : 1.5);
    vibrate(kind === 'tease' ? 40 : 20);

    if (r.gift) {
      const g = document.createElement('div');
      g.className = 'giftpop';
      g.textContent = '+ ' + r.gift;
      stage.appendChild(g);
      setTimeout(() => g.remove(), 1600);
    }

    // caresser ou nourrir calme les cris quelques secondes : c'est le
    // moment où la phrase peut passer. Asticoter les redouble.
    if (kind === 'pet') { calmUntil = Date.now() + 2600; }
    if (kind === 'feed') {
      calmUntil = Date.now() + 4200;
      if (ch.parrot) restartYelling(Math.round(ch.gap * 0.75));
    }
    if (kind === 'tease') {
      calmUntil = 0;
      if (ch.parrot) restartYelling(Math.max(700, Math.round(ch.gap * 0.55)));
      setTimeout(() => {
        if (!S || S.list[S.index] !== ch) return;
        pop('Et voilà. Maintenant il crie plus vite. Bravo.');
      }, 1500);
    }
    return r;
  };

  $('#parrot-pet').onclick = () => interact('pet');
  $('#parrot-feed').onclick = () => interact('feed');
  $('#parrot-tease').onclick = () => interact('tease');
  birdEl.onclick = () => interact('pet');
  birdEl.oncontextmenu = e => { e.preventDefault(); interact('tease'); };

  // --- la reconnaissance vocale, si l'appareil en a une ---
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    mic.onclick = () => { cry.textContent = 'Pas de micro ici : valide en dessous.'; };
    manual.onclick = () => success();   // repli honnête : pas de punition sans micro
    return;
  }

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
    calmUntil = Date.now() + 5000;      // il se penche pour écouter

    let done = false;
    const guard = setTimeout(() => {
      if (done) return;
      done = true; listening = false;
      mic.classList.remove('listening');
      mic.textContent = '🎙 RÉPÈTE';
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

/* tâche avec preuve photo : la case ne suffit plus */
function uiTaskProof(ch) {
  let shot = null;
  el.zone.innerHTML =
    '<div class="taskrow"><div class="cb">📷</div><span>' + escapeHtml(ch.q) + '</span></div>' +
    '<p class="small muted center" style="margin:8px 0 12px">Prends la photo une fois la tâche faite. Elle reste sur ton téléphone.</p>' +
    '<div id="proof-slot" class="proofslot"></div>' +
    '<button class="btn primary" id="proof-cam">Prendre la photo</button>' +
    '<button class="btn primary" id="ring-ok" disabled style="opacity:.45;margin-top:8px">Continuer</button>';

  const ok = $('#ring-ok');
  $('#proof-cam').onclick = async () => {
    Sound.ui.tap();
    try {
      shot = await Proof.capture();
      $('#proof-slot').innerHTML = Proof.thumbHTML(shot);
      ok.disabled = false;
      ok.style.opacity = '1';
      Sound.ui.ok();
      Voice.sayClip(['n018'], { duck: false });   // « Bien. »
    } catch (e) {
      if (String(e.message) === 'annulé') return;
      $('#proof-slot').innerHTML =
        '<p class="small center" style="color:#ff9b8a;margin:6px 0">' + escapeHtml(e.message) + '</p>';
    }
  };
  ok.onclick = () => good();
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
    Sound.gong();
    const line = Ch.pick(Store.LINES.wake).replace('Moussa', name());
    el.q.textContent = line;
    Voice.say(line, { voice: S.alarm.voice, settings: st.settings, duck: false });
    el.zone.innerHTML = '';
    setTimeout(() => { if (S) showChallenge(); }, 2200);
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
  $('#ring-abandon').onclick = () => end(false);
  $('#ring-stay').onclick = () => showChallenge();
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
  if (!S) return;
  if (document.visibilityState === 'visible') {
    Sound.resume().then(() => {
      if (S && !Sound.isPlaying()) Sound.startAlarm(S.alarm.sound || 'soft', { volume: S.volume, gradual: false });
    });
  }
});
