/* ===========================================================
   app.js — Réveil Gawa : interface, planification, PWA
   =========================================================== */
import * as Store from './store.js';
import * as Sound from './sound.js';
import * as Voice from './voice.js';
import * as Brain from './brain.js';
import * as Bird from './bird.js';
import * as Update from './update.js';
import * as Secure from './secure.js';
import * as Ch from './challenges.js';
import * as Notify from './notify.js';
import * as Ring from './ring.js';
import * as Dialog from './dialog.js';
import * as Serment from './serment.js';
import * as MyVoice from './myvoice.js';

// le dialogue lit le niveau de vannes choisi dans les réglages
Dialog.setZingLevelSource(() => {
  const l = Store.get().settings.zingLevel || 2;
  return l >= 3 ? 'mechante' : l === 2 ? 'vache' : 'doux';
});

const $ = id => document.querySelector(id);
const $$ = s => [...document.querySelectorAll(s)];
const VERSION = '1.20.1';

let deferredInstall = null;
let tickHandle = null;
let ticking = false;
let editing = null;         // réveil en cours d'édition
let swReg = null;
let bootPrivileges = true;

/* ===========================================================
   BOOT
   =========================================================== */
document.addEventListener('DOMContentLoaded', init);

async function init() {
  try {
    await boot();
  } catch (e) {
    console.error('boot', e);
    toast('Un souci au démarrage, on réessaie.');
  } finally {
    document.body.classList.add('ready');
    bootPrivileges = false;
    try { renderAll(); } catch (e) {}
    try { updateBanners(); } catch (e) {}
  }
}

async function boot() {
  const st = Store.get();
  $('#ver').textContent = 'v' + VERSION;
  applyTheme();

  await Promise.race([Voice.loadVoices(), new Promise(r => setTimeout(r, 700))]);

  // la vraie voix de Gawa : clips enregistrés (voice/manifest.json)
  try {
    const res = await fetch('voice/manifest.json', { cache: 'force-cache' });
    if (res.ok) Voice.setClipIndex(await res.json());
  } catch (e) { /* pas de clips : la voix du téléphone prend le relais */ }

  bindNav();
  bindAlarms();
  bindEditor();
  bindChallenges();
  bindActivity();
  bindSettings();
  bindOnboarding();

  renderAll();

  // service worker
  registerSW();

  // une nouvelle version est-elle disponible ?
  checkUpdate(false);

  // audio débloqué au premier contact
  const prime = async () => {
    await Sound.unlock();
    await Voice.loadVoices();
    Sound.setVolume(Store.get().settings.volume);
    window.removeEventListener('pointerdown', prime);
    window.removeEventListener('keydown', prime);
    window.removeEventListener('touchstart', prime);
    updateBanners();
  };
  window.addEventListener('pointerdown', prime, { once: true });
  window.addEventListener('keydown', prime, { once: true });
  window.addEventListener('touchstart', prime, { once: true, passive: true });

  // PWA : installation
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstall = e;
    updateBanners();
    renderEnv();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    const s = Store.get();
    s.installed = true;
    Store.save();
    toast('Réveil Gawa est installé. Bienvenue.');
    updateBanners(); renderEnv();
  });

  if (Notify.isStandalone()) { st.installed = true; Store.save(); }

  // deep links des raccourcis
  const params = new URLSearchParams(location.search);
  const screen = params.get('screen');
  if (params.get('ring') === '1') {
    setTimeout(() => launchTest(), 700);
  } else if (screen === 'challenges') go('challenges');
  else if (screen === 'settings') go('settings');
  else if (screen === 'new') { go('alarms'); openEditor(Store.newAlarm()); }

  // démarrage de la surveillance
  startTicker();
  scheduleNotifications();
  syncNative();
  if (isNative()) {
    try {
      const act = window.Native.takeAction && window.Native.takeAction();
      if (act === 'stop' || act === 'snooze') setTimeout(() => renderAll(), 400);
    } catch (e) {}
  }

  // retour au premier plan : on vérifie tout de suite
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      Sound.resume();
      tick();
    }
  });

  // onboarding à la première ouverture
  if (!st.onboarded) setTimeout(openOnboarding, 380);

  // message du service worker (clic notification)
  navigator.serviceWorker?.addEventListener('message', ev => {
    if (ev.data && ev.data.type === 'RING_NOW') launchTest();
  });
}

/* ===========================================================
   NAVIGATION
   =========================================================== */
const SCREENS = ['alarms', 'edit', 'challenges', 'activity', 'settings'];
function go(name) {
  SCREENS.forEach(s => {
    const el = $('#screen-' + s);
    if (el) el.classList.toggle('hidden', s !== name);
  });
  const navMap = { alarms: 'alarms', challenges: 'challenges', activity: 'activity', settings: 'settings', edit: 'alarms' };
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === navMap[name]));
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}
function bindNav() {
  $$('#nav button').forEach(b => b.onclick = () => {
    Sound.ui.tap(); go(b.dataset.go); renderAll();
  });
}

/* ===========================================================
   LISTE DES RÉVEILS
   =========================================================== */
function renderAll() {
  const safe = (fn, name) => {
    try { fn(); } catch (e) { console.error('render:' + name, e); }
  };
  safe(renderAlarms, 'alarms');
  safe(renderCustom, 'custom');
  safe(renderActivity, 'activity');
  safe(renderSettings, 'settings');
  safe(renderEnv, 'env');
  // une alarme a-t-elle été fermée sans être coupée ? elle revient.
  try { Ring.checkRelance(); } catch (e) {}
  safe(updateBanners, 'banners');
}

function renderAlarms() {
  if (!bootPrivileges) return;
  const st = Store.get();
  const box = $('#alarm-list');
  box.innerHTML = '';
  if (!st.alarms.length) {
    box.innerHTML = '<div class="empty">Aucun réveil pour le moment.<br>Ajoute-en un pour que Gawa s\'occupe de toi.</div>';
  }
  st.alarms
    .slice()
    .sort((a, b) => a.time.localeCompare(b.time))
    .forEach(a => {
      const t = Store.fmtTime(a.time);
      const on = !!a.enabled;
      const next = Store.nextOccurrence(a);
      const item = document.createElement('div');
      item.className = 'alarm' + (on ? '' : ' off');
      item.innerHTML =
        '<div class="body" data-edit="' + a.id + '">' +
          '<div class="time">' + t.h + ':' + t.m + '<small>' + t.ap + '</small></div>' +
          '<div class="sub">' + escapeHtml(a.label || 'Réveil') + ' · ' + Store.daysLabel(a.days) + '</div>' +
          '<div class="meta">' +
            '<span class="tag red">' + a.challengeCount + ' défi' + (a.challengeCount > 1 ? 's' : '') + '</span>' +
            '<span class="tag">' + diffName(a.difficulty) + '</span>' +
            (on ? '<span class="tag ok">' + Store.countdownText(next) + '</span>' : '<span class="tag">désactivé</span>') +
          '</div>' +
        '</div>' +
        '<label class="sw"><input type="checkbox" data-toggle="' + a.id + '"' + (on ? ' checked' : '') + '><i></i></label>';
      box.appendChild(item);
    });

  box.querySelectorAll('[data-toggle]').forEach(inp => {
    inp.onchange = () => {
      const a = Store.get().alarms.find(x => x.id === inp.dataset.toggle);
      if (!a) return;
      a.enabled = inp.checked;
      Store.save();
      syncNative();
      renderAlarms(); updateBanners(); scheduleNotifications();
      Sound.ui.step();
      toast(a.enabled ? 'Réveil activé' : 'Réveil désactivé');
    };
  });
  box.querySelectorAll('[data-edit]').forEach(b => {
    b.onclick = () => openEditor(Store.get().alarms.find(x => x.id === b.dataset.edit));
  });

  // prochain réveil
  const active = st.alarms.filter(a => a.enabled);
  if (active.length) {
    const nexts = active.map(a => Store.nextOccurrence(a).getTime());
    const d = new Date(Math.min(...nexts));
    $('#next-info').textContent = 'Prochain réveil ' + Store.countdownText(d);
  } else {
    $('#next-info').textContent = 'Aucun réveil actif';
  }
  $('#streak-badge').textContent = st.stats.streak;
}

