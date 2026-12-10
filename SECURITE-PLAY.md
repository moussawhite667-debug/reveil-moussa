# Publier sur Google Play — réponses à copier

Ce fichier contient les réponses exactes à saisir dans la **Play Console**,
section par section. Rien à inventer : tout correspond au comportement réel de
l'application.

---

## 1. Politique de confidentialité

**Adresse à saisir** (après activation de GitHub Pages et de `CONFIDENTIALITE.md`) :

```
https://moussawhite667-debug.github.io/reveil-moussa/confidentialite.html
```

Si cette page n'est pas encore publiée, l'adresse du dépôt ne suffit pas :
Google exige une page lisible, pas du code source.

---

## 2. Sécurité des données (Data safety)

**Question : l'application collecte-t-elle ou transmet-elle des données
utilisateur ?**
→ **Non**

**Question : partagez-vous des données avec des tiers ?**
→ **Non**

Détail à cocher (tout en « Non collecté ») :

| Catégorie | Réponse |
|---|---|
| Informations personnelles (nom, courriel…) | Non collecté |
| Informations financières | Non collecté |
| Santé et condition physique | Non collecté |
| Messages | Non collecté |
| Photos et vidéos | Non collecté — la caméra sert à une preuve gardée en mémoire, jamais transmise |
| Fichiers et documents | Non collecté |
| Audio (microphone) | Non collecté — traité par le système, non conservé |
| Identifiants d'appareil ou publicitaires | Non collecté |
| Activité dans l'application | Non collecté |
| Localisation | Non collecté |
| Contacts | Non collecté |
| Journaux de plantage | Non collecté |

**Question : les données sont-elles chiffrées en transit ?**
→ **Sans objet** — aucune donnée n'est transmise. (L'unique requête réseau
porte sur un fichier public, sans donnée personnelle.)

**Question : les utilisateurs peuvent-ils demander la suppression de leurs
données ?**
→ **Oui** — tout est supprimé par « Tout effacer » dans l'application, ou par
la désinstallation. Comme rien n'est collecté, il n'y a rien à supprimer côté
éditeur.

**Question : l'application est-elle destinée aux enfants ?**
→ **Non** (et elle ne collecte rien, donc aucun risque de ce côté)

**Catégorie de l'application** : Style de vie / Outils — *Productivité* convient
si le formulaire la propose.

---

## 3. Déclaration des services de premier plan (Foreground Service)

Type utilisé : **`mediaPlayback`**

**Description de la fonctionnalité** (à copier) :

> Réveil Moussa est une alarme qui ne s'arrête qu'après des défis. Quand
> l'heure programmée arrive, l'application démarre un service de premier plan
> de type `mediaPlayback` pour jouer la sonnerie et la voix de l'alarme en
> continu, écran éteint et application fermée.

**Impact si la tâche est différée par le système** (à copier) :

> Si le système diffère le démarrage du service, l'alarme ne sonne pas à
> l'heure : l'utilisateur peut se rendormir et manquer son réveil. C'est
> précisément ce que l'application existe pour empêcher.

**Impact si la tâche est interrompue** (à copier) :

> Si le service est interrompu, la sonnerie s'arrête au milieu du réveil :
> l'utilisateur peut éteindre l'alarme sans relever les défis, et l'application
> perd sa fonction principale.

**Cas d'usage à sélectionner** : *Media Playback — Continue audio playback from
the background.*

**Vidéo** : à enregistrer, 30 à 60 secondes, montrant :
1. l'écran d'accueil de l'application ;
2. l'appui sur « Lancer l'alarme maintenant » (Test immédiat) ;
3. la sonnerie qui démarre et la notification du service ;
4. le passage à l'écran d'accueil Android, la sonnerie qui continue.

---

## 4. Annonce et fiche du Play Store

**Nom** : Réveil Moussa
**Description courte** (80 caractères max) :

> Une alarme qui ne se coupe qu'après des défis. Debout, pour de vrai.

**Description complète** : reprendre le README, en insistant sur :

- l'alarme sonne écran verrouillé et après redémarrage ;
- 18 catégories de défis, 5 niveaux ;
- la difficulté s'adapte aux matins précédents ;
- les tâches du matin peuvent exiger une photo ;
- aucune donnée collectée, fonctionne hors ligne.

**Points à ne pas promettre** : ne pas écrire « impossible à éteindre » ni
« garantit le réveil ». Une application ne peut pas empêcher qu'on éteigne le
téléphone. Formuler : « rend le réveil difficile à esquiver ».

---

## 5. Classification du contenu

- Violence, sexe, langage grossier, drogues, jeux d'argent : **aucun**
- Achats intégrés : **aucun**
- Publicité : **aucune**
- Échange d'informations entre utilisateurs : **aucun**
- Partage de position : **aucun**

Classification attendue : **3 ans et plus / Tout public**.

---

## 6. Avant de soumettre — liste de contrôle

- [ ] `CONFIDENTIALITE.md` publié en HTML accessible
- [ ] APK signé avec la clé stable (pas de build debug)
- [ ] `targetSdk 36`
- [ ] permission `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` absente du manifeste
- [ ] déclaration FGS remplie avec la vidéo
- [ ] formulaire Sécurité des données rempli (tout « non collecté »)
- [ ] au moins 2 captures d'écran par format (téléphone)
- [ ] icône 512×512 et bannière 1024×500
- [ ] test interne d'abord (canal « Test interne »), pas directement en production
- [ ] vérifier que l'alarme d'un appareil réel sonne bien écran verrouillé

---

## 7. Rappel important

Rien de tout cela ne rend l'application « conforme » à lui seul : Google vérifie
le comportement réel. Les deux points qui bloquent le plus souvent une application
d'alarme sont :

1. **la déclaration de service de premier plan** sans vidéo démonstrative ;
2. **une permission de batterie** déclarée sans justification.

Les deux sont traités ici. Le reste est de la saisie de formulaire.
