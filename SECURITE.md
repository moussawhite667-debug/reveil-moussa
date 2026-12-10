# Sécurité de Réveil Moussa

Document de référence : ce qui protège l'application, pourquoi, et ce qui reste
hors de portée. Écrit pour être lu par quelqu'un qui veut vérifier, pas seulement
par quelqu'un qui veut être rassuré.

---

## 1. Signature et intégrité

| Mesure | Détail |
|---|---|
| **Signature stable** | tous les APK sont signés par la même clé (alias `moussa`, RSA 2048, validité 30 ans), conservée dans les secrets GitHub `KEYSTORE_B64` |
| **Schéma de signature** | APK Signature Scheme v2/v3 (vérifié dans l'APK publié) |
| **versionCode croissant** | égal au nombre de commits : Android refuse toute régression |
| **Mise à jour vérifiée** | l'URL de l'APK doit appartenir à `github.com` ou un sous-domaine de confiance, sinon l'installation est refusée |
| **Empreinte publiée** | `latest.json` contient le SHA-256 de l'APK publié |

L'empreinte du certificat :
`0B:21:99:80:5E:E1:F1:92:14:B7:EC:FA:77:FD:A6:E9:DF:A8:02:2E:68:04:16:42:16:8F:DF:89:EA:68:BF:34`

> **À savoir** : la vérification du SHA-256 est publiée mais **pas encore
> imposée par l'application** au moment du téléchargement. Android vérifie de son
> côté que l'APK est signé par la même clé que l'app installée, ce qui bloque
> déjà un APK étranger. Une vérification complète du condensat côté Android est
> le prochain cran d'honnêteté à ajouter.

---

## 2. Données personnelles

| Mesure | Détail |
|---|---|
| **Aucune collecte** | pas de compte, pas de serveur, pas d'outil d'analyse |
| **Stockage local uniquement** | réveils, réglages et statistiques restent dans le stockage du WebView |
| **Sauvegarde cloud désactivée** | `allowBackup=false` + règles `data_extraction_rules.xml` : rien ne part dans Google Drive |
| **Transfert d'appareil exclu** | les préférences ne sont pas copiées vers un nouveau téléphone |
| **Photos de preuve non conservées** | gardées en mémoire vive pendant le défi, jamais écrites sur disque |
| **Stockage natif privé** | `SharedPreferences` en `MODE_PRIVATE`, illisible par les autres applications |
| **Captures d'écran bloquées** | `FLAG_SECURE` sur l'écran d'alarme (prénom, défis) |
| **Données fragiles signalées** | `hasFragileUserData=true` : Android prévient avant une désinstallation |

---

## 3. Surface d'attaque réduite

### Le WebView

C'est la partie la plus sensible : une page web qui exécute du code dans
l'application. Chaque réglage est explicite.

| Réglage | Valeur | Raison |
|---|---|---|
| `setAllowFileAccess` | `false` | aucun fichier du téléphone accessible depuis la page |
| `setAllowContentAccess` | `false` | aucun fournisseur de contenu tiers |
| `setAllowFileAccessFromFileURLs` | `false` | pas de lecture croisée entre origines |
| `setAllowUniversalAccessFromFileURLs` | `false` | pas d'accès réseau depuis une origine locale |
| `setSaveFormData` / `setSavePassword` | `false` | aucune saisie conservée en clair |
| `setGeolocationEnabled` | `false` | position inutilisable |
| `setMixedContentMode` | `NEVER_ALLOW` | aucun contenu HTTP dans une page HTTPS |
| `setSafeBrowsingEnabled` | `true` | filtrage des adresses malveillantes |
| `setJavaScriptCanOpenWindowsAutomatically` | `false` | pas de fenêtre surgissante |
| `onConsoleMessage` | consommé | aucun journal applicatif dans logcat |

La page est servie depuis une **origine virtuelle** `https://app.moussa.local/`,
ce qui permet aux modules de fonctionner sans ouvrir `file://`.

### Les permissions Android

Chaque permission est justifiée par une fonction réelle, et rien d'autre n'est
demandé :

| Permission | Pourquoi |
|---|---|
| `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM` | sonner à l'heure exacte (cœur de l'app) |
| `WAKE_LOCK`, `TURN_SCREEN_ON`, `DISABLE_KEYGUARD` | réveiller l'écran verrouillé |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | jouer le son app fermée |
| `POST_NOTIFICATIONS`, `USE_FULL_SCREEN_INTENT` | afficher l'écran d'alarme |
| `RECEIVE_BOOT_COMPLETED` | reprogrammer après redémarrage |
| `VIBRATE` | vibration de l'alarme |
| `CAMERA` | photo de preuve d'une tâche |
| `RECORD_AUDIO` | défi « dis-le à voix haute » |
| `INTERNET` | vérifier les mises à jour |

