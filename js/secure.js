/* ===========================================================
   secure.js — les garde-fous de la version finale
   -----------------------------------------------------------
   Rien de spectaculaire, mais tout ce qui manquait :
     · un hachage des sauvegardes (repérer une modification) ;
     · une limite de taille avant d'importer un fichier ;
     · la vérification qu'une adresse de mise à jour est bien la nôtre ;
     · le verrouillage de l'affichage dans les aperçus de tâches.

   Aucune donnée ne quitte l'appareil : ce module ne fait que
   refuser ce qui est douteux.
   =========================================================== */

/** domaines autorisés pour une mise à jour (rien d'autre n'est accepté) */
const TRUSTED = [
  'github.com',
  'objects.githubusercontent.com',
  'github-releases.githubusercontent.com'
];

/** l'adresse de l'APK pointe-t-elle vers un domaine de confiance ? */
export function trustedUrl(url) {
  try {
    const u = new URL(String(url));
    if (u.protocol !== 'https:') return false;
    return TRUSTED.some(d => u.hostname === d || u.hostname.endsWith('.' + d));
  } catch (e) { return false; }
}

/** au-delà, le fichier est refusé (une sauvegarde fait quelques kilo-octets) */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

/**
 * Empreinte FNV-1a d'une chaîne : suffit pour détecter une sauvegarde
 * abîmée ou modifiée à la main. Ce n'est pas une signature, et ce n'est
 * pas présenté comme telle.
 */
export function fingerprint(text) {
  let h = 0x811c9dc5;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
}

/** emballe une sauvegarde avec son empreinte */
export function wrapExport(obj, version) {
  const body = JSON.stringify(obj);
  return JSON.stringify({
    app: 'reveil-moussa',
    schema: 1,
    version: version || '',
    at: new Date().toISOString(),
    fingerprint: fingerprint(body),
    data: obj
  }, null, 2);
}

/**
 * Lit une sauvegarde en refusant tout ce qui est douteux.
 * @returns {{ok:boolean, data?:object, message:string}}
 */
export function readImport(text) {
  if (typeof text !== 'string') return { ok: false, message: 'Fichier illisible.' };
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, message: 'Fichier trop volumineux.' };

  let parsed;
  try { parsed = JSON.parse(text); }
  catch (e) { return { ok: false, message: 'Ce fichier n\'est pas une sauvegarde valide.' }; }

  // ancien format : un objet avec des réveils, sans enveloppe ni empreinte.
  // On l'accepte pour ne pas perdre les sauvegardes déjà faites, mais on le dit.
  if (parsed && parsed.alarms && !parsed.data && !parsed.app) {
    if (!Array.isArray(parsed.alarms)) return { ok: false, message: 'Sauvegarde incomplète.' };
    return { ok: true, data: parsed, message: 'Ancienne sauvegarde importée (non vérifiable).' };
  }

  if (!parsed || parsed.app !== 'reveil-moussa' || !parsed.data) {
    return { ok: false, message: 'Ce fichier ne vient pas de Réveil Moussa.' };
  }
  if (parsed.fingerprint !== fingerprint(JSON.stringify(parsed.data))) {
    return { ok: false, message: 'Sauvegarde modifiée ou abîmée : import refusé.' };
  }
  const d = parsed.data;
  if (!d.alarms || !Array.isArray(d.alarms)) {
    return { ok: false, message: 'Sauvegarde incomplète.' };
  }
  return { ok: true, data: d, message: 'Sauvegarde vérifiée et importée.' };
}

/**
 * Nettoie une chaîne venue de l'extérieur avant de la réafficher.
 * (l'app échappe déjà, ceci est la ceinture en plus des bretelles)
 */
export function safeText(s, max = 200) {
  return String(s == null ? '' : s)
    .replace(/[<>&"'`]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]))
    .slice(0, max);
}

/** l'app tourne-t-elle dans un cadre (aperçu, iframe) ? */
export function inFrame() {
  try { return window.self !== window.top; } catch (e) { return true; }
}
