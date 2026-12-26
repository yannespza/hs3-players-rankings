// Precisa de um Postgres vazio: DATABASE_URL=... npm test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { before, after, test } from "node:test";
import { gunzipSync, gzipSync } from "node:zlib";
import { atender, conferir, medalha } from "../lib/rotas.js";
import { banco, q } from "../lib/banco.js";

const CAR = "2026.10.31-09.14.49", ELK = "Animals.Types.Elk";
let ipN = 0;
async function pedir(metodo, rota, { token, corpo, ip, bruto } = {}) {
  const r = await atender(new Request("https://x/api/" + rota, { method: metodo, body: bruto ?? (corpo ? JSON.stringify(corpo) : undefined),
    headers: { ...(token ? { authorization: "Bearer " + token } : {}), "x-real-ip": ip || "ip" + ++ipN } }));
  const b = Buffer.from(await r.arrayBuffer());
  const txt = (r.headers.get("content-encoding") === "gzip" ? gunzipSync(b) : b).toString();
  return { s: r.status, h: r.headers, d: txt ? JSON.parse(txt) : null };
}
const entrar = async apelido => (await pedir("POST", "entrar", { corpo: { apelido, aceite: 1 } })).d;
const abate = (identificador, pontos, m = {}) => ({ identificador, feito_em: "2026-12-20T10:00:00+00:00", especie: ELK, reserva: "Colorado_BlockOut",
  sexo: 0, pontos, peso_kg: 300, arma: "ID_X", municao: "B_Ammo_308", distancia_m: 120.5, tiros: 1, orgaos: ["Heart"], licenca: true, calibre_ok: true, ...m });
const mandar = (token, lista, carreira = CAR) => pedir("POST", "abates", { token, corpo: { carreira, lista, versao: "t" } });

before(async () => {
  await q("drop schema public cascade; create schema public");
  const rodar = () => execFileSync("node", ["banco/migrar.mjs"], { env: { ...process.env, VERCEL: "" } }).toString();
  assert.match(rodar(), /001_base/);
  assert.doesNotMatch(rodar(), /aplicado/); // a segunda vez não repete
});
after(() => banco().end());

test("entrar: aceite, apelido válido e único", async () => {
  assert.equal((await pedir("POST", "entrar", { corpo: { apelido: "Zé" } })).s, 400);
  for (const a of ["a", "x".repeat(25), "<img onerror=1>", "  ", "a\u202Eb"]) assert.equal((await pedir("POST", "entrar", { corpo: { apelido: a, aceite: 1 } })).s, 400, a);
  const z = await entrar("Zé Caçador");
  assert.match(z.recuperacao, /^(\w{4}-){3}\w{4}$/);
  assert.equal((await pedir("POST", "entrar", { corpo: { apelido: "zé caçador", aceite: 1 } })).s, 409);
  const [j] = await q("select token_hash from pr_jogadores");
  assert.notEqual(j.token_hash, z.token);
});

test("sem token ou com token errado não entra", async () => {
  for (const [m, r] of [["POST", "abates"], ["POST", "tela"], ["POST", "codigo"], ["POST", "apagar"], ["GET", "eu"], ["GET", "minha?carreira=" + CAR + "&rota=abates"]]) {
    assert.equal((await pedir(m, r, { corpo: m === "POST" ? {} : undefined })).s, 401, r);
    assert.equal((await pedir(m, r, { token: "x".repeat(43), corpo: m === "POST" ? {} : undefined })).s, 401, r);
  }
});

test("abates: não duplica, recusa o impossível e o de outra conta", async () => {
  const a = await entrar("Ana"), b = await entrar("Bia");
  assert.deepEqual((await mandar(a.token, [abate(1, 200), abate(2, 250), abate(2, 250)])).d, { ok: true, novos: 2, recusados: 1, de_outra_conta: 0 });
  assert.equal((await mandar(a.token, [abate(1, 200)])).d.novos, 0);
  const copia = (await mandar(b.token, [abate(1, 200)])).d;
  assert.equal(copia.novos, 0);
  assert.equal(copia.de_outra_conta, 1);
  const ruins = [abate(9, 99999), abate(9, 100, { feito_em: "2030-01-01T00:00:00Z" }), abate(9, 100, { feito_em: "2020-01-01T00:00:00Z" }),
    abate(9, 100, { distancia_m: 9000 }), abate(9, 100, { especie: "Animals.Types.Dragao" }), abate(9, 100, { especie: "__proto__" }),
    abate(9, 100, { reserva: "Hub" }), abate(9, -1), abate(9, "100"), null, { }];
  assert.equal((await mandar(b.token, ruins)).d.recusados, ruins.length);
  assert.equal((await mandar(b.token, [], "../x")).s, 400);
});

test("a medalha é do servidor, com a tabela da fêmea", () => {
  assert.equal(conferir({ ...abate(1, 1), medalha: 4 }).medalha, medalha(ELK, 0, 1));
  assert.equal(medalha("Animals.Types.Deer.WhiteTail.Colorado", 0, 251), 4);
  assert.equal(medalha("Animals.Types.Deer.WhiteTail.Colorado", 0, 87), 0);
  assert.equal(medalha("Animals.Types.Bird.Quail", 0, 10), 1);
});

