/* ===========================================================
   bird.js — le perroquet de Moussa
   -----------------------------------------------------------
   Le perroquet ne sert à rien, et c'est exactement pour ça qu'il
   fonctionne. Il ne fait pas gagner, il humilie après coup :

     0. Il est LÀ tout le temps, sur son perchoir, en grand, et il
        a son humeur. On peut le caresser, lui donner une graine,
        l'asticoter : il répond, et il s'en souvient.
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
import * as Dialog from './dialog.js';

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

/* ==================================================================
   L'HUMEUR
   ------------------------------------------------------------------
   Un perroquet qui dit toujours la même chose n'est pas un perroquet,
   c'est une sonnerie. Il enregistre donc ses interactions et sa
   mauvaise humeur monte quand on le réveille / le secoue, descend
   quand on le caresse / le nourrit, et il redevient acariâtre avec
   le temps qui passe. moods : endormi, jaloux, excite, fache, vaniteux,
   blase, curieux.
   ================================================================== */
export const MOODS = {
  endormi:  { face: '😴', label: 'endormi',  cry: 'Zzz… zzz…' },
  curieux:  { face: '🦜', label: 'curieux',  cry: 'Hein ? Quoi ?' },
  excite:   { face: '🤩', label: 'excité',   cry: 'WOOOH ! WOOOH !' },
  jaloux:   { face: '😤', label: 'jaloux',   cry: 'Et moi ? Et moi ?' },
  fache:    { face: '😠', label: 'fâché',    cry: 'SCRRR ! ARRÊTE !' },
  vaniteux: { face: '😎', label: 'vaniteux', cry: 'Je suis le plus beau.' },
  blase:    { face: '😑', label: 'blasé',    cry: 'Bof. Encore toi.' }
};

const FACES = ['🦜', '🦜', '🦜', '🤩', '😤', '😠', '😴', '😎', '😑'];

/* ce qu'il répond quand on le touche — la réponse dépend de son humeur */
const REACT = {
  pet: {
    endormi:  ['… cinq minutes.', 'Zzz… gratte encore.'],
    curieux:  ['Oui ? Caresse acceptée.', 'Encore derrière la tête.'],
    excite:   ['OUIII ! Encore ! Encore !', 'WOOOH ! Ça chatouille !'],
    jaloux:   ['Pourquoi moi et pas lui ?', '… bon. Touche. Mais doucement.'],
    fache:    ['PAS TOUCHE.', 'Tu as du culot, dis donc.'],
    vaniteux: ['Caresse bien méritée.', 'Tu as raison de m\'admirer.'],
    blase:    ['Mouais.', 'Ça ne me fait ni chaud ni froid.']
  },
  feed: {
    endormi:  ['… graine ? … graine.', 'Gniii. Réveil par le ventre.'],
    curieux:  ['Une graine ? Bon. Tu es quelqu\'un de bien.'],
    excite:   ['GRAINE ! GRAINE ! GRAINE !', 'WOOOH ! Encore une !'],
    jaloux:   ['Une graine pour moi ? … Je t\'aime bien, finalement.'],
    fache:    ['Je la mange, mais je ne te pardonne pas.'],
    vaniteux: ['Évidemment que je mérite une graine.'],
    blase:    ['Tu te rattrapes. Continue.']
  },
  tease: {
    endormi:  ['Hé ! Je dormais !', 'Qui ose ?!'],
    curieux:  ['Oh ! Tu me cherches ?'],
    excite:   ['AAAAH ! ENCORE !', 'WOOOH ! Plus fort !'],
    jaloux:   ['Tu me provoques ?!'],
    fache:    ['SCRRRR ! ÇA SUFFIT !', 'Je te préviens, j\'ai un bec.'],
    vaniteux: ['On ne touche pas le plumage du maître.'],
    blase:    ['… sérieusement ?']
  }
};

/* ------------------------------------------------------------------
   Réglages : le perroquet peut être coupé, il est bavard
   ------------------------------------------------------------------ */
export function enabled(state) {
  return !(state && state.settings && state.settings.parrot === false);
}

/* ------------------------------------------------------------------
   SON ÉTAT, PERSISTANT
   ------------------------------------------------------------------ */
