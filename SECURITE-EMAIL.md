# E-mail au service sécurité

**À :** securite@… (service sécurité / RSSI)
**De :** Moussa — projet « Réveil Moussa »
**Objet :** Réveil Moussa 1.14.0 — note d'audit, mesures de protection et autorisations Android demandées

---

Bonjour,

Je vous transmets, comme demandé, la note de sécurité de l'application **Réveil Moussa**
(paquet `com.moussa.reveil`, version 1.14.0, versionCode 29). Elle couvre trois points :
ce que l'application fait, ce que j'ai corrigé côté protection, et les autorisations
qu'elle demande à Android — avec, pour chacune, la raison et la conséquence d'un refus.

## 1. Ce qu'est l'application

Un réveil qui ne se coupe qu'après une série de défis (calcul, mémoire, perroquet,
conversation, tâches du matin photographiées). Deux formes : une **PWA** hébergée sur
GitHub Pages, et une **application Android** (APK signé) qui apporte la partie que le
navigateur ne sait pas faire : sonner écran éteint, par-dessus le verrouillage.

Aucune donnée ne quitte le téléphone. Pas de compte, pas de serveur applicatif,
pas de régie publicitaire, pas de mesure d'audience. Les réveils, réglages et
statistiques vivent dans le stockage local de l'appareil. La seule sortie réseau est
la vérification de mise à jour (GitHub, HTTPS) et le téléchargement de l'APK.

## 2. Audit — ce qui a été trouvé et corrigé

| # | Constat | Gravité | Correction (1.14.0) |
|---|---------|---------|---------------------|
| 1 | La WebView pouvait charger n'importe quelle URL (contenu tiers, script injecté). | Élevée | **Liste blanche stricte** : la page de l'app et ses fichiers ; seuls `github.com`, `api.github.com`, `objects.githubusercontent.com` et `moussawhite667-debug.github.io` restent joignables (canal de mise à jour). Tout le reste est refusé à la source. |
| 2 | Navigation interne acceptée vers `file://`, `javascript:`, `data:`. | Élevée | Refusés. Un lien externe ne s'ouvre jamais dans la WebView : il part vers le navigateur. |
| 3 | Aucun contrôle du certificat en cas d'erreur TLS. | Moyenne | `onReceivedSslError` annule systématiquement : jamais de « continuer quand même ». |
| 4 | Une version **resignée** de l'APK aurait pu piloter les alarmes comme la vraie. | Élevée | Empreinte SHA-256 de la clé de signature codée en dur (`0B2199…BF34`, vérifiée sur le certificat réel) ; si elle ne correspond pas, **le pont JavaScript est coupé** — l'app s'ouvre mais ne peut plus programmer de réveil. |
| 5 | Rien ne détectait une page embarquée modifiée après compilation. | Moyenne | **Scellés** : `scelle.json` contient le SHA-256 de chaque fichier servi ; recalcul au démarrage, état `conforme / modifie / absent / erreur`. Non bloquant (voir §4). |
| 6 | `android:permission="SCHEDULE_EXACT_ALARM"` posé sur un receiver : faux contrôle. | Faible | Retiré. `SCHEDULE_EXACT_ALARM` est une permission de *programmation*, elle ne protège rien à la réception ; `exported=false` suffit. |
| 7 | Permission `TURN_SCREEN_ON`, obsolète et non protégée ; doublon `RECEIVE_BOOT_COMPLETED`. | Faible | Retirés. 15 permissions, zéro doublon. |
| 8 | Réveil peu fiable en Doze (écran éteint longtemps). | Élevée | `AlarmManager.setAlarmClock` en primaire (sort du Doze, exact, icône réveil), replis `setExactAndAllowWhileIdle` puis `setAndAllowWhileIdle`. |
| 9 | Un téléphone en mode silencieux rendait l'alarme muette. | Élevée | Sonnerie sur `STREAM_ALARM` au maximum, mode sonnerie rétabli si besoin, volume d'origine restauré à l'arrêt. Canal de notification en priorité haute avec contournement du Ne pas déranger. |
| 10 | Journaux de la WebView visibles en production ; code lisible après décompilation. | Faible | Journaux consommés, `proguard` : `-repackageclasses`, `-adaptclassstrings`, `-allowaccessmodification`, `-keep` des composants déclarés et de la passerelle JS. |
| 11 | Exports inutiles (`Service`, activities non nécessaires). | Faible | `AlarmService` en `stopWithTask="false"`, receivers non exportés, `requestLegacyExternalStorage="false"`, `enableOnBackInvokedCallback="true"`. |

