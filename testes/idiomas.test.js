// Todo texto das telas tem tradução em espanhol e inglês, com os mesmos valores no lugar; e nada sobra em português fora do T`…`.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const LER = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const telas = readdirSync(new URL("../public/js/", import.meta.url)).filter(f => /\.js$/.test(f));
const semComentario = t => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

/** acha cada T`…` (com os de dentro) e devolve as chaves e o código sem eles */
function extrair(cod) {
  const chaves = [];
  const template = i => {                     // i logo depois da crase; devolve [chave, código dos valores, fim]
    let k = "", n = 0, dentro = "";
    while (cod[i] !== "`") {
      if (cod.startsWith("${", i)) { const [d, f] = codigo(i + 2, true); k += `{${n++}}`; dentro += "(" + d + ")"; i = f; } else { k += cod[i++]; }
    }
    return [k, dentro, i + 1];
  };
  const codigo = (i, ateChave) => {           // devolve [código sem os T, fim]
    let s = "", nivel = 0;
    while (i < cod.length) {
      if (ateChave && cod[i] === "}" && !nivel) return [s, i + 1];
      if (cod[i] === "{") nivel++;
      if (cod[i] === "}") nivel--;
      if (cod[i] === "`") {
        const t = cod[i - 1] === "T" && !/[\w$]/.test(cod[i - 2] || ""), [k, d, f] = template(i + 1);
        if (t) { chaves.push(k.replace(/\s+/g, " ")); s += "`" + d; } else s += "`" + k.replace(/\{\d+\}/g, " ") + "`" + d;
        i = f;
      } else if (cod[i] === '"') { const f = cod.indexOf('"', i + 1); s += cod.slice(i, f + 1); i = f + 1; } else s += cod[i++];
    }
    return [s, i];
  };
  return { resto: codigo(0, false)[0], chaves };
}
const dic = id => { const c = vm.createContext({ DIC: {}, FRASES: [] }); vm.runInContext(LER(`public/js/idiomas/${id}.js`), c); return c; };
const valores = t => [...new Set(t.match(/\{\d+\}/g) || [])].sort().join();

const MODERACAO = /renderModeracao[\s\S]*$/;   // só o moderador vê: fica em português
for (const id of ["es", "en"]) test(`${id}: nenhum texto sem tradução`, () => {
  const { DIC, FRASES } = dic(id), faltam = new Set();
  for (const f of telas) for (const k of extrair(semComentario(LER("public/js/" + f))).chaves) if (!Object.hasOwn(DIC, k) && /\p{L}{2}/u.test(k.replace(/\{\d+\}/g, ""))) faltam.add(`${f}: ${k}`);
  assert.deepEqual([...faltam], []);
  for (const [k, v] of Object.entries(DIC)) assert.equal(valores(v), valores(k), k);
  assert.ok(FRASES.every(k => DIC[k]));
  // o que o servidor responde a quem usa o site
  const erros = [...(LER("lib/rotas.js") + LER("lib/desafios.js")).matchAll(/new Erro\((?:4\d\d), "([^"]+)"\)|, "(Muita[^"]+|Você já[^"]+)"\)|(?:return) "(A distância[^"]+)"/g)].map(m => m[1] || m[2] || m[3]);
  const internos = /^(Abate|Ação|Mande|Mês|Não encontrado|Não existe|Reserva|Save|Só a moderação|Tela)/;
  assert.deepEqual(erros.filter(e => !DIC[e] && !internos.test(e)), []);
  // nomes da base: espécies das reservas e itens com nome em português
  const base = JSON.parse(LER("public/base/base.json"));
  assert.deepEqual(Object.values(base.especies).filter(e => e.reservas.length && !DIC[e.nome]).map(e => e.nome), []);
  assert.deepEqual(Object.values(base.itens).filter(i => /cal\. |^Flecha|^Virote/.test(i.nome) && !DIC[i.nome]).map(i => i.nome), []);
});
test("nada em português fora do T`…`", () => {
  const achados = [];
  for (const f of telas) {
    let { resto } = extrair(semComentario(LER("public/js/" + f)));
    if (f === "desafios.js") resto = resto.replace(MODERACAO, "");
    for (const m of resto.matchAll(/>([^<>`{}=;"?]*\p{L}{3}[^<>`{}=;"?]*)</gu)) achados.push(`${f}: ${m[1].trim()}`);
    for (const m of resto.matchAll(/"([^"\n]*[áàâãéêíóôõúçÁÉÍÓÚÇ][^"\n]*)"/g)) achados.push(`${f}: "${m[1]}"`);
  }
  const conhecidos = /\(innerWidth$|&& sobra$|l\.length$|pôr\(|"(Pulmão|Coração|Estômago|Fígado|Artéria|Cérebro|Vísceras|Português \(Brasil\)|um tiro só)"$|Player's Rankings|Hunting Simulator|saveslot|\bpts\b|^\S+: [\d\s&|).,(]*$/;
  assert.deepEqual([...new Set(achados)].filter(a => !conhecidos.test(a)), []);
});
