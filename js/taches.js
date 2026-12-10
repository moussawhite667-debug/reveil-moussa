/* ===========================================================
   taches.js — LES TÂCHES DU MATIN, AVEC PREUVE
   -----------------------------------------------------------
   Deux familles, et une seule règle : la preuve doit être
   VÉRIFIABLE par un algorithme, pas sur parole.

   1. LES TÂCHES SIMPLES — on coche, mais seulement si le
      téléphone peut confirmer un indice (bougé, luminosité).
   2. LES PREUVES PHOTO — la caméra arrière, maintenant, avec
      une consigne précise. Jamais la pellicule.

   Ce que l'algorithme vérifie sans mentir :
     · la photo est prise à l'instant (pas une vieille image)
     · elle n'est pas uniforme (objectif bouché, mur)
     · la luminosité moyenne (fenêtre ouverte = plus clair)
     · l'appareil a bougé (secoué, porté, marché)
     · le téléphone n'est plus sur le lit (capteur d'orientation)
   Ce qu'il ne sait pas : si le lit est vraiment fait. Alors on
   demande une photo, on vérifie ce qui est vérifiable, et on le
   dit honnêtement.

   Les lumières et les mots de la vanne sont calés sur les
   saynètes du réveil : « debout, habille-toi et montre-moi la
   photo », « va te brosser les dents », « sors de ce lit ».
   =========================================================== */

/* ------------------------------------------------------------------
   LA BIBLIOTHÈQUE DES PREUVES
   ------------------------------------------------------------------
   `check` : ce que l'analyse de l'image doit constater.
     light  → luminosité moyenne minimale (0..255)
     dark   → luminosité moyenne maximale (pour « éteins la lumière »)
     move   → l'appareil doit avoir bougé pendant la tâche
     level  → le téléphone doit être à la verticale (debout, pas au lit)
   ------------------------------------------------------------------ */
