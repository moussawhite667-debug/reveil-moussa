/* ===========================================================
   notify.js — permissions, notifications, periodic sync, wake lock
   =========================================================== */

export function notificationsSupported() {
  return 'Notification' in window;
}

export function permission() {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

export async function requestPermission() {
  if (!notificationsSupported()) return 'unsupported';
  try {
    const p = await Notification.requestPermission();
    return p;
  } catch (e) {
    return 'denied';
  }
}

/** notification locale depuis la page (quand l'app est en arrière-plan) */
export async function show(title, body, opts = {}) {
  const reg = await registration();
  if (reg && permission() === 'granted') {
    try {
      await reg.showNotification(title, Object.assign({
        body,
        icon: './icons/icon-192.png',
        badge: './icons/icon-96.png',
        tag: 'moussa-alarm',
        renotify: true,
        requireInteraction: true,
        vibrate: [400, 180, 400, 700],
        data: { url: './index.html?ring=1' },
        actions: [{ action: 'open', title: 'J\'arrive' }]
      }, opts));
      return true;
    } catch (e) { /* continue */ }
  }
  // repli sans service worker
  try {
    new Notification(title, { body, icon: './icons/icon-192.png', tag: 'moussa-alarm' });
    return true;
  } catch (e) { return false; }
}

export async function registration() {
  if (!('serviceWorker' in navigator)) return null;
  try { return await navigator.serviceWorker.getRegistration(); } catch (e) { return null; }
}

/** demande un réveil de secours au service worker */
export async function scheduleFallback(alarm, when) {
  const reg = await registration();
  if (!reg || !reg.active) return false;
  reg.active.postMessage({ type: 'SCHEDULE', alarm: { label: alarm.label, when } });
  return true;
}

export async function cancelFallback() {
  const reg = await registration();
  if (reg && reg.active) reg.active.postMessage({ type: 'CANCEL' });
}

/** Periodic Background Sync (Chrome Android, app installée) */
export async function registerPeriodicSync() {
  const reg = await registration();
  if (!reg || !('periodicSync' in reg)) return false;
  try {
    const status = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (status.state !== 'granted') return false;
    await reg.periodicSync.register('moussa-check', { minInterval: 15 * 60 * 1000 });
    return true;
  } catch (e) { return false; }
}

/* ---------- affichage & verrouillage ---------- */
export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
         window.matchMedia('(display-mode: fullscreen)').matches ||
         navigator.standalone === true;
}

export function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
         (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

let lock = null;
export async function keepAwake(on = true) {
  if (!('wakeLock' in navigator)) return false;
  try {
    if (on) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
      return true;
    }
    if (lock) { await lock.release(); lock = null; }
  } catch (e) { return false; }
  return false;
}

/** vrai dans l'APK Android (pont javascript) */
export function isNative() {
  return !!(window.Native && typeof window.Native.setAlarms === 'function');
}

/** dans l'APK, même si le pont principal a été coupé par le contrôle de signature */
export function isAndroid() {
  return !!(window.NativeSec || window.Native);
}

export function nativePermissions() {
  if (!isNative()) return { exact: true, battery: true };
  let exact = true, battery = true;
  try { exact = !!window.Native.canScheduleExact(); } catch (e) {}
  try { battery = !!window.Native.isIgnoringBatteryOptimizations(); } catch (e) {}
  return { exact, battery };
}

export function nativeSecurity() {
  if (!isAndroid()) return null;
  try {
    const raw = window.NativeSec && window.NativeSec.securityReport
      ? window.NativeSec.securityReport()
      : window.Native.securityReport();
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

export function requestExactAlarm() {
  try { window.Native.askExactAlarmPermission(); } catch (e) {}
}
export function requestBatteryExemption() {
  try { window.Native.askBatteryOptimization(); } catch (e) {}
}
export function requestNativeNotifications() {
  try { window.Native.askNotificationPermission(); } catch (e) {}
}

export function capabilities() {
  return {
    sw: 'serviceWorker' in navigator,
    notif: notificationsSupported(),
    perm: permission(),
    vibrate: !!navigator.vibrate,
    wakeLock: 'wakeLock' in navigator,
    audio: !!(window.AudioContext || window.webkitAudioContext),
    speech: 'speechSynthesis' in window,
    mic: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    recognition: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    standalone: isStandalone(),
    ios: isIOS(),
    periodicSync: 'serviceWorker' in navigator && 'PeriodicSyncManager' in window,
    installPrompt: false,
    native: isNative()
  };
}

/** environnement : utilisé dans les réglages pour rassurer l'utilisateur */
export function envReport() {
  const c = capabilities();
  return [
    { k: 'Application installée', v: c.standalone, ok: c.standalone },
    { k: 'Service worker (hors-ligne)', v: c.sw, ok: c.sw },
    { k: 'Notifications', v: c.perm, ok: c.perm === 'granted' },
    { k: 'Moteur audio', v: c.audio, ok: c.audio },
    { k: 'Voix française', v: c.speech, ok: c.speech },
    { k: 'Micro', v: c.mic, ok: c.mic },
    { k: 'Vibreur', v: c.vibrate, ok: c.vibrate },
    { k: 'Écran maintenu allumé', v: c.wakeLock, ok: c.wakeLock },
    { k: 'Tâches de fond', v: c.periodicSync, ok: c.periodicSync },
    { k: 'Version Android native', v: c.native ? 'oui' : 'web', ok: c.native }
  ];
}