function diffName(d) {
  return Ch.difficultyName ? Ch.difficultyName(d) : ({ 1: 'Facile', 2: 'Normal', 3: 'Difficile', 4: 'Extrême', 5: 'Impossible' }[d] || 'Normal');
}

function bindAlarms() {
  $('#btn-add-alarm').onclick = () => { Sound.ui.tap(); openEditor(Store.newAlarm()); };
  $('#btn-test-alarm').onclick = () => launchTest();
}

function launchTest() {
  const st = Store.get();
  Sound.unlock();
  const alarm = st.alarms[0] || Store.newAlarm();
  Ring.start(Object.assign({}, alarm, { label: 'Test' }), () => {
    renderAll();
    toast('Bien joué. Tu peux retourner te coucher… ou pas.');
  });
}

/* ===========================================================
   ÉDITEUR
   =========================================================== */
function openEditor(alarm) {
  if (!alarm) return;
  editing = JSON.parse(JSON.stringify(alarm));
  $('#edit-title').textContent = Store.get().alarms.some(a => a.id === alarm.id) ? 'Modifier le réveil' : 'Nouveau réveil';
  $('#e-time').value = editing.time;
  $('#e-label').value = editing.label || '';
  $('#e-count').value = editing.challengeCount;
  $('#e-count-label').textContent = editing.challengeCount;
  $('#e-voice').value = editing.voice || 'deep';
  $('#e-sound').value = editing.sound || 'soft';
  $('#e-snooze').value = editing.snoozeMax != null ? editing.snoozeMax : 2;
  $('#e-gradual').checked = editing.gradualVolume !== false;
  $('#e-vibrate').checked = editing.vibrate !== false;
  renderDays();
  renderDiff();
  renderDiffHint();
  renderCats();
  renderEditTasks();
  go('edit');
}

function renderDays() {
  const box = $('#e-days');
  box.innerHTML = '';
  Store.WEEKDAYS.forEach((label, i) => {
    const b = document.createElement('button');
    b.className = 'chip' + (editing.days.includes(i) ? ' on' : '');
    b.textContent = label;
    b.onclick = () => {
      editing.days = editing.days.includes(i) ? editing.days.filter(x => x !== i) : [...editing.days, i].sort();
      renderDays(); Sound.ui.tap();
    };
    box.appendChild(b);
  });
  const presets = [
    { l: 'Semaine', d: [1, 2, 3, 4, 5] },
    { l: 'Tous', d: [0, 1, 2, 3, 4, 5, 6] },
    { l: 'Week-end', d: [0, 6] },
    { l: 'Une fois', d: [] }
  ];
  presets.forEach(p => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = p.l;
    b.onclick = () => { editing.days = [...p.d]; renderDays(); Sound.ui.tap(); };
    box.appendChild(b);
  });
}

function renderDiff() {
  const box = $('#e-diff');
  box.innerHTML = '';
  [1, 2, 3, 4, 5].forEach(d => {
    const b = document.createElement('button');
    b.className = 'chip' + (editing.difficulty === d ? ' on' : '');
    b.textContent = diffName(d);
    b.title = (Ch.DIFFICULTIES[d] || {}).hint || '';
    b.onclick = () => { editing.difficulty = d; renderDiff(); renderDiffHint(); Sound.ui.tap(); };
    box.appendChild(b);
  });
}

function renderDiffHint() {
  const hint = $('#e-diff-hint');
  if (!hint) return;
  const d = Ch.DIFFICULTIES[editing.difficulty] || {};
  hint.textContent = d.hint || '';
  hint.style.color = editing.difficulty >= 4 ? 'var(--red)' : 'var(--dim)';
}

function renderCats() {
  const box = $('#cat-list');
  box.innerHTML = '';
  Object.entries(Ch.CATEGORIES).forEach(([key, cat]) => {
    const row = document.createElement('div');
    row.className = 'setting';
    row.innerHTML =
      '<div style="font-size:19px;width:26px;text-align:center">' + cat.icon + '</div>' +
      '<div class="txt"><b>' + cat.label + '</b><span>' + cat.hint + '</span></div>' +
      '<label class="sw"><input type="checkbox" data-cat="' + key + '"' +
        (editing.categories[key] !== undefined ? (editing.categories[key] ? ' checked' : '') : (key === 'parrot' ? ' checked' : '')) +
        '><i></i></label>';
    box.appendChild(row);
  });
  box.querySelectorAll('[data-cat]').forEach(inp => {
    inp.onchange = () => {
      const next = Object.assign({}, editing.categories, { [inp.dataset.cat]: inp.checked });
      if (!Object.values(next).some(Boolean)) {
        inp.checked = true;
        toast('Garde au moins un type de défi');
        return;
      }
      editing.categories = next;
      Sound.ui.tap();
    };
  });
}

function renderEditTasks() {
  const box = $('#e-tasks');
  const st = Store.get();
  box.innerHTML = '';
  const list = editing.tasks && editing.tasks.length ? editing.tasks : st.tasks;
  list.forEach((t, i) => {
    const row = document.createElement('div');
    row.className = 'setting';
    row.innerHTML = '<div class="txt"><b style="font-weight:600">' + escapeHtml(t) + '</b></div>' +
      '<button class="iconbtn" style="width:36px;height:36px;font-size:14px">✕</button>';
    row.querySelector('button').onclick = () => {
      editing.tasks = list.filter((_, k) => k !== i);
      renderEditTasks();
    };
    box.appendChild(row);
  });
}

function bindEditor() {
  $('#edit-back').onclick = () => { renderAlarms(); go('alarms'); };
  $('#edit-delete').onclick = () => {
    if (!Store.get().alarms.some(a => a.id === editing.id)) { go('alarms'); return; }
    confirmBox('Supprimer ce réveil ?', 'Il disparaîtra définitivement.', 'Supprimer', () => {
      const st = Store.get();
      st.alarms = st.alarms.filter(a => a.id !== editing.id);
      Store.save(); syncNative(); renderAlarms(); go('alarms'); toast('Réveil supprimé');
    });
  };
  $('#e-count').oninput = e => {
    editing.challengeCount = +e.target.value;
    $('#e-count-label').textContent = editing.challengeCount;
  };
  $('#e-alltasks').onclick = () => {
    editing.tasks = Store.get().tasks.slice();
    renderEditTasks();
    toast(editing.tasks.length + ' tâches sélectionnées');
  };
  $('#e-addtask').onclick = addTask;
  $('#e-newtask').addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
  function addTask() {
    const inp = $('#e-newtask');
    const v = inp.value.trim();
    if (!v) return;
    const st = Store.get();
    editing.tasks = (editing.tasks && editing.tasks.length ? editing.tasks : st.tasks).concat([v]);
    inp.value = '';
    renderEditTasks();
    Sound.ui.step();
  }
  $('#e-preview').onclick = () => {
    Sound.unlock();
    const st = Store.get();
    Voice.silence();
    Voice.say('Moussa. Debout. Voici comment je vais te parler demain matin.', {
      voice: editing.voice, settings: st.settings, duck: false
    });
  };
  $('#e-test').onclick = () => {
    Sound.unlock();
    Ring.start(Object.assign({}, editing, { label: 'Test' }), () => renderAll());
  };
  $('#e-save').onclick = () => {
    const st = Store.get();
    editing.time = $('#e-time').value || '07:00';
    editing.label = $('#e-label').value.trim() || 'Réveil';
    editing.voice = $('#e-voice').value;
    editing.sound = $('#e-sound').value;
    editing.snoozeMax = +$('#e-snooze').value;
    editing.gradualVolume = $('#e-gradual').checked;
    editing.vibrate = $('#e-vibrate').checked;
    editing.enabled = true;
    editing.challengeCount = +$('#e-count').value;

    const idx = st.alarms.findIndex(a => a.id === editing.id);
    if (idx >= 0) st.alarms[idx] = editing;
    else st.alarms.push(editing);
    Store.save();
    syncNative();
    renderAlarms(); go('alarms'); scheduleNotifications();
    Sound.ui.ok();
    toast('Réveil enregistré · ' + Store.countdownText(Store.nextOccurrence(editing)));
  };
}

