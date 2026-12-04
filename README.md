# RTA Overlay – Summoners War

<p align="center"><img src="docs/preview.webp" alt="Aperçu de la carte RTA Overlay" width="570"></p>

**FR** · Overlay OBS gratuit pour les streamers RTA de Summoners War : rang, score, bilan du jour, série en cours,
bande des parties du jour, monstres les plus joués et dernière draft. Mis à jour automatiquement après chaque partie.

**EN** · Free OBS overlay for Summoners War RTA streamers: rank, score, today's record, current streak, today's
games bar, most played monsters and last draft. Updates automatically after every game.

### ➡️ [Installer l'overlay / Get the overlay](https://creeksgie.github.io/sw-rta-tracker/)

Gratuit, rien à installer, prêt en 5 minutes. / Free, nothing to install, ready in 5 minutes.

## Fonctionnement / How it works

- `index.html` : page d'installation (FR/EN). Le streamer choisit ses options et glisse un **favori** dans Chrome.
- `overlay.js` : le code du favori. Lancé sur la page joueur `lucksack.gg/player/<ID>` du streamer, il remplace
  l'affichage par une carte compacte (340 × 96, rendue en x2 pour rester nette dans OBS) et relit toutes les 30 s
  l'API publique de lucksack — les mêmes appels que la page elle-même fait à son chargement.
- Sous Chrome, l'overlay se lance dans une fenêtre dédiée, ouverte par un raccourci avec
  `--disable-backgrounding-occluded-windows` (et options voisines) : sinon Chrome cesse de redessiner la fenêtre
  quand le jeu la recouvre entièrement, et la carte se fige dans OBS. Firefox n'en a pas besoin.
- Tout tourne **dans le navigateur du streamer** : pas de serveur, pas de compte, aucune donnée ne passe par ce projet.
- Dans OBS : capture de fenêtre → filtre *Rogner/Remplir* (le fond magenta sert de repère pour rogner pile au bord)
  → filtre *Masque d'image/Mélange* avec le masque PNG fourni pour les coins arrondis.

Le score affiché par lucksack est celui du début de la dernière partie ; l'overlay affiche à côté une estimation
(« ≈ ») du score après cette partie : le gain (ou la perte) le plus fréquent sur ses 5 dernières victoires (ou défaites),
jouées au même rang qu'aujourd'hui.

## Développement

```
node dev-server.js   # http://localhost:3000
```

`demo.json` contient un instantané de vraies données pour l'aperçu de la page. `index.html#shot` n'affiche que
l'aperçu (utile pour régénérer `docs/preview.*`).

## Crédits

Données : [lucksack.gg](https://lucksack.gg). Projet non affilié à lucksack ni à Com2uS.
