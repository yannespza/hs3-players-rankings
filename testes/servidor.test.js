// Precisa de um Postgres vazio: DATABASE_URL=... npm test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { before, after, test } from "node:test";
import { gunzipSync, gzipSync } from "node:zlib";
import { atender, conferir, medalha } from "../lib/rotas.js";
import { banco, q } from "../lib/banco.js";
import { armaServe, daSemana, lerPedido, segunda } from "../lib/desafios.js";
import { CLASSE, CLASSES } from "../lib/classes.js";
import { campeoes, destaques, edicoes, inicioDo, mesDe, somarMes } from "../lib/competicao.js";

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
  assert.deepEqual(g.map(x => [x.apelido, x.pontos, x.especies]), [["Caio", 13, 2], ["Duda", 6, 1]]);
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
  const n = (await pedir("POST", "recuperar", { corpo: { codigo: e.recuperacao } })).d;
  assert.equal(n.apelido, "Edu");
  assert.equal((await pedir("GET", "eu", { token: e.token })).s, 401);       // o leitor antigo sai
  assert.equal((await pedir("GET", "eu", { token: s })).s, 200);             // o site continua aberto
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

// ------------------------------------------------------------ partes 2 e 3
const agora = () => new Date().toISOString();
const sessaoDe = async token => (await pedir("POST", "trocar", { corpo: { codigo: (await pedir("POST", "codigo", { token })).d.codigo } })).d.sessao;
const abertos = async () => (await pedir("GET", "desafios")).d.lista;

test("semana: começa segunda 00:00 de Brasília e não repete antes de passar por todas as espécies", () => {
  const seg = Date.parse("2026-12-21T03:00:00Z");
  assert.equal(segunda(Date.parse("2026-12-26T23:00:00Z")), seg);
  assert.equal(segunda(seg), seg);
  assert.equal(segunda(seg - 1), seg - 7 * 86400_000);
  assert.equal(daSemana(seg).id, "semana-2026-12-21");
  const l = Array.from({ length: 15 }, (_, i) => daSemana(seg + i * 7 * 86400_000).especie);
  assert.equal(new Set(l).size, 15);
});

test("desafio da semana: dois pedidos juntos criam um só", async () => {
  await Promise.all([pedir("GET", "desafios"), pedir("GET", "desafios"), pedir("GET", "desafios")]);
  assert.equal((await q("select count(*)::int as n from pr_desafios where semanal"))[0].n, 1);
});