/* ===========================================================
   DÉFIS PERSONNELS
   =========================================================== */
function bindChallenges() {
  const typeSel = $('#c-type');
  typeSel.onchange = () => {
    const t = typeSel.value;
    $('#c-opts-wrap').classList.toggle('hidden', t !== 'mc');
    $('#c-a-label').textContent = t === 'task' ? 'Détail (facultatif)' : 'La bonne réponse';
    $('#c-q-label').textContent = t === 'task' ? 'La tâche à faire' : 'La question';
  };
  $('#c-add').onclick = () => {
    const st = Store.get();
    const type = typeSel.value;
    const q = $('#c-q').value.trim();
    const a = $('#c-a').value.trim();
    if (!q) return toast('Écris d\'abord la question');

    if (type === 'task') {
      if (!st.tasks.includes(q)) st.tasks.push(q);
      toast('Tâche ajoutée');
    } else if (type === 'mc') {
      const opts = $('#c-opts').value.split(',').map(x => x.trim()).filter(Boolean);
      if (opts.length < 2) return toast('Mets au moins 2 choix, séparés par une virgule');
      if (!a || !opts.some(o => Ch.normalize(o) === Ch.normalize(a))) return toast('La bonne réponse doit être un des choix');
      st.custom.push({ id: 'c' + Date.now(), type: 'mc', q, a, opts, category: 'quiz' });
      toast('Question ajoutée');
    } else {
      if (!a) return toast('Il faut une bonne réponse');
      st.custom.push({ id: 'c' + Date.now(), type, q, a, category: type === 'math' ? 'math' : 'quiz' });
      toast('Défi ajouté');
    }
    $('#c-q').value = ''; $('#c-a').value = ''; $('#c-opts').value = '';
    Store.save(); renderCustom(); Sound.ui.ok();
  };

  // aperçu des défis de base
  const box = $('#base-challenges');
  const samples = [
    { icon: '➗', t: 'Calcul mental', s: 'Généré à l\'infini selon la difficulté' },
    { icon: '🧠', t: Ch.QUIZ.length + ' questions de culture générale', s: 'Capitales, fleuves, sciences, sport' },
    { icon: '🔢', t: 'Code à retenir', s: 'Il s\'affiche puis disparaît' },
    { icon: '🐱', t: 'Les chats cachés', s: 'Retrouve-les de mémoire' },
    { icon: '🐍', t: 'Le serpent', s: 'Reproduis la séquence lumineuse' },
    { icon: '✍️', t: Ch.SPELLING.length + ' phrases à recopier', s: 'Sans faute, sinon on recommence' },
    { icon: '🕐', t: 'Lire l\'heure', s: 'Remets les aiguilles à la bonne heure' },
    { icon: '🎙', t: 'Parler à voix haute', s: 'Le réveil t\'écoute (micro)' },
    { icon: '📳', t: 'Secouer le téléphone', s: 'Pour sortir du lit littéralement' },
    { icon: '✅', t: 'Les tâches du matin', s: 'Brosser les dents, boire de l\'eau…' }
  ];
  box.innerHTML = samples.map(x =>
    '<div class="row" style="gap:12px;padding:9px 0;border-bottom:1px solid var(--line-soft)">' +
      '<div style="font-size:18px;width:24px;text-align:center">' + x.icon + '</div>' +
      '<div style="flex:1"><div style="font-size:13.5px;font-weight:700">' + x.t + '</div>' +
      '<div class="tiny muted">' + x.s + '</div></div></div>').join('');
}

function renderCustom() {
  const st = Store.get();
  const box = $('#custom-list');
  box.innerHTML = '';
  if (!st.custom.length) {
    box.innerHTML = '<div class="empty">Rien encore. Ajoute une question qui te ressemble.</div>';
    return;
  }
  st.custom.forEach(c => {
    const row = document.createElement('div');
    row.className = 'alarm';
    row.innerHTML =
      '<div class="body"><div style="font-size:14px;font-weight:700">' + escapeHtml(c.q) + '</div>' +
      '<div class="sub">' + (c.type === 'mc' ? 'Choix multiples' : c.type === 'math' ? 'Calcul' : 'Réponse écrite') +
      ' · réponse : ' + escapeHtml(c.a) + '</div></div>' +
      '<button class="iconbtn" style="width:38px;height:38px;font-size:14px">✕</button>';
    row.querySelector('button').onclick = () => {
      const s = Store.get();
      s.custom = s.custom.filter(x => x.id !== c.id);
      Store.save(); renderCustom();
    };
    box.appendChild(row);
  });
}

/* ===========================================================
   ACTIVITÉ
   =========================================================== */
function renderActivity() {
  const st = Store.get();
  // ce que le cerveau a appris
  try {
    const b = Brain.summary(st);
    const $b = s => document.querySelector(s);
    $b('#br-label').textContent = b.label;
    $b('#br-score').textContent = b.score == null ? '—' : b.score + ' %';
    $b('#br-level').textContent = st.alarms && st.alarms[0]
      ? Brain.level(st.alarms[0], st).level + '/5' : '—';
    $b('#br-mornings').textContent = b.mornings;
    $b('#br-bar').style.width = (b.score == null ? 0 : b.score) + '%';
    const pb = Bird.summary(st);
    const pe = $b('#br-parrot');
    if (pe) pe.textContent = '🦜 ' + pb.verdict +
      (pb.total ? ' (' + pb.craques + ' craquage' + (pb.craques > 1 ? 's' : '') + ')' : '');
  } catch (e) {}

  $('#st-streak').textContent = st.stats.streak;
  $('#st-best').textContent = st.stats.bestStreak;
  $('#st-wake').textContent = st.stats.totalWakeups;
  $('#st-chal').textContent = st.stats.totalChallenges;
  $('#st-snooze').textContent = st.stats.snoozesUsed;
  $('#st-last').textContent = st.stats.last
    ? new Date(st.stats.last).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

  const box = $('#history');
  if (!st.stats.history.length) {
    box.innerHTML = '<div class="empty">Aucun réveil enregistré pour l\'instant.</div>';
    return;
  }
  box.innerHTML = st.stats.history.slice(0, 20).map(h => {
    const d = new Date(h.t);
    return '<div class="hist"><div class="d">' +
      d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) + '</div>' +
      '<div class="h">' + escapeHtml(h.label) + '</div>' +
      '<div class="s">' + h.challenges + ' défis · ' + h.snoozes + ' report' + (h.snoozes > 1 ? 's' : '') + '</div></div>';
  }).join('');
}
function bindActivity() { /* rendu statique */ }