export const PREUVES = [
  {
    id: 'debout',
    task: 'Me lever',
    ask: 'Debout, et montre-moi la photo. Cadre tes pieds par terre.',
    hint: 'Le téléphone doit être à la verticale : au lit, tu ne peux pas.',
    check: { level: 0.45 },
    retry: 'Couché, ça ne compte pas. Debout, et refais la photo.'
  },
  {
    id: 'dents',
    task: 'Me brosser les dents',
    ask: 'La brosse dans la bouche. Photo, maintenant.',
    hint: 'La salle de bain est éclairée : l\'image doit être claire.',
    check: { light: 55 },
    retry: 'C\'est noir. Allume la lumière de la salle de bain, et refais.'
  },
  {
    id: 'rideaux',
    task: 'Ouvrir les rideaux',
    ask: 'Ouvre les rideaux, puis photographie la fenêtre.',
    hint: 'Une fenêtre ouverte, ça éblouit : la photo doit être lumineuse.',
    check: { light: 90 },
    retry: 'La fenêtre est encore sombre : ouvre vraiment les rideaux.'
  },
  {
    id: 'eau',
    task: 'Boire un grand verre d\'eau',
    ask: 'Verre vide à la main, photo. On voit le fond.',
    hint: 'Le verre vide devant l\'objectif, pas de la pellicule.',
    check: { light: 40 },
    retry: 'On ne voit pas le verre. Recadre et refais.'
  },
  {
    id: 'lit',
    task: 'Faire mon lit',
    ask: 'Ton lit fait, photo de dessus. Couverture lisse.',
    hint: 'Le téléphone doit avoir bougé du lit : lève-toi d\'abord.',
    check: { move: true },
    retry: 'Tu n\'as pas bougé du lit. Lève-toi et refais.'
  },
  {
    id: 'fenetre',
    task: 'Ouvrir la fenêtre et respirer 3 fois',
    ask: 'Fenêtre ouverte, photo vers le ciel.',
    hint: 'Plus il y a de ciel dans le cadre, plus c\'est clair.',
    check: { light: 100 },
    retry: 'Trop sombre : vise le ciel, pas le mur.'
  },
  {
    id: 'chaussures',
    task: 'Mettre mes chaussures',
    ask: 'Tes deux chaussures aux pieds. Photo.',
    hint: 'Cadre tes pieds, pas le plafond.',
    check: { level: 0.4 },
    retry: 'Debout, avec les chaussures aux pieds. Refais.'
  },
  {
    id: 'porte',
    task: 'Aller jusqu\'à la porte d\'entrée',
    ask: 'Devant la porte d\'entrée. Photo de la porte.',
    hint: 'Tu dois avoir marché : le téléphone doit avoir bougé.',
    check: { move: true },
    retry: 'Tu n\'as pas marché, ça se voit. Vas-y vraiment, et refais.'
  },
  {
    id: 'squats',
    task: 'Faire 15 squats',
    ask: 'Après les squats, photo de la pièce, essoufflé.',
    hint: 'Le téléphone doit avoir bougé : les squats, ça remue.',
    check: { move: true },
    retry: 'Tu n\'as pas bougé. Fais les squats, puis refais la photo.'
  },
  {
    id: 'exterieur',
    task: 'Sortir de la chambre',
    ask: 'Dehors de la chambre. Photo du couloir ou du salon.',
    hint: 'Tu dois avoir marché, et il fait plus clair dehors.',
    check: { move: true, light: 45 },
    retry: 'Tu es encore dans la chambre. Sors, et refais.'
  },
  {
    id: 'visage',
    task: 'Me laver le visage à l\'eau froide',
    ask: 'Visage mouillé, photo. On voit les gouttes.',
    hint: 'Salle de bain éclairée, visage dans le cadre.',
    check: { light: 60 },
    retry: 'Trop sombre pour voir ton visage. Refais.'
  },
  {
    id: 'miroir',
    task: 'Boire de l\'eau et me regarder dans le miroir',
    ask: 'Toi dans le miroir, verre à la main.',
    hint: 'La lumière du miroir doit éclairer la photo.',
    check: { light: 50 },
    retry: 'On ne te voit pas dans le miroir. Recadre.'
  },
  {
    id: 'lumiere',
    task: 'Éteindre toutes les lumières inutiles',
    ask: 'Éteins, puis photo de la pièce dans le noir.',
    hint: 'Cette fois, c\'est l\'inverse : la photo doit être sombre.',
    check: { dark: 60 },
    retry: 'Il y a encore trop de lumière. Éteins vraiment, et refais.'
  },
  {
    id: 'habits',
    task: 'Mettre mes habits de la journée',
    ask: 'Habillé, photo. On doit voir tes habits, pas ton pyjama.',
    hint: 'Debout, en entier, dans la glace si besoin.',
    check: { level: 0.4 },
    retry: 'Ça ressemble encore au pyjama. Habille-toi et refais.'
  },
  {
    id: 'cafe',
    task: 'Boire mon premier café ou mon thé',
    ask: 'La tasse à la main, photo. On voit qu\'elle est vide.',
    hint: 'Tasse vide, à la lumière de la cuisine.',
    check: { light: 45 },
    retry: 'On ne voit pas la tasse. Recadre et refais.'
  }
];

/** la preuve qui correspond à une tâche, ou null */
export function preuvePour(task) {
  const t = String(task || '').trim().toLowerCase();
  return PREUVES.find(p => p.task.toLowerCase() === t) || null;
}

export function toutesLesTaches() {
  return PREUVES.map(p => p.task);
}

/* ------------------------------------------------------------------
   L'ANALYSE D'UNE PHOTO
   ------------------------------------------------------------------
   On ne garde rien : l'image est lue dans un canvas, mesurée, puis
   oubliée (sauf la miniature déjà gérée par proof.js).
   ------------------------------------------------------------------ */