test("desafio: criar, filtros, prazo, limite e quem apaga", async () => {
  for (const c of [{}, { especie: "__proto__", metrica: "pontos", dias: 7 }, { especie: ELK, metrica: "x", dias: 7 }, { especie: ELK, metrica: "pontos", dias: 30 },
    { especie: ELK, metrica: "pontos", dias: 7, distancia_min: 5 }, { especie: ELK, metrica: "pontos", dias: 7, arma: "'; drop" }]) assert.equal(typeof lerPedido(c), "string");
  const a = await entrar("Desafiante"), b = await entrar("Rival");
  assert.equal((await pedir("POST", "desafio", { corpo: { especie: ELK, metrica: "pontos", dias: 7 } })).s, 401);
  const s = await sessaoDe(a.token);
  assert.equal((await pedir("POST", "desafio", { token: s, corpo: { especie: ELK, metrica: "distancia", dias: 7, sexo: 0, distancia_min: 100, um_tiro: true, orgao: "Heart" } })).s, 200);
  const d = (await abertos()).find(x => x.criador_apelido === "Desafiante");
  assert.ok(d && !("criador" in d));
  const F = agora(), C2 = "2026.11.02-10.00.00";
  await mandar(b.token, [abate(1, 200, { feito_em: F, distancia_m: 150 }), abate(2, 200, { feito_em: F, distancia_m: 180 }),
    abate(3, 200, { feito_em: F, distancia_m: 300, tiros: 2 }), abate(4, 200, { feito_em: F, distancia_m: 310, sexo: 1 }), abate(5, 200, { feito_em: F, distancia_m: 320, orgaos: ["Lungs"] }),
    abate(6, 200, { feito_em: F, distancia_m: 330, licenca: false }), abate(7, 200, { feito_em: F, distancia_m: 340, calibre_ok: false }), abate(8, 200, { distancia_m: 400 })], C2);
  const m = (await abertos()).find(x => x.id === d.id).marcas;
  assert.deepEqual(m.map(x => [x.apelido, x.valor]), [["Rival", 180]]);
  // chegou depois do prazo
  await q("update pr_desafios set inicio = now() - interval '5 days', fim = now() - interval '3 days' where id = $1", [d.id]);
  await q("update pr_abates set feito_em = now() - interval '4 days' where carreira = $1 and identificador = 2", [C2]);
  assert.equal((await abertos()).find(x => x.id === d.id).marcas.length, 0);
  await q("update pr_abates set recebido = now() - interval '47 hours' where carreira = $1", [C2]);
  assert.equal((await abertos()).find(x => x.id === d.id).marcas.length, 1);
  for (let i = 0; i < 3; i++) assert.equal((await pedir("POST", "desafio", { token: s, corpo: { especie: ELK, metrica: "peso", dias: 1 } })).s, 200);
  assert.equal((await pedir("POST", "desafio", { token: s, corpo: { especie: ELK, metrica: "peso", dias: 1 } })).s, 400);
  assert.equal((await pedir("POST", "desafio_apagar", { token: b.token, corpo: { id: d.id } })).s, 404);
  assert.equal((await pedir("POST", "desafio_apagar", { token: s, corpo: { id: d.id } })).s, 200);
  assert.equal((await pedir("POST", "desafio_apagar", { token: s, corpo: { id: daSemana(Date.now()).id } })).s, 404);
});

test("desafio: a arma tem de servir para a espécie, pela tabela do jogo", async () => {
  const base = JSON.parse(readFileSync("public/base/base.json")), mun = JSON.parse(readFileSync("public/base/armas.json")), P = "Animals.Types.";
  const com = Object.keys(base.especies).filter(t => base.especies[t].reservas.length);
  assert.deepEqual(Object.keys(mun.especies).sort(), com.sort());
  for (const k of Object.keys(mun.armas)) { assert.ok(base.itens[k]?.nome, k); assert.ok(com.some(t => armaServe(k, t)), k); }
  for (const t of com) for (const m of mun.especies[t]) assert.ok(mun.municoes[m], m);
  // .22 LR: raposa sim, uapiti não; espingarda: serve nos dois, com chumbo ou bala única; rifle .308: uapiti sim, codorna não
  assert.deepEqual([armaServe("ID_Browning_BL22GradeII", P + "Fox.Red"), armaServe("ID_Browning_BL22GradeII", ELK)], [true, false]);
  assert.deepEqual([armaServe("ID_Haenel_CR308", ELK), armaServe("ID_Haenel_CR308", P + "Bird.Quail"), armaServe("ID_Remington_Model1100", P + "Bird.Quail")], [true, false, true]);
  const p = { metrica: "pontos", dias: 7 };
  assert.equal(lerPedido({ ...p, especie: ELK, arma: "ID_Browning_BL22GradeII" }), "Essa arma não serve para essa espécie.");
  assert.equal(lerPedido({ ...p, especie: ELK, arma: "ID_Haenel_CR308" }).arma, "ID_Haenel_CR308");
});

test("liga do mês: conta pelo mês de Brasília", async () => {
  const a = await entrar("Virada");
  await mandar(a.token, [abate(1, 200, { feito_em: "2026-12-01T02:30:00Z" })], "2026.11.03-10.00.00");   // 30/11 23h30 em Brasília
  const no = async m => (await pedir("GET", "ranking?mes=" + m)).d.geral.some(x => x.apelido === "Virada");
  assert.equal(await no("2026-11"), true);
  assert.equal(await no("2026-12"), false);
  assert.equal((await pedir("GET", "ranking?mes=2026-13")).s, 400);
});