/* ===========================================================
   RÉGLAGES
   =========================================================== */
function renderSettings() {
  const st = Store.get();
  $('#s-name').value = st.name;
  $('#s-pitch').value = st.settings.voicePitch;
  $('#s-rate').value = st.settings.voiceRate;
  $('#s-volume').value = st.settings.volume;
  const srm = $('#s-serment');
  if (srm) srm.value = st.settings.serment || '';
  const srmInfo = $('#s-serment-info');
  if (srmInfo) {
    const n = Serment.stats(st);
    srmInfo.textContent = n.tenus
      ? 'Ton serment tenu ' + n.tenus + ' fois.' + (n.dernier ? ' Dernier : « ' + n.dernier.phrase + ' »' : '')
      : 'Aucun serment tenu pour le moment. Il sera demandé en premier, à chaque réveil.';
  }
  $('#s-sass').checked = st.settings.sass;
  const zl = st.settings.zingLevel || 2;
  const zlab = $('#s-zing-label');
  if (zlab) zlab.textContent = zl >= 3 ? 'Il vise là où ça fait mal'
    : zl === 2 ? 'Moqueur et direct' : 'Taquin, jamais méchant';
  [1, 2, 3].forEach(n => {
    const b = $('#s-zing-' + n);
    if (b) b.classList.toggle('ok', n === zl);
  });
  $('#s-proof').checked = st.settings.proof !== false;
  $('#s-parrot').checked = st.settings.parrot !== false;
  try {
    const uv = $('#s-upd-version');
    if (uv) uv.textContent = 'v' + VERSION + (Update.isNative() ? ' (APK)' : ' (web)');
  } catch (e) {}
  $('#s-mic').checked = st.settings.listenMic;
  $('#s-keepawake').checked = st.settings.keepAwake;
  $('#s-strict').checked = st.settings.strictMode;

  const perm = Notify.permission();
  $('#notif-state').textContent = perm === 'granted' ? 'Autorisées' :
    perm === 'denied' ? 'Bloquées dans le navigateur' :
    perm === 'unsupported' ? 'Non disponibles' : 'Pas encore autorisées';
  $('#s-notify').textContent = perm === 'granted' ? 'OK' : 'Autoriser';
  $('#s-notify').disabled = perm === 'granted';

  // on affiche LA voix retenue (la même pour toute l'app), pas une voix tirée au sort
  const vn = Voice.voiceName();
  const clips = Voice.clipCount();
  $('#voice-info').textContent = vn
    ? 'Voix : ' + vn + ' \u00b7 ' + clips + ' phrases enregistr\u00e9es'
    : (clips
        ? 'Aucune voix fran\u00e7aise sur ce t\u00e9l\u00e9phone : ' + clips + ' phrases enregistr\u00e9es parlent \u00e0 sa place, le reste s\'affiche sans \u00eatre lu. R\u00e9glages Android \u2192 Langues \u2192 Synth\u00e8se vocale.'
        : 'Aucune voix sur cet appareil : les textes s\'affichent sans \u00eatre lus. Installe une synth\u00e8se vocale fran\u00e7aise dans les r\u00e9glages Android.');
}

