# Installer Réveil Moussa

Deux façons. **L'APK est la vraie alarme** : elle sonne écran éteint, application
fermée, même après un redémarrage du téléphone. La version web est plus simple à
installer, mais Android et iOS l'endorment la nuit.

---

## 1. L'APK Android — la méthode sérieuse

**Télécharge :**
https://github.com/moussawhite667-debug/reveil-moussa/releases/download/v1.3.0/reveil-moussa-v1.3.0.apk

Le fichier pèse 7,1 Mo. Chrome affichera peut-être « Ce type de fichier peut
nuire à votre appareil » : c'est parce que l'APK ne vient pas du Play Store, ce
qui est normal pour une application installée à la main. Appuie sur
**« Télécharger quand même »**.

**Installe :** ouvre la notification de téléchargement (ou Fichiers →
Téléchargements → `reveil-moussa-v1.3.0.apk`).

Android demandera d'autoriser l'installation depuis cette source :
**Paramètres → Autoriser depuis cette source → Installer**.

**Au premier lancement, trois autorisations à accorder :**

| Autorisation | Pourquoi | Où |
|---|---|---|
| **Notifications** | afficher l'écran d'alarme | la boîte de dialogue qui s'ouvre |
| **Alarme et rappels** | sonner à l'heure exacte | Paramètres → Applications → Réveil Moussa → Alarme et rappels |
| **Sans restriction de batterie** | ne pas être endormie la nuit | Paramètres → Applications → Réveil Moussa → Batterie → **Sans restriction** |

La troisième est **la plus importante**. Sans elle, Android met l'app en veille
au bout de quelques heures et le réveil n'arrive pas. L'app a un bouton
« Autoriser l'app en arrière-plan » dans ses réglages qui ouvre directement la
bonne page.

**Puis dans l'app :** règle ton heure, choisis ta difficulté, appuie sur
« Test » (ou Alt + T) pour vérifier que la sonnerie, la voix et les défis
fonctionnent. Fais-le **maintenant**, pas demain matin à 6 h.

### Mettre à jour plus tard

Télécharge le nouvel APK et installe-le par-dessus : **tes réveils et tes
statistiques sont conservés**. Ne désinstalle jamais pour mettre à jour, sinon
tu repars de zéro.

---

## 2. La version web (PWA) — sans rien installer de lourd

Ouvre ce lien sur ton téléphone :
**https://moussawhite667-debug.github.io/reveil-moussa/**

**Sur Android, avec Chrome :** menu **⋮** → **Installer l'application**.
L'icône apparaît sur l'écran d'accueil, l'app s'ouvre en plein écran.

**Sur iPhone, il faut Safari** (pas Chrome) : bouton **Partager** ⬆️ →
**Sur l'écran d'accueil**.

Sur iPhone, va au bout de l'onboarding et accepte les notifications : sans
elles, l'app est totalement muette en arrière-plan.

### La limite à connaître, sans détour

Une app web n'a pas le droit de réveiller un téléphone endormi. Sur Android,
l'alarme ne sonnera **que si l'app est restée ouverte** (écran allumé ou
récemment utilisée). Sur iPhone, c'est plus strict encore : iOS suspend les
pages web au bout de quelques minutes.

Autrement dit : **la PWA est pratique pour essayer, l'APK est faite pour servir.**
Pour un réveil qui doit fonctionner à 5 h du matin, prends l'APK.

---

## 3. Si le réveil ne sonne pas

Dans l'ordre, du plus fréquent au plus rare :

1. **Batterie non débridée** → Paramètres → Applications → Réveil Moussa →
   Batterie → *Sans restriction*. C'est la cause n°1.
2. **Alarme et rappels refusés** → même écran → *Alarme et rappels* → autoriser.
3. **Sonnerie du téléphone en silencieux** : l'app utilise le canal *alarme*,
   qui traverse le mode silencieux — mais vérifie que le volume « alarme »
   n'est pas à zéro.
4. **Le téléphone était éteint** : rallume-le, l'app reprogramme tout seule
   au démarrage.
5. **Tu as changé d'heure ou de fuseau** : l'app se resynchronise, mais ouvre-la
   une fois après un voyage.
6. **Mode Ne pas déranger** : autorise Réveil Moussa dans les exceptions, sinon
   DND bloque le son.

---

## 4. Pour les curieux : compiler soi-même

Le code de l'APK est dans `android/`. Il se compile avec le SDK Android 34 :

```
cd android
gradle assembleDebug
```

L'APK sort dans `android/app/build/outputs/apk/debug/app-debug.apk`.
La CI GitHub le fait automatiquement à chaque tag (`v1.3.0` → release).
