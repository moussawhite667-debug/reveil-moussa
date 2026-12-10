# Réveil Gawa — version finale (v1.20.0)

## Les liens

| Quoi | Lien |
|---|---|
| L'application (web, installable) | https://moussawhite667-debug.github.io/reveil-moussa/ |
| L'APK Android | https://github.com/moussawhite667-debug/reveil-moussa/releases/download/latest/reveil-moussa.apk |
| Le canal de mise à jour (lu par l'app installée) | https://github.com/moussawhite667-debug/reveil-moussa/releases/download/latest/latest.json |
| Le dépôt | https://github.com/moussawhite667-debug/reveil-moussa |
| Le profil d'où viennent les vannes | https://www.tiktok.com/@lati.gallus |

Version installée : **1.20.0**, `versionCode` 40, APK de **3 610 172 octets**,
SHA-256 `d3fa6ce8d3cf4382a35e45c153023c2c112bc3f7c71228a58346f5b9b24999e2`.
Signé avec la même clé que depuis le début — l'app se met à jour par-dessus
l'ancienne, sans désinstallation.

## Les 10 vidéos d'où viennent les conversations

Ce sont les saynètes du profil `@lati.gallus`. Ce sont des scènes **jouées par
des humains**, pas des voix de synthèse — d'où l'impression que « ça sonne
vrai ». La structure ne change jamais :

> une annonce absurde → « ta gueule, je m'en fous » → « vite vite vite » →
> une moquerie (« patate », « tu pues de la bouche ») → on raccroche
> (« ciao », « Zubi », « on s'attrape demain »).

1. https://www.tiktok.com/@lati.gallus/video/7711292678482169121
2. https://www.tiktok.com/@lati.gallus/video/7714393407187127585
3. https://www.tiktok.com/@lati.gallus/video/7716242920872873255
4. https://www.tiktok.com/@lati.gallus/video/7716282415236320545
5. https://www.tiktok.com/@lati.gallus/video/7716517986432978215
6. https://www.tiktok.com/@lati.gallus/video/7716662257375120679
7. https://www.tiktok.com/@lati.gallus/video/7716886532816178471
8. https://www.tiktok.com/@lati.gallus/video/7716980420113403169
9. https://www.tiktok.com/@lati.gallus/video/7717216411063569697
10. https://www.tiktok.com/@lati.gallus/video/7717256967172918561

## Les conversations de l'alarme

Chacune est un petit graphe : Gawa parle, tu réponds (ou tu te tais), et si tu
réponds mal, elle insiste. Ce sont des **défis** : l'alarme ne se coupe pas
tant que tu n'as pas répondu.

| Conversation | Ce que ça donne |
|---|---|
| Père Noël | « C'est quoi le vrai prénom du Père Noël ? » → « Donc le père, c'est son nom de famille, et la mère, c'est Noël mère ? » |
| Cris d'animaux | « Fais-moi le coq. » → « Le coq, pas la poule. Patate. » |
| Action ou vérité | « C'est quoi ton body count ? » — elle note. Elle dira rien. Peut-être. |
| Bébé | « Fais-moi un câlin, bébé » → « Va te brosser les dents » → « tu pues de la bouche » |
| Énigmes | doubler le second, un kilo de plumes ou un kilo de tacos, combien de mois ont 28 jours |
| La vanne | tu répètes une vanne tirée du sac — l'algorithme choisit la dureté |
| Langue | anglais ou portugais, tu dois répondre dans la langue |
| Crush / DM / anges | le lot d'avant, toujours là |

Le niveau de dureté est piloté par un algorithme (`zingLevel`) : il monte quand
tu enchaînes les réveils, il redescend quand tu galères. Tu l'as autorisé, il en
profite.

## Les tâches, et ce qui est vraiment vérifié

**15 tâches à preuve photo**, avec une consigne précise (« Cadre tes pieds par
terre », « La brosse dans la bouche »). La caméra arrière s'ouvre au moment du
défi — jamais la pellicule — et la photo est mesurée puis oubliée.

Ce que l'algorithme constate réellement :

- **la luminosité moyenne** — une fenêtre ouverte éblouit (≥ 90), une salle de
  bain allumée est claire (≥ 55), une pièce éteinte reste sombre (≤ 60) ;
- **une photo uniforme** — objectif bouché ou mur uni, refusée ;
- **le mouvement** — le capteur doit avoir senti un vrai déplacement ;
- **la verticalité** — téléphone au lit, il est à plat : « Couché, ça ne compte
  pas. Debout, et refais la photo. »

**5 tâches confirmées par le capteur seul**, sans photo : poser le téléphone
loin du lit, marcher 20 pas, s'étirer, faire 10 pompes, sortir de la chambre.

Et voilà l'honnêteté : **l'app ne sait pas si ton lit est vraiment fait**, ni si
tu t'es vraiment brossé les dents. Elle vérifie ce qui est vérifiable, elle
demande une photo pour le reste, et elle ne prétend pas le contraire.

**Une preuve refusée ne débloque pas l'alarme.** Tu peux reprendre la photo
autant que tu veux. À la troisième tentative refusée, elle débloque quand même
— parce qu'une caméra cassée ne doit pas t'enfermer avec une alarme hurlante —
et elle te le dit : « Je débloque, mais tu triches. »

## Ce qui a été testé avant publication

- les 5 nouvelles conversations jouées jusqu'au bout, sans erreur ;
- une photo lumineuse acceptée, une photo sombre refusée puis verrouillée ;
- une tâche capteur immobile (bouton bloqué) puis avec mouvement (débloqué) ;
- « Me lever » refusé au lit, accepté debout ;
- APK et page web inspectés après publication : les vannes et les vérifications
  sont bien dans les fichiers servis.

## Les limites, dites franchement

- **Gallus** : je n'ai pas leur code source. Ce que je peux voir, c'est leur
  page, leur fiche App Store et leurs vidéos. Le reste — la façon dont leur
  alarme décide, coupe, insiste — je ne le sais pas, et je ne vais pas faire
  semblant.
- **Les vannes de Gallus sont écrites et jouées par des humains.** Le son viral
  vient de la vidéo. Notre version dit les siennes avec une voix de synthèse :
  c'est le même principe, pas la même texture. Si tu veux la même texture, il
  faudra enregistrer des vannes avec ta voix — la carte « Ta voix » est déjà
  là pour ça (une réplique, une sonnerie, une vanne).
- **La PWA ne sonne pas écran verrouillé** comme le réveil du système : les
  navigateurs le bloquent. Pour ça, c'est l'APK.
