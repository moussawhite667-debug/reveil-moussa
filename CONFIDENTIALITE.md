# Politique de confidentialité — Réveil Moussa

**Dernière mise à jour : 10 décembre 2026**

Réveil Moussa est une application de réveil qui ne se coupe qu'après des défis.
Cette page explique, sans détour, quelles données l'application utilise et ce
qu'elle n'en fait pas.

## En une phrase

**Aucune donnée n'est collectée, aucun compte n'est créé, aucun serveur ne reçoit
quoi que ce soit.** Tout ce que fait l'application reste sur votre téléphone.

## Ce qui est stocké sur l'appareil

| Donnée | Pourquoi | Où |
|---|---|---|
| Votre prénom (facultatif) | Moussa vous appelle par votre nom | stockage local du téléphone |
| Réveils, horaires, jours | faire sonner l'alarme | stockage local + réglages Android |
| Réglages (difficulté, voix, photo) | retrouver vos préférences | stockage local |
| Statistiques (réveils réussis, erreurs, reports) | le cerveau adapte la difficulté | stockage local |
| Photos de preuve des tâches | prouver qu'une tâche est faite | **en mémoire seulement**, jamais enregistrées |

Ces données ne quittent jamais l'appareil. Elles ne sont ni transmises, ni
sauvegardées dans le cloud, ni copiées lors d'un changement de téléphone
(le transfert automatique est explicitement désactivé).

## Ce qui n'est jamais demandé

L'application **ne demande pas** et **n'utilise pas** :

- votre position géographique
- vos contacts, votre carnet d'adresses
- vos photos ou fichiers existants (seule la caméra est ouverte, pour prendre
  une photo de preuve au moment du défi)
- vos SMS, votre journal d'appels
- votre identifiant publicitaire
- aucun compte, aucun courriel, aucun mot de passe

## La caméra et le microphone

La **caméra** ne s'ouvre que lorsqu'une tâche du matin demande une photo de
preuve, et seulement après que vous avez appuyé sur le bouton. L'image reste en
mémoire vive le temps du défi, puis elle est oubliée : elle n'est ni enregistrée
sur l'appareil, ni envoyée.

Le **microphone** n'est utilisé que pour les défis « dis-le à voix haute », et
seulement si vous activez ce type de défi. Aucun enregistrement n'est conservé.
Sur Android, la reconnaissance vocale est assurée par le système ; selon votre
appareil, Google peut traiter cet audio selon sa propre politique.

## La seule connexion réseau

L'application vérifie **une fois par jour** si une nouvelle version existe, en
téléchargeant un petit fichier JSON depuis GitHub :

`https://github.com/moussawhite667-debug/reveil-moussa/releases/download/latest/latest.json`

Cette requête ne contient **aucune donnée personnelle** : ni identifiant, ni
statistique, ni contenu. Elle révèle uniquement à GitHub qu'une adresse IP a
consulté un fichier public — comme n'importe quelle visite de site web. GitHub
applique sa propre politique de confidentialité à cette requête.

Si une mise à jour existe, l'application télécharge l'APK depuis le même dépôt,
puis Android affiche son écran d'installation. Vous pouvez refuser.

Aucune autre connexion n'est effectuée. L'application fonctionne entièrement
hors ligne, y compris l'alarme, les sons et la voix.

## Les sons et la voix

La voix de Moussa est constituée de fichiers audio **embarqués dans
l'application**. Ils ne sont pas téléchargés et aucune synthèse vocale externe
n'est sollicitée lorsque ces fichiers sont disponibles. Si un extrait manque,
l'application utilise la voix du système Android, qui fonctionne localement.

## Les enfants

L'application ne s'adresse pas spécifiquement aux enfants et ne collecte aucune
donnée les concernant, comme elle ne collecte aucune donnée du tout.

## Vos droits

Comme aucune donnée n'est collectée par l'éditeur, il n'y a rien à consulter, à
corriger ou à supprimer de son côté. Vous gardez la maîtrise totale de ce qui est
sur votre téléphone :

- **Tout effacer** dans les réglages de l'application supprime réveils, réglages
  et statistiques.
- Désinstaller l'application supprime définitivement l'ensemble de ces données.

## Publicité et revente

Il n'y a **aucune publicité**, aucun traqueur, aucun outil d'analyse, et aucune
donnée n'est vendue ou transmise à un tiers. Jamais.

## Modifications

Si cette politique change, la date en haut de page sera mise à jour et la
nouvelle version sera publiée à la même adresse. Un changement majeur serait
signalé dans les notes de version de l'application.

## Contact

Pour toute question sur cette politique :
**moussawhite667@gmail.com**

Le code source complet de l'application est public :
https://github.com/moussawhite667-debug/reveil-moussa
