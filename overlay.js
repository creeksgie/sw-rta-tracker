// Overlay RTA « live » : à lancer (via le favori) sur une page https://lucksack.gg/player/<ID>.
// Remplace l'affichage par une carte compacte et relit l'API de lucksack régulièrement
// (les mêmes appels que la page fait à son chargement), sans recharger l'affichage.
// La page d'installation remplace le dernier argument (/*CFG*/{}) par les options choisies.
// Le favori charge ce fichier depuis le site à chaque lancement (copie intégrée en secours si le site
// ne répond pas), puis l'overlay vérifie toutes les 10 min s'il a changé et se relance tout seul.
((CFG) => {
  // Une nouvelle version relancée dans le même onglet arrête les minuteries de la précédente.
  (window.__rtaTimers || []).forEach(clearInterval);
  const timers = (window.__rtaTimers = []);
  const every = (fn, ms) => timers.push(setInterval(fn, ms));
  CFG = Object.assign({ lang: "fr", header: true, estimate: true, rotateSec: 15, session: true, season: true, mobs: true, draft: true, cutoff: false, pollSec: 30, bg: "guide", scale: 2 }, CFG);
  // Rendu agrandi (x2 par défaut) : le streamer réduit la source dans OBS, ce qui reste net.
  const SCALE = [1, 2, 3].includes(Number(CFG.scale)) ? Number(CFG.scale) : 2;
  // Fond uni (magenta par défaut) que le streamer retire dans OBS avec le filtre « Clé de couleur » :
  // une capture de fenêtre ne garde pas la transparence. Tout ce qui est dans la carte est donc opaque.
  // bg = "card" (défaut) : fond identique à la carte et coins carrés, aucun filtre à mettre dans OBS.
  // bg = "guide" (défaut) : carte collée en haut à gauche, coins carrés, sur fond magenta qui sert de repère
  // pour rogner pile au bord dans OBS (les coins arrondis viennent ensuite d'un masque PNG dans OBS).
  // bg = "card" : même chose sur fond sombre. Une couleur #rrggbb : ancien mode, carte arrondie avec marge.
  // bg = "transparent" : page live.html dans une source Navigateur d'OBS, qui garde la transparence :
  // carte arrondie, sans marge ni fond, rien à rogner.
  const CLEAR = CFG.bg === "transparent";
  const FLAT = !CLEAR && !/^#[0-9a-f]{6}$/i.test(CFG.bg);
  const BG = CLEAR ? "transparent" : !FLAT ? CFG.bg : CFG.bg === "card" ? "#0f172a" : "#ff00ff";
  const T = {
    fr: { session: "Session", noGame: "Pas encore de partie", sessTip: "Points gagnés depuis le début de la session (parties des 6 dernières heures)", season: "S", W: "V", L: "D", win: "VICTOIRE", loss: "DÉFAITE", vs: "vs", today: "Session : parties des 6 dernières heures", est: "Score estimé après la dernière partie", open: "Ouvre une page lucksack.gg/player/…", obsOk: "envoyé à {app}", obsKo: "OBS non connecté (OBS ouvert ? WebSocket activé ? mot de passe ?)", slKo: "Streamlabs non connecté (Streamlabs ouvert ? connexions tierces activées ? jeton ?)", apiKo: "erreur lucksack", src: "données lucksack.gg", cutoff: "Cutoff", cutEnd: "fin ≈", cutVs: "vs S", cutSoon: "Cutoffs : 14 derniers jours de la saison", cutTip: "Cutoff actuel, puis estimation de fin d'après la saison précédente (pas une prédiction)", sl: "SL", med: "méd.", medTip: "Médailles gagnées depuis le début de la session (parties des 6 dernières heures)", tiers: ["Débutant", "Challenger", "Combattant", "Conquérant"], waitTab: "en attente des données de l'onglet lucksack", noBox: "source « {box} » pas encore créée par l'onglet lucksack", noSeason: "aucune saison active" },
    en: { session: "Session", noGame: "No game yet", sessTip: "Points won since the session started (games from the last 6 hours)", season: "S", W: "W", L: "L", win: "VICTORY", loss: "DEFEAT", vs: "vs", today: "Session: games from the last 6 hours", est: "Estimated score after the last game", open: "Open a lucksack.gg/player/… page", obsOk: "sent to {app}", obsKo: "OBS not connected (OBS open? WebSocket enabled? password?)", slKo: "Streamlabs not connected (Streamlabs open? third-party connections enabled? token?)", apiKo: "lucksack error", src: "data by lucksack.gg", cutoff: "Cutoff", cutEnd: "end ≈", cutVs: "vs S", cutSoon: "Cutoffs: last 14 days of the season", cutTip: "Current cutoff, then end-of-season estimate based on the previous season (not a prediction)", sl: "SL", med: "med.", medTip: "Medals won since the session started (games from the last 6 hours)", tiers: ["Beginner", "Challenger", "Fighter", "Conqueror"], waitTab: "waiting for data from the lucksack tab", noBox: "source “{box}” not created yet by the lucksack tab", noSeason: "no active season" },
  }[CFG.lang === "en" ? "en" : "fr"];
  const id = CFG.demo ? "demo" : CFG.relay ? "relay" : (location.pathname.match(/\/player\/(\d+)/) || [])[1];
  const API = "https://api.lucksack.gg";
  const IMG = "https://static.lucksack.gg/images/monsters/";
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // Mode OBS (favori avec CFG.obs) : la carte est dessinée par OBS (live.html), pas dans l'onglet. On laisse
  // alors la page lucksack telle quelle : la carte est seulement calculée en mémoire, et un petit badge indique
  // l'état. Sinon (capture de fenêtre), la page est remplacée par la carte.
  const SEND = !!CFG.obs && !CFG.demo && !CFG.relay;
  // Logiciel de stream qui dessine la carte : OBS (défaut) ou Streamlabs Desktop.
  const SLOBS = CFG.app === "slobs", APP = SLOBS ? "Streamlabs" : "OBS";

  // lucksack est une appli React (Next.js) qui pilote toute la page. Son code continue de tourner après
  // notre remplacement, et un de ses rafraîchissements peut vider le <body> (il ne restait alors que
  // le fond). On arrête donc toutes ses minuteries ; la carte est en plus surveillée plus bas.
  window.__rtaObserver?.disconnect(); // version précédente relancée dans le même onglet : on la laisse partir
  if (!SEND) {
    const lastTimer = setTimeout(() => {});
    for (let t = 1; t <= lastTimer; t++) { clearTimeout(t); clearInterval(t); }
    timers.length = 0;
  }

  const STYLE = `<style>
    :root{--win:#4ade80;--loss:#f87171;--fg:#f1f5f9;--muted:#94a3b8;--gold:#fbbf24}
    *{box-sizing:border-box;margin:0}
    body{background:${BG};font-family:"Segoe UI",system-ui,sans-serif;color:var(--fg);padding:16px}
    .card{zoom:${SCALE}}
    .card.flat{border:0;border-radius:0}
    body:has(.flat,.clear){padding:0}
    html:has(.clear){overflow:hidden} /* source Navigateur d'OBS : jamais de barre de défilement */
    .card{position:relative;width:340px;background:#0f172a;border:1px solid #2a3447;border-radius:10px;overflow:hidden}
    .top{display:flex;align-items:center;gap:8px;padding:8px 10px 0;height:34px;white-space:nowrap}
    /* Sans panneau : bandeau fin d'une ligne, centré verticalement, barre en bas */
    .mini .top{height:42px;padding:8px 10px}
    .top img{width:24px;height:24px;border-radius:50%;object-fit:cover;background:#334155;flex:none}
    .name{font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}
    .score{margin-left:auto;font-weight:800;font-size:17px;font-variant-numeric:tabular-nums}
    .est{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
    .today{font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}
    .streak{font-size:12px;font-weight:800;padding:1px 7px;border-radius:999px}
    .streak.sw{background:#143a2c;color:var(--win)}.streak.sl{background:#3a1c25;color:var(--loss)}
    .w{color:var(--win)}.l{color:var(--loss)}.up{color:var(--win)}.down{color:var(--loss)}
    .panel{position:relative;height:44px;margin:6px 10px 8px}
    .slide{position:absolute;inset:0;opacity:0;transition:opacity .6s;display:flex;align-items:center}
    .slide.on{opacity:1}
    .sess{width:100%;display:flex;align-items:center;gap:10px;font-size:12px;color:var(--muted);white-space:nowrap}
    .sess .gain{font-size:20px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--fg)}
    .sess .from{font-variant-numeric:tabular-nums}
    .sess .chart{flex:1;min-width:0;height:32px;position:relative}
    .sess .chart.rl{margin-left:26px} /* place pour le logo des lignes de rang */
    .sess svg{display:block;width:100%;height:32px;overflow:visible}
    .rkl{position:absolute;right:100%;margin-right:3px;transform:translateY(-50%);display:flex;align-items:center;gap:1px;line-height:0}
    .rkl img{display:block;width:11px;height:11px}.rkl img+img{width:6px;height:6px}
    .season{width:100%;display:flex;justify-content:space-between;font-size:13px;color:var(--muted)}
    .season b{color:var(--fg);font-variant-numeric:tabular-nums}
    .mobs{width:100%;display:flex;justify-content:space-between}
    .mob{text-align:center;font-size:9px;line-height:1.2;color:var(--muted);width:60px}
    .mob img{width:28px;height:28px;border-radius:6px;display:block;margin:0 auto 1px}
    .mob b{color:var(--fg)}
    .dwrap{width:100%}
    .dhead{display:flex;justify-content:space-between;font-size:10px;color:var(--muted);line-height:1.3;margin-bottom:2px}
    .dhead b{font-weight:800}
    .fp{font-size:8px;font-weight:800;color:#0f172a;background:var(--gold);border-radius:3px;padding:0 3px;margin-left:4px}
    .draft{display:flex;align-items:center;justify-content:space-between}
    .team{display:flex;gap:2px}
    .pick{position:relative;width:26px;height:26px;border-radius:5px;overflow:hidden;background:#334155}
    .pick img{width:100%;height:100%;display:block}
    .pick.lead{outline:2px solid var(--gold);outline-offset:-2px}
    .pick.ban img{filter:grayscale(1) brightness(.45)}
    .pick.ban::after{content:"✕";position:absolute;inset:0;display:grid;place-items:center;color:var(--loss);font-weight:800;font-size:15px}
    .vs{color:var(--muted);font-size:9px}
    .bar{display:flex;height:4px;background:#1f2937}
    .bar span{flex:1;animation:grow .6s ease-out}
    .bar span+span{margin-left:1px}
    .bar .bw{background:#22c55e}.bar .bl{background:#ef4444}
    @keyframes grow{from{opacity:0}to{opacity:1}}
    .errdot{position:absolute;top:4px;left:4px;width:6px;height:6px;border-radius:50%;background:var(--loss);display:none}
    /* Crédit demandé par lucksack, toujours visible : logé dans la marge haute, il n'agrandit pas la carte */
    .src{position:absolute;top:1px;right:10px;font-size:8px;line-height:1;letter-spacing:.3px;color:#94a3b8;pointer-events:none}
    .flash{animation:flash 1.2s ease-out}
    @keyframes flash{from{box-shadow:inset 0 0 0 3px var(--c)}to{box-shadow:inset 0 0 0 0 transparent}}
    /* Cutoffs : cutoff actuel en gros, estimation de fin dessous ; rang du joueur surligné, couleur selon sa marge */
    .cut{width:100%;display:flex;justify-content:space-between;align-items:stretch}
    .cut .lead{display:flex;flex-direction:column;justify-content:center;gap:2px;width:40px;flex:none;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;color:var(--muted)}
    .cut .lead small{font-size:7px;font-weight:600;text-transform:none;letter-spacing:0;line-height:1.15}
    .cut .col{flex:1;text-align:center;display:flex;flex-direction:column;align-items:center;gap:1px;padding:2px 0;border-radius:6px;font-variant-numeric:tabular-nums}
    .cut .col b{font-size:13px;font-weight:800}
    .cut .col i{font-style:normal;font-size:9px;color:var(--muted)}
    .cut .col.me{background:#1e293b;box-shadow:inset 0 -2px 0 var(--c)}
    .cut .col.me i{color:var(--c);font-weight:700}
    .cut .soon{margin:auto;font-size:11px;color:var(--muted)}
    /* Rang en étoiles, comme en jeu et sur lucksack (G2 = deux étoiles Guardian) */
    .stars{display:flex;justify-content:center;gap:1px;height:14px}
    .stars img{width:15px;height:14px;display:block}
    .med{display:inline-flex;gap:2px;vertical-align:-3px}
    .top .med img{width:18px;height:18px;border-radius:0;background:none;display:block}
    .safe{--c:var(--win)}.tight{--c:#fb923c}.risk{--c:var(--loss)}
    /* Disposition aérée : mêmes éléments, en plus grand */
    .nohead .score{margin-left:0}.nohead .today{margin-left:auto}
  </style>`;
  const CARD = `<div class="card${FLAT ? " flat" : ""}${CLEAR ? " clear" : ""}" id="card"><span class="errdot" id="err"></span><span class="src">${T.src}</span>
    <div class="top">
      <img id="pic" alt=""><span class="name" id="name">…</span>
      <span class="score" id="score">–</span><span class="est" id="est"></span>
      <span class="today" id="today" title="${T.today}"></span><span class="streak" id="streak"></span>
    </div>
    <div class="panel" id="panel"></div>
    <div class="bar" id="bar"></div>
  </div>`;
  if (!SEND) {
    document.open();
    document.write(`<!doctype html><html><head><meta charset="utf-8"><title>RTA live</title>${STYLE}</head><body>${CARD}</body></html>`);
    document.close();
  }

  // On garde nos propres éléments : si quelque chose les retire de la page, on les remet aussitôt.
  // Le MutationObserver réagit avant que le navigateur redessine l'écran : aucun flash n'est visible,
  // et il ne coûte rien tant que la page ne bouge pas. La vérification toutes les 5 s n'est qu'un filet.
  // Les recherches se font dans la carte elle-même, pour fonctionner même pendant qu'elle est retirée.
  const card = SEND ? Object.assign(document.createElement("template"), { innerHTML: CARD }).content.firstElementChild : document.getElementById("card");
  const style = document.querySelector("style");
  const $ = (x) => (x === "card" ? card : card.querySelector("#" + x));
  const restore = () => {
    if (!document.documentElement) document.append(document.createElement("html"));
    if (!document.head) document.documentElement.prepend(document.createElement("head"));
    if (!document.body) document.documentElement.append(document.createElement("body"));
    if (!style.isConnected) document.head.append(style);
    if (!card.isConnected) document.body.append(card);
  };
  if (!SEND) {
    window.__rtaObserver = new MutationObserver(restore);
    window.__rtaObserver.observe(document, { childList: true, subtree: true });
    every(restore, 5000);
  }

  // Badge du mode OBS, en bas à droite de la page lucksack (remis en place s'il disparaît), et titre de l'onglet.
  document.getElementById("rta-badge")?.remove();
  const badge = Object.assign(document.createElement("div"), { id: "rta-badge" });
  badge.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:2147483647;background:#0f172a;color:#f1f5f9;border:1px solid #2a3447;border-radius:999px;padding:6px 12px;font:600 13px 'Segoe UI',system-ui,sans-serif;box-shadow:0 4px 16px #0008";
  let apiErr = null;
  const showStatus = () => {
    if (!SEND) return;
    const ok = obs?.ready && !apiErr;
    badge.textContent = "RTA Overlay → " + (!id ? T.open : !obs?.ready ? "✗ " + (SLOBS ? T.slKo : T.obsKo) : apiErr ? "✗ " + T.apiKo : "✓ " + T.obsOk.replace("{app}", APP));
    badge.title = apiErr || "";
    badge.style.borderColor = ok ? "#22c55e" : "#ef4444";
    document.title = `RTA live · ${APP} ${ok ? "✓" : "✗"}`;
    if (!badge.isConnected) document.body?.append(badge);
  };
  if (SEND) every(showStatus, 5000);

  // Chrome met en pause les pages qu'il juge invisibles (onglet en arrière-plan, fenêtre derrière le jeu) :
  // la carte restait figée. Il ne le fait jamais pour une page qui a une connexion WebRTC avec un canal de
  // données ouvert. On en ouvre donc une avec nous-mêmes, en local : pas de micro, pas de caméra, pas
  // d'autorisation, rien ne sort de l'ordinateur.
  // Sécurité : les deux bouts (a et b) sont dans cette page, sans serveur STUN/TURN (aucune IP envoyée
  // ailleurs), et aucune donnée n'est jamais envoyée dans le canal. Les clés de chiffrement de la
  // connexion sont tirées au hasard et ne quittent pas la page : personne d'autre ne peut s'y brancher.
  // Tout se ferme avec l'onglet. Sans effet gênant sur les autres navigateurs (Firefox…).
  (window.__rtaRTC || []).forEach((x) => x.close());
  async function keepAwake() {
    try {
      const a = new RTCPeerConnection(), b = new RTCPeerConnection();
      a.onicecandidate = (e) => e.candidate && b.addIceCandidate(e.candidate);
      b.onicecandidate = (e) => e.candidate && a.addIceCandidate(e.candidate);
      const ch = a.createDataChannel("rta");
      await a.setLocalDescription();
      await b.setRemoteDescription(a.localDescription);
      await b.setLocalDescription();
      await a.setRemoteDescription(b.localDescription);
      window.__rtaRTC = [ch, a, b];
      ch.onclose = () => window.__rtaRTC?.[0] === ch && setTimeout(keepAwake, 5000);
    } catch { /* WebRTC indisponible : l'overlay marche quand même, sans cette protection */ }
  }
  if (!CFG.demo && !CFG.relay) keepAwake();

  // Relais local par OBS (OBS 28+ : Outils → Paramètres du serveur WebSocket). Deux rôles :
  // - envoi (favori sur lucksack, CFG.obs) : après chaque lecture de l'API, l'onglet diffuse les données
  //   à OBS (BroadcastCustomEvent). L'onglet peut alors être caché ou réduit : seul le script doit tourner,
  //   plus besoin que le navigateur dessine la page.
  // - relais (live.html dans une source Navigateur d'OBS, CFG.relay) : reçoit ces données et dessine la carte.
  // Tout passe par ws://127.0.0.1, rien ne sort de l'ordinateur. Mot de passe : celui du serveur WebSocket
  // d'OBS (vide si l'authentification y est désactivée).
  // Streamlabs Desktop (CFG.app = "slobs") n'a pas ce serveur WebSocket mais son API « Contrôle à distance »
  // (Paramètres → Mobile → Connexions tierces, jeton dans CFG.obsPass, port 59650). Elle ne sait pas diffuser un
  // message : les données passent par une source cachée « RTA données » (une source Couleur, dans aucune
  // scène, donc jamais affichée). L'onglet écrit les données dans ses réglages, live.html est prévenu quand
  // elle change et les relit. Les données y restent : live.html les retrouve aussitôt après un redémarrage.
  let obs = null, snap = null, snapAt = 0; // snap : dernières données, envoyées à OBS (onglet) ou reçues d'OBS (live.html)
  if (!CFG.demo && (CFG.obs || CFG.relay) && SLOBS) {
    window.__rtaWS?.close();
    const BOX = "RTA données";
    let box = null, boxId = null, nid = 0, wait = {}; // box : la source dans les requêtes, Source["id"]
    obs = { ready: false, send(data) {
      if (this.ready) call(box, "updateSettings", { rta: JSON.stringify(data) }).catch((e) => console.error(e));
    } };
    // Requête JSON-RPC : resource = un service (« SourcesService ») ou une source (« Source["id"] »).
    function call(resource, method, ...args) {
      return new Promise((res, rej) => {
        const i = ++nid;
        wait[i] = [res, rej];
        obs.ws.send(JSON.stringify({ jsonrpc: "2.0", id: i, method, params: { resource, args } }));
      });
    }
    const read = async () => {
      const x = (await call(box, "getSettings")).rta;
      if (x) { snap = JSON.parse(x); snapAt = Date.now(); update(); }
    };
    const connect = () => {
      const ws = (window.__rtaWS = obs.ws = new WebSocket(`ws://127.0.0.1:${Number(CFG.obsPort) || 59650}/api/websocket`));
      nid = 0; wait = {};
      ws.onmessage = (e) => {
        for (const line of String(e.data).split("\n")) {
          if (!line) continue;
          const m = JSON.parse(line);
          if (m.result?._type === "EVENT") { if (CFG.relay && m.result.data?.sourceId === boxId) read().catch(() => {}); }
          else if (wait[m.id]) { wait[m.id][m.error ? 1 : 0](m.error ? new Error(m.error.message) : m.result); delete wait[m.id]; }
        }
      };
      ws.onopen = async () => {
        try {
          await call("TcpServerService", "auth", CFG.obsPass || "");
          let s = (await call("SourcesService", "getSourcesByName", BOX))[0];
          if (!s && !CFG.relay) s = await call("SourcesService", "createSource", BOX, "color_source", {});
          if (!s) throw new Error("Streamlabs: " + T.noBox.replace("{box}", BOX));
          box = s.resourceId; boxId = s.sourceId;
          obs.ready = true;
          showStatus();
          if (CFG.relay) { await call("SourcesService", "sourceUpdated"); await read(); }
          else if (snap) obs.send(snap);
        } catch (err) { console.error(err); ws.close(); }
      };
      ws.onclose = () => {
        obs.ready = false;
        showStatus();
        if (window.__rtaWS === ws) setTimeout(connect, 5000); // une version relancée a pris la main : on s'arrête
      };
    };
    connect();
    // Filet si un événement se perd : relecture toutes les 15 s.
    if (CFG.relay) every(() => obs.ready && read().catch(() => {}), 15000);
  } else if (!CFG.demo && (CFG.obs || CFG.relay)) {
    window.__rtaWS?.close();
    const sha = async (s) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))));
    obs = { ready: false, send(data) {
      if (this.ready) this.ws.send(JSON.stringify({ op: 6, d: { requestType: "BroadcastCustomEvent", requestId: String(Date.now()), requestData: { eventData: { rta: 1, ...data } } } }));
    } };
    const connect = () => {
      const ws = (window.__rtaWS = obs.ws = new WebSocket(`ws://127.0.0.1:${Number(CFG.obsPort) || 4455}`));
      ws.onmessage = async (e) => {
        const { op, d } = JSON.parse(e.data);
        if (op === 0) { // Hello : authentification (sha256 du mot de passe + sel, puis + défi)
          const a = d.authentication;
          const auth = a ? await sha((await sha((CFG.obsPass || "") + a.salt)) + a.challenge) : undefined;
          ws.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, authentication: auth, eventSubscriptions: 1 } })); // 1 = General (CustomEvent)
        } else if (op === 2) { // Identified
          obs.ready = true;
          if (CFG.relay) obs.send({ kind: "hello" }); // demande à l'onglet de renvoyer ses données tout de suite
          else if (snap) obs.send(snap);
          showStatus();
        } else if (op === 5 && d.eventType === "CustomEvent" && d.eventData?.rta) {
          const x = d.eventData;
          if (CFG.relay && x.kind === "data") { snap = x; snapAt = Date.now(); update(); }
          if (!CFG.relay && x.kind === "hello" && snap) obs.send(snap);
        }
      };
      ws.onclose = () => {
        obs.ready = false;
        showStatus();
        if (window.__rtaWS === ws) setTimeout(connect, 5000); // une version relancée a pris la main : on s'arrête
      };
    };
    connect();
  }
  if (!id) { $("name").textContent = T.open; showStatus(); return; }
  if (!CFG.header) { $("pic").remove(); $("name").remove(); $("card").classList.add("nohead"); }

  // Panneaux du bas, même hauteur, en rotation selon les options
  const slides = [];
  const addSlide = (html, name) => {
    const el = document.createElement("div");
    el.dataset.p = name; // nom du panneau : l'aperçu de la page d'installation choisit lequel afficher
    el.className = "slide" + (slides.length ? "" : " on");
    el.innerHTML = html;
    $("panel").appendChild(el);
    slides.push(el);
  };
  // Session : points gagnés depuis le début de la session, avec la courbe du score
  if (CFG.session) addSlide(`<div class="sess" title="${T.sessTip}"><span>${T.session}</span><b class="gain" id="xgain">–</b><span class="from" id="xfrom"></span><div class="chart" id="xchart"><svg id="xline" viewBox="0 0 100 32" preserveAspectRatio="none"></svg></div></div>`, "session");
  if (CFG.season) addSlide(`<div class="season"><span id="sname"></span><b id="srec">–</b><b id="swr">–</b><b id="srank">–</b></div>`, "season");
  if (CFG.mobs) addSlide(`<div class="mobs" id="mobs"></div>`, "mobs");
  if (CFG.draft) addSlide(`<div class="dwrap"><div class="dhead" id="dhead"></div><div class="draft"><div class="team" id="dmy"></div><span class="vs">VS</span><div class="team" id="dop"></div></div></div>`, "draft");
  // Cutoffs en dernier : jamais le premier panneau affiché tant qu'il peut être masqué (hors des 14 derniers jours)
  if (CFG.cutoff) addSlide(`<div class="cut" id="cut" title="${T.cutTip}"></div>`, "cutoff");
  if (!slides.length) { $("panel").style.display = "none"; $("card").classList.add("mini"); }

  // Mode démo (aperçu de la page d'installation) : données figées au lieu de l'API,
  // les 30 premières parties sont datées d'aujourd'hui pour remplir la barre.
  const D = CFG.demo;
  if (D) D.matches.forEach((x, i) => { if (i < 30) x.battle_time = new Date(Date.now() - i * 600e3).toISOString(); });
  // Relais : mêmes réponses, tirées des dernières données reçues d'OBS (catalogue réduit aux monstres utiles).
  const R = () => snap ? { season: snap.season, sl: snap.sl, summary: snap.sum, matches: snap.matches, picks: snap.picks, catalog: snap.cat, cut: snap.cut }
    : (() => { throw new Error("OBS: " + T.waitTab); })();
  const get = D || CFG.relay
    ? async (url) => { const S = D || R();
      return url.includes("/seasons") ? [S.sl ? { is_active: true, season_type: "special", season_number: null, parent_season: S.season } : { is_active: true, season_number: S.season }]
        : url.includes("/summary") ? S.summary : url.includes("/matches") ? { matches: S.matches }
        : url.includes("/picks") ? S.picks : S.catalog; }
    : async (url) => {
      // L'API de lucksack est mise en cache 60 s par Cloudflare (pas seulement par le navigateur) : sans le
      // paramètre _ unique, une partie pouvait mettre jusqu'à 1 min 30 à apparaître. Même nombre de requêtes.
      const r = await fetch(url.startsWith("http") ? url : API + url + (url.includes("?") ? "&" : "?") + "_=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw new Error(url.split("?")[0] + " → " + r.status);
      return r.json();
    };
  let season = null, sl = false, seasonEnd = 0, seasons = null, catalog = null, shownGames = null, cache = null, seenTotal = null;
  const SESSION = 6 * 3600e3; // durée de la fenêtre glissante d'une session
  const img = (mid) => (catalog?.[mid] ? IMG + catalog[mid].image : "");

  // Score après la dernière partie. Le gain / la perte dépend du rang (ex. +7 / -7 en Guardian),
  // donc on regarde les 5 dernières victoires (ou défaites) réelles, jouées au même rang
  // qu'aujourd'hui, et on prend la valeur la plus fréquente (à égalité : la plus récente).
  // Gain réel d'une partie = score avant la partie suivante – score avant celle-ci.
  function estimate(matches) {
    const last = matches[0];
    if (!last) return null;
    const same = [];
    for (let i = 1; i < matches.length && same.length < 5; i++) {
      const d = matches[i - 1].my_score - matches[i].my_score; // matches[0] = la plus récente
      if (Math.abs(d) > 40 || matches[i].won !== last.won) continue; // trou dans les données / autre issue
      same.push(d);
    }
    if (!same.length) return null;
    const count = (v) => same.filter((x) => x === v).length;
    const d = same.reduce((best, v) => (count(v) > count(best) ? v : best), same[0]);
    return { score: last.my_score + d, delta: d };
  }

  const team = (ids, lead, ban) => ids.map((m) =>
    `<div class="pick${m === lead ? " lead" : ""}${m === ban ? " ban" : ""}"><img src="${img(m)}" alt=""></div>`).join("");

  // Cutoffs de rang (option) : affichés seulement pendant les 14 derniers jours de la saison. Deux requêtes
  // (cutoff actuel + historique de la saison précédente, ce dernier une seule fois), relues toutes les heures,
  // toutes les 30 min dans les 2 derniers jours. Rien n'est demandé avant J-14 : seule la date est vérifiée.
  // Estimation de fin = cutoff actuel + ce que le cutoff a pris la saison précédente entre le même nombre de jours
  // avant la fin et la fin. Comme la vue « Compare » de lucksack, la fin de la saison précédente est son dernier relevé.
  const RANKS = { 12: "P2", 13: "P3", 14: "G1", 15: "G2", 16: "G3" };
  // Sous P1 (rangs 1 à 10 de lucksack), pas de points : une victoire = une médaille, une défaite en retire une
  // (jamais sous 0). Toutes les médailles du rang : on passe au suivant, à 0. Débutant (1) : nombre inconnu.
  const MEDALS = { 2: 2, 3: 2, 4: 2, 5: 3, 6: 3, 7: 3, 8: 5, 9: 5, 10: 6 };
  const isMed = (b) => b >= 1 && b <= 10;
  const TIER = ["challenger", "fighter", "conqueror", "punisher", "guardian"];
  const rankLogo = (b) => {
    const t = TIER[Math.floor((b - 2) / 3)], R = "https://static.lucksack.gg/images/ranks/";
    if (!t) return "";
    return (["conqueror", "punisher", "guardian"].includes(t) ? `<img src="${R}${t}.png" alt="">` : "")
      + `<img src="${R}${t}_star.png" alt="">`.repeat((b - 2) % 3 + 1);
  };
  // Lignes de rang de la session : une par rang atteint en montant, au niveau du PREMIER passage (elle ne bouge plus).
  // ranks[i] : rang au point i de la courbe, vals[i] : valeur de la courbe à ce point. Aux médailles, les rangs
  // sont à quelques victoires d'écart (les lignes se chevauchent) : seulement la dernière ligne apparue.
  // En SL, aucune ligne : lucksack n'y donne pas de rang (voir la courbe de session).
  const rankLines = (ranks, vals, last) => {
    const out = new Map();
    for (let i = 1; i < ranks.length; i++) if (ranks[i] > ranks[i - 1] && !out.has(ranks[i]) && rankLogo(ranks[i])) out.set(ranks[i], vals[i]);
    const ls = [...out].map(([b, v]) => ({ b, v }));
    return last ? ls.slice(-1) : ls;
  };
  const after = (b, m, won) => {
    m = Math.max(0, m + (won ? 1 : -1));
    return MEDALS[b] && m >= MEDALS[b] ? [b + 1, 0] : [b, m];
  };
  // Position sur une échelle continue (médailles des rangs d'en dessous + médailles actuelles) : pour la courbe
  const ladder = (b, m) => { let v = m; for (let k = 2; k < b; k++) v += MEDALS[k] || 0; return v; };
  const rkName = (b) => b >= 11 ? "P1" : b === 1 ? T.tiers[0] : `${T.tiers[Math.ceil((b - 1) / 3)]} ${(b - 2) % 3 + 1}`;
  const rkShort = (b) => b >= 11 ? "P1" : b === 1 ? T.tiers[0].slice(0, 3) : `${T.tiers[Math.ceil((b - 1) / 3)].slice(0, 4)}. ${(b - 2) % 3 + 1}`;
  // Images de médaille de lucksack (pleine / vide), comme sur leur site
  const medals = (b, m) => b >= 11 ? "" : `<span class="med">${Array.from({ length: MEDALS[b] || m }, (_, i) =>
    `<img src="https://static.lucksack.gg/images/ranks/medal_${i < m ? "full" : "empty"}.png" alt="">`).join("")}</span>`;
  const DAY = 864e5;
  let cut = null, cutAt = 0, prevHist = null;
  async function loadCutoff() {
    if (D) return void (cut = D.cutoff || null); // aperçu : valeurs figées
    if (CFG.relay) return void (cut = R().cut || null); // relais : calculé par l'onglet lucksack
    const act = seasons?.find((s) => s.is_active && s.season_number);
    const left = Date.parse(act?.end_at) - Date.now();
    if (!(left > 0 && left <= 14 * DAY)) return void (cut = null);
    if (cut && Date.now() - cutAt < (left <= 2 * DAY ? 30 : 60) * 60e3) return;
    const prev = seasons.filter((s) => s.season_type === "regular" && !s.is_active && s.season_number)
      .sort((a, b) => b.season_number - a.season_number)[0];
    if (!prev) return void (cut = null);
    try {
      const [now, hist] = await Promise.all([
        get(`/rank-cutoffs/current?season=${act.partition_key}`),
        prevHist || get(`/rank-cutoffs/history?season=${prev.partition_key}&granularity=daily`),
      ]);
      prevHist = hist;
      const ranks = [];
      for (const b of Object.keys(RANKS).map(Number)) {
        const c = now.find((x) => x.bracket === b);
        const h = hist.filter((x) => x.bracket === b).map((x) => [Date.parse(x.recorded_at), x.cutoff_score]).sort((x, y) => x[0] - y[0]);
        if (!c || !h.length) continue;
        // Valeur de la saison précédente au même nombre de jours avant sa fin, interpolée entre deux relevés quotidiens
        const end = h.at(-1), t = end[0] - left;
        let v = h[0][1];
        for (let i = 1; i < h.length; i++) {
          if (h[i][0] < t) { v = h[i][1]; continue; }
          const [t0, v0] = h[i - 1], [t1, v1] = h[i];
          v = t <= t0 ? v0 : v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
          break;
        }
        ranks.push({ name: RANKS[b], now: c.cutoff_score, end: Math.max(c.cutoff_score, Math.round(c.cutoff_score + end[1] - v)) });
      }
      cut = ranks.length ? { prev: prev.season_number, end: act.end_at, ranks } : null;
      cutAt = Date.now();
    } catch (err) { console.error(err); } // on garde les derniers cutoffs connus, la carte continue
  }
  // Rang surligné : le plus haut dont le joueur dépasse le cutoff actuel. Couleur : son score (estimé après la
  // dernière partie) face à l'estimation de fin de ce rang. Le decay tombe après 6 jours sans jouer :
  // - dernière partie avant les 6 derniers jours : il devra rejouer au moins une fois. Vert à +14 (une défaite
  //   ne le fait pas passer dessous), orange de 0 à +13, rouge en dessous.
  // - dernière partie dans les 6 derniers jours : il peut s'arrêter là. Vert dès +4 (marge pour l'estimation).
  const DECAY = 6 * DAY;
  function showCutoff(score, lastGame, med) {
    const el = $("cut"), slide = el.parentElement;
    slide.dataset.off = cut ? "" : "1";
    if (!cut) { el.innerHTML = `<span class="soon">${T.cutSoon}</span>`; return; }
    // Sous tous les cutoffs (P1 : pas de cutoff, il suffit d'avoir joué) : le premier rang, P2, devient l'objectif.
    const me = med ? -1 : Math.max(0, cut.ranks.findLastIndex((r) => score >= r.now));
    el.innerHTML = `<div class="lead"><span>${T.cutoff}</span><small>${T.cutEnd}<br>${T.cutVs}${cut.prev}</small></div>`
      + cut.ranks.map((r, i) => {
        const label = `<img src="https://static.lucksack.gg/images/ranks/${r.name[0] === "G" ? "guardian" : "punisher"}_star.png" alt="">`.repeat(Number(r.name[1]));
        if (i !== me) return `<div class="col"><span class="stars" title="${r.name}">${label}</span><b>${r.now}</b><i>≈${r.end}</i></div>`;
        const done = cut.end && Date.parse(lastGame) >= Date.parse(cut.end) - DECAY;
        const gap = score - r.end, zone = gap >= (done ? 4 : 14) ? "safe" : gap >= 0 ? "tight" : "risk";
        return `<div class="col me ${zone}"><span class="stars" title="${r.name}">${label}</span><b>${r.now}</b><i>≈${r.end} ${gap > 0 ? "+" : gap < 0 ? "−" : ""}${Math.abs(gap)}</i></div>`;
      }).join("");
  }

  // Courbe de la session (points ou médailles), ligne pointillée au niveau de départ
  function drawLine(pts, d, lines = []) {
    $("xchart").classList.toggle("rl", pts.length > 1 && lines.length > 0);
    $("xchart").querySelectorAll(".rkl").forEach((e) => e.remove());
    if (pts.length < 2) return void ($("xline").innerHTML = "");
    const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
    const y = (v) => (30 - ((v - lo) / span) * 28).toFixed(1), x = (i) => ((i / (pts.length - 1)) * 100).toFixed(1);
    const col = d >= 0 ? "var(--win)" : "var(--loss)";
    $("xline").innerHTML = `<line x1="0" x2="100" y1="${y(pts[0])}" y2="${y(pts[0])}" stroke="#475569" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`
      + lines.map((l) => `<line x1="0" x2="100" y1="${y(l.v)}" y2="${y(l.v)}" stroke="var(--gold)" stroke-opacity=".8" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`).join("")
      + `<polyline points="${pts.map((v, i) => x(i) + "," + y(v)).join(" ")}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    for (const l of lines) $("xchart").insertAdjacentHTML("beforeend", `<span class="rkl" style="top:${(y(l.v) / 32) * 100}%">${rankLogo(l.b)}</span>`);
  }

  async function update() {
    try {
      if (CFG.relay) season = catalog = null; // relais : tout vient des dernières données reçues
      // Saison relue quand la précédente est finie (onglet laissé ouvert au changement de saison / début de SL)
      if (!season || (seasonEnd && Date.now() > seasonEnd)) {
        seasons = await get("/seasons");
        const act = seasons.find((s) => s.is_active && (s.season_number || s.parent_season));
        sl = act?.season_type === "special";
        season = sl ? act.parent_season : act?.season_number;
        seasonEnd = Date.parse(act?.end_at) || 0;
        if (!season) throw new Error("lucksack: " + T.noSeason);
      }
      const SQ = `season=${season}${sl ? "&special_league=1" : ""}`;
      if (CFG.cutoff) await loadCutoff();
      // Économie de requêtes (promis à lucksack) : le résumé à chaque tour, les parties et les picks
      // seulement quand le nombre de parties de la saison change.
      const sum = await get(`/players/${id}/summary?${SQ}`);
      const total = sum.summary.total_matches;
      if (!cache || total !== seenTotal) {
        const [m, p] = await Promise.all([
          get(`/players/${id}/matches?${SQ}&limit=50&offset=0`),
          CFG.mobs || CFG.obs ? get(`/players/${id}/picks?${SQ}&min_game_played=1`) : [],
        ]);
        const newest = m.matches[0]?.battle_time;
        // Le résumé peut compter la partie avant que la liste ne la montre : tant que la liste n'a pas bougé,
        // on la redemande au tour suivant.
        if (!cache || newest !== cache.newest) seenTotal = total;
        cache = { m, p, newest };
      }
      const { m, p } = cache;
      if (!catalog && (CFG.mobs || CFG.draft || CFG.obs)) {
        catalog = {};
        // Les monstres de collab (Elena, Tarnisha…) sont identifiés par collab_id dans l'API.
        for (const c of await get("https://static.lucksack.gg/data/monsters_catalog.json")) {
          catalog[c.com2us_id] = c;
          if (c.collab_id) catalog[c.collab_id] = c;
        }
      }
      const s = sum.summary, u = sum.user_info, matches = m.matches, last = matches[0];
      if (obs && !CFG.relay) {
        // Envoi à OBS : toutes les données (la carte de live.html a ses propres options d'affichage),
        // avec seulement les images des monstres présents au lieu de tout le catalogue.
        const ids = new Set(p.map((x) => x.monster_id));
        for (const x of matches) for (const k of [...x.my_monsters, ...x.opponent_monsters, x.my_bans, x.opponent_bans]) ids.add(k);
        const cat = [...ids].filter((k) => catalog?.[k]).map((k) => ({ com2us_id: k, image: catalog[k].image }));
        snap = { kind: "data", at: Date.now(), season, sl, sum, matches, picks: p, cat, cut };
        obs.send(snap);
      }

      if (CFG.header) { $("pic").src = u.image || ""; $("name").textContent = u.username; }
      // Joueur aux médailles (sous P1, score à 0) : rang + médailles au lieu du score. Comme le score, le résumé
      // lucksack donne l'état d'avant la dernière partie : on y applique la dernière partie.
      const med = !sl && isMed(s.current_rank_bracket);
      const medNow = !med ? null : last && last.my_rank_bracket === s.current_rank_bracket
        ? after(last.my_rank_bracket, last.my_medals, last.won) : [s.current_rank_bracket, s.current_medals];
      // Seulement les emplacements de médailles, comme lucksack. Juste après la montée en P1 (avant que lucksack
      // suive) : 1000, le score de départ de P1.
      if (med) $("score").innerHTML = medNow[0] >= 11 ? "1000" : medals(...medNow);
      else $("score").textContent = s.current_score;
      const e = !med && CFG.estimate && estimate(matches);
      $("est").innerHTML = e ? `≈<span class="${e.delta >= 0 ? "up" : "down"}">${e.score}</span>` : "";
      $("est").title = T.est;

      // Session : les parties des 6 dernières heures, en fenêtre glissante. Contrairement à « depuis minuit »,
      // une session qui passe minuit n'est pas coupée, et 6 h suffisent à couvrir un stream sans déborder sur
      // celui du lendemain (même s'il commence plus tôt).
      const games = matches.filter((x) => Date.now() - new Date(x.battle_time) <= SESSION).reverse(); // plus ancienne d'abord
      const w = games.filter((x) => x.won).length;
      $("today").innerHTML = `<span class="w">${w}${T.W}</span>-<span class="l">${games.length - w}${T.L}</span>`;

      let n = 0;
      for (const x of matches) { if (x.won !== last?.won) break; n++; }
      $("streak").className = "streak " + (last?.won ? "sw" : "sl");
      $("streak").textContent = last ? `${n}${last.won ? T.W : T.L}` : "";

      // Barre fine en bas : un segment par partie de la session
      const bar = $("bar");
      if (bar.children.length > games.length) bar.innerHTML = ""; // nouvelle session
      for (const x of games.slice(bar.children.length)) {
        const el = document.createElement("span");
        el.className = x.won ? "bw" : "bl";
        bar.appendChild(el);
      }
      if (shownGames !== null && games.length > shownGames) {
        const card = $("card");
        card.style.setProperty("--c", games.at(-1).won ? "var(--win)" : "var(--loss)");
        card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
      }
      shownGames = games.length;

      if (CFG.session && med) {
        // Médailles : même courbe, sur l'échelle continue des médailles (une montée de rang ne fait pas de saut)
        const pts = games.map((x) => ladder(x.my_rank_bracket, x.my_medals));
        if (games.length) pts.push(ladder(...medNow));
        const first = games[0], d = pts.length ? pts.at(-1) - pts[0] : 0;
        $("xgain").className = "gain " + (d > 0 ? "up" : d < 0 ? "down" : "");
        $("xgain").textContent = games.length ? `${d > 0 ? "+" : ""}${d} ${T.med}` : "–";
        $("xfrom").textContent = !games.length ? T.noGame : first.my_rank_bracket !== medNow[0]
          ? `${rkShort(first.my_rank_bracket)} → ${rkShort(medNow[0])}` : "";
        $("xgain").parentElement.title = T.medTip;
        const ranks = games.map((x) => x.my_rank_bracket);
        if (games.length) ranks.push(medNow[0]);
        drawLine(pts, d, rankLines(ranks, ranks.map((b, i) => (i && b > ranks[i - 1] ? ladder(b, 0) : pts[i])), true));
      } else if (CFG.session) {
        // Score avant la première partie de la session → score actuel (estimé après la dernière partie si possible).
        // lucksack donne le score d'avant chaque partie : la courbe va d'une partie à l'autre, puis à l'estimation.
        const est = estimate(matches), pts = games.map((x) => x.my_score);
        if (games.length && est) pts.push(est.score);
        const d = pts.length ? pts.at(-1) - pts[0] : 0, approx = games.length && est ? "≈" : "";
        $("xgain").className = "gain " + (d > 0 ? "up" : d < 0 ? "down" : "");
        $("xgain").textContent = games.length ? `${approx}${d > 0 ? "+" : ""}${d}` : "–";
        $("xfrom").textContent = games.length ? `${pts[0]} → ${approx}${pts.at(-1)}` : T.noGame;
        $("xgain").parentElement.title = T.sessTip;
        // SL : pas de ligne de rang. lucksack n'y donne pas de rang (my_rank_bracket est celui de la saison
        // normale), et le niveau 1/2/3 dépend du pourcentage de joueurs, inconnu en SL : pas de rang faux.
        const ranks = games.map((x) => x.my_rank_bracket);
        if (pts.length > ranks.length) ranks.push(ranks.at(-1));
        drawLine(pts, d, sl ? [] : rankLines(ranks, pts));
      }
      if (CFG.season) {
        $("sname").textContent = `${T.season}${season}${sl ? " " + T.sl : ""}`;
        $("srec").innerHTML = `<span class="w">${s.total_wins}${T.W}</span> – <span class="l">${s.total_matches - s.total_wins}${T.L}</span>`;
        $("swr").textContent = s.overall_win_rate.toFixed(1) + " %";
        $("srank").textContent = med ? rkName(medNow[0]) : "#" + s.current_rank.toLocaleString(CFG.lang === "en" ? "en-US" : "fr-FR");
      }
      if (CFG.mobs) {
        // On saute les monstres sans image connue pour toujours en afficher 5
        $("mobs").innerHTML = p.filter((x) => catalog?.[x.monster_id]).slice(0, 5).map((x) =>
          `<div class="mob"><img src="${img(x.monster_id)}" alt=""><b>${x.played_count}</b> · ${Math.round(x.win_rate)}%</div>`).join("");
      }
      if (CFG.draft && last) {
        $("dhead").innerHTML = `<span><b class="${last.won ? "w" : "l"}">${last.won ? T.win : T.loss}</b>${last.had_first_pick ? '<span class="fp">1ST</span>' : ""}</span>`
          + `<span>${T.vs} ${esc(last.opponent_username)} · ${last.opponent_score}</span>`;
        $("dmy").innerHTML = team(last.my_monsters, last.my_leader, last.my_bans);
        $("dop").innerHTML = team(last.opponent_monsters, last.opponent_leader, last.opponent_bans);
      }
      if (CFG.cutoff) showCutoff(e ? e.score : s.current_score, last?.battle_time, med);
      $("err").style.display = "none";
      apiErr = null; showStatus();
    } catch (err) {
      $("err").style.display = "block";
      $("err").title = err.message;
      apiErr = err.message; showStatus();
      console.error(err);
    }
  }

  // Aperçu de la page d'installation (CFG.preview) : c'est la page qui choisit le panneau affiché
  if (slides.length > 1 && !SEND && !CFG.preview) {
    let i = 0;
    every(() => {
      slides[i].classList.remove("on");
      // Panneau masqué (cutoffs hors des 14 derniers jours) : on passe au suivant
      for (let k = 1; k <= slides.length; k++) if (slides[(i + k) % slides.length].dataset.off !== "1") { i = (i + k) % slides.length; break; }
      slides[i].classList.add("on");
    }, Math.max(5, CFG.rotateSec) * 1000);
  }
  if (!CFG.relay) {
    update();
    every(update, Math.max(30, CFG.pollSec) * 1000);
  } else {
    // Relais : la carte se met à jour quand l'onglet envoie des données. Point rouge si plus rien depuis 2 min.
    every(() => { if (!obs.ready || Date.now() - snapAt > 120e3) $("err").style.display = "block"; }, 5000);
  }

  // Mise à jour automatique (uniquement quand lancé par le favori « chargeur ») : si overlay.js a changé
  // sur le site, on relance la nouvelle version dans l'onglet, avec les mêmes options.
  if (window.__rtaSRC && !CFG.demo) {
    every(async () => {
      try {
        const r = await fetch(window.__rtaSRC + "?t=" + Date.now(), { cache: "no-store" });
        const code = r.ok && (await r.text());
        if (!code || code === window.__rtaCode) return;
        window.__rtaCode = code;
        // Repère écrit en deux morceaux : il ne doit apparaître qu'une fois dans ce fichier, tout à la fin.
        (0, eval)(code.replace(/^\s*\/\/.*$/gm, "").replace("/*CFG*" + "/{}", "window.__rtaCFG"));
      } catch { /* site injoignable : on garde la version actuelle */ }
    }, 10 * 60e3);
  }
})(/*CFG*/{});