export function state() {
  try {
    const st = Store.get();
    if (!st.perroquet || typeof st.perroquet !== 'object') {
      st.perroquet = {
        amitie: 50,            // 0 : il te déteste — 100 : il te supporte
        caresses: 0, graines: 0, taquineries: 0,
        mood: 'curieux', last: Date.now(), said: '…'
      };
    }
    const p = st.perroquet;
    p.amitie = Math.max(0, Math.min(100, Number(p.amitie) || 0));
    return p;
  } catch (e) {
    return { amitie: 50, caresses: 0, graines: 0, taquineries: 0, mood: 'curieux', last: Date.now(), said: '…' };
  }
}

/** humeur calculée : l'amitié décide, le temps qui passe rend acariâtre */
export function moodOf(p) {
  const q = p || state();
  const idle = (Date.now() - (q.last || 0)) / 60000;      // minutes
  if (idle > 180) return 'endormi';
  if (q.amitie >= 88) return 'excite';
  if (q.amitie >= 74) return 'vaniteux';
  if (q.amitie >= 52) return 'curieux';
  if (q.amitie >= 36) return 'blase';
  if (q.amitie >= 20) return 'jaloux';
  return 'fache';
}

export function face(mood) {
  return (MOODS[mood] || MOODS.curieux).face;
}

/** pour un écran qui bouge : une tête au hasard parmi la collection */
export function randomFace() {
  return FACES[Math.floor(Math.random() * FACES.length)];
}

/* ------------------------------------------------------------------
   L'INTERACTION — caresser, nourrir, asticoter
   ------------------------------------------------------------------
   Renvoie { mood, phrase, amitie, gift } . `gift` est le nom de la
   récompense quand il consent à la donner (graine, plume, scoop).
   ------------------------------------------------------------------ */
export function touch(kind) {
  const p = state();
  const k = (kind === 'pet' || kind === 'feed' || kind === 'tease') ? kind : 'pet';
  const m = moodOf(p);
  const before = p.amitie;

  if (k === 'pet')      { p.caresses++;   p.amitie += 6; }
  if (k === 'feed')     { p.graines++;    p.amitie += 14; }
  if (k === 'tease')    { p.taquineries++; p.amitie -= 11; }

  p.amitie = Math.max(0, Math.min(100, p.amitie));
  const after = moodOf(p);
  p.mood = after;
  p.last = Date.now();

  // la réponse dépend de l'humeur D'AVANT, pas d'après : il réagit à la
  // personne qu'il était quand on l'a touché.
  const bank = REACT[k][m] || REACT[k].curieux;
  const said = Ch.pick(bank);
  p.said = said;
  try { Store.save(); } catch (e) {}

  // de temps en temps il donne quelque chose : une graine, une plume, un scoop
  let gift = null;
  if (Math.random() < 0.28) {
    gift = Ch.pick(k === 'tease'
      ? ['un coup de bec', 'une menace de procès', 'un regard noir']
      : ['une graine de poche', 'une plume de beauté', 'un scoop sur le réveil']);
  }

  return {
    kind: k, mood: after, face: face(after), label: MOODS[after].label,
    phrase: said, amitie: p.amitie, delta: p.amitie - before, gift,
    caresses: p.caresses, graines: p.graines, taquineries: p.taquineries
  };
}

/* ce qu'il dit quand Moussa se rate — ou réussit */
export function comment(ok) {
  // une fois sur deux, la vanne vient du sac : elle tourne, elle ne se répète pas
  if (!ok && Math.random() < 0.5) {
    const lvl = Store.get().settings.zingLevel || 2;
    return Dialog.zingerBag.next(lvl >= 3 ? 'mechante' : lvl === 2 ? 'vache' : 'doux');
  }
  return Ch.pick(ok ? PARROT_GOOD : PARROT_SASS);
}

/* ------------------------------------------------------------------
   LE DÉFI
   ------------------------------------------------------------------
   La personne doit dire la phrase à voix haute. La reconnaissance
   vocale écoute, mais le perroquet crie en même temps : la barre de
   validation ne se débloque que si la phrase est reconnue malgré le
   bruit. La difficulté règle le seuil et l'espacement des cris.
   ------------------------------------------------------------------ */
