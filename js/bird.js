/* ===========================================================
   bird.js — le perroquet de Moussa
   -----------------------------------------------------------
   Le perroquet ne sert à rien, et c'est exactement pour ça qu'il
   fonctionne. Il ne fait pas gagner, il humilie après coup :

     1. Il parle à la place de Moussa : Moussa fait la voix grave,
        le perroquet la voix aiguë.
     2. Il répète mal la phrase, en criant, et se trompe.
     3. Après l'échec il commente, et son commentaire est enregistré
        dans les statistiques du matin.

   Le mécanisme de réveil est là : il faut articuler la phrase à
   voix haute pendant que le perroquet hurle par-dessus. Le cerveau
   ne peut pas rester dans un demi-sommeil pendant qu'il parle.
   =========================================================== */

import * as Store from './store.js';
import * as Ch from './challenges.js';

/* phrases que le perroquet escamote : il en change un mot, toujours pareil */
export const TONGUE_TWISTERS = [
  'Moussa débout comme un douze',
  'Le père Noël coincé dans la cheminée',
  'Je suis réveillé et je ne me rendors pas',
  'Trois petits chats sous la couette',
  'Le réveil est mon ennemi et je le vaincs',
  'Debout debout debout, la journée m\'attend'
];

/* ce qu'il hurle par-dessus, et ce qu'il valide */
export const PARROT_NOISES = [
  'Ho ho ho, aide-moi !',
  'Mais qui es-tu, toi ?',
  'Je l\'ai fait dans mes plumes !',
  'Habitante de la nuit !',
  'Répète après moi, imbécile !',
  'Wesh, c\'est quoi ce réveil ?'
];

/* ses commentaires d'après-défi, quand la personne s'est ratée */
export const PARROT_SASS = [
  'Il a pondu un œuf.',
  'Il s\'est endormi en vol.',
  'Cage fermée, cerveau absent.',
  'Il a répété de travers.',
  'Même moi j\'articule mieux.',
  'Il a becqueté sa couette.',
  'Deux neurones, un seul réveillé.'
];

/* ses rares félicitations, quand c'est bien passé */
export const PARROT_GOOD = [
  'Bon. Il a presque fini.',
  'Correct. Je ne le dirai pas deux fois.',
  'Bien articulé, pour un humain.'
];

/* ------------------------------------------------------------------
   Réglages : le perroquet peut être coupé, il est bavard
   ------------------------------------------------------------------ */
export function enabled(state) {
  return !(state && state.settings && state.settings.parrot === false);
}

/* ------------------------------------------------------------------
   LE DÉFI
   ------------------------------------------------------------------
   La personne doit dire la phrase à voix haute. La reconnaissance
   vocale écoute, mais le perroquet crie en même temps : la barre de
   validation ne se débloque que si la phrase est reconnue malgré le
   bruit. La difficulté règle le seuil et l'espacement des cris.
   ------------------------------------------------------------------ */
export function parrotChallenge(diff = 2, state = null) {
  const d = Math.max(1, Math.min(5, diff));
  const phrase = Ch.pick(TONGUE_TWISTERS);

  // plus c'est dur, moins le perroquet laisse de répit
  const gap = Math.max(1100, 3000 - d * 380);       // ms entre deux cris
  const need = d <= 2 ? 1 : d <= 4 ? 2 : 3;         // combien de fois la dire

  return {
    type: 'parrot',
    category: 'parrot',
    q: 'Répète après le perroquet : « ' + phrase + ' »',
    answer: phrase,
    phrase,
    gap,
    need,
    parrot: enabled(state)
  };
}

/** un cri du perroquet, pour l'affichage et la voix */
export function noise() {
  return Ch.pick(PARROT_NOISES);
}

/** son commentaire, choisi selon la réussite */
export function comment(ok) {
  return Ch.pick(ok ? PARROT_GOOD : PARROT_SASS);
}

/* ------------------------------------------------------------------
   LE VERDICT
   ------------------------------------------------------------------
   Comparaison tolérante : la reconnaissance vocale écrit mal, et le
   perroquet couvre la moitié des mots. On exige donc un nombre de
   mots justes, pas la phrase exacte.
   ------------------------------------------------------------------ */
function words(s) {
  return Ch.normalize(s).split(' ').filter(w => w.length > 2);
}

export function scores(phrase, said) {
  const want = words(phrase);
  const got = words(said);
  if (!want.length || !got.length) return 0;
  let hits = 0;
  want.forEach(w => {
    if (got.some(g => g === w || g.includes(w) || w.includes(g))) hits++;
  });
  return hits / want.length;
}

/** le seuil baisse quand c'est difficile : le perroquet crie plus fort */
export function threshold(d) {
  return d <= 2 ? 0.55 : d <= 3 ? 0.62 : d <= 4 ? 0.7 : 0.78;
}

export function judge(phrase, said, d) {
  return scores(phrase, said) >= threshold(d);
}

/* ------------------------------------------------------------------
   CE QU'IL RETIENT
   ------------------------------------------------------------------
   Ses moqueries sont enregistrées avec les matins : le cerveau peut
   s'en servir pour juger la qualité du réveil.
   ------------------------------------------------------------------ */
export function remember(ok) {
  try {
    const st = Store.get();
    if (!st.stats.parrot) st.stats.parrot = { craques: 0, reussites: 0, last: null };
    if (ok) st.stats.parrot.reussites++;
    else st.stats.parrot.craques++;
    st.stats.parrot.last = new Date().toISOString();
    Store.save();
  } catch (e) { /* jamais bloquant */ }
}

/** petit résumé pour l'écran d'activité */
export function summary(state) {
  const p = (state.stats && state.stats.parrot) || { craques: 0, reussites: 0 };
  const total = p.craques + p.reussites;
  return {
    craques: p.craques,
    reussites: p.reussites,
    total,
    verdict: total === 0
      ? 'Le perroquet n\'a encore rien vu.'
      : p.craques > p.reussites
        ? 'Le perroquet se moque souvent de toi.'
        : 'Le perroquet commence à te respecter.'
  };
}