test("moderação: denunciar, ocultar, bloquear e não voltar com o mesmo save", async () => {
  const a = await entrar("Suspeito"), b = await entrar("Fiscal"), C3 = "2026.11.04-10.00.00";
  await mandar(a.token, [abate(1, 390)], C3);
  const linha = async () => (await pedir("GET", "especie?tag=" + ELK)).d.linhas.find(x => x.apelido === "Suspeito");
  const { codigo } = await linha();
  assert.equal(typeof codigo, "string");
  const den = (t, c) => pedir("POST", "denunciar", { token: t, corpo: { codigo: c, motivo: "pontos demais" } });
  assert.equal((await den(b.token, Number(codigo))).s, 200);
  assert.equal((await den(a.token, Number(codigo))).s, 404);          // não denuncia o próprio
  assert.equal((await pedir("GET", "moderacao", { token: b.token })).s, 403);
  assert.equal((await pedir("POST", "moderar", { token: b.token, corpo: { acao: "ocultar", codigo } })).s, 403);
  await q("update pr_jogadores set admin = true where apelido = 'Fiscal'");
  const m = (await pedir("GET", "moderacao", { token: b.token })).d;
  assert.deepEqual([m.denuncias[0].apelido, m.denuncias[0].n, m.denuncias[0].motivos], ["Suspeito", 1, ["pontos demais"]]);
  const mod = corpo => pedir("POST", "moderar", { token: b.token, corpo });
  assert.equal((await mod({ acao: "ocultar", codigo })).s, 200);
  assert.equal(await linha(), undefined);
  assert.equal((await mod({ acao: "mostrar", codigo })).s, 200);
  assert.ok(await linha());
  assert.equal((await mod({ acao: "bloquear", apelido: "suspeito" })).s, 200);
  assert.equal(await linha(), undefined);
  assert.equal((await mod({ acao: "bloquear", apelido: "Fiscal" })).s, 404);   // a moderação não se bloqueia
  await pedir("POST", "apagar", { token: a.token });
  const n = await entrar("Suspeito2");
  assert.equal((await mandar(n.token, [abate(1, 390)], C3)).s, 403);
});

test("o nome do arquivo da API não ocupa um parâmetro usado pelas rotas (a Vercel põe os dois na mesma lista)", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const [, nome] = /^\[(\w+)\]\.js$/.exec(readdirSync("api")[0]);
  const usados = [...readFileSync("lib/rotas.js", "utf8").matchAll(/searchParams\.get\("(\w+)"\)/g)].map(m => m[1]);
  assert.ok(usados.includes("rota") && !usados.includes(nome));
});