export function parrotChallenge(diff = 2, state_ = null) {
  const d = Math.max(1, Math.min(5, diff));
  const phrase = Ch.pick(TONGUE_TWISTERS);

  // plus c'est dur, moins le perroquet laisse de répit
  const gap = Math.max(1100, 3000 - d * 380);       // ms entre deux cris
  const need = d <= 2 ? 1 : d <= 4 ? 2 : 3;         // combien de fois la dire
  const p = state();

  return {
    type: 'parrot',
    category: 'parrot',
    q: 'Répète après le perroquet : « ' + phrase + ' »',
    answer: phrase,
    phrase,
    gap,
    need,
    parrot: enabled(state_),
    mood: moodOf(p),
    amitie: p.amitie
  };
}

/** un cri du perroquet, pour l'affichage et la voix */
export function noise() {
  return Ch.pick(PARROT_NOISES);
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
    // se faire réveiller par un humain qui raconte n'importe quoi fatigue
    const p = state();
    p.amitie = Math.max(0, Math.min(100, p.amitie + (ok ? 4 : -3)));
    p.last = Date.now();
    Store.save();
  } catch (e) { /* jamais bloquant */ }
}

/** petit résumé pour l'écran d'activité */
export function summary(state_) {
  const st = state_ || Store.get();
  const p = (st.stats && st.stats.parrot) || { craques: 0, reussites: 0 };
  const total = p.craques + p.reussites;
  const q = state();
  return {
    craques: p.craques,
    reussites: p.reussites,
    total,
    amitie: q.amitie,
    mood: moodOf(q),
    verdict: total === 0
      ? 'Le perroquet n\'a encore rien vu.'
      : p.craques > p.reussites
        ? 'Le perroquet se moque souvent de toi.'
        : 'Le perroquet commence à te respecter.'
  };
}


/* ==================================================================
   LE PERROQUET DESSINÉ
   ------------------------------------------------------------------
   Un emoji géant ne montre rien : il n'a pas de paupières, pas de
   crête, pas de bec qui s'ouvre. Ce perroquet-là est en SVG, donc
   tout répond : il cligne, il hurle bec ouvert, sa crête se hérisse
   quand il est fâché, son œil se ferme quand il dort.
   ================================================================== */
