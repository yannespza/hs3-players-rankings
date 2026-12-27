// Prepara o que o navegador precisa para ler o save: o Python (Pyodide) e o código de leitura, o mesmo do leitor instalado.
// Roda na publicação (vercel.json) e antes de testar no PC: node ferramentas/pacote.mjs
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const PY = ["abates.py", "telas.py", "manejo.py", "mapa.py", "historia.py", "leitura.py", "navegador.py", "base/base.json", "base/mapa.json",
  ...(await readdir("leitor/nucleo")).filter(n => n.endsWith(".py")).map(n => "nucleo/" + n)];
const arquivos = {};
for (const n of PY.sort()) arquivos[n] = await readFile("leitor/" + n, "utf8");
const versao = createHash("sha256").update(JSON.stringify(arquivos)).digest("hex").slice(0, 12);
// a versão vai no caminho: o navegador pode guardar esses arquivos por muito tempo sem misturar versões
const pyodide = `/lib/pyodide-${JSON.parse(await readFile("node_modules/pyodide/package.json", "utf8")).version}/`;
await writeFile("public/leitura.json", JSON.stringify({ versao, pyodide, arquivos }));

await mkdir("public" + pyodide, { recursive: true });
for (const n of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]) await cp("node_modules/pyodide/" + n, "public" + pyodide + n);
console.log(`leitura ${versao}: ${Object.keys(arquivos).length} arquivos`);