test("ficha pública: só do melhor abate, só com o aceite novo, e sem nada que o jogador invente", async () => {
  const C = "2026.11.05-10.00.00", lixo = "<img src=x onerror=1>";
  const z = (await pedir("POST", "entrar", { corpo: { apelido: "Ficha", aceite: 2 } })).d, v = (await pedir("POST", "entrar", { corpo: { apelido: "Antigo", aceite: 1 } })).d;
  const ts = Date.parse("2026-12-20T10:00:00Z") / 1000;
  const tela = [{ identificador: 71, ts, id: 999, hora_jogo: 8.57, dia_jogo: 47, idade_classe: "Veterano", especie_nome: lixo, galhada: { esq: { pontas: 7, modelo: lixo }, dir: { pontas: lixo } },
    pontuacao: { caca: [{ item: "Age", nome: lixo, pts: 25, max: 999 }, { item: "Age", pts: 25 }, { item: lixo, pts: 1 }, { item: "NeededShots", pts: 9999 }], creditos: 210, xp: lixo },
    figuras: { emblema: "https://mal.example/x.png" }, pelo: { tom: lixo },
    tiros_save: [{ arma: "ID_Browning_BL22GradeII", municao: "B_Ammo_308", local: [-440998, -172556, 1], distancia_m: 149, vento: "pelas suas costas (leva seu cheiro ao bicho)", vento_kmh: 16.2,
      estado: lixo, arma_nome: lixo, img_arma: lixo, orgaos_dano: [["Falso", 250, "Animals.Organs.Heart"], [lixo, 1, lixo]] }] }];
  for (const [j, c] of [[z, C], [v, "2026.11.06-10.00.00"]]) {
    await mandar(j.token, [abate(71, 380), abate(72, 300)], c);
    assert.equal((await pedir("POST", `tela?carreira=${c}&rota=abates`, { token: j.token, bruto: gzipSync(JSON.stringify(tela)) })).s, 200);
  }
  const cod = async (ap, i) => (await q("select a.codigo from pr_abates a join pr_jogadores j on j.id = a.jogador where j.apelido = $1 and identificador = $2", [ap, i]))[0].codigo;
  const r = await pedir("GET", "abate?codigo=" + await cod("Ficha", 71)), f = r.d, txt = JSON.stringify(f);
  assert.equal(r.s, 200);
  assert.deepEqual([f.apelido, f.completa, f.hora_jogo, f.dia_jogo, f.idade_classe, f.pontos_trofeu], ["Ficha", true, 8.57, 47, "Veterano", 380]);
  assert.deepEqual([f.tiros_save[0].arma_nome, f.tiros_save[0].vento, f.tiros_save[0].estado], ["BL-22 Grade II", "pelas costas do caçador (leva o cheiro ao bicho)", null]);
  assert.deepEqual(f.tiros_save[0].orgaos_dano, [["Coração", 250, "Animals.Organs.Heart"]]);
  assert.deepEqual([f.pontuacao.total, f.pontuacao.max, f.pontuacao.xp], [25, 25, null]);
  for (const x of ["<img", "mal.example", "440998", "999", "local", "identificador", "carreira", "jogador"]) assert.ok(!txt.includes(x), x);
  assert.equal((await pedir("GET", "abate?codigo=" + await cod("Ficha", 72))).s, 404);            // não é o melhor dele
  for (const c of ["", "abc", "1.5", "99999999"]) assert.equal((await pedir("GET", "abate?codigo=" + c)).s, 404);
  const antigo = async () => (await pedir("GET", "abate?codigo=" + await cod("Antigo", 71))).d;
  assert.deepEqual([(await antigo()).completa, (await antigo()).hora_jogo, (await antigo()).distancia_m], [false, undefined, 120.5]);
  assert.equal((await pedir("POST", "ficha_publica", { corpo: { valor: true } })).s, 401);
  assert.equal((await pedir("POST", "ficha_publica", { token: v.token, corpo: { valor: "sim" } })).s, 400);
  assert.equal((await pedir("POST", "ficha_publica", { token: v.token, corpo: { valor: true } })).s, 200);
  assert.equal((await antigo()).completa, true);
  const c = (await pedir("GET", "cacador?apelido=ficha")).d;
  assert.deepEqual([c.apelido, c.linhas.length, c.linhas[0].pontos], ["Ficha", 1, 380]);
  assert.equal((await pedir("GET", "cacador?apelido=ninguem")).s, 404);
});

