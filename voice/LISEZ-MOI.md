# La voix de Moussa — mode d'emploi

La voix n'est plus celle, robotique, du téléphone : ce sont de **vrais fichiers
audio enregistrés**, joués même quand le moteur vocal du système est absent.

- Clips : `voice/clips/*.mp3` (64 kbps mono, ~20 Ko chacun)
- Index : `voice/manifest.json` — associe chaque phrase de l'app à son clip
- Génération : `python3 tools/build_clip_index.py`
- Ce qui reste à enregistrer : `python3 tools/build_clip_index.py --pending`

## Comment ça marche

`js/voice.js` essaie, dans cet ordre :

1. **le clip enregistré** de la phrase (voix de Moussa) ;
2. sinon, **la voix du téléphone** (repli, jamais de silence) ;
3. si l'alarme est réglée sur « Sans voix », rien du tout.

Un clip manquant ne bloque donc jamais la sonnerie. Les phrases déjà enregistrées
sont dans `voice/index.json` (texte → identifiant de clip).

## Couverture actuelle

| Groupe | Total | Enregistré |
|---|---|---|
| Répliques (réveil, fin, erreurs, report) | 26 | **10** |
| Questions de culture générale | 54 | 0 |
| Phrases à recopier | 12 | 0 |
| Mots à traduire | 32 | 0 |
| Chiffres 0–9 (arithmétique parlée) | 10 | 0 |

**Pourquoi des chiffres et pas 4500 fichiers ?** L'arithmétique est dite par
assemblage : la voix dit les nombres chiffre par chiffre, puis l'opérateur
(« moins », « fois »…). Dix clips de chiffres + cinq d'opérateurs couvrent
toutes les opérations, y compris les gros nombres, sans montage audio.

Détail amusant : sur les calculs, l'écran affiche désormais `Combien font •• − •• ?`
pendant que la voix énonce les vrais nombres — impossible de tricher en lisant.

## Ajouter des clips (10 par tour de conversation)

La limite est de 10 extraits par tour. Les textes exacts à enregistrer sont dans :

- `voice/lines-wake.json`, `lines-wrong.json`, `lines-right.json`,
  `lines-close.json`, `lines-snooze.json`
- `voice/questions.json` (54 questions)
- `voice/spelling.json` (12 phrases)
- `voice/translations.json` (16 paires fr/en)

Après chaque lot : ajouter les entrées dans `voice/index.json`
(`"texte exact": "n010"`), puis relancer `python3 tools/build_clip_index.py`.

## Changer de voix

Si le timbre ne te plaît pas, on peut ré-enregistrer l'ensemble avec une autre
voix : il suffit de remplacer `voice/clips/` et de relancer l'index. Rien à
toucher dans le code.
