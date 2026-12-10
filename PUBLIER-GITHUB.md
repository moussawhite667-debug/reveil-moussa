# Mettre Réveil Moussa en ligne (GitHub)

Trois choses à faire, dans l'ordre. Compte ~10 minutes.

---

## 1. Créer le dépôt et pousser le code

Un dépôt Git local est déjà prêt dans le dossier `reveil-moussa/` (premier commit
inclus). Il ne reste qu'à lui donner une adresse.

### Option A — script automatique (recommandé)

```bash
cd reveil-moussa
./publier-github.sh            # te demande ton nom GitHub et ton token
```

Le script crée le dépôt `reveil-moussa` sur ton compte et pousse tout.

### Option B — à la main

1. Va sur <https://github.com/new>
2. Nom : `reveil-moussa` · Visibilité : **Public** · **ne coche rien** (pas de README)
3. Crée un token : <https://github.com/settings/tokens> → *Generate new token
   (classic)* → coche **`repo`** et **`workflow`** → copie-le
4. Puis :

```bash
cd reveil-moussa
git remote add origin https://github.com/TON_NOM/reveil-moussa.git
git push -u origin main
```

Quand Git demande le mot de passe, colle le **token** (pas ton mot de passe).

---

## 2. Obtenir l'APK (android)

Dès que le code est poussé, tout est automatique :

- Onglet **Actions** → *APK Android* → bouton **Run workflow**.
- Au bout de ~5 minutes, l'APK est prêt dans **Artifacts** →
  `reveil-moussa-apk` → `reveil-moussa-<version>.apk`.

Pour une vraie **Release** (page de téléchargement publique) :

```bash
git tag v1.1.0
git push origin v1.1.0
```

→ GitHub compile et attache l'APK à la page
`https://github.com/TON_NOM/reveil-moussa/releases`.

**Installation sur le téléphone :** ouvre le lien depuis le téléphone, télécharge
l'APK, autorise « Installer depuis une source inconnue », puis au premier
lancement accepte :
- les **notifications**,
- les **alarmes exactes** (« Alarms & reminders »),
- et désactive l'**optimisation de batterie** (sinon Android peut tuer le réveil).

---

## 3. Obtenir l'URL publique de la PWA (GitHub Pages)

- Onglet **Settings** → **Pages** → *Source* : **GitHub Actions**.
- Relance le workflow *PWA (GitHub Pages)* (onglet Actions).
- Ton app est en ligne sur :
  `https://TON_NOM.github.io/reveil-moussa/`

Sur téléphone : ouvre l'URL → menu du navigateur → **Ajouter à l'écran d'accueil**.
Ça s'installe comme une vraie application (plein écran, icône, hors-ligne).

---

## Déjà déployé ailleurs

La version web est aussi publiée sur Vercel (URL fournie dans la conversation) :
même contenu, HTTPS, installable également. Les deux fonctionnent en parallèle.

---

## Rappel honnête

- **PWA** : sonne app ouverte ou en arrière-plan récent ; si le système tue
  complètement le navigateur, aucune PWA au monde ne peut garantir la sonnerie.
- **APK** : sonne écran verrouillé et app fermée grâce à l'alarme exacte Android
  + service de premier plan. C'est la seule version qui te garantit le réveil.