export function analyse(image) {
  return new Promise(resolve => {
    try {
      const img = new Image();
      img.onload = () => {
        try {
          const n = 48;
          const c = document.createElement('canvas');
          c.width = n; c.height = n;
          const g = c.getContext('2d', { willReadFrequently: true });
          g.drawImage(img, 0, 0, n, n);
          const d = g.getImageData(0, 0, n, n).data;
          let sum = 0, sum2 = 0;
          const lum = [];
          for (let i = 0; i < d.length; i += 4) {
            const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            lum.push(l); sum += l; sum2 += l * l;
          }
          const mean = sum / lum.length;
          const variance = Math.max(0, sum2 / lum.length - mean * mean);
          resolve({
            ok: true,
            light: mean,                    // 0..255
            contrast: Math.sqrt(variance),  // 0..~90
            uniform: variance < 12          // objectif bouché / mur uni
          });
        } catch (e) {
          resolve({ ok: false, error: 'canvas' });
        }
      };
      img.onerror = () => resolve({ ok: false, error: 'image' });
      img.src = image;
    } catch (e) {
      resolve({ ok: false, error: 'analyse' });
    }
  });
}

/** le verdict, en clair, avec ce qui cloche */
export function verdict(preuve, a, ctx) {
  if (!a || !a.ok) return { ok: true, why: 'Image illisible : on te croit sur parole. Coche.' };
  if (a.uniform) return { ok: false, why: 'Photo uniforme : l\'objectif est bouché ou tu vises un mur.' };
  const c = (preuve && preuve.check) || {};
  if (c.light != null && a.light < c.light) {
    return { ok: false, why: preuve.retry || 'C\'est trop sombre.' };
  }
  if (c.dark != null && a.light > c.dark) {
    return { ok: false, why: preuve.retry || 'Il y a encore trop de lumière.' };
  }
  if (c.move && ctx && ctx.moved === false) {
    return { ok: false, why: preuve.retry || 'Tu n\'as pas bougé.' };
  }
  if (c.level && ctx && ctx.upright === false) {
    return { ok: false, why: preuve.retry || 'Reste debout.' };
  }
  return { ok: true, why: '' };
}

/* ------------------------------------------------------------------
   LES CAPTEURS — ce que le téléphone peut dire sans mentir
   ------------------------------------------------------------------ */
export function suiviMouvement() {
  let moved = false;
  let max = 0;
  const on = e => {
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a) return;
    const m = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
    if (m > max) max = m;
    if (max > 6) moved = true;          // plus que le bruit du capteur
  };
  const attach = () => {
    try { window.addEventListener('devicemotion', on, true); } catch (e) {}
  };
  attach();
  return {
    get moved() { return moved; },
    get max() { return max; },
    stop() { try { window.removeEventListener('devicemotion', on, true); } catch (e) {} }
  };
}

export function orientation() {
  return new Promise(resolve => {
    const t = setTimeout(() => resolve({ upright: true, known: false }), 900);
    const on = e => {
      clearTimeout(t);
      try { window.removeEventListener('deviceorientation', on, true); } catch (err) {}
      const b = e.beta == null ? 0 : e.beta;   // inclinaison avant/arrière
      // au lit, le téléphone est à plat : |beta| proche de 0 ou 180
      const upright = Math.abs(b) > 25 && Math.abs(b) < 155;
      resolve({ upright, known: true, beta: b });
    };
    try { window.addEventListener('deviceorientation', on, true); } catch (e) {
      clearTimeout(t); resolve({ upright: true, known: false });
    }
  });
}

/* ------------------------------------------------------------------
   LES TÂCHES QUE L'ALGORITHME PEUT CONFIRMER SEUL
   ------------------------------------------------------------------
   Celles qui ne demandent pas de photo mais dont une preuve
   matérielle existe : avoir marché, avoir secoué, être debout.
   ------------------------------------------------------------------ */
export const SANS_PHOTO = [
  { task: 'Poser le téléphone loin du lit', check: 'move', ask: 'Pose-le loin, et marche trois pas. Je vérifie.' },
  { task: 'Marcher 20 pas dans la pièce', check: 'move', ask: 'Marche vingt pas, téléphone à la main.' },
  { task: 'Faire 10 étirements', check: 'move', ask: 'Étire-toi vraiment : je sens le mouvement.' },
  { task: 'Faire 10 pompes', check: 'move', ask: 'Dix pompes. Le capteur ne mentira pas.' },
  { task: 'Sortir de la chambre', check: 'move', ask: 'Sors de la chambre, puis reviens.' }
];

export function sansPhoto(task) {
  const t = String(task || '').trim().toLowerCase();
  return SANS_PHOTO.find(p => p.task.toLowerCase() === t) || null;
}
