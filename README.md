# RTA Overlay – Summoners War

**FR** · Overlay OBS gratuit pour les streamers RTA de Summoners War : rang, score, bilan du jour, série en cours,
bande des parties du jour, monstres les plus joués et dernière draft. Mis à jour automatiquement après chaque partie.

**EN** · Free OBS overlay for Summoners War RTA streamers: rank, score, today's record, current streak, today's
games bar, most played monsters and last draft. Updates automatically after every game.

➡️ **Installation : page d'accueil du site (GitHub Pages) / Setup: the site's home page (GitHub Pages)**

## Fonctionnement / How it works

- `index.html` : page d'installation (FR/EN). Le streamer choisit ses options et glisse un **favori** dans Chrome.
- `overlay.js` : le code du favori. Lancé sur la page joueur `lucksack.gg/player/<ID>` du streamer, il remplace
  l'affichage par une carte compacte (340 × 96, rendue en x2 pour rester nette dans OBS) et relit toutes les 30 s
  l'API publique de lucksack — les mêmes appels que la page elle-même fait à son chargement.
- Tout tourne **dans le navigateur du streamer** : pas de serveur, pas de compte, aucune donnée ne passe par ce projet.
- Dans OBS : capture de fenêtre → filtre *Rogner/Remplir* (le fond magenta sert de repère pour rogner pile au bord)
  → filtre *Masque d'image/Mélange* avec le masque PNG fourni pour les coins arrondis.

Le score affiché par lucksack est celui du début de la dernière partie ; l'overlay affiche à côté une estimation
(« ≈ ») du score après cette partie, calculée sur les gains / pertes réels des 30 dernières parties du joueur.

## Développement

```
node dev-server.js   # http://localhost:3000
```

## Crédits

Données : [lucksack.gg](https://lucksack.gg). Projet non affilié à lucksack ni à Com2uS.
