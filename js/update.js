/* ===========================================================
   update.js — la mise à jour qui ne demande aucune réinstallation
   -----------------------------------------------------------
   L'app installée interroge un fichier stable (latest.json) publié à
   chaque version. Si la version distante est plus récente, elle propose
   de télécharger l'APK et ouvre l'installateur Android par-dessus
   l'ancienne application : réveils, réglages et statistiques sont
   conservés.

   Deux conditions pour que ça marche, et elles sont tenues côté CI :
     · le même certificat de signature à chaque compilation ;
     · un versionCode qui ne fait que monter.
   =========================================================== */

import * as Store from './store.js';
import { trustedUrl } from './secure.js';

const CHANNEL = 'https://github.com/moussawhite667-debug/reveil-moussa/releases/download/latest/latest.json';
const APK_URL = 'https://github.com/moussawhite667-debug/reveil-moussa/releases/download/latest/reveil-moussa.apk';
const LAST_CHECK = 'reveil-moussa:lastUpdateCheck';
const SKIPPED = 'reveil-moussa:skippedVersion';

/** l'app tourne-t-elle dans l'APK (pont natif présent) ? */
export function isNative() {
  return !!(window.Native && typeof window.Native.installUpdate === 'function');
}

export function currentVersion() {
  return (window.MOUSSA && window.MOUSSA.version) || '0.0.0';
}

function versionCode() {
  try {
    const n = window.Native && window.Native.versionCode ? window.Native.versionCode() : 0;
    return parseInt(n, 10) || 0;
  } catch (e) { return 0; }
}

function skipped() {
  try { return localStorage.getItem(SKIPPED) || ''; } catch (e) { return ''; }
}

export function skip(versionName) {
  try { localStorage.setItem(SKIPPED, String(versionName || '')); } catch (e) {}
}

/** interroge le canal ; renvoie null en cas de problème réseau */
export async function check() {
  try { localStorage.setItem(LAST_CHECK, String(Date.now())); } catch (e) {}
  const res = await fetch(CHANNEL + '?t=' + Date.now(), { cache: 'no-store' });
  if (!res.ok) return null;
  let info;
  try { info = await res.json(); } catch (e) { return null; }
  if (!info || !info.versionCode) return null;

  const mine = versionCode();
  // sans pont natif (version web), on se fie au numéro de version
  const newer = mine
    ? info.versionCode > mine
    : String(info.versionName || '') !== currentVersion();

  // une mise à jour ne vient que de nos propres canaux : tout le reste est refusé
  const apk = info.apk || APK_URL;
  if (!trustedUrl(apk)) return null;

  return Object.assign({}, info, {
    newer,
    current: currentVersion(),
    currentCode: mine,
    apk
  });
}

/** la dernière vérification date de plus de N heures ? */
export function due(hours = 12) {
  try {
    const t = parseInt(localStorage.getItem(LAST_CHECK) || '0', 10);
    return !t || (Date.now() - t) > hours * 3600 * 1000;
  } catch (e) { return true; }
}

/**
 * Télécharge et installe. Dans l'APK, on passe par le pont natif : c'est lui
 * qui ouvre le vrai installateur Android (le navigateur ne peut pas le faire).
 * @returns {Promise<{ok:boolean, message:string}>}
 */
export async function install(info) {
  if (!info || !info.apk) return { ok: false, message: 'Aucune mise à jour à installer.' };
  // dernière barrière avant de confier une adresse au système
  if (!trustedUrl(info.apk)) return { ok: false, message: 'Adresse de mise à jour refusée.' };

  if (isNative()) {
    try {
      window.Native.installUpdate(info.apk, String(info.versionName || ''));
      return { ok: true, message: 'Téléchargement lancé. Android prendra le relais.' };
    } catch (e) {
      return { ok: false, message: 'Android a refusé le téléchargement.' };
    }
  }

  // version web : on ouvre le lien, le navigateur fait le reste
  try {
    window.open(info.apk, '_blank');
    return { ok: true, message: 'Téléchargement ouvert dans le navigateur.' };
  } catch (e) {
    return { ok: false, message: 'Impossible d\'ouvrir le lien.' };
  }
}

/** vrai si l'utilisateur n'a pas demandé à ignorer cette version */
export function wanted(info) {
  if (!info || !info.newer) return false;
  return skipped() !== String(info.versionName || '');
}