function bindSettings() {
  $('#s-name').oninput = e => {
    const st = Store.get();
    st.name = e.target.value.slice(0, 20) || 'Moussa';
    Store.save();
  };
  $('#s-pitch').oninput = e => {
    const st = Store.get();
    st.settings.voicePitch = +e.target.value; Store.save();
    Sound.duck(300);
    Voice.silence();
  Voice.say('Voilà ma voix, ' + st.name + '.', { voice: 'deep', settings: st.settings, duck: false });
  };
  $('#s-rate').oninput = e => {
    const st = Store.get();
    st.settings.voiceRate = +e.target.value; Store.save();
  };
  $('#s-volume').oninput = e => {
    const st = Store.get();
    st.settings.volume = +e.target.value; Store.save();
    Sound.setVolume(st.settings.volume);
    Sound.ui.step();
  };
  $('#s-sass').onchange = e => { Store.get().settings.sass = e.target.checked; Store.save(); };

  const saveSerment = () => {
    const v = ($('#s-serment').value || '').trim();
    if (v.length < 8) { toast('Ta phrase doit faire au moins huit caractères.'); return; }
    Store.get().settings.serment = v;
    // on l'assigne aussi au réveil principal, pour que le cerveau la voie
    const st2 = Store.get();
    if (st2.alarms[0]) st2.alarms[0].serment = v;
    Store.save();
    toast('Serment enregistré. Il sera demandé en premier demain matin.', 3200);
    renderSettings();
  };
  const sSave = $('#s-serment-save');
  if (sSave) sSave.onclick = saveSerment;
  const sLib = $('#s-serment-lib');
  if (sLib) sLib.onclick = () => {
    const box = $('#s-serment-list');
    if (!box) return;
    box.classList.toggle('hidden');
    if (box.dataset.built) return;
    box.dataset.built = '1';
    const fam = { motivation: 'Motivation', discipline: 'Discipline', identite: 'Identité' };
    box.innerHTML = Object.keys(Serment.SERMENTS).map(k =>
      '<p class="tiny muted" style="margin:12px 0 6px;text-transform:uppercase;letter-spacing:.1em">' + fam[k] + '</p>' +
      Serment.SERMENTS[k].map((ph, i) =>
        '<button class="btn small" data-ph="' + escapeHtml(ph) + '" style="width:100%;text-align:left;margin-bottom:6px;justify-content:flex-start;font-weight:600">' +
        escapeHtml(ph) + '</button>').join('')
    ).join('');
    box.querySelectorAll('button[data-ph]').forEach(b => {
      b.onclick = () => {
        $('#s-serment').value = b.dataset.ph;
        box.classList.add('hidden');
        Voice.say(b.dataset.ph, { settings: Store.get().settings, duck: true });
      };
    });
  };
  [1, 2, 3].forEach(n => {
    const b = $('#s-zing-' + n);
    if (b) b.onclick = () => {
      const st2 = Store.get();
      st2.settings.zingLevel = n;
      st2.settings.sass = true;
      Store.save();
      renderSettings();
      const level = n >= 3 ? 'mechante' : n === 2 ? 'vache' : 'doux';
      const demo = Dialog.zingerBag.nextFor(level, st2.name);
      toast('« ' + demo.slice(0, 90) + ' »', 3400);
      Voice.say(demo, { voice: st2.alarms[0]?.voice, settings: st2.settings, duck: true });
    };
  });
  $('#s-proof').onchange = e => { Store.get().settings.proof = e.target.checked; Store.save(); };
  $('#s-parrot').onchange = e => { Store.get().settings.parrot = e.target.checked; Store.save(); };
  const updBtn = $('#s-update');
  if (updBtn) updBtn.onclick = () => checkUpdate(true);
  $('#s-mic').onchange = e => {
    Store.get().settings.listenMic = e.target.checked; Store.save();
    toast(e.target.checked
      ? "Le micro s'ouvrira tout seul quand une réplique attend ta réponse."
      : "Le micro ne s'ouvrira plus tout seul. Tu appuies dessus pour parler.", 3600);
  };
  $('#s-keepawake').onchange = e => {
    Store.get().settings.keepAwake = e.target.checked; Store.save();
    if (e.target.checked) Notify.keepAwake(true); else Notify.keepAwake(false);
  };
  $('#s-strict').onchange = e => {
    Store.get().settings.strictMode = e.target.checked; Store.save();
    if (e.target.checked) toast('Mode strict : plus aucun report possible.');
  };
  bindMyVoice();

  $('#s-test-voice').onclick = async () => {
    await Sound.unlock();
    // on ne ment pas sur ce qui se passe : on annonce le canal utilisé
    Voice.silence();
    if (Voice.sayClip(['n003'], { duck: false })) {
      const nom = Voice.chosenName();
      toast(nom
        ? 'Clip de ta voix joué. Voix du téléphone choisie : ' + nom
        : "Clip de ta voix joué. Aucune voix française installée sur ce téléphone : tout ce qui n'a pas de clip restera muet. Réglages → Langues → Synthèse vocale.",
        7000);
      return;
    }
    if (Voice.canSpeak()) {
      toast('Ce clip est absent : je passe à la voix du téléphone.', 3200);
    } else {
      // pas de clips et pas de voix : on le dit, au lieu de ne rien faire
      toast("Ce téléphone n'a aucune voix française installée. Réglages → Langues → Synthèse vocale → installer le français. En attendant, les 59 phrases enregistrées parlent à sa place et le reste s'affiche.", 9000);
    }
    Voice.say('Moussa. Debout. C\'est moi qui commande le matin.', {
      voice: 'deep', settings: Store.get().settings, duck: false
    });
    // la synthèse peut échouer sans le dire : on regarde, et on explique
    setTimeout(() => {
      const err = Voice.lastSynthError();
      if (!err) return;
      toast(err === 'not-allowed'
        ? "Le navigateur refuse de parler avant que tu aies touché la page. Touche l'écran, puis reteste."
        : "La synthèse du téléphone a échoué (" + err + "). Installe une voix française : Réglages → Langues → Synthèse vocale.", 8000);
    }, 1600);
  };
  $('#s-test-gong').onclick = async () => { await Sound.unlock(); Sound.gong(); };
  $('#s-notify').onclick = async () => {
    const p = await Notify.requestPermission();
    renderSettings();
    toast(p === 'granted' ? 'Notifications autorisées' : 'Autorisation refusée');
  };
  $('#s-periodic').onclick = async () => {
    const ok = await Notify.registerPeriodicSync();
    toast(ok ? 'Surveillance de fond activée' : 'Non disponible sur ce navigateur (c\'est normal sur iPhone)');
  };
  $('#s-battery').onclick = () => modal(
    'Autoriser l\'app en arrière-plan',
    '<p class="small">Sur Android :<br>1. Ouvre les infos de l\'app (icône de l\'app appuyée longtemps)<br>' +
    '2. Batterie → « Sans restriction »<br>3. Paramètres → Applications → Réveil Gawa → Autoriser l\'activité en arrière-plan.</p>' +
    '<p class="small">Sur iPhone, iOS limite fortement les applis web en arrière-plan : garde l\'app ouverte le matin.</p>'
  );
  $('#s-install').onclick = async () => {
    if (deferredInstall) {
      deferredInstall.prompt();
      const r = await deferredInstall.userChoice;
      if (r.outcome === 'accepted') toast('Installation lancée');
      deferredInstall = null;
    } else if (Notify.isStandalone()) {
      toast('Déjà installée. Bravo.');
    } else {
      modal('Ajouter à l\'écran d\'accueil',
        Notify.isIOS()
          ? '<p class="small">Sur iPhone, c\'est <b>Safari</b> : bouton <b>Partager</b> ⬆️ → <b>« Sur l\'écran d\'accueil »</b>. L\'app s\'ouvrira en plein écran, sans barre d\'adresse.</p>'
          : '<p class="small">Dans <b>Chrome</b> : menu <b>⋮</b> → <b>« Installer l\'application »</b> ou « Ajouter à l\'écran d\'accueil ».</p>');
    }
  };
  $('#s-export').onclick = () => {
    const data = Secure.wrapExport(Store.get(), VERSION);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'reveil-moussa-sauvegarde.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Sauvegarde téléchargée');
  };
  $('#s-import').onclick = () => $('#s-file').click();
  $('#s-file').onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    // refus immédiat d'un fichier anormalement gros
    if (f.size > Secure.MAX_IMPORT_BYTES) { toast('Fichier trop volumineux.'); return; }
    const r = new FileReader();
    r.onload = () => {
      const chk = Secure.readImport(String(r.result || ''));
      if (!chk.ok) { toast(chk.message); return; }
      try {
        localStorage.setItem(Store.LS_KEY, JSON.stringify(chk.data));
        Store.load(); renderAll();
        toast(chk.message);
      } catch (err) { toast('Import impossible.'); }
    };
    r.onerror = () => toast('Lecture du fichier impossible.');
    r.readAsText(f);
  };
  $('#s-theme').onclick = () => {
    const st = Store.get();
    st.theme = st.theme === 'dark' ? 'light' : 'dark';
    Store.save(); applyTheme();
  };
  $('#s-reset').onclick = () => {
    confirmBox('Tout effacer ?', 'Réveils, défis, statistiques. Cette action est définitive.', 'Tout effacer', () => {
      Store.reset(); renderAll(); applyTheme(); toast('Tout est effacé');
      setTimeout(() => location.reload(), 600);
    });
  };
}