test("ranking: uma linha por jogador, geral soma medalhas, nada particular", async () => {
  const c = await entrar("Caio"), d = await entrar("Duda");
  const vb = "Animals.Types.Deer.WhiteTail.Colorado";
  await mandar(c.token, [abate(11, 90, { especie: vb }), abate(12, 251, { especie: vb }), abate(13, 80, { especie: "Animals.Types.Bird.Quail" })], "2026.11.01-00.00.00");
  await mandar(d.token, [abate(21, 212, { especie: vb }), abate(22, 160, { especie: vb })], "2026.11.02-00.00.00");
  const e = (await pedir("GET", "especie?tag=" + vb)).d.linhas;
  assert.deepEqual(e.map(x => [x.apelido, x.pontos, x.medalha]), [["Caio", 251, 4], ["Duda", 212, 3]]);
  const r = await pedir("GET", "ranking?reserva=Colorado_BlockOut");
  const g = r.d.geral.filter(x => ["Caio", "Duda"].includes(x.apelido));
  assert.deepEqual(g.map(x => [x.apelido, x.pontos, x.especies]), [["Caio", 12, 2], ["Duda", 4, 1]]);
  assert.match(r.h.get("cdn-cache-control"), /s-maxage/);
  const txt = JSON.stringify([r.d, e]);
  for (const k of ["jogador", "carreira", "identificador", "token", "local", "2026.11.01"]) assert.ok(!txt.includes(`"${k}`), k);
  assert.equal((await pedir("GET", "ranking?reserva=x")).s, 400);
  assert.equal((await pedir("GET", "especie?tag=constructor")).s, 404);
  await q("update pr_jogadores set bloqueado = true where apelido = 'Caio'");
  assert.deepEqual((await pedir("GET", "especie?tag=" + vb)).d.linhas.map(x => x.apelido), ["Duda"]);
});

test("cada um só vê o seu; código de uso único; recuperar troca o token", async () => {
  const e = await entrar("Edu"), f = await entrar("Fê");
  const p = `tela?carreira=${CAR}&rota=resumo`, g = `minha?carreira=${CAR}&rota=resumo`;
  assert.equal((await pedir("POST", p, { token: e.token, bruto: gzipSync(JSON.stringify({ dono: "Edu" })) })).s, 200);
  assert.equal((await pedir("POST", p, { token: e.token, bruto: Buffer.from("não é gzip") })).s, 400);
  assert.equal((await pedir("POST", p.replace("resumo", "outra"), { token: e.token, bruto: gzipSync("{}") })).s, 400);
  assert.equal((await pedir("GET", g, { token: f.token })).s, 404);
  const { codigo } = (await pedir("POST", "codigo", { token: e.token })).d;
  const s = (await pedir("POST", "trocar", { corpo: { codigo: codigo.toLowerCase() } })).d.sessao;
  assert.equal((await pedir("POST", "trocar", { corpo: { codigo } })).s, 404);
  const m = await pedir("GET", g, { token: s });
  assert.equal(m.d.dono, "Edu");
  assert.match(m.h.get("cache-control"), /private/);
  assert.equal((await pedir("GET", "eu", { token: s })).d.carreiras.length, 1);
  // a sessão do site só lê: não envia nem apaga
  assert.equal((await mandar(s, [abate(91, 100)])).s, 401);
  assert.equal((await pedir("POST", "apagar", { token: s })).s, 401);
  const n = (await pedir("POST", "recuperar", { corpo: { codigo: e.recuperacao } })).d;
  assert.equal(n.apelido, "Edu");
  assert.equal((await pedir("GET", "eu", { token: e.token })).s, 401);
  assert.equal((await pedir("GET", "eu", { token: s })).s, 401);
  assert.equal((await pedir("GET", g, { token: n.token })).d.dono, "Edu");
});

test("adivinhar código trava", async () => {
  let ult;
  for (let i = 0; i < 12; i++) ult = await pedir("POST", "trocar", { corpo: { codigo: "AAAA-AAAA" }, ip: "chato" });
  assert.equal(ult.s, 429);
});

test("apagar leva tudo", async () => {
  const g = await entrar("Gil");
  await mandar(g.token, [abate(501, 100)], "2026.11.09-00.00.00");
  await pedir("POST", `tela?carreira=${CAR}&rota=resumo`, { token: g.token, bruto: gzipSync("{}") });
  assert.equal((await pedir("POST", "apagar", { token: g.token })).s, 200);
  const [r] = await q("select (select count(*) from pr_abates where identificador = 501)::int + (select count(*) from pr_jogadores where apelido = 'Gil')::int as n");
  assert.equal(r.n, 0);
});

test("todas as tabelas têm RLS", async () => {
  const r = await q("select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity");
  assert.deepEqual(r, []);
});
