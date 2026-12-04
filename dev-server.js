// Petit serveur statique pour tester la page en local : `node dev-server.js` puis http://localhost:3000
// (en ligne, le site est servi tel quel par GitHub Pages, ce fichier n'y sert pas).
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const PORT = process.env.PORT || 3000;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png" };
const FILES = new Set(["/index.html", "/live.html", "/overlay.js", "/demo.json"]);

http
  .createServer(async (req, res) => {
    let path = new URL(req.url, "http://x").pathname;
    if (path === "/") path = "/index.html";
    if (!FILES.has(path)) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": `${TYPES[extname(path)]}; charset=utf-8`, "Cache-Control": "no-store" });
    res.end(await readFile(new URL("." + path, import.meta.url)));
  })
  .listen(PORT, () => console.log(`http://localhost:${PORT}`));
