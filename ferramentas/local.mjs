// Roda o site no PC para testar: DATABASE_URL=... node ferramentas/local.mjs [porta]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { atender } from "../lib/rotas.js";
const cab = JSON.parse(await readFile("vercel.json", "utf8")).headers[0].headers;
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".zip": "application/zip", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
createServer(async (req, res) => {
  for (const c of cab) res.setHeader(c.key, c.value);
  if (req.url.startsWith("/api/")) {
    const partes = [];
    for await (const p of req) partes.push(p);
    const r = await atender(new Request("http://local" + req.url, { method: req.method, headers: { ...req.headers, "x-real-ip": "local" }, body: partes.length ? Buffer.concat(partes) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  try {
    const b = await readFile(join("public", p === "/" ? "index.html" : p));
    res.setHeader("content-type", TIPOS[extname(p) || ".html"] || "application/octet-stream");
    res.end(b);
  } catch { res.writeHead(404).end(); }
}).listen(+process.argv[2] || 8123, "127.0.0.1");
