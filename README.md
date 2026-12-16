# RTA Overlay – Summoners War

<p align="center"><img src="docs/preview.webp" alt="RTA Overlay card preview" width="570"></p>

Free OBS overlay for Summoners War RTA streamers: rank, score, session record and points won, current streak,
session games bar, most played monsters, last draft and, at the end of the season, rank cutoffs with an estimate based on the previous season. Updates automatically after every game.

### ➡️ [Get the overlay](https://creeksgie.github.io/sw-rta-tracker/)

Free, nothing to install, ready in 5 minutes. The setup page is available in English and French.

## How it works

- `index.html`: setup page (EN/FR). The streamer picks their options and drags a **bookmark** into their browser.
- `overlay.js`: the bookmark's code. Run on the streamer's `lucksack.gg/player/<ID>` page, it reads lucksack's public
  API every 30 s — the same calls the page itself makes when it loads — and builds a compact card
  (340 × 96, rendered at 2x to stay sharp in OBS).
- The data is sent to **OBS's built-in WebSocket server** (OBS 28+, `BroadcastCustomEvent` on `ws://127.0.0.1:4455`).
  `live.html`, opened in an OBS *Browser* source, receives it and draws the card with the same `overlay.js`, on a
  transparent background. The lucksack page is left as is (a small badge shows the connection status) and the tab can
  stay in the background or minimized: only its script needs to run (a local WebRTC connection keeps Chrome from
  pausing it), the browser doesn't have to draw it.
- **Streamlabs Desktop** has no such WebSocket server: its *Remote Control* API (`ws://127.0.0.1:59650/api/websocket`,
  token from Settings → Mobile → Third Party Connections) can't broadcast messages, so the data goes through a hidden *Color* source
  named `RTA données`. The tab writes the data into its settings; `live.html` is notified when it changes and reads it.
- Everything runs **on the streamer's PC**: no server, no account, no data goes through this project.
- Without the WebSocket: the bookmark turns the page into the card, captured with an OBS window capture (Firefox
  only — Chrome stops drawing a covered window and the card freezes), a *Crop/Pad* filter (the magenta background
  is a guide) and a PNG mask for the rounded corners.

The score shown by lucksack is the one from before the last game; next to it, the overlay shows an estimate (“≈”) of
the score after that game: the most frequent gain (or loss) over the last 5 wins (or losses) played at the current
rank. A session is the games from the last 6 hours (sliding window: it isn't cut at midnight and doesn't spill over
into the next day's stream).

## Development

```
node dev-server.js   # http://localhost:3000
```

`demo.json` holds a snapshot of real data for the setup page preview. `index.html#shot` shows only the preview
(handy to regenerate `docs/preview.*`).

## Credits

Data: [lucksack.gg](https://lucksack.gg). Not affiliated with lucksack or Com2uS.
