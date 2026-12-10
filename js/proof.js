/* ===========================================================
   proof.js — la photo comme preuve d'une tâche
   -----------------------------------------------------------
   Certaines tâches du matin sont impossibles à faire au lit :
   elles demandent une photo prise au moment du défi (caméra
   arrière, pas la pellicule). La photo reste sur l'appareil,
   elle n'est jamais envoyée.
   =========================================================== */

/** tâches qui exigent une preuve photo (texte exact de DEFAULT_TASKS) */
export const NEEDS_PROOF = [
  'Me lever',
  'Boire un grand verre d\'eau',
  'Me brosser les dents',
  'Ouvrir les rideaux',
  'Poser le téléphone loin du lit',
  'Me laver le visage à l\'eau froide',
  'Faire mon lit',
  'Mettre mes chaussures',
  'Ouvrir la fenêtre et respirer 3 fois',
  'Boire mon premier café ou mon thé',
  'Prendre ma douche',
  'Sortir de la chambre',
  'Aller jusqu\'à la porte d\'entrée',
  'Faire 15 squats',
  'Faire 10 pompes',
  'Regarder par la fenêtre et décrire le temps',
  'Mettre mes habits de la journée',
  'Marcher 20 pas dans la pièce',
  'Boire de l\'eau et me regarder dans le miroir',
  'Éteindre toutes les lumières inutiles',
  'Me lever',
  'Faire mon lit'
];

/** toutes les tâches, pour l'écran de réglages */
export function proofList(tasks) {
  return tasks.filter(t => NEEDS_PROOF.includes(t));
}

export function needsProof(task) {
  return NEEDS_PROOF.includes(task);
}

function camError(err) {
  const n = (err && err.name) || '';
  if (n === 'NotAllowedError' || n === 'SecurityError') {
    return 'Accès caméra refusé. Autorise la caméra puis réessaie.';
  }
  if (n === 'NotFoundError' || n === 'OverconstrainedError') {
    return 'Aucune caméra utilisable sur cet appareil.';
  }
  if (n === 'NotReadableError') {
    return 'La caméra est occupée par une autre application.';
  }
  return 'Caméra indisponible.';
}

/**
 * Ouvre la caméra et attend la photo.
 * @returns {Promise<string>} une data-URL JPEG (miniature, gardée en mémoire)
 */
export function capture({ maxWidth = 640, quality = 0.72 } = {}) {
  return new Promise(async (resolve, reject) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      reject(new Error('Caméra non disponible ici.'));
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false
      });
    } catch (e) { reject(new Error(camError(e))); return; }

    // interface : aperçu plein cadre + bouton
    const wrap = document.createElement('div');
    wrap.className = 'proofwrap';
    wrap.innerHTML =
      '<div class="proofcard">' +
        '<video class="proofvideo" autoplay playsinline muted></video>' +
        '<p class="proofhint">Cadre ce que tu viens de faire, puis appuie.</p>' +
        '<div class="proofbtns">' +
          '<button class="btn ghost" id="proof-cancel">Annuler</button>' +
          '<button class="btn primary" id="proof-shot">Prendre la photo</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);

    const video = wrap.querySelector('.proofvideo');
    video.srcObject = stream;
    try { await video.play(); } catch (e) { /* autoplay déjà autorisé par le geste */ }

    const close = () => {
      try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
      wrap.remove();
    };

    wrap.querySelector('#proof-cancel').onclick = () => { close(); reject(new Error('annulé')); };
    wrap.querySelector('#proof-shot').onclick = () => {
      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 720;
      const scale = Math.min(1, maxWidth / vw);
      const c = document.createElement('canvas');
      c.width = Math.round(vw * scale);
      c.height = Math.round(vh * scale);
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      let url = '';
      try { url = c.toDataURL('image/jpeg', quality); } catch (e) {}
      close();
      if (url) resolve(url); else reject(new Error('Photo impossible.'));
    };
  });
}

/** le HTML d'une vignette de preuve */
export function thumbHTML(url) {
  return url ? '<img class="proofthumb" src="' + url + '" alt="Preuve">' : '';
}