test("melhor abate é o de maior medalha, não o de mais pontos (a fêmea tem tabela própria)", async () => {
  const C = "2026.11.07-10.00.00", j = await entrar("Medalha"), o = await entrar("Outro");
  assert.deepEqual([medalha(ELK, 0, 250), medalha(ELK, 1, 220)], [1, 3]);        // macho com mais pontos é bronze; fêmea com menos é ouro
  await mandar(j.token, [abate(81, 250), abate(82, 220, { sexo: 1 })], C);
  await mandar(o.token, [abate(83, 280)], "2026.11.08-10.00.00");                 // macho prata, com mais pontos que os dois
  const c = (await pedir("GET", "cacador?apelido=Medalha")).d.linhas;
  assert.deepEqual(c.map(x => [x.pontos, x.medalha]), [[220, 3]]);
  const e = (await pedir("GET", "especie?tag=" + ELK)).d.linhas.filter(x => ["Medalha", "Outro"].includes(x.apelido));
  assert.deepEqual(e.map(x => [x.apelido, x.pontos]), [["Medalha", 220], ["Outro", 280]]);
  const g = (await pedir("GET", "ranking")).d.geral.find(x => x.apelido === "Medalha");
  assert.deepEqual([g.ouros, g.bronzes, g.especies], [1, 1, 1]);                  // o geral e a página do caçador contam igual
});

test("somam os 3 melhores de cada espécie, o quarto fica de fora e as medalhas batem com os pontos", async () => {
  const C = "2026.11.12-10.00.00", j = await entrar("Três Vagas"), Q = "Animals.Types.Bird.Quail", RT = "Animals.Types.Bird.Turkey.RioGrande";
  assert.deepEqual([medalha(ELK, 0, 470), medalha(ELK, 0, 400), medalha(ELK, 0, 250)], [4, 3, 1]);
  await mandar(j.token, [abate(91, 250), abate(92, 480), abate(93, 400), abate(94, 470), abate(95, 260), abate(96, 80, { especie: Q })], C);
  const eu = async () => { const d = (await pedir("GET", "ranking")).d; return [d.geral, d.classes.grandes].map(l => l.find(x => x.apelido === "Três Vagas")); };
  let [g, gr] = await eu();
  assert.deepEqual([gr.pontos, gr.platinas, gr.ouros, gr.bronzes, gr.especies], [20, 2, 1, 0, 1]);
  const pts = v => v.reduce((s, a) => s + [0, 1, 2, 4, 8][a.m], 0), med = v => v.map(a => a.m), cac = async () => (await pedir("GET", "cacador?apelido=" + encodeURIComponent("Três Vagas"))).d.linhas;
  let c = await cac();
  assert.deepEqual(c.find(x => x.especie === ELK).tres, [{ m: 4, p: 480, s: 0 }, { m: 4, p: 470, s: 0 }, { m: 3, p: 400, s: 0 }]);
  assert.equal(c.length, 2);
  assert.equal(c.reduce((s, x) => s + pts(x.tres), 0), g.pontos);                // a soma das vagas à vista é o que o ranking mostra
  assert.deepEqual(med((await pedir("GET", "especie?tag=" + ELK)).d.linhas.find(x => x.apelido === "Três Vagas").tres), [4, 4, 3]);
  // na página da espécie manda a soma, não o melhor troféu: um só de platina fica atrás de três bons
  const so = await entrar("Um Só");
  await mandar(so.token, [abate(97, 505)], "2026.11.13-10.00.00");
  const ordem = (await pedir("GET", "especie?tag=" + ELK)).d.linhas.map(x => x.apelido);
  assert.ok(ordem.indexOf("Três Vagas") < ordem.indexOf("Um Só"));
  // espécie que vive nas duas reservas: as mesmas 3 vagas; com o filtro, só as da reserva
  await mandar(j.token, [1, 2, 3, 4].map(n => abate(100 + n, 60, { especie: RT, reserva: n < 3 ? "Texas_a" : "Colorado_BlockOut" })), C);
  c = await cac(); [g] = await eu();
  assert.equal(c.filter(x => x.especie === RT).length, 1);
  assert.equal(c.find(x => x.especie === RT).tres.length, 3);
  assert.equal(c.reduce((s, x) => s + pts(x.tres), 0), g.pontos);
  assert.equal((await pedir("GET", `especie?tag=${RT}&reserva=Texas_a`)).d.linhas.find(x => x.apelido === "Três Vagas").tres.length, 2);
  // abate escondido pela moderação libera a vaga
  await q("update pr_abates set oculto = true where identificador = 92 and carreira = $1", [C]);
  assert.deepEqual(med((await cac()).find(x => x.especie === ELK).tres), [4, 3, 1]);
});