export function svgParrot(mood, cls) {
  const m = MOODS[mood] ? mood : 'curieux';
  return '' +
'<svg class="birdsvg mood-' + m + (cls ? ' ' + cls : '') + '" viewBox="0 0 100 100" aria-hidden="true">' +
  '<ellipse class="b-shadow" cx="50" cy="94" rx="21" ry="3.4"/>' +
  // queue
  '<g class="b-tail">' +
    '<path d="M36 66 C26 78 22 88 24 94 C32 90 38 80 42 72 Z" fill="#1f7a45"/>' +
    '<path d="M40 68 C33 80 31 89 33 95 C39 90 44 80 47 73 Z" fill="#2f9c58"/>' +
  '</g>' +
  // corps
  '<g class="b-body">' +
    '<ellipse cx="50" cy="62" rx="23" ry="25" fill="#3fbf6f"/>' +
    '<ellipse cx="45" cy="64" rx="15" ry="19" fill="#57d98a"/>' +
    '<ellipse cx="53" cy="72" rx="14" ry="13" fill="#f4d35e" opacity=".9"/>' +
    // aile
    '<g class="b-wing">' +
      '<path d="M58 48 C72 52 78 64 74 78 C66 74 58 66 55 55 Z" fill="#2f9c58"/>' +
      '<path d="M62 58 C70 62 73 70 71 77 C65 73 61 66 60 60 Z" fill="#1f7a45"/>' +
    '</g>' +
    // pattes
    '<path d="M45 84 l-1 8 M45 92 l-5 3 M45 92 l5 3" stroke="#8a5a2b" stroke-width="2.6" stroke-linecap="round" fill="none"/>' +
    '<path d="M56 84 l1 8 M57 92 l-5 3 M57 92 l5 3" stroke="#8a5a2b" stroke-width="2.6" stroke-linecap="round" fill="none"/>' +
  '</g>' +
  // tête
  '<g class="b-head">' +
    // crête : 3 plumes
    '<g class="b-crest">' +
      '<path d="M46 22 C45 13 46.5 7 50 3.5 C51 11 50.6 17 50 23 Z" fill="#f26b3a"/>' +
      '<path d="M51 21 C52.5 12 56 6.5 61 5 C59 12 56 17 54 22 Z" fill="#e2522b"/>' +
      '<path d="M42.5 24 C37.5 16.5 36.5 10 38 5.5 C41.5 12 44 18.5 44.5 23 Z" fill="#f26b3a"/>' +
    '</g>' +
    '<circle cx="53" cy="36" r="17" fill="#57d98a"/>' +
    '<circle cx="50" cy="33" r="13" fill="#6ee79e"/>' +
    // joue blanche
    '<ellipse cx="62" cy="42" rx="8.5" ry="7" fill="#f6fff8" opacity=".9"/>' +
    // œil
    '<circle class="b-eyeball" cx="62" cy="33" r="6.2" fill="#fffdf5" stroke="#1b2b21" stroke-width=".8"/>' +
    '<g class="b-iris">' +
      '<circle cy="33.2" cx="63" r="3.1" fill="#20242b"/>' +
      '<circle cy="31.9" cx="64" r="1" fill="#fff"/>' +
    '</g>' +
    // paupières et sourcil (l'humeur)
    '<g class="b-lids">' +
      '<path class="b-lid" d="M56 33 q6.2 -6.4 12.4 0" fill="#57d98a" stroke="none"/>' +
      '<path class="b-brow" d="M55.4 27.2 q6.6 -3.4 13 0" stroke="#1d3b2a" stroke-width="2.1" fill="none" stroke-linecap="round"/>' +
    '</g>' +
    // bec : dessus fixe, dessous qui s'ouvre
    '<path class="b-beak-up" d="M66 36 C74 35 79 39 78 44 C74 42 69 41 66 41 Z" fill="#3a3f47"/>' +
    '<path class="b-beak-up" d="M66 36 C70 36 72 37 73 39 C70 39 67.5 39.5 66 40 Z" fill="#565c66"/>' +
    '<g class="b-jaw"><path class="b-beak-low" d="M66 41.6 C71 41.6 75.5 43.5 76.5 46.5 C71.5 46.5 67.5 45.5 65.6 44 Z" fill="#2c3037"/></g>' +
  '</g>' +
  // ce qu'il a dans le bec / au-dessus
  '<text class="b-z" x="74" y="24" font-size="12" font-weight="800" fill="#cfe8ff">z</text>' +
  '<text class="b-heart" x="20" y="26" font-size="13">♥</text>' +
  '<text class="b-spark" x="78" y="60" font-size="12">✦</text>' +
'</svg>';
}


/* ==================================================================
   LE PERROQUET DE PLEIN ÉCRAN
   ------------------------------------------------------------------
   L'autre perroquet (svgParrot) est un compagnon de poche : petit,
   de profil. Celui-ci est cadré serré, face à toi, et il remplit
   l'écran du défi : la crête dépasse, le bec t'arrive dessus, les
   sourcils sont froncés. preserveAspectRatio="slice" fait le cadrage
   comme une affiche — l'oiseau est coupé, pas rétréci.
   ================================================================== */
