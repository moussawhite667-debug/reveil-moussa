# Tester l'APK 1.15.0 sur ton téléphone

**Fichier :** https://github.com/moussawhite667-debug/reveil-moussa/releases/download/latest/reveil-moussa.apk
(2 965 805 octets · versionCode 32 · signé avec la même clé que toujours)

## 1. Installer

1. Ouvre le lien dans le navigateur de ton téléphone.
2. Android va prévenir : « ce type de fichier peut nuire… » → **Télécharger quand même**.
3. À l'installation, autorise **« Installer depuis cette source »** (Chrome ou Fichiers).
4. Si l'app 1.14 est déjà là, elle se met à jour **par-dessus** : rien n'est perdu.

## 2. Vérifier l'écran Sécurité (le cœur du travail)

Ouvre l'app → onglet **Réglages** → fais défiler jusqu'à la carte **Sécurité**.
Tu dois voir, sur un téléphone normal :

| Ligne | Attendu |
|---|---|
| Signature de l'application | **certificat d'origine** |
| Code de la page | **scellés intacts** (ou « aucun scellé » à la toute première ouverture, puis intacts au 2ᵉ lancement) |
| Débogage | **aucun débogueur** |
| Émulateur | **vrai téléphone** |
| Alarme exacte | **accordée** (sinon touche « Tout autoriser ») |
| Batterie | **sans restriction** (sinon « Tout autoriser ») |
| Notifications | **accordées** |
| Chargements externes | **aucun** |
| Données envoyées | **aucune** |

Puis appuie sur **« Tout autoriser »** : il doit demander l'alarme exacte, la batterie
et les notifications, dans cet ordre. Accepte les trois.

## 3. Vérifier le réveil écran éteint (le test qui compte)

1. Crée un réveil **3 minutes plus tard**, avec 2 défis, difficulté 2.
2. Éteins l'écran et **pose le téléphone** — ne le touche plus.
3. À l'heure dite : la sonnerie doit démarrer **seule**, écran verrouillé,
   et l'écran des défis doit apparaître par-dessus le verrouillage.
4. Coupe l'alarme en réussissant les défis.

Trois variantes utiles, à faire une fois chacune :
- **mode silencieux** activé → la sonnerie doit quand même sortir (canal alarme).
- téléphone **redémarré** → le réveil programmé doit survivre.
- **Ne pas déranger** activé → la notification d'alarme doit passer.

## 4. Ce que je ne peux pas voir d'ici

Je n'ai pas de téléphone Android sous la main : l'APK est compilé et analysé
(manifeste, signature, scellés vérifiés), mais **le comportement réel à l'écran
se teste chez toi**. Dis-moi précisément :

- ce qui s'affiche sur **chaque ligne** de la carte Sécurité (surtout si une ligne
  est orange alors qu'elle devrait être verte) ;
- si la sonnerie est partie **sans que tu touches** le téléphone, écran éteint ;
- le modèle du téléphone et la version d'Android (Réglages → À propos).

Si une ligne est orange, envoie-moi la capture : chaque ligne correspond à un
contrôle précis, et je saurai lequel corriger.