function applyTheme() {
  const st = Store.get();
  document.documentElement.setAttribute('data-theme', st.theme || 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', st.theme === 'light' ? '#f4f5f9' : '#0a0a0f');
}

function renderEnv() {
  const box = $('#env-list');
  if (!box) return;
  const rows = Notify.envReport();
  box.innerHTML = rows.map(r =>
    '<span class="' + (r.ok ? 'ok' : 'no') + '">' + r.k + '</span>').join('') +
    (deferredInstall ? '<span class="ok">Installation prête</span>' : '');

  const hint = Notify.isStandalone()
    ? 'Application installée : elle s\'ouvre en plein écran et fonctionne hors-ligne.'
    : Notify.isIOS()
      ? 'Sur iPhone : Safari → Partager → « Sur l\'écran d\'accueil ».'
      : 'Dans Chrome : menu ⋮ → « Installer l\'application ».';
  const h1 = $('#install-hint'), h2 = $('#install-hint-inline');
  if (h1) h1.textContent = hint;
  if (h2) h2.textContent = hint;

  // panneau spécifique à l'APK Android
  const panel = $('#native-panel'), warn = $('#web-only-warning');
  const nat = Notify.isNative();
  if (panel) panel.classList.toggle('hidden', !nat);
  if (warn) warn.classList.toggle('hidden', nat);

  if (nat) {
    const p = Notify.nativePermissions();
    const ex = $('#nat-exact-state'), ba = $('#nat-bat-state');
    if (ex) {
      ex.textContent = p.exact ? 'Autorisée' : 'Refusée : l\'alarme peut être retardée';
      ex.style.color = p.exact ? 'var(--ok)' : 'var(--amber)';
    }
    if (ba) {
      ba.textContent = p.battery ? 'Sans restriction' : 'Restriction activée';
      ba.style.color = p.battery ? 'var(--ok)' : 'var(--amber)';
    }
    const bx = $('#nat-exact'), bb = $('#nat-bat');
    if (bx) bx.onclick = () => { Notify.requestExactAlarm(); setTimeout(renderEnv, 900); };
    if (bb) bb.onclick = () => { Notify.requestBatteryExemption(); setTimeout(renderEnv, 900); };
  }
  renderSecurity(nat);
}

/* ---- écran « Sécurité » : ce que l'app vérifie d'elle-même ---- */
function renderSecurity(nat) {
  const box = $('#sec-list');
  if (!box) return;
  const hint = $('#sec-hint');
  const rows = [];
  const push = (k, ok, txt) => rows.push({ k: k, ok: ok, txt: txt || '' });

  const sec = Notify.isAndroid() ? Notify.nativeSecurity() : null;
  const p = Notify.nativePermissions();

  if (Notify.isAndroid()) {
    if (sec) {
      push('Signature de l\'application', sec.signature === true,
        sec.signature ? 'certificat d\'origine' : 'APK étranger : pont JS coupé');
      push('Code de la page', sec.scelles === 'conforme',
        sec.scelles === 'conforme' ? 'scellés intacts'
          : sec.scelles === 'modifie' ? 'fichiers modifiés hors compilation'
            : sec.scelles === 'absent' ? 'aucun scellé (première ouverture)' : 'vérification impossible');
      push('Débogage', sec.debuggable !== true && sec.debugger !== true, 'aucun débogueur');
      push('Émulateur', sec.emulateur !== true, sec.emulateur ? 'machine virtuelle détectée' : 'vrai téléphone');
    } else {
      push('Signature de l\'application', false, 'rapport indisponible');
    }
    if (nat) {
      push('Alarme exacte', p.exact, p.exact ? 'accordée' : 'à autoriser');
      push('Batterie', p.battery, p.battery ? 'sans restriction' : 'à autoriser');
    }
  }
  push('Notifications', Notify.permission() === 'granted',
    Notify.permission() === 'granted' ? 'accordées' : 'non accordées');
  push('Chargements externes', false, 'aucun (page autonome)');
  push('Données envoyées', false, 'aucune (tout reste local)');

  box.innerHTML = rows.map(r =>
    '<div class="envrow"><span>' + r.k + '</span>' +
    '<b class="' + (r.ok ? 'ok' : (Notify.isAndroid() ? 'amber' : 'muted')) + '">' +
    (r.txt || (r.ok ? 'oui' : 'non')) + '</b></div>').join('');

  if (hint) {
    hint.textContent = Notify.isAndroid()
      ? 'Le pont JavaScript est coupé si la signature ne correspond pas : un APK resigné ne peut pas programmer tes alarmes.'
      : 'Version web : la signature et les scellés ne se vérifient que dans l\'application Android.';
  }

  const rf = $('#sec-refresh');
  if (rf) rf.onclick = () => { renderEnv(); toast('Vérification refaite.', 1400); };
  const hd = $('#sec-harden');
  if (hd) hd.onclick = () => { hardenAll(); };
}

/* demande, en rafale, toutes les autorisations utiles au réveil */
function hardenAll() {
  const done = [];
  if (Notify.isNative()) {
    try { Notify.requestExactAlarm(); done.push('alarme exacte'); } catch (e) {}
    try { Notify.requestBatteryExemption(); done.push('batterie'); } catch (e) {}
    try { Notify.requestNativeNotifications(); done.push('notifications'); } catch (e) {}
  } else if (Notify.permission() === 'default') {
    try { Notify.requestPermission(); } catch (e) {}
    done.push('notifications');
  }
  toast(done.length ? 'Demandé : ' + done.join(', ') + '.' : 'Tout est déjà autorisé.', 2600);
  setTimeout(() => { syncNative(); renderEnv(); }, 1200);
}

/* ===========================================================
   MISE À JOUR AUTOMATIQUE
   =========================================================== */
// exposé pour les tests et pour un déclenchement depuis l'extérieur
export function checkForUpdates(manual) { return checkUpdate(!!manual); }
export function pendingVersion() { return pendingUpdate; }
async function checkUpdate(manual) {
  if (!Update.due(12) && !manual) return;
  if (manual) toast('Recherche d\'une mise à jour…', 1600);
  let info = null;
  try { info = await Update.check(); } catch (e) { info = null; }

  if (!info) {
    if (manual) toast('Impossible de joindre le canal de mise à jour.');
    return;
  }
  if (!info.newer) {
    if (manual) toast('Tu as déjà la dernière version (' + info.current + ').');
    pendingUpdate = null;
    updateBanners();
    return;
  }
  pendingUpdate = info;
  updateBanners();
  if (manual) toast('Version ' + (info.versionName || '') + ' disponible.');
}

/* ===========================================================
   BANDEAUX D'ÉTAT
   =========================================================== */
let pendingUpdate = null;

function updateBanners() {
  // pas de garde ici : un bandeau doit pouvoir apparaître après le démarrage
  // (mise à jour détectée plus tard, autorisation accordée en cours de route)
  const box = $('#banners');
  if (!box) return;
  const st = Store.get();
  const out = [];
  // une nouvelle version prête à installer : c'est le premier message à voir
  if (pendingUpdate && Update.wanted(pendingUpdate)) {
    out.push('<div class="banner update"><div class="ic">⬆️</div><div><b>Version ' +
      escapeHtml(pendingUpdate.versionName || '') + ' disponible</b><br>' +
      'Mise à jour sans réinstaller : tes réveils et tes statistiques restent.' +
      '</div><button class="btn small" id="banner-update">Mettre à jour</button>' +
      '<button class="btn small ghost" id="banner-skip">Plus tard</button></div>');
  }
  if (!Notify.isStandalone() && !deferredInstall) {
    out.push('<div class="banner warn"><div class="ic">📲</div><div><b>Installe l\'app</b><br>' +
      (Notify.isIOS() ? 'Safari → Partager → « Sur l\'écran d\'accueil ».' : 'Menu ⋮ → « Installer l\'application ».') +
      '</div></div>');
  }
  const perm = Notify.permission();
  if (perm === 'default' && st.alarms.some(a => a.enabled)) {
    out.push('<div class="banner red"><div class="ic">🔔</div><div><b>Autorise les notifications</b><br>' +
      'Sans elles, Gawa ne peut pas t\'appeler si l\'app est en arrière-plan.' +
      '</div><button class="btn small" id="banner-notif">Autoriser</button></div>');
  }
  if (perm === 'denied') {
    out.push('<div class="banner warn"><div class="ic">🔕</div><div><b>Notifications bloquées</b><br>' +
      'Réactive-les dans les réglages du navigateur pour cette page.</div></div>');
  }
  if (!st.alarms.some(a => a.enabled)) {
    out.push('<div class="banner"><div class="ic">😴</div><div><b>Aucun réveil actif</b><br>' +
      'Active un réveil pour que Gawa puisse te sortir du lit.</div></div>');
  }
  box.innerHTML = out.join('');
  const bu = $('#banner-update');
  if (bu) bu.onclick = async () => {
    bu.textContent = 'Téléchargement…';
    bu.disabled = true;
    const r = await Update.install(pendingUpdate);
    toast(r.message, 4200);
    if (!r.ok) { bu.textContent = 'Mettre à jour'; bu.disabled = false; }
  };
  const bs = $('#banner-skip');
  if (bs) bs.onclick = () => {
    Update.skip(pendingUpdate && pendingUpdate.versionName);
    pendingUpdate = null;
    updateBanners();
  };
  const bn = $('#banner-notif');
  if (bn) bn.onclick = async () => {
    await Notify.requestPermission();
    updateBanners(); renderSettings();
  };
}

/* ===========================================================
   PLANIFICATION
   =========================================================== */
function startTicker() {
  if (tickHandle) clearInterval(tickHandle);
  tickHandle = setInterval(tick, 5000);
  tick();
}

async function tick() {
  if (ticking) return;
  ticking = true;
  try {
    const st = Store.get();
    if (Ring.isOpen()) return;
    const now = new Date();
    const hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const dayKey = now.toDateString();

    for (const a of st.alarms) {
      if (!a.enabled) continue;
      if (a.time !== hm) continue;
      if (a.lastFiredDay === dayKey && a.lastFired === hm) continue;
      if (a.days && a.days.length && !a.days.includes(now.getDay())) continue;

      a.lastFired = hm;
      a.lastFiredDay = dayKey;
      if (!a.days || !a.days.length) a.enabled = false;   // réveil unique
      Store.save();
      renderAlarms();
      fire(a);
      break;
    }
  } finally { ticking = false; }
}

async function fire(alarm) {
  await Sound.unlock();
  Sound.setVolume(Store.get().settings.volume);
  Notify.show('Réveil Gawa — ' + (alarm.label || 'Debout'),
    'Je suis là. Réponds si tu veux dormir en paix.', { tag: 'moussa-alarm' });
  Ring.start(alarm, () => { renderAll(); });
}

/* ===========================================================
   PONT ANDROID NATIF (APK)
   =========================================================== */
export function isNative() {
  return !!(window.Native && typeof window.Native.setAlarms === 'function');
}

/** envoie les réveils au système Android : ils sonneront écran éteint */
function syncNative() {
  if (!isNative()) return;
  try {
    const st = Store.get();
    const list = st.alarms.map((a, i) => {
      const [h, m] = a.time.split(':').map(Number);
      return { id: i + 1, hour: h, minute: m, label: a.label || 'Réveil', days: (a.days || []).join(','), enabled: !!a.enabled, sound: a.sound || 'soft' };
    });
    window.Native.setAlarms(JSON.stringify(list));
  } catch (e) { /* ignore */ }
}

/** notifications de secours + periodic sync pour chaque réveil actif */
async function scheduleNotifications() {
  const st = Store.get();
  if (Notify.permission() !== 'granted') return;
  const active = st.alarms.filter(a => a.enabled).slice(0, 3);
  for (const a of active) {
    const when = Store.nextOccurrence(a).getTime();
    if (when - Date.now() < 23 * 3600 * 1000) {
      Notify.scheduleFallback(a, when);
    }
  }
  Notify.registerPeriodicSync();
}

/* ===========================================================
   ONBOARDING
   =========================================================== */
let onbStep = 0;
function openOnboarding() {
  const st = Store.get();
  $('#onb').classList.add('on');
  $('#onb-name').value = st.name || 'Moussa';
  const d = new Date(); d.setHours(d.getHours() + 1, 30, 0, 0);
  $('#onb-time').value = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  onbStep = 0;
  showOnbStep(0);
}

function showOnbStep(i) {
  onbStep = Math.max(0, Math.min(3, i));
  $$('.onb-step').forEach(s => s.classList.toggle('on', +s.dataset.step === onbStep));
  $$('#onb-dots i').forEach((d, k) => d.classList.toggle('on', k === onbStep));
  $('#onb-back').classList.toggle('hidden', onbStep === 0);
  $('#onb-next').textContent = onbStep === 3 ? 'C\'est parti' : 'Continuer';
}

function bindOnboarding() {
  $('#onb-next').onclick = () => {
    if (onbStep < 3) { showOnbStep(onbStep + 1); Sound.ui.step(); return; }
    if (!$('#onb-ack').checked) {
      toast('Coche « J\'ai compris » pour continuer.');
      $('#onb-ack').focus();
      return;
    }
    finishOnboarding();
  };
  $('#onb-back').onclick = () => showOnbStep(onbStep - 1);
  $('#onb-ack').onchange = () => Sound.ui.tap();

  $('#onb-sound').onclick = async () => {
    await Sound.unlock();
    Sound.ui.ok();
    Voice.silence();
  Voice.say('Voilà ma voix. Je suis Gawa, et je ne te lâcherai pas.', {
      voice: 'deep', settings: Store.get().settings, duck: false
    });
    $('#onb-sound').classList.add('ok');
    $('#onb-sound').textContent = '🔊 Son activé';
  };
  $('#onb-notif').onclick = async () => {
    const p = await Notify.requestPermission();
    $('#onb-notif').textContent = p === 'granted' ? '🔔 Notifications autorisées' : '🔔 Non autorisées';
    $('#onb-notif').classList.toggle('ok', p === 'granted');
  };
  $('#onb-full').onclick = () => {
    flashInstall();
  };
}

function flashInstall() {
  if (deferredInstall) { deferredInstall.prompt(); return; }
  modal('Ajouter à l\'écran d\'accueil',
    Notify.isIOS()
      ? '<p class="small">Safari → bouton <b>Partager</b> ⬆️ → <b>« Sur l\'écran d\'accueil »</b> → Ajouter.</p>'
      : '<p class="small">Chrome → menu <b>⋮</b> → <b>Installer l\'application</b>.</p>' +
        '<p class="small muted">Si tu ne vois pas l\'option, c\'est que l\'app est déjà installée ou que le navigateur ne le permet pas.</p>');
}

function finishOnboarding() {
  const st = Store.get();
  st.onboarded = true;
  st.name = ($('#onb-name').value || 'Moussa').trim() || 'Moussa';
  const time = $('#onb-time').value || '06:30';
  if (st.alarms.length) st.alarms[0].time = time;
  else st.alarms.push(Store.newAlarm({ time }));
  st.alarms[0].enabled = true;
  Store.save();
  $('#onb').classList.remove('on');
  renderAll();
  Sound.ui.done();
  Voice.silence();
  Voice.say('Parfait ' + st.name + '. Ton réveil est prêt. À demain matin.', {
    voice: 'deep', settings: st.settings, duck: false
  });
  scheduleNotifications();
}

/* ===========================================================
   SERVICE WORKER
   =========================================================== */
async function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol === 'file:') return;   // service worker impossible en local file://
  try {
    swReg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    swReg.addEventListener('updatefound', () => {
      const w = swReg.installing;
      if (!w) return;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) {
          toast('Nouvelle version prête. Ferme et rouvre l\'app.');
        }
      });
    });
  } catch (e) {
    /* hors-ligne indisponible : l'app marche quand même */
  }
}