test("ligar aparelhos: o código avisa quando foi usado, a mesma conta não ganha sessão nova e trocar de conta pede confirmação", async () => {
  const a = (await pedir("POST", "entrar", { corpo: { apelido: "Liga A", aceite: 2 } })).d, b = (await pedir("POST", "entrar", { corpo: { apelido: "Liga B", aceite: 2 } })).d;
  const novo = async () => (await pedir("POST", "codigo", { token: a.sessao })).d.codigo, espera = async () => (await pedir("GET", "codigo", { token: a.sessao })).d.esperando;
  assert.equal((await pedir("GET", "codigo")).s, 401);
  assert.equal(await espera(), false);
  const c = await novo();
  assert.equal(await espera(), true);
  assert.deepEqual((await pedir("POST", "trocar", { corpo: { codigo: c }, token: b.sessao })).d, { outra: "Liga A" });   // só avisa: o código continua valendo
  assert.equal(await espera(), true);
  const r = (await pedir("POST", "trocar", { corpo: { codigo: c, trocar: true }, token: b.sessao })).d;
  assert.equal((await pedir("GET", "eu", { token: r.sessao })).d.apelido, "Liga A");
  assert.equal(await espera(), false);
  assert.equal((await pedir("POST", "trocar", { corpo: { codigo: c } })).s, 404);                                        // serve uma vez
  assert.deepEqual((await pedir("POST", "trocar", { corpo: { codigo: await novo() }, token: a.sessao })).d, { mesma: true });
  assert.equal(await espera(), false);
  assert.match((await pedir("POST", "trocar", { corpo: { codigo: await novo() }, token: "x".repeat(43) })).d.sessao, /^[\w-]{40,}$/);   // sessão vencida não atrapalha
});

test("conta só pelo site: cria, envia o save, guarda o histórico do manejo, volta com o código e apaga", async () => {
  const C = "2026.11.09-10.00.00";
  const c = (await pedir("POST", "entrar", { corpo: { apelido: "Só Site", aceite: 2 } })).d, s = c.sessao;
  assert.match(s, /^[\w-]{40,}$/);
  assert.equal((await mandar(s, [abate(101, 300)], C)).d.novos, 1);
  const censo = { Colorado_BlockOut: { nascidos: 7 } };
  assert.equal((await pedir("POST", `tela?carreira=${C}&rota=censo`, { token: s, bruto: gzipSync(JSON.stringify(censo)) })).s, 200);
  assert.deepEqual((await pedir("GET", `minha?carreira=${C}&rota=censo`, { token: s })).d, censo);
  assert.equal((await pedir("GET", `minha?carreira=${C}&rota=censo`, { token: (await entrar("Xereta")).token })).s, 404);
  // outro aparelho: entra com o código de recuperação e o primeiro continua dentro
  const v = await pedir("POST", "voltar", { corpo: { codigo: c.recuperacao.toLowerCase() } });
  assert.deepEqual([v.s, v.d.apelido], [200, "Só Site"]);
  assert.equal((await pedir("GET", "eu", { token: v.d.sessao })).d.carreiras[0].abates, 1);
  assert.equal((await pedir("GET", "eu", { token: s })).s, 200);
  assert.equal((await pedir("POST", "voltar", { corpo: { codigo: "AAAA-AAAA-AAAA-AAAA" } })).s, 404);
  // código novo: o velho deixa de valer
  const novo = (await pedir("POST", "nova_recuperacao", { token: s })).d.recuperacao;
  assert.match(novo, /^(\w{4}-){3}\w{4}$/);
  assert.equal((await pedir("POST", "voltar", { corpo: { codigo: c.recuperacao } })).s, 404);
  assert.equal((await pedir("POST", "voltar", { corpo: { codigo: novo } })).s, 200);
  assert.equal((await pedir("POST", "nova_recuperacao", {})).s, 401);
  // a sessão cria o código para conectar outro aparelho e também apaga a conta
  const { codigo } = (await pedir("POST", "codigo", { token: s })).d;
  assert.equal((await pedir("POST", "trocar", { corpo: { codigo } })).s, 200);
  assert.equal((await pedir("POST", "apagar", { token: v.d.sessao })).s, 200);
  assert.equal((await pedir("GET", "eu", { token: s })).s, 401);
  assert.equal((await q("select 1 from pr_abates where carreira = $1", [C])).length, 0);
});