export function svgParrotFront(mood, cls) {
  const m = MOODS[mood] ? mood : 'fache';
  return '' +
'<svg class="birdfront mood-' + m + (cls ? ' ' + cls : '') + '" viewBox="0 0 100 100" ' +
  'preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + '<g transform="translate(0,8)">' +
  // corps (il occupe le bas, coupé par le cadre)
  '<g class="f-body">' +
    '<path d="M6 104 C6 78 24 62 50 62 C76 62 94 78 94 104 Z" fill="#3fbf6f"/>' +
    '<ellipse cx="50" cy="96" rx="22" ry="20" fill="#f4d35e" opacity=".92"/>' +
    '<path d="M15 78 C24 96 30 104 34 110 L8 110 Z" fill="#2f9c58"/>' +
    '<path d="M85 78 C76 96 70 104 66 110 L92 110 Z" fill="#2f9c58"/>' +
  '</g>' +
  // crête : trois plumes qui dépassent du cadre
  '<g class="f-crest">' +
    '<path d="M44 20 C40 6 42 -2 50 -6 C51 4 52 12 52 21 Z" fill="#f26b3a"/>' +
    '<path d="M53 19 C56 4 62 -2 70 -4 C66 6 62 14 59 21 Z" fill="#e2522b"/>' +
    '<path d="M39 22 C31 10 28 2 30 -4 C36 6 40 14 43 21 Z" fill="#f26b3a"/>' +
  '</g>' +
  // tête
  '<g class="f-head">' +
    '<circle cx="50" cy="46" r="38" fill="#46c878"/>' +
    '<circle cx="50" cy="42" r="33" fill="#6ee79e"/>' +
    // le masque clair autour des yeux
    '<ellipse cx="50" cy="44" rx="29" ry="23" fill="#f7fff9" opacity=".95"/>' +
    // sourcils froncés
    '<g class="f-brows">' +
      '<path d="M20 30 C30 22 44 24 49 32 C40 30 29 30 21 35 Z" fill="#183a26"/>' +
      '<path d="M80 30 C70 22 56 24 51 32 C60 30 71 30 79 35 Z" fill="#183a26"/>' +
    '</g>' +
    // yeux
    '<g class="f-eyes">' +
      '<ellipse cx="36" cy="42.5" rx="9.2" ry="10.2" fill="#ffffff" stroke="#1b2b21" stroke-width="1.4"/>' +
      '<ellipse cx="64" cy="42.5" rx="9.2" ry="10.2" fill="#ffffff" stroke="#1b2b21" stroke-width="1.4"/>' +
      '<g class="f-pupils">' +
        '<circle cx="37.5" cy="43.8" r="4.7" fill="#171a1f"/>' +
        '<circle cx="62.5" cy="43.8" r="4.7" fill="#171a1f"/>' +
        '<circle cx="39.2" cy="42" r="1.5" fill="#fff"/>' +
        '<circle cx="64.2" cy="42" r="1.5" fill="#fff"/>' +
      '</g>' +
      '<g class="f-lids">' +
        '<path d="M25.5 40 q10.5 -12 21 0 Z" fill="#6ee79e"/>' +
        '<path d="M53.5 40 q10.5 -12 21 0 Z" fill="#6ee79e"/>' +
      '</g>' +
    '</g>' +
    // bec : le dessus, puis la mâchoire qui claque
    '<path class="f-beak-top" d="M50 50 C62 50 70 58 68 68 C62 64 55 62 50 62 C45 62 38 64 32 68 C30 58 38 50 50 50 Z" fill="#ffb02e"/>' +
    '<path class="f-beak-top" d="M50 50 C56 50 60 53 62 57 C57 55 53 54 50 54 C47 54 43 55 38 57 C40 53 44 50 50 50 Z" fill="#ffc861"/>' +
    '<g class="f-jaw">' +
      '<path d="M33 68 C40 64 45 63 50 63 C55 63 60 64 67 68 C64 78 57 83 50 83 C43 83 36 78 33 68 Z" fill="#c9463a"/>' +
      '<ellipse cx="50" cy="76" rx="10" ry="5" fill="#ff5b6e"/>' +
    '</g>' +
    // les caroncules rouges sous le bec
    '<g class="f-wattle">' +
      '<path d="M42 62 C39 70 40 76 44 78 C46 72 46 66 45 62 Z" fill="#e04b5a"/>' +
      '<path d="M58 62 C61 70 60 76 56 78 C54 72 54 66 55 62 Z" fill="#e04b5a"/>' +
    '</g>' +
    // le grain de beauté de la joue
    '<circle class="f-mole" cx="22" cy="56" r="2.6" fill="#2a2e35"/>' +
  '</g>' +
  '<text class="f-spark" x="84" y="24" font-size="9">✦</text>' +
  '<text class="f-spark2" x="12" y="18" font-size="7">✦</text>' +
  '<text class="f-z" x="78" y="30" font-size="11" font-weight="800" fill="#5f7ea8">z</text>' +
  '</g>' +
'</svg>';
}
