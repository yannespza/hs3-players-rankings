// A leitura do save roda no navegador com Pyodide. Aqui o mesmo pacote roda no Node: confere que ele carrega e lê.
// Com um save de verdade (HS3_SAVE_TESTE=...), confere também a leitura inteira.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { loadPyodide } from "pyodide";

test("o pacote de leitura carrega no Pyodide e recusa o que não é save", async () => {
  execFileSync("node", ["ferramentas/pacote.mjs"]);
  const pacote = JSON.parse(readFileSync("public/leitura.json", "utf8")), py = await loadPyodide();
  assert.match(pacote.pyodide, /^\/lib\/pyodide-[\d.]+\/$/);
  for (const [n, txt] of Object.entries(pacote.arquivos)) { py.FS.mkdirTree("/leitura/" + n.replace(/\/?[^/]+$/, "")); py.FS.writeFile("/leitura/" + n, txt); }
  py.runPython("import sys; sys.path.insert(0, '/leitura')");
  const nav = py.pyimport("navegador");
  py.FS.writeFile("/x.sav", new TextEncoder().encode("isto não é um save ".repeat(500)));
  assert.ok(["gravando", "formato"].includes(JSON.parse(nav.abrir("/x.sav")).erro));
  if (!process.env.HS3_SAVE_TESTE) return;
  py.FS.writeFile("/save.sav", readFileSync(process.env.HS3_SAVE_TESTE));
  const a = JSON.parse(nav.abrir("/save.sav")), r = JSON.parse(nav.montar(123, undefined));
  assert.match(a.carreira, /^\d{4}\.\d\d\.\d\d-/);
  assert.ok(r.validos > 0 && r.ranking.length === r.validos);
  assert.deepEqual(r.telas, ["abates", "censo", "colecao", "jornal", "linha", "manejo", "mapa", "pontuacao", "recordes", "resumo", "trofeus"]);
  const abates = JSON.parse(gunzipSync(py.FS.readFile("/saida/abates.gz")).toString());
  assert.ok(abates.length >= r.validos);
});
