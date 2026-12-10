# Réveil Moussa — v1.1 · PWA + Android

**En ligne :** https://moussawhite667-debug.github.io/reveil-moussa/
**APK (Android) :** https://github.com/moussawhite667-debug/reveil-moussa/releases/latest

[![PWA](https://github.com/moussawhite667-debug/reveil-moussa/actions/workflows/pwa-pages.yml/badge.svg)](https://github.com/moussawhite667-debug/reveil-moussa/actions/workflows/pwa-pages.yml)
[![APK](https://github.com/moussawhite667-debug/reveil-moussa/actions/workflows/apk.yml/badge.svg)](https://github.com/moussawhite667-debug/reveil-moussa/actions/workflows/apk.yml)

L'alarme qui refuse de se couper tant que tu n'as pas relevé ses défis : **18 catégories**
de défis, **5 niveaux** de difficulté (dont chrono et pénalités), jusqu'à **12 défis** par
réveil, **32 tâches du matin** prêtes à l'emploi.
Voix française **grave et imposante**, installable sur l'écran d'accueil, fonctionne **hors-ligne**.
Et un **projet Android natif** qui sonne écran éteint, application fermée.

---

## 🦜 Le perroquet

Inspiré d'un réveil vu sur TikTok : un perroquet qui crie par-dessus la voix de
Moussa et se moque quand on se rate.

Le mécanisme de réveil est précis, et ce n'est pas l'humour :

1. **Le défi force à parler à voix haute.** On ne peut pas articuler une phrase
   en restant dans le demi-sommeil.
2. **Le perroquet crie pendant ce temps** — un cri toutes les 1,1 à 3 secondes
   selon la difficulté — avec une voix aiguë (pitch 1,5) et rapide.
3. **Il faut être reconnu malgré le bruit.** La reconnaissance vocale doit
   identifier la phrase alors que le perroquet la couvre. Le seuil monte avec la
   difficulté (55 % → 78 % des mots justes).
4. **Il répète mal, exprès** : « Ho ho ho, aide-moi ! », « Habitante de la nuit ! »,
   « Wesh, c'est quoi ce réveil ? »
5. **Après l'échec, il commente** : « Il a pondu un œuf. », « Deux neurones, un
   seul réveillé. » — et ses moqueries sont enregistrées.

**C'est une affiche.** Cadré serré, face à toi : la crête dépasse du cadre, les
sourcils sont froncés, le bec t'arrive dessus et il claque quand il crie. La
phrase du défi s'affiche en gros titre au-dessus de lui — plus de bulle de
question, plus d'horloge : l'écran entier est le défi. On répète avec un seul
gros bouton « RÉPÈTE ».

**On répond à la voix, partout.** Calcul, culture générale, heure, code, mots,
traduction, séquences : tous les défis à réponse libre ouvrent le micro tout
seuls. Le clavier reste en secours (« Valider au clavier »), jamais imposé.

**Il répond.** Pendant son défi, le perroquet occupe la
place de l'horloge et la moitié de l'écran, sur son perchoir. On peut:

Il n'y a plus de boutons autour de lui : on répète, ou il se moque. Taper sur
l'oiseau le calme deux secondes et demie — le temps de placer la phrase.

Il a une humeur (endormi, curieux, excité, jaloux, fâché, vaniteux, blasé) qui
monte et descend avec ce qu'on lui fait : elle change son visage, ses cris et
ses réponses. On le retrouve sur l'écran **Activité**, avec sa jauge d'amitié,
et il dort quand on ne s'occupe pas de lui depuis trois heures.

Réglable dans **Réglages → Le perroquet**. Coupé, le défi devient un simple
« dis-le à voix haute ». Ses craquages entrent dans le score du matin, à moitié
du poids d'une erreur : ce n'est pas grave, mais ça veut dire qu'on n'articulait
pas encore.

## 🔊 La voix, réglée comme un canal

Ce qui a été corrigé en v1.13.0 :

- **une seule voix** : elle est choisie une fois (français, masculine, la moins
  métallique) et ne change plus d'une phrase à l'autre — c'était ça, le robot ;
- **plus de chevauchement** : la question attend que la voix de lancement ait
  fini (avant, un minuteur la posait à 5,2 s, en plein milieu) ;
- **le perroquet a sa vraie voix** : 9 de ses répliques sont enregistrées, et il
  n'utilise plus jamais la voix de Moussa ; s'il n'a pas de clip, il crie à
  l'écran sans parler plutôt que d'ajouter une deuxième voix ;
- **il baisse la sonnerie** le temps de son cri (elle passe à 18 % sous la voix).

Un seul son parlé à la fois, et une seule chose à la fois :

1. **l'énoncé du défi** d'abord — il a la parole, un verrou l'empêche d'être
   coupé par autre chose ;
2. **les clips enregistrés** de Moussa pour ce qu'il connaît (« Combien font »,
   les chiffres, les opérateurs), la synthèse du téléphone uniquement pour les
   morceaux manquants — jamais les deux pour le même mot ;
3. **la vanne** (« faux ») attend la fin de l'énoncé ;
4. **le perroquet** crie à l'écran pendant ce temps, mais se tait quand la voix
   parle : il ne double plus la question.

Avant, la question, la réplique de lancement et le cri du perroquet partaient
ensemble : on n'entendait rien. Le canal vocal (`js/voice.js`) numérote chaque
prise de parole ; toute nouvelle réplique invalide la précédente.

## 🗣 La conversation

Inspirée d'une alarme portugaise vue sur TikTok : l'alarme n'attend pas une
réponse, elle **discute** — et elle gagne.

    « Debout. Cours de portugais, là, maintenant. »
    « Ta gueule et réponds. "oui", en portugais. Vite vite vite. »
    « SIM. Ha ha. Tu t'es pris pour Ronaldo ou quoi ? »
    « Allez, je te coupe l'alarme. Ciao. »

Le mécanisme, dans l'ordre : elle **annonce** sans laisser respirer, elle
**coupe la parole** si on proteste, elle **presse** (« vite vite vite », 3 à 6
secondes pour répondre), elle **se moque** quand on trouve, et elle **raccroche**
au nez. Deux silences d'affilée et elle laisse tomber — comme dans la vidéo.

Aucune IA : c'est un **graphe de dialogue**. Chaque réplique est un nœud avec
trois sorties (juste / faux / silence), et l'humeur monte d'un cran à chaque
raté : patiente → pressée → moqueuse. Ça ne comprend pas ce que vous dites,
mais ça répond toujours juste — c'est tout ce qu'on demande à 6 h du matin.

Langues : portugais, anglais, espagnol, italien, allemand, wolof.

## 🔄 Mise à jour automatique

L'app installée se met à jour **par-dessus elle-même**, sans désinstallation :
un bandeau « Version X disponible » apparaît, un appui télécharge l'APK et
Android propose de l'installer. Réveils, réglages et statistiques sont conservés.

Ce qui rend cela possible :

| Pièce | Rôle |
|---|---|
| `KEYSTORE_*` (secrets du dépôt) | signature **identique** à chaque compilation — sans elle Android refuse la mise à jour |
| `versionCode` = nombre de commits | numéro qui **ne fait que monter**, condition exigée par Android |
| release `latest` | `latest.json` + `reveil-moussa.apk`, **toujours** à la même URL |
| `js/update.js` | interroge le canal (une fois par jour), affiche le bandeau |
| `Updater.java` | télécharge l'APK et ouvre l'installateur système |

Pour publier une mise à jour, rien de plus qu'avant :

```
git tag v1.6.0 && git push origin v1.6.0
```

L'app installée la proposera d'elle-même dans les 12 heures, ou tout de suite
depuis **Réglages → Mise à jour → Vérifier**.

## 🧠 Le cerveau

Un seul module (`js/brain.js`) décide de tout, à chaque réveil, sans hasard :

| Décision | Fondée sur |
|---|---|
| **Difficulté** | ta difficulté choisie, ±2 crans selon tes matins récents |
| **Nombre de défis** | la difficulté retenue, tes erreurs, tes reports |
| **Ordre des défis** | on ne commence jamais par une tâche (il faut d'abord te réveiller) |
| **Photo obligatoire** | la tâche elle-même, et ton réglage |
| **Relâchement** | au-delà de 6 minutes ou 6 erreurs, il retire des défis |

L'apprentissage repose sur deux mesures seulement, toutes deux automatiques :
le **score du matin** (erreurs et reports, le report coûtant quatre fois plus
cher qu'une erreur) et l'**heure de lever réelle**. Une moyenne pondérée donne
plus de poids aux matins récents.

Trois garde-fous : le niveau ne bouge que d'un cran par réveil, l'historique
n'est pris en compte qu'à partir du troisième matin, et un dimanche n'est jamais
traité comme un lundi.

Moussa dit sa décision à voix haute (« Je te connais maintenant. On monte d'un
cran. ») et l'écran **Activité** montre ce qu'il a appris : réussite, niveau
visé, nombre de matins.

## 📷 Photo à l'appui

Les tâches du matin ne se cochent plus d'un simple doigt : **19 d'entre elles
demandent une photo** prise sur le moment, caméra arrière. Lever le téléphone,
cadrer le lit défait, la fenêtre ouverte ou le verre vide, c'est déjà se lever.

Les photos restent sur l'appareil (aucun envoi). Le réglage « Photo à l'appui »
permet de revenir à une simple case à cocher.

## 1. Ce que tu as dans le dossier

```
reveil-moussa/
├── index.html              l'application (PWA complète)
├── manifest.webmanifest    nom, icônes, raccourcis, couleurs
├── sw.js                   service worker : cache hors-ligne + notifications
├── css/styles.css          thème sombre / clair
├── js/
│   ├── app.js              interface, planification, PWA, pont Android
│   ├── store.js            données, migrations, 32 tâches par défaut
│   ├── sound.js            moteur audio (sons + synthèse de secours)
│   ├── voice.js            la voix de Moussa (grave, lente, autoritaire)
│   ├── challenges.js       18 catégories de défis + 5 niveaux
│   ├── notify.js           permissions, wake lock, tâches de fond
│   └── ring.js             l'écran d'alarme, chrono, pénalités
├── audio/                  4 sons générés (alarme douce, forte, gong, tic-tac)
├── icons/                  23 icônes + 7 écrans de démarrage iOS
├── android/                projet Android Studio (APK écran éteint)
│   └── INSTALLER-APK.md    comment compiler l'APK (3 méthodes)
├── tools/                  icônes, sons, version unique, synchro Android
├── build.sh                construit tout (livraison + assets Android)
├── vercel.json             en-têtes prêts pour un hébergement
└── livraison/              ← ce qu'il faut utiliser pour le web
    ├── www/                 la PWA à héberger (recommandé)
    └── reveil-moussa.html   version 1 fichier, ouvrable par double-clic
```

---

## 2. L'installer sur ton téléphone

### Option A — la plus simple : le fichier unique
Envoie `livraison/reveil-moussa.html` sur ton téléphone (WhatsApp, Drive, câble USB, e-mail) et ouvre-le
avec Chrome ou Safari. Tout est dedans : l'app fonctionne, même sans réseau.
*Limite :* dans ce mode, il n'y a pas d'installation « vraie appli » ni de notifications.

### Option B — la vraie PWA (recommandé)
Héberge le dossier `livraison/www/` (ou la racine du projet) sur **n'importe quel hébergement HTTPS** :

- **Vercel** (le plus rapide) : `npx vercel --prod` à la racine du dossier, ou glisse-dépose le
  dossier sur vercel.com. Le fichier `vercel.json` gère déjà les en-têtes.
- **Netlify** : glisse-dépose `livraison/www` sur app.netlify.com/drop.
- **GitHub Pages / Cloudflare Pages** : fonctionne aussi tel quel.

Puis sur le téléphone :
1. Ouvre l'URL dans **Chrome** (Android) ou **Safari** (iPhone).
2. Android : menu ⋮ → **« Installer l'application »**.
   iPhone : bouton **Partager** → **« Sur l'écran d'accueil »**.
3. L'icône du réveil apparaît. Elle s'ouvre en plein écran, sans barre d'adresse, et marche hors-ligne.

> L'installation exige **HTTPS** (ou `localhost`). C'est une règle des navigateurs, pas un choix.

---

## 3. Le soir, avant de dormir

Ce que fait une PWA, et ce qu'elle ne peut pas faire — autant le dire clairement :

| | |
|---|---|
| ✅ Fonctionne hors-ligne | le service worker met tout en cache |
| ✅ Se lance en plein écran | comme une appli native |
| ✅ Notifie quand elle est en arrière-plan | si les notifications sont autorisées |
| ✅ Tâches périodiques (Android) | `periodicSync`, quand le système l'accorde |
| ❌ Sonner écran verrouillé, app tuée | **aucun navigateur ne l'autorise** (sécurité) |

Donc, pour être réveillé à coup sûr :

1. **Laisse l'app ouverte** au premier plan, téléphone **branché**.
2. Règle l'écran pour qu'il **ne s'éteigne pas** (Android : Écran → Verrouillage auto → Jamais).
3. Autorise les **notifications** (Réglages → Réveil en arrière-plan).
4. Mets **une alarme système 2 minutes après**, en filet de sécurité.
5. Volume du téléphone à fond (le mode silencieux coupe le son).

Pour la version qui sonne **vraiment** écran éteint, il faut une appli Android native (APK) :
c'est la seule voie. Le projet peut être dérivé de ce code — demande-le.

---

## 4. Utiliser l'app

**Réveils** — appuie sur un réveil pour le modifier : heure, jours (semaine, week-end, une fois…),
difficulté (Facile → Impossible), **nombre de défis (1 à 8)**, catégories, voix, sonnerie,
reports autorisés, volume progressif, vibration. Le bouton **« Lancer l'alarme maintenant »**
te montre tout de suite comment Moussa traite les dormeurs.

**Défis** — **18 catégories** activables : calcul mental, culture générale (60 questions sur
3 niveaux), code mémoire, mémoire de mots, chats cachés, séquence (le serpent), anagrammes,
à l'envers, orthographe, traduction FR↔EN, suites logiques, **couleurs piégées (Stroop)**,
remettre dans l'ordre, compter les lettres, lire l'heure, parler à voix haute, secouer le
téléphone, et les **32 tâches du matin**. Plus **tes propres questions** (réponse écrite ou
choix multiples) et **tes tâches**.

**Difficulté — 5 niveaux**
| Niveau | Chrono par défi | Pénalité à chaque erreur |
|---|---|---|
| Facile | — | — |
| Normal | — | — |
| Difficile | 30 s | — |
| Extrême | 20 s | +1 défi bonus |
| **Impossible** | **12 s** | **+2 défis bonus** |

Le chrono s'affiche sous la forme d'une barre qui passe au rouge ; s'il tombe à zéro, c'est
considéré comme une erreur, avec pénalité. Jusqu'à **12 défis** par réveil.

**Activité** — série de matins réussis, record, nombre de défis relevés, reports utilisés,
historique des 20 derniers réveils.

**Réglages** — prénom, hauteur et débit de la voix (plus bas = plus imposant), volume,
vannes, micro, mode strict (aucun report), écran maintenu allumé, notifications,
surveillance de fond, thème clair/sombre, export/import de sauvegarde.

Raccourcis de l'icône (appui long) : *Mes réveils*, *Nouveau réveil*, *Tester l'alarme*.

---

## 4 bis. La version Android (APK) — alarme écran éteint

Le dossier `android/` contient un projet **Android Studio** complet :

- l'alarme est programmée par `AlarmManager.setExactAndAllowWhileIdle` → elle sonne **écran éteint**,
  **application fermée**, et **après un redémarrage** (reprogrammation automatique) ;
- un **service de premier plan** joue la sonnerie au volume « alarme » (traverse le mode silencieux)
  et fait vibrer en boucle ;
- l'écran des défis s'ouvre **par-dessus le verrouillage** (`showWhenLocked`, `turnScreenOn`) ;
- la notification propose « Repousser » et « Couper » ;
- une **sonnerie de secours** est programmée 2 minutes plus tard ;
- la PWA est embarquée dans les assets : les défis sont exactement les mêmes ;
- un **pont JavaScript ↔ Android** transmet automatiquement tes réveils au système.

Comment obtenir l'APK : voir **`android/INSTALLER-APK.md`** (Android Studio, ligne de commande,
ou GitHub Actions qui produit l'APK tout seul — gratuit).
Les 10 fichiers Java **compilent sans erreur** contre l'API Android 34.

---

## 5. La voix de Moussa

- Elle utilise la **meilleure voix française masculine** disponible sur l'appareil.
- Réglages par défaut : **hauteur 0,55** (grave) et **débit 0,94** (lent) → une voix d'autorité,
  pas une voix d'assistant.
- Avant chaque défi : un **gong grave** d'impact, la sonnerie est baissée automatiquement
  le temps qu'il parle.
- Le défi **« dis-le à voix haute »** utilise le micro (reconnaissance vocale), avec toujours
  un bouton de validation manuelle en secours.

Astuce : sur Android, installe une voix française supplémentaire (Paramètres → Synthèse vocale →
Google → installer les voix) pour un rendu encore plus grave.

---

## 6. Régénérer / modifier

```bash
python3 tools/make_icons.py     # régénère toutes les icônes + splash
python3 tools/make_audio.py     # régénère les 4 sons
pip install pillow numpy        # dépendances de ces deux scripts

npm install                     # esbuild (pour la version fichier unique)
./build.sh                      # reconstruit livraison/ + assets Android
python3 tools/sync_android.py   # copie la PWA et les sons vers android/
python3 tools/build_icons_android.py  # icônes mipmap de l'APK
```

Tests automatisés déjà passés sur cette version : onboarding, création/édition de réveil,
les 9 types de défis joués jusqu'au bout, statistiques, service worker, **fonctionnement hors-ligne**.

---

## 7. Données & vie privée

Tout est stocké **sur le téléphone** (`localStorage`), aucun compte, aucun serveur, aucun pistage.
Réglages → **Exporter** pour une sauvegarde JSON, **Importer** pour la restaurer.

---

## 8. Ce qui reste à faire

1. **Compiler l'APK** (le projet est prêt) — `android/INSTALLER-APK.md`.
2. **Publier sur le Play Store** : compte développeur (25 $), build `bundleRelease` signé.
   iOS : App Store exige du natif (SwiftUI), la logique de défis est réutilisable telle quelle.
3. **Voix humaine** : enregistrer une vraie voix grave de « Moussa » (10 phrases) donnerait
   un réveil bien plus marquant que la synthèse vocale.
4. **Nuage optionnel** (Supabase) : synchronisation des réveils entre appareils.

## Mettre le projet en ligne

### 1. GitHub (dépôt + APK + PWA publique)

Le dépôt Git local est déjà prêt (premier commit inclus). Pour le publier :

```bash
./publier-github.sh          # demande ton nom GitHub et un token (repo + workflow)
```

Guide détaillé : **[PUBLIER-GITHUB.md](PUBLIER-GITHUB.md)**.

Ce que tu obtiens ensuite, automatiquement :

| Déclencheur | Résultat |
|---|---|
| Onglet **Actions → APK Android → Run workflow** | APK signé (debug) dans les *Artifacts* |
| `git tag v1.1.0 && git push origin v1.1.0` | Release GitHub avec l'APK attaché |
| Push sur `main` + Pages activé sur *GitHub Actions* | PWA publique sur `https://TON_NOM.github.io/reveil-moussa/` |

### 2. Version web compacte

```bash
./build_web.sh
```

→ `deploy/ascii/` : 58 Ko au total (JS + CSS minifiés, app compressée en gzip
décompressée par le navigateur, icône SVG, service worker). Aucun fichier
binaire : cette version se déploie n'importe où (Vercel, Netlify, Pages).
Les sons sont alors **synthétisés** par WebAudio au lieu d'être des WAV, et
la voix reste celle du téléphone (SpeechSynthesis).

### 3. Ce qui est publié

- **PWA** : installable, hors-ligne, notification d'alarme + sonnerie dès que
  l'écran se rallume. Limite honnête : aucun navigateur ne permet de sonner
  app tuée — c'est ce que règle l'APK.
- **APK** : alarme exacte Android (écran verrouillé, app fermée, après
  redémarrage) + service de premier plan + écran de défis par-dessus le
  verrouillage.