test("sessão: renova a cada visita e guarda no máximo 10 aparelhos", async () => {
  const c = (await pedir("POST", "entrar", { corpo: { apelido: "Aparelhos", aceite: 2 } })).d;
  await q("update pr_sessoes set expira = now() + interval '3 days'");
  assert.equal((await pedir("GET", "eu", { token: c.sessao })).s, 200);
  const [{ dias }] = await q("select extract(day from s.expira - now())::int as dias from pr_sessoes s join pr_jogadores j on j.id = s.jogador where j.apelido = 'Aparelhos'");
  assert.ok(dias >= 88, dias);
  for (let i = 0; i < 11; i++) assert.equal((await pedir("POST", "voltar", { corpo: { codigo: c.recuperacao }, ip: "casa" + (i % 3) })).s, 200);
  const [{ n }] = await q("select count(*)::int as n from pr_sessoes s join pr_jogadores j on j.id = s.jogador where j.apelido = 'Aparelhos'");
  assert.equal(n, 10);
});

test("classes: toda espécie tem uma, pelo porte", () => {
  const de = n => CLASSE["Animals.Types." + n];
  assert.ok(Object.values(CLASSE).every(c => CLASSES.includes(c)));
  assert.deepEqual(["Elk", "Bear.Black", "Deer.DesertMule", "Antelope.Nilgai"].map(de), Array(4).fill("grandes"));
  assert.deepEqual(["Deer.WhiteTail.Texas", "Pig.Feral", "Pronghorn.American", "Feline.Cougar", "Wolf.Gray", "Peccary.Collared"].map(de), Array(6).fill("medios"));
  assert.deepEqual(["Rabbit.CottonTail.Texas", "Hare.JackRabbit", "PrairieDog.BlackTail", "Fox.Red", "Canine.Coyote.Plains", "Feline.Bobcat.Texas"].map(de), Array(6).fill("pequenos"));
  assert.deepEqual(["Bird.Quail", "Bird.Turkey.RioGrande", "Bird.Goose.Canada"].map(de), Array(3).fill("aves"));
});

test("ranking por classe: cada um só com o que caçou nela, e a soma é o geral", async () => {
  const a = await entrar("Classe A"), T = "Animals.Types.";
  await mandar(a.token, [abate(901, 470), abate(902, 95, { especie: T + "Bird.Quail" }), abate(903, 60, { especie: T + "Rabbit.CottonTail.Texas", reserva: "Texas_a" })], "2026.11.20-00.00.00");
  const { d } = await pedir("GET", "ranking"), eu = l => l.find(x => x.apelido === "Classe A");
  assert.deepEqual(CLASSES.map(c => eu(d.classes[c])?.pontos), [8, undefined, 2, 8]);
  assert.equal(eu(d.geral).pontos, 18);
  assert.equal(eu(d.geral).especies, 3);
  assert.ok(d.especies.every(x => CLASSES.includes(x.classe)));
});