/* ===========================================================
   OUTILS UI
   =========================================================== */
let toastTimer = null;
function toast(msg, ms = 2400) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

function modal(title, html, actions) {
  const box = $('#modal-box');
  box.innerHTML = '<h3>' + title + '</h3>' + (html || '');
  const row = document.createElement('div');
  row.className = 'row';
  row.style.marginTop = '16px';
  row.style.gap = '10px';
  (actions || [{ label: 'Fermer', cls: 'primary', fn: closeModal }]).forEach(a => {
    const b = document.createElement('button');
    b.className = 'btn ' + (a.cls || '');
    b.style.flex = '1';
    b.textContent = a.label;
    b.onclick = () => { a.fn && a.fn(); };
    row.appendChild(b);
  });
  box.appendChild(row);
  $('#modal').classList.add('on');
}
function closeModal() { $('#modal').classList.remove('on'); }
function confirmBox(title, text, okLabel, fn) {
  modal(title, '<p class="small">' + text + '</p>', [
    { label: 'Annuler', cls: '', fn: closeModal },
    { label: okLabel, cls: 'danger', fn: () => { closeModal(); fn(); } }
  ]);
}
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* raccourcis clavier pour tester sur ordinateur */
document.addEventListener('keydown', e => {
  if (e.altKey && e.key.toLowerCase() === 't') launchTest();
});