**Retirée** : `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`. Cette permission est un
marqueur défavorable pour Google Play ; l'application se contente d'ouvrir la
page système correspondante, sans la déclarer.

Les permissions caméra et micro ne sont accordées par le WebView **qu'à notre
propre origine** : une page tierce ou un cadre intégré se voit refuser.

### Le réseau

- `usesCleartextTraffic=false` et `network_security_config.xml` : **aucune**
  connexion en clair, sur aucun domaine.
- Une seule destination : `github.com` (canal de mise à jour).
- Toute adresse de mise à jour hors de ce domaine est rejetée par l'application.

### Le code

- `minifyEnabled true` + `shrinkResources true` : code rétréci et obfusqué.
- Règles ProGuard empêchant la suppression du pont JavaScript (sans elles,
  l'application deviendrait inerte).
- `debuggable=false` explicitement dans le manifeste.

---

## 4. Intégrité des données locales

À l'import d'une sauvegarde :

- refus au-delà de **2 Mo** (une sauvegarde réelle fait quelques Ko) ;
- refus si le fichier n'a pas l'en-tête `reveil-moussa` ;
- **empreinte FNV-1a** comparée : une sauvegarde modifiée à la main est refusée.

> **Limite assumée** : une empreinte n'est pas une signature cryptographique.
> Quelqu'un qui recalcule l'empreinte peut passer. Le but est d'attraper la
> corruption et le bricolage naïf, pas un adversaire déterminé. Le dire vaut
> mieux que le laisser croire.

---

## 5. Chaîne de compilation

- APK construit par GitHub Actions sur un runner propre, à partir du dépôt public.
- Secrets (`KEYSTORE_*`) chiffrés, jamais écrits dans les journaux.
- Un test automatique bloque la compilation si la page embarque un module
  JavaScript (cause du bug « application vitrine » de la v1.3.0).
- Le workflow échoue si la page n'est pas autonome.

---

## 6. Ce qui reste hors de portée

Dire ce qui n'est pas protégé est aussi important que le reste.

1. **Un téléphone rooté ou compromis** peut lire le stockage de l'application.
2. **La reconnaissance vocale Android** peut faire transiter l'audio par les
   services Google selon l'appareil.
3. **Le canal de mise à jour repose sur la confiance en GitHub** : si le dépôt
   était compromis, un APK malveillant pourrait être publié. La signature stable
   limite les dégâts, mais la clé est dans les secrets du même dépôt.
4. **La vérification du SHA-256 de l'APK n'est pas encore imposée** côté
   application (voir section 1).
5. **Aucun chiffrement au repos** du stockage local : les réveils ne sont pas
   chiffrés. Android isole déjà ce stockage du reste du système ; chiffrer en
   plus supposerait une clé à protéger, donc un gain discutable pour une alarme.
6. **La photo de preuve n'est pas analysée** : l'application ne vérifie pas
   qu'elle correspond à la tâche. Elle prouve qu'on a bougé, pas qu'on a obéi.

---

## 7. Conformité Google Play

Éléments préparés pour une publication sur le Play Store :

| Exigence Google | État |
|---|---|
| API cible Android 16 (API 36) | ✅ `targetSdk 36`, `compileSdk 36` |
| Types de service de premier plan déclarés | ✅ `mediaPlayback` |
| Déclaration FGS dans Play Console | ⚠️ à remplir dans la console (description + vidéo) |
| Politique de confidentialité | ✅ `CONFIDENTIALITE.md` |
| Formulaire Sécurité des données | ✅ voir `SECURITE-PLAY.md` |
| `allowBackup` et règles d'extraction | ✅ |
| Aucune permission non justifiée | ✅ |
| Signature | ✅ clé stable, non debug |
| Contenu de l'annonce (alarme) | ✅ aucune promesse trompeuse |

Détail des réponses à fournir dans la console : `SECURITE-PLAY.md`.