test("competição: nota pela tabela, bônus, 3 espécies por classe e o que não vale fica de fora", async () => {
  const agora = Date.now(), mes = mesDe(agora), quando = new Date(Math.max(inicioDo(mes), agora - 60_000)).toISOString();
  const ini = await entrar("Copa A"), b = await entrar("Copa B"), dest = destaques(mes), T = "Animals.Types.";
  const seco = { feito_em: quando, tiros: 2, orgaos: ["Flesh"] }, extra = e => Object.values(dest).flat().includes(e) ? 10 : 0;
  const aves = ["Bird.Quail", "Bird.Pheasant", "Bird.Chukar", "Bird.Dove.Mourning"].map(x => T + x);
  await mandar(ini.token, [
    abate(1, 90, { ...seco, especie: aves[0] }), abate(2, 60, { ...seco, especie: aves[0] }),          // a mesma espécie não soma duas vezes
    abate(3, 80, { ...seco, especie: aves[1] }), abate(4, 70, { ...seco, especie: aves[2] }), abate(5, 1, { ...seco, especie: aves[3] }),
    abate(6, 464, { ...seco }),                                                                       // uapiti no começo da platina: nota 90
    abate(7, 100, { ...seco, especie: T + "Fox.Red", licenca: false }), abate(8, 100, { ...seco, especie: T + "Fox.Red", calibre_ok: false }),
    abate(9, 100, { ...seco, especie: T + "Fox.Red", feito_em: new Date(Math.max(inicioDo(mes) - 60_000, Date.parse("2026-10-02"))).toISOString() }),
  ], "2026.12.01-00.00.00");
  await mandar(b.token, [abate(1, 90, { ...seco, especie: aves[0], tiros: 1, orgaos: ["Heart"] })], "2026.12.02-00.00.00");
  const { s, d } = await pedir("GET", "competicao?mes=" + mes), eu = (l, n) => l.find(x => x.apelido === n);
  assert.equal(s, 200);
  assert.equal(d.situacao, "aberta");
  const a = eu(d.classes.aves, "Copa A");
  assert.equal(a.abates.length, 3);
  assert.equal(new Set(a.abates.map(x => x.especie)).size, 3);
  const notas = aves.slice(0, 3).map((e, i) => [90, 80, 70][i] + extra(e)), quarta = 1 + extra(aves[3]);
  assert.equal(a.total, [...notas, quarta].sort((x, y) => y - x).slice(0, 3).reduce((x, y) => x + y));
  assert.equal(eu(d.classes.grandes, "Copa A").abates[0].nota, 90);
  assert.equal(eu(d.classes.pequenos, "Copa A"), undefined);
  assert.equal(eu(d.classes.aves, "Copa B").total, 90 + 5 + 5 + extra(aves[0]));
  assert.equal(eu(d.geral, "Copa A").total, a.total + eu(d.classes.grandes, "Copa A").total);
  assert.doesNotMatch(JSON.stringify(d), /identificador|carreira|jogador/);
  assert.equal((await pedir("GET", "competicao?mes=2020-01")).s, 404);
  assert.equal((await pedir("GET", "competicao?mes=x")).s, 400);
  assert.equal((await pedir("GET", "campeoes")).s, 200);
});

test("competição: o mês é o de Brasília, e o animal do mês passa por todos antes de repetir", async () => {
  assert.equal(mesDe(Date.parse("2027-02-01T02:59:00Z")), "2027-01");
  assert.equal(mesDe(Date.parse("2027-02-01T03:00:00Z")), "2027-02");
  assert.equal(somarMes("2026-12", 1), "2027-01");
  assert.deepEqual(edicoes(Date.parse("2027-02-10T00:00:00Z")), ["2027-02", "2027-01", "2026-12"]);
  for (const c of CLASSES) {
    const v = Array.from({ length: 6 }, (_, i) => destaques(somarMes("2027-01", i))[c][0]);
    assert.equal(new Set(v).size, 6, c);
  }
  const l = await campeoes(Date.parse("2027-02-03T04:00:00Z"));   // janeiro fechou há mais de 48 h; dezembro foi teste
  assert.deepEqual(l.map(x => x.mes), ["2027-01"]);
});