/* API exposée pour les tests et le dépannage */
/* ===========================================================
   TA VOIX — enregistrer, écouter, garder, utiliser
   =========================================================== */
const MV_SLOTS = [
  { key: 'sonnerie', label: 'Ma sonnerie', note: 'ce que tu entends quand le réveil sonne' },
  { key: 'replique', label: 'Ma réplique', note: 'ta voix qui te parle au réveil' },
  { key: 'vannes', label: 'Mes vannes', note: 'une vanne dite par toi, à la place de l\'alarme' }
];

let mvCtrl = null;
let mvRaf = null;
let mvPending = null;
let mvCurrent = 'sonnerie';

function bindMyVoice() {
  const box = $('#mv-slots');
  if (!box) return;

  const renderSlots = async () => {
    const ks = await MyVoice.keys();
    box.innerHTML = MV_SLOTS.map(sl => {
      const has = ks.includes(sl.key);
      return '<div class="mv-slot" data-k="' + sl.key + '">' +
        '<div class="txt"><b>' + sl.label + '</b><span>' + sl.note + '</span></div>' +
        '<span class="state ' + (has ? 'ok' : '') + '">' + (has ? 'enregistrée' : '—') + '</span>' +
        (has ? '<button class="btn small" data-play="' + sl.key + '">▶</button>' +
               '<button class="btn small danger" data-del="' + sl.key + '">✕</button>'
             : '<button class="btn small" data-rec="' + sl.key + '">●</button>') +
        '</div>';
    }).join('');

    box.querySelectorAll('[data-play]').forEach(b => b.onclick = async () => {
      await MyVoice.play(b.dataset.play, false);
      toast('Lecture de « ' + b.dataset.play + ' ».', 1500);
    });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      await MyVoice.remove(b.dataset.del);
      renderSlots();
      toast('Enregistrement supprimé.');
    });
    box.querySelectorAll('[data-rec]').forEach(b => b.onclick = () => startRec(b.dataset.rec));

    const useBox = $('#mv-use');
    if (useBox) useBox.checked = st().settings.useMyVoice === true;
    const info = $('#mv-info');
    if (info) {
      info.textContent = !MyVoice.supported()
        ? 'Ce navigateur ne permet pas l\'enregistrement. Sur Android, ouvre l\'application (pas le navigateur).'
        : (ks.length
          ? 'Enregistré sur ce téléphone. Rien n\'est envoyé nulle part.'
          : 'Appuie sur ● pour enregistrer. Autorise le micro quand Android le demande.');
    }
  };

  const st = () => Store.get();

  const startRec = async key => {
    mvCurrent = key;
    try {
      mvCtrl = await MyVoice.start();
    } catch (e) {
      toast('Micro refusé ou indisponible : ' + (e && e.message ? e.message : 'inconnu'), 4000);
      return;
    }
    if (mvRaf) cancelAnimationFrame(mvRaf);
    const bar = $('#mv-meter-bar'), meter = $('#mv-meter');
    if (meter) meter.classList.remove('hidden');
    const tick = () => {
      if (!mvCtrl) return;
      const v = mvCtrl.level();
      if (bar) bar.style.width = Math.round(v * 100) + '%';
      mvRaf = requestAnimationFrame(tick);
    };
    tick();
    const rec = $('#mv-rec'), stop = $('#mv-stop');
    if (rec) rec.classList.add('hidden');
    if (stop) stop.classList.remove('hidden');
    const info = $('#mv-info');
    if (info) info.textContent = 'Enregistrement… parle normalement, puis appuie sur ■ Arrêter.';
    // 20 s maximum : au-delà, ce n'est plus une sonnerie
    setTimeout(() => { if (mvCtrl) stopRec(); }, 20000);
  };

  const stopRec = async () => {
    if (!mvCtrl) return;
    const c = mvCtrl; mvCtrl = null;
    if (mvRaf) cancelAnimationFrame(mvRaf);
    const taken = await c.stop();
    const meter = $('#mv-meter'), rec = $('#mv-rec'), stop = $('#mv-stop');
    if (meter) meter.classList.add('hidden');
    if (rec) rec.classList.remove('hidden');
    if (stop) stop.classList.add('hidden');
    if (!taken.blob || taken.blob.size < 1200 || taken.ms < 600) {
      toast('Trop court : recommence et parle au moins une seconde.', 3500);
      return;
    }
    mvPending = taken;
    const wrap = $('#mv-preview-wrap');
    if (wrap) wrap.classList.remove('hidden');
    const info = $('#mv-info');
    if (info) info.textContent = 'Prise de ' + MyVoice.secs(taken.ms) + '. Écoute, puis garde ou refais.';
    // écoute immédiate
    const o = await MyVoice.get('__preview');
    const url = URL.createObjectURL(taken.blob);
    const a = new Audio(url);
    a.play().catch(() => {});
    void o;
  };

  const r = $('#mv-rec'), s2 = $('#mv-stop');
  if (r) r.onclick = () => startRec('sonnerie');
  if (s2) s2.onclick = () => stopRec();

  const keep = $('#mv-keep');
  if (keep) keep.onclick = async () => {
    if (!mvPending) return;
    await MyVoice.save(mvCurrent, mvPending.blob);
    // on note aussi la durée, pour l'affichage
    const box2 = $('#mv-preview-wrap');
    if (box2) box2.classList.add('hidden');
    mvPending = null;
    await renderSlots();
    toast('Gardé : « ' + mvCurrent + ' ». Tu l\'entendras au réveil.', 3200);
  };
  const again = $('#mv-again');
  if (again) again.onclick = () => {
    mvPending = null;
    const box2 = $('#mv-preview-wrap');
    if (box2) box2.classList.add('hidden');
    startRec(mvCurrent);
  };
  const listen = $('#mv-listen');
  if (listen) listen.onclick = () => {
    if (!mvPending) return;
    const url = URL.createObjectURL(mvPending.blob);
    const a = new Audio(url);
    a.play().catch(() => {});
  };
  const useBox = $('#mv-use');
  if (useBox) useBox.onchange = e => {
    st().settings.useMyVoice = e.target.checked; Store.save();
    toast(e.target.checked ? 'Ta voix sera utilisée au réveil.' : 'Retour à la voix du réveil.');
  };

  renderSlots();
}

window.MOUSSA = {
  native: isNative, syncNative, isNative,
  render: () => { try { renderAll(); updateBanners(); } catch (e) { console.error(e); } },
  version: VERSION,
  state: () => Store.get(),
  start: (cfg) => Ring.start(Object.assign(Store.newAlarm(), cfg || {}), () => renderAll()),
  /** pour les tests et le diagnostic : joue UN défi précis, sans hasard */
  startWith: (ch, cfg) => {
    const alarm = Object.assign(Store.newAlarm(), cfg || {});
    alarm.challengeCount = 1;
    Ring.start(alarm, () => renderAll(), [ch]);
  },
  stop: () => Ring.stopIfOpen(),
  ring: Ring,
  store: Store,
  checkUpdates: (manual) => checkUpdate(!!manual),
  pending: () => pendingUpdate,
  challenges: Ch,
  dialog: Dialog,       // les conversations (langue, crush, anges, DM) + le sac à vannes
  zingers: () => Dialog.zingerLine('vache', Store.get().name),
  voice: Voice          // exposé pour le diagnostic (voix, clips, canal)
};
