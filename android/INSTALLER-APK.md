# Réveil Moussa — APK Android (alarme écran éteint)

Cette version native règle le seul point qu'une PWA ne peut pas régler :
**l'alarme sonne écran éteint, application fermée, après un redémarrage.**

---

## 1. Ce que fait la version Android

| Fonction | Comment |
|---|---|
| Sonne écran éteint | `AlarmManager.setExactAndAllowWhileIdle` + `WakeLock` |
| Sonne app fermée | `AlarmService` en **service de premier plan** |
| S'affiche par-dessus le verrouillage | `AlarmActivity` avec `showWhenLocked` / `turnScreenOn` |
| Son au volume « alarme » | `AudioAttributes.USAGE_ALARM` (traverse le mode silencieux) |
| Vibration en boucle | `VibrationEffect.createWaveform` |
| Notification plein écran + 2 boutons | « Repousser » / « Couper » |
| Sonnerie de secours | une deuxième alarme 2 minutes après |
| Survit au redémarrage | `BootReceiver` (BOOT_COMPLETED, changement d'heure, mise à jour) |
| Les défis restent la PWA | `WebView` sur `file:///android_asset/www/index.html` |
| Micro pour les défis oraux | `WebChromeClient.onPermissionRequest` |
| Synchro PWA → Android | pont JS `Native.setAlarms(json)` |

Les réveils que tu crées dans l'app sont automatiquement transmis à Android à chaque
modification : tu n'as rien à faire deux fois.

---

## 2. Compiler l'APK — 3 chemins possibles

### A. Android Studio (le plus simple)
1. Installe **Android Studio** (gratuit).
2. `File → Open` → choisis le dossier **`android/`**.
3. Laisse Gradle se synchroniser (il télécharge tout seul ce qui manque).
4. `Build → Build Bundle(s) / APK(s) → Build APK(s)`.
5. L'APK apparaît dans `android/app/build/outputs/apk/debug/app-debug.apk`.
6. Envoie-le sur ton téléphone et installe-le (autorise « Installer des applis inconnues »).

### B. Ligne de commande (Linux / macOS, avec le SDK Android installé)
```bash
cd android
./gradlew assembleDebug          # APK de test
./gradlew assembleRelease        # APK signé (nécessite une clé, voir plus bas)
```

### C. Sans rien installer : GitHub Actions (gratuit)
1. Pousse ce dossier dans un dépôt GitHub.
2. Crée `.github/workflows/apk.yml` :
```yaml
name: APK
on: [push, workflow_dispatch]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: '17' }
      - name: Build
        run: cd android && chmod +x gradlew && ./gradlew assembleDebug
      - uses: actions/upload-artifact@v4
        with:
          name: reveil-moussa-apk
          path: android/app/build/outputs/apk/debug/*.apk
```
3. À chaque envoi de code, l'APK prêt à installer est téléchargeable dans l'onglet **Actions**.

---

## 3. Signer l'APK (pour l'installer durablement / le publier)
```bash
keytool -genkey -v -keystore moussa.keystore -alias moussa \
        -keyalg RSA -keysize 2048 -validity 10000
```
Puis dans `android/app/build.gradle`, ajoute un `signingConfigs` avec ce fichier.
Pour le Play Store, il faut un compte développeur (25 $ une fois) et un **AAB**
(`./gradlew bundleRelease`).

---

## 4. Après l'installation, sur le téléphone
1. Ouvre l'app, accepte les **notifications**.
2. Crée tes réveils normalement.
3. Réglages → **Version Android** : autorise
   - **Alarme exacte** (`SCHEDULE_EXACT_ALARM`) — sans ça Android peut retarder la sonnerie ;
   - **Batterie sans restriction** — sinon le constructeur peut endormir l'app.
4. Verrouille l'app dans les « applis récentes » (icône cadenas) si ton téléphone le propose.
5. Teste : crée un réveil dans 2 minutes, verrouille l'écran. Il doit sonner et afficher les défis.

---

## 5. Structure du projet
```
android/
├── settings.gradle · build.gradle · gradle.properties
├── gradle/wrapper/gradle-wrapper.properties
└── app/
    ├── build.gradle
    └── src/main/
        ├── AndroidManifest.xml
        ├── assets/www/                  ← la PWA complète, embarquée
        ├── res/
        │   ├── values/                  strings, couleurs, thèmes
        │   ├── drawable/                icône de notification, icône adaptative
        │   ├── mipmap-*/                icônes de l'app (toutes densités)
        │   └── raw/alarm_soft.wav …     sons joués par le MediaPlayer
        └── java/com/moussa/reveil/
            ├── MainActivity.java        la PWA dans une WebView
            ├── AlarmActivity.java       l'écran de défis par-dessus le verrouillage
            ├── AlarmService.java        sonnerie + vibration en service de fond
            ├── AlarmReceiver.java       reçoit l'alarme programmée
            ├── AlarmScheduler.java      programmation exacte + secours
            ├── AlarmStore.java          stockage local des réveils
            ├── Alarm.java               modèle
            ├── BootReceiver.java        reprogrammation après redémarrage
            ├── NativeBridge.java        pont JS ↔ Android
            └── WebViewSetup.java        réglages WebView (son, micro, stockage)
```

---

## 6. Vérifications déjà faites
- Les 10 fichiers Java **compilent sans erreur** contre l'API Android 34
  (`javac -cp android-34/android.jar`), seules les classes AndroidX
  (`AppCompatActivity`, `ActivityCompat`) sont fournies par Gradle.
- Les assets de la PWA et les sons natifs sont copiés automatiquement par `build.sh`.
- Les icônes de toutes les densités sont générées depuis l'icône 512 de la PWA.

Il reste à lancer la compilation Gradle sur ta machine (ou via GitHub Actions) :
elle produit l'APK final, ce qui nécessite le SDK Android complet — je ne peux pas
le faire depuis cet environnement, mais le projet est complet et prêt à compiler.
