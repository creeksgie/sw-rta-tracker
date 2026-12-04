# RTA Overlay – Summoners War

<p align="center"><img src="docs/preview.webp" alt="Aperçu de la carte RTA Overlay" width="570"></p>

**FR** · Overlay OBS gratuit pour les streamers RTA de Summoners War : rang, score, bilan et points gagnés sur la session, série en cours,
bande des parties de la session, monstres les plus joués et dernière draft. Mis à jour automatiquement après chaque partie.

**EN** · Free OBS overlay for Summoners War RTA streamers: rank, score, session record and points won, current streak, session
games bar, most played monsters and last draft. Updates automatically after every game.

### ➡️ [Installer l'overlay / Get the overlay](https://creeksgie.github.io/sw-rta-tracker/)

Gratuit, rien à installer, prêt en 5 minutes. / Free, nothing to install, ready in 5 minutes.

## Fonctionnement / How it works

- `index.html` : page d'installation (FR/EN). Le streamer choisit ses options et glisse un **favori** dans son navigateur.
- `overlay.js` : le code du favori. Lancé sur la page joueur `lucksack.gg/player/<ID>` du streamer, il remplace
  l'affichage par une carte compacte (340 × 96, rendue en x2 pour rester nette dans OBS) et relit toutes les 30 s
  l'API publique de lucksack — les mêmes appels que la page elle-même fait à son chargement.
- Les données sont ensuite envoyées au **serveur WebSocket intégré à OBS** (OBS 28+, `BroadcastCustomEvent` sur
  `ws://127.0.0.1:4455`) ; `live.html`, ouvert dans une source *Navigateur* d'OBS, les reçoit et dessine la carte avec
  le même `overlay.js`, sur fond transparent. L'onglet lucksack peut donc rester caché ou réduit : seul son script
  doit tourner (une connexion WebRTC locale empêche Chrome de le mettre en pause), plus besoin qu'il soit dessiné.
- Tout tourne **sur le PC du streamer** : pas de serveur, pas de compte, aucune donnée ne passe par ce projet.
- Sans WebSocket : capture de la fenêtre (Firefox uniquement — Chrome cesse de dessiner une fenêtre recouverte et la
  carte se fige), filtre *Rogner/Remplir* (le fond magenta sert de repère) et masque PNG pour les coins arrondis.

Le score affiché par lucksack est celui du début de la dernière partie ; l'overlay affiche à côté une estimation
(« ≈ ») du score après cette partie : le gain (ou la perte) le plus fréquent sur ses 5 dernières victoires (ou défaites),
jouées au même rang qu'aujourd'hui. Une session regroupe les parties des 6 dernières heures (fenêtre glissante :
elle n'est pas coupée à minuit et ne déborde pas sur le stream du lendemain).

## Développement

```
node dev-server.js   # http://localhost:3000
```

`demo.json` contient un instantané de vraies données pour l'aperçu de la page. `index.html#shot` n'affiche que
l'aperçu (utile pour régénérer `docs/preview.*`).

## Crédits

Données : [lucksack.gg](https://lucksack.gg). Projet non affilié à lucksack ni à Com2uS.