Vérifications faites à la compilation : les 14 fichiers Java se parsèment sans erreur,
la page embarquée est autonome (0 module externe, 59 clips locaux), les scellés sont
régénérés à chaque build (`tools/build_seals.py`), et l'APK est signé par la même clé
que toutes les versions précédentes — condition pour que la mise à jour s'installe
par-dessus sans désinstallation.

## 3. Autorisations demandées, et pourquoi

L'application en déclare **15**. Aucune n'est décorative : chaque refus a une
conséquence concrète sur le réveil, indiquée ci-dessous.

| Autorisation | Usage | Si l'utilisateur refuse |
|---|---|---|
| `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM` | Programmer l'alarme à la minute exacte. | L'alarme peut être retardée de plusieurs minutes (regroupement Doze). |
| `WAKE_LOCK` | Garder le processeur éveillé le temps de la sonnerie. | La sonnerie peut s'interrompre si l'écran s'éteint. |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Le service de sonnerie survit au passage en arrière-plan. | Android peut tuer le service : silence. |
| `POST_NOTIFICATIONS` (Android 13+) | Notification d'alarme et sonnerie de secours. | Aucune notification, donc aucun secours. |
| `USE_FULL_SCREEN_INTENT` | Ouvrir l'écran des défis par-dessus le verrouillage. | L'écran n'apparaît pas de lui-même ; il faut déverrouiller. |
| `DISABLE_KEYGUARD` | Écran de défis utilisable sans déverrouiller d'abord. | Déverrouillage manuel obligatoire pour couper l'alarme. |
| `RECEIVE_BOOT_COMPLETED` | Reprogrammer les réveils après un redémarrage. | Un redémarrage annule tous les réveils, en silence. |
| `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` | Proposer la mise hors optimisation de batterie (une demande, pas une autorisation accordée d'office). | Android peut retarder ou couper l'alarme. |
| `VIBRATE` | Vibreur avec la sonnerie. | Pas de vibration. |
| `INTERNET` | Vérifier les mises à jour et télécharger l'APK. | Pas de mise à jour automatique ; le reste fonctionne hors-ligne. |
| `REQUEST_INSTALL_PACKAGES` | Installer la mise à jour signée sans passer par un gestionnaire de fichiers. | Mise à jour manuelle. |
| `CAMERA` | Preuve photo des tâches du matin (facultatif, désactivable). | Défis photo indisponibles ; les autres défis restent. |
| `RECORD_AUDIO` | Défis « dis-le à voix haute » (facultatif). | Ces défis passent en saisie clavier. |

Deux permissions sensibles sont demandées **au moment de l'usage**, pas au premier
lancement : la caméra et le micro ne sont sollicités que pendant un défi qui en a
besoin, et la page y accède uniquement depuis l'origine de l'application
(`https://app.moussa.local/`) — jamais depuis un cadre ou une origine tierce.

## 4. Un choix assumé : la sécurité ne doit pas empêcher la sonnerie

Une alarme qui refuse de sonner est un échec plus grave qu'une alarme dont un fichier
a été modifié. Les contrôles d'intégrité sont donc **constatés et affichés**, pas
bloquants : en cas de scellé non conforme, l'écran « Sécurité » de l'application
l'indique (« fichiers modifiés hors compilation »), l'état est conservé, et le réveil
continue de fonctionner. Le seul verrou dur est la **signature** : un APK qui n'est pas
signé par notre clé perd l'accès au pont natif et ne peut plus programmer d'alarme.

## 5. Ce que l'application ne peut pas garantir

Par honnêteté : sur un téléphone déverrouillé (root, ou appareil dont le propriétaire
est l'attaquant), aucune application ne peut garantir son intégrité. Les mesures
ci-dessus empêchent une version modifiée de se faire passer pour la vraie et rendent
l'analyse de l'APK inutilement pénible ; elles ne rendent pas l'appareil inviolable.
Il n'y a par ailleurs **aucun secret** dans l'APK : ni clé d'API, ni identifiant de
service, ni jeton. C'est un choix de conception — il n'y a donc rien à voler dedans.

## 6. Demandes

1. Relecture de la liste blanche réseau (§2, ligne 1) et confirmation qu'elle couvre
   le canal de mise à jour sans ouvrir plus large que nécessaire.
2. Avis sur la conservation de la clé de signature dans les secrets du dépôt GitHub
   (elle n'est jamais dans le code ; elle est restaurée à la compilation puis jetée).
3. Confirmation du choix « contrôles non bloquants » (§4) au regard du risque produit.

Merci pour votre relecture. Le code de l'application, l'historique complet des
versions et les APK signés sont publics :
`https://github.com/moussawhite667-debug/reveil-moussa`

Bien à vous,
**Moussa**
Projet Réveil Moussa — Abidjan
