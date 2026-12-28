// Regras do servidor. Cada rota recebe { req, url, ip } e devolve um Response (ou um objeto, que vira JSON).
import { createHash, randomBytes, randomInt } from "node:crypto";
import { gunzipSync } from "node:zlib";
import base from "../public/base/base.json" with { type: "json" };
import { q } from "./banco.js";
import { fichaPublica } from "./ficha.js";
import { CLASSE, CLASSES, PARES } from "./classes.js";
import { campeoes, competicao, edicoes } from "./competicao.js";
import { garantirSemana, lerPedido, listar } from "./desafios.js";

const RESERVAS = ["Colorado_BlockOut", "Texas_a"];
// "censo" é o histórico do Manejo (quem nasceu e morreu entre uma leitura e outra): só o dono lê, e a próxima leitura parte dele
const TELAS = ["abates", "pontuacao", "recordes", "resumo", "trofeus", "manejo", "mapa", "linha", "jornal", "colecao", "censo"];
const VALOR = "case medalha when 4 then 8 when 3 then 4 when 2 then 2 when 1 then 1 else 0 end";
const SESSAO_DIAS = 90;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O e 1/I
const hash = t => createHash("sha256").update(String(t)).digest("hex");
const codigo = n => Array.from({ length: n }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");
const normal = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export class Erro extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

async function corpoJson(req, max = 1_000_000) {
  const t = await req.text();
  if (t.length > max) throw new Erro(413, "Envio grande demais.");
  try {
    const v = JSON.parse(t || "{}");
    if (v && typeof v === "object") return v;
  } catch { /* cai no erro abaixo */ }
  throw new Erro(400, "Envio inválido.");
}

async function limite(chave, max, segundos, msg = "Muitas tentativas. Espere um pouco e tente de novo.") {
  const [r] = await q(`insert into pr_limites as l (chave, n, ate) values ($1, 1, now() + make_interval(secs => $2))
    on conflict (chave) do update set n = case when l.ate < now() then 1 else l.n + 1 end,
      ate = case when l.ate < now() then now() + make_interval(secs => $2) else l.ate end returning n`, [chave, segundos]);
  if (r.n > max) throw new Erro(429, msg);
}

const bearer = req => (/^Bearer ([\w-]{20,200})$/.exec(req.headers.get("authorization") || "") || [])[1];

/** quem é: uma sessão do site ou o token do leitor. Os dois valem para tudo: o site também envia o save. */
async function quem(req) {
  const t = bearer(req);
  if (t) {
    const campos = "j.id, j.apelido, j.bloqueado, j.admin, j.ficha_publica";
    const [j] = await q(`select ${campos} from pr_jogadores j where j.token_hash = $1
      union all select ${campos} from pr_sessoes s join pr_jogadores j on j.id = s.jogador where s.hash = $1 and s.expira > now() limit 1`, [hash(t)]);
    if (j) return j;
  }
  throw new Erro(401, "Entre de novo.");
}

const carreiraOk = c => { if (!/^\d{4}\.\d{2}\.\d{2}-\d{2}\.\d{2}\.\d{2}$/.test(c || "")) throw new Erro(400, "Save inválido."); return c; };
const reservaOk = r => { if (r && !RESERVAS.includes(r)) throw new Erro(400, "Reserva inválida."); return r || null; };

const daBase = tag => typeof tag === "string" && Object.hasOwn(base.especies, tag) ? base.especies[tag] : null;

export function medalha(especie, sexo, pontos) {
  const e = daBase(especie);
  if (!e) return null;
  const f = e[sexo === 1 ? "femea" : "macho"];
  for (const n of [4, 3, 2, 1]) if (pontos >= f[n - 1] && (f[n - 1] > 0 || n === 1)) return n;
  return 0;
}

const num = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const nomeItem = v => typeof v === "string" && /^[\w.-]{1,80}$/.test(v) ? v : null;
const LANCAMENTO = Date.parse("2026-10-01T00:00:00Z");

/** confere um abate; devolve a linha pronta ou null se não é possível no jogo */
export function conferir(a, agora = Date.now()) {
  if (!a || typeof a !== "object") return null;
  const e = daBase(a.especie), quando = Date.parse(a.feito_em);
  if (!e || !RESERVAS.includes(a.reserva) || !Number.isInteger(a.identificador) || Math.abs(a.identificador) > 2147483648) return null;
  if (!(quando >= LANCAMENTO && quando <= agora + 3600_000)) return null;
  if (![0, 1].includes(a.sexo)) return null;
  const teto = (a.sexo === 1 ? e.max_femea : e.max) || 1000;
  if (!num(a.pontos, 0.1, teto * 1.1) || !num(a.tiros, 1, 60) || !num(a.distancia_m, 0, 1500)) return null;
  return { identificador: a.identificador, feito_em: new Date(quando).toISOString(), especie: a.especie, reserva: a.reserva, sexo: a.sexo,
    pontos: a.pontos, medalha: medalha(a.especie, a.sexo, a.pontos), peso_kg: num(a.peso_kg, 0, 3000) ? a.peso_kg : null, arma: nomeItem(a.arma),
    municao: nomeItem(a.municao), distancia_m: a.distancia_m, tiros: Math.round(a.tiros),
    orgaos: Array.isArray(a.orgaos) ? a.orgaos.filter(o => typeof o === "string" && /^[A-Za-z]{2,20}$/.test(o)).slice(0, 12) : [],
    licenca: a.licenca === true, calibre_ok: a.calibre_ok === true };
}

async function novaSessao(jogador) {
  const t = randomBytes(32).toString("base64url");
  await q("delete from pr_sessoes where expira < now()");
  await q("insert into pr_sessoes (hash, jogador, expira) values ($1, $2, now() + make_interval(days => $3))", [hash(t), jogador, SESSAO_DIAS]);
  // no máximo 10 aparelhos por conta: o mais antigo sai
  await q("delete from pr_sessoes where jogador = $1 and hash not in (select hash from pr_sessoes where jogador = $1 order by expira desc limit 10)", [jogador]);
  return t;
}

const publico = (dados, s = 120) => Response.json(dados, { headers: {
  "Cache-Control": "public, max-age=30", "CDN-Cache-Control": `public, s-maxage=${s}, stale-while-revalidate=600` } });

const LINHA = `j.apelido, a.especie, a.reserva, a.sexo, a.pontos::float as pontos, a.medalha, a.peso_kg::float as peso_kg, a.arma,
  a.distancia_m::float as distancia_m, a.tiros, a.orgaos, a.feito_em, a.codigo`;
// em cada espécie somam os 3 melhores abates de cada caçador. Deles vão a medalha (m), o troféu (p) e o sexo (s): é o que explica os pontos.
// Arma, tiro e data só do melhor; o resto continua particular
const SOMAM = 3;
const comTres = reserva => `${LINHA}, (select coalesce(json_agg(json_build_object('m', y.medalha, 'p', y.pontos::float, 's', y.sexo) order by y.medalha desc, y.pontos desc), '[]'::json)
  from (select z.medalha, z.pontos, z.sexo from pr_abates z where z.jogador = a.jogador and z.especie = a.especie
  and z.medalha > 0 and not z.oculto and (${reserva}::text is null or z.reserva = ${reserva}) order by z.medalha desc, z.pontos desc limit ${SOMAM}) y) as tres`;
// à vista de todos: só o melhor abate de cada caçador por espécie e reserva. Melhor é o de maior medalha (é ela que soma no
// geral, e a fêmea tem tabela própria); no empate, o de mais pontos.
const MELHOR = `not a.oculto and not j.bloqueado and not exists (select 1 from pr_abates b where b.jogador = a.jogador and b.especie = a.especie
  and b.reserva = a.reserva and not b.oculto and (b.medalha, b.pontos, a.feito_em, a.codigo) > (a.medalha, a.pontos, b.feito_em, b.codigo))`;
const mesOk = m => { if (m && !/^20\d\d-(0[1-9]|1[0-2])$/.test(m)) throw new Erro(400, "Mês inválido."); return m || null; };
const comClasse = x => ({ ...x, classe: CLASSE[x.especie] });
const soAdmin = async req => { const j = await quem(req); if (!j.admin) throw new Erro(403, "Só a moderação entra aqui."); return j; };

export const rotas = {
  // ------------------------------------------------ conta
  "POST entrar": async ({ req, ip }) => {
    const c = await corpoJson(req, 2000);
    const apelido = String(c.apelido || "").normalize("NFC").replace(/\s+/g, " ").trim();
    if (c.aceite !== 1 && c.aceite !== 2) throw new Erro(400, "É preciso aceitar para entrar no ranking.");
    if (!/^[\p{L}\p{N} ._'-]{2,24}$/u.test(apelido)) throw new Erro(400, "Use um apelido de 2 a 24 letras ou números.");
    await limite("entrar:" + ip, 5, 3600);
    await limite("entrar", 60, 3600, "Muita gente entrando agora. Tente daqui a pouco.");
    const token = randomBytes(32).toString("base64url"), rec = codigo(16);
    const r = await q(`insert into pr_jogadores (apelido, token_hash, recuperacao_hash, ficha_publica) values ($1, $2, $3, $4)
      on conflict (lower(apelido)) do nothing returning id`, [apelido, hash(token), hash(rec), c.aceite === 2]);   // 2: o texto que fala da ficha
    if (!r.length) throw new Erro(409, "Esse apelido já está em uso.");
    return { token, sessao: await novaSessao(r[0].id), apelido, recuperacao: rec.match(/.{4}/g).join("-") };
  },
  "POST recuperar": async ({ req, ip }) => {
    const c = await corpoJson(req, 2000);
    await limite("recuperar:" + ip, 10, 3600);
    const token = randomBytes(32).toString("base64url");
    const [j] = await q("update pr_jogadores set token_hash = $1 where recuperacao_hash = $2 returning id, apelido", [hash(token), hash(normal(c.codigo))]);
    if (!j) throw new Erro(404, "Código não encontrado.");
    return { token, apelido: j.apelido };
  },
  // o código de recuperação abre a conta no site (outro navegador, outro PC, celular) sem derrubar os outros aparelhos
  "POST voltar": async ({ req, ip }) => {
    const c = await corpoJson(req, 2000);
    await limite("voltar:" + ip, 10, 3600);
    const [j] = await q("select id, apelido from pr_jogadores where recuperacao_hash = $1", [hash(normal(c.codigo))]);
    if (!j) throw new Erro(404, "Código não encontrado.");
    return { sessao: await novaSessao(j.id), apelido: j.apelido };
  },
  "POST nova_recuperacao": async ({ req }) => {
    const j = await quem(req);
    await limite("recuperacao:" + j.id, 5, 3600);
    const rec = codigo(16);
    await q("update pr_jogadores set recuperacao_hash = $2 where id = $1", [j.id, hash(rec)]);
    return { recuperacao: rec.match(/.{4}/g).join("-") };
  },
  "POST codigo": async ({ req }) => {
    const j = await quem(req);
    await limite("codigo:" + j.id, 20, 600);
    const cod = codigo(8);
    await q("delete from pr_codigos where expira < now() or jogador = $1", [j.id]);
    await q("insert into pr_codigos (hash, jogador, expira) values ($1, $2, now() + interval '10 minutes')", [hash(cod), j.id]);
    return { codigo: cod.slice(0, 4) + "-" + cod.slice(4), minutos: 10 };
  },
  // o aparelho que mostra o código pergunta se ele já foi usado
  "GET codigo": async ({ req }) => {
    const j = await quem(req);
    return { esperando: (await q("select 1 from pr_codigos where jogador = $1 and expira > now()", [j.id])).length > 0 };
  },
  "POST trocar": async ({ req, ip }) => {
    const c = await corpoJson(req, 2000);
    await limite("trocar:" + ip, 10, 600);
    const vencido = () => new Erro(404, "Código errado ou vencido. Peça outro no aparelho que já está conectado."), h = hash(normal(c.codigo));
    const [r] = await q("select c.jogador, j.apelido from pr_codigos c join pr_jogadores j on j.id = c.jogador where c.hash = $1 and c.expira > now()", [h]);
    if (!r) throw vencido();
    // aparelho que já está numa conta: a mesma continua como está; para trocar de conta a pessoa confirma antes (e o código ainda serve)
    const atual = bearer(req) ? await quem(req).catch(() => null) : null;
    if (atual && atual.id !== r.jogador && c.trocar !== true) return { outra: r.apelido };
    if (!(await q("delete from pr_codigos where hash = $1 returning jogador", [h])).length) throw vencido();
    return atual && atual.id === r.jogador ? { mesma: true } : { sessao: await novaSessao(r.jogador) };
  },
  "POST desconectar": async ({ req }) => {
    await q("delete from pr_sessoes where hash = $1", [hash(bearer(req) || "")]);
    return { ok: true };
  },
  "POST apagar": async ({ req }) => {
    const j = await quem(req);
    if (j.bloqueado) await q("insert into pr_carreiras_bloqueadas (carreira) select distinct carreira from pr_abates where jogador = $1 on conflict do nothing", [j.id]);
    await q("delete from pr_jogadores where id = $1", [j.id]);
    return { ok: true };
  },
  "GET eu": async ({ req }) => {
    const j = await quem(req);
    // quem usa o site não perde a entrada: a sessão se renova a cada visita
    await q("update pr_sessoes set expira = now() + make_interval(days => $2) where hash = $1 and expira < now() + make_interval(days => $2 - 1)", [hash(bearer(req)), SESSAO_DIAS]);
    const carreiras = await q(`select t.carreira, max(t.atualizado) as atualizado, (select count(*)::int from pr_abates a
      where a.jogador = $1 and a.carreira = t.carreira) as abates from pr_telas t where t.jogador = $1 group by 1 order by 2 desc`, [j.id]);
    return { apelido: j.apelido, bloqueado: j.bloqueado, admin: j.admin, ficha_publica: j.ficha_publica, carreiras };
  },
  "POST ficha_publica": async ({ req }) => {
    const j = await quem(req), c = await corpoJson(req, 2000);
    if (typeof c.valor !== "boolean") throw new Erro(400, "Envio inválido.");
    await q("update pr_jogadores set ficha_publica = $2 where id = $1", [j.id, c.valor]);
    return { ok: true, ficha_publica: c.valor };
  },
  // ------------------------------------------------ envio (do site ou do leitor)
  "POST abates": async ({ req }) => {
    const j = await quem(req);
    await limite("abates:" + j.id, 40, 600);
    const c = await corpoJson(req), carreira = carreiraOk(c.carreira);
    if (!Array.isArray(c.lista) || c.lista.length > 200) throw new Erro(400, "Mande até 200 abates por vez.");
    if ((await q("select 1 from pr_carreiras_bloqueadas where carreira = $1", [carreira])).length) throw new Erro(403, "Este save foi tirado do ranking pela moderação.");
    const vistos = new Set();
    const boas = c.lista.map(a => conferir(a)).filter(a => a && !vistos.has(a.identificador) && vistos.add(a.identificador));
    let novos = 0, alheios = 0;
    if (boas.length) {
      const col = k => boas.map(a => a[k]);
      const r = await q(`insert into pr_abates (jogador, carreira, identificador, feito_em, especie, reserva, sexo, pontos, medalha, peso_kg, arma,
          municao, distancia_m, tiros, orgaos, licenca, calibre_ok)
        select $1, $2, i, f, e, r, s, p, m, k, ar, mu, d, t, string_to_array(nullif(o, ''), ','), l, c from unnest($3::int[], $4::timestamptz[],
          $5::text[], $6::text[], $7::int[], $8::numeric[], $9::int[], $10::numeric[], $11::text[], $12::text[], $13::numeric[], $14::int[],
          $15::text[], $16::bool[], $17::bool[]) as x(i, f, e, r, s, p, m, k, ar, mu, d, t, o, l, c)
        on conflict do nothing returning identificador`,
      [j.id, carreira, col("identificador"), col("feito_em"), col("especie"), col("reserva"), col("sexo"), col("pontos"), col("medalha"), col("peso_kg"),
        col("arma"), col("municao"), col("distancia_m"), col("tiros"), boas.map(a => a.orgaos.join(",")), col("licenca"), col("calibre_ok")]);
      novos = r.length;
      const [x] = await q("select count(*)::int as n from pr_abates where carreira = $1 and identificador = any($2) and jogador <> $3",
        [carreira, col("identificador"), j.id]);
      alheios = x.n;
    }
    await q("update pr_jogadores set visto = now(), versao = $2 where id = $1", [j.id, String(c.versao || "").slice(0, 20)]);
    return { ok: true, novos, recusados: c.lista.length - boas.length, de_outra_conta: alheios };
  },
  "POST tela": async ({ req, url }) => {
    const j = await quem(req);
    await limite("tela:" + j.id, 120, 600);
    const carreira = carreiraOk(url.searchParams.get("carreira")), rota = url.searchParams.get("rota");
    if (!TELAS.includes(rota)) throw new Erro(400, "Tela inválida.");
    const b = Buffer.from(await req.arrayBuffer());
    if (b.length > 2_000_000) throw new Erro(413, "Envio grande demais.");
    try {
      JSON.parse(gunzipSync(b, { maxOutputLength: 30_000_000 }).toString("utf8"));
    } catch { throw new Erro(400, "Envio inválido."); }
    const [{ n }] = await q("select count(distinct carreira)::int as n from pr_telas where jogador = $1 and carreira <> $2", [j.id, carreira]);
    if (n >= 10) throw new Erro(400, "Limite de 10 saves por conta.");
    await q(`insert into pr_telas (jogador, carreira, rota, conteudo, marca) values ($1, $2, $3, $4, $5)
      on conflict (jogador, carreira, rota) do update set conteudo = excluded.conteudo, marca = excluded.marca, atualizado = now()`,
    [j.id, carreira, rota, b, hash(b.toString("base64")).slice(0, 24)]);
    return { ok: true };
  },
  // ------------------------------------------------ leitura particular
  "GET minha": async ({ req, url }) => {
    const j = await quem(req);
    const carreira = carreiraOk(url.searchParams.get("carreira"));
    const [t] = await q("select conteudo, marca from pr_telas where jogador = $1 and carreira = $2 and rota = $3", [j.id, carreira, url.searchParams.get("rota")]);
    if (!t) throw new Erro(404, "Ainda não chegou nada deste save.");
    const etag = `"${t.marca}"`, h = { "Cache-Control": "private, no-cache", ETag: etag, Vary: "Authorization" };
    if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: h });
    // vai comprimida como chegou: menos dados e sem o teto de 4,5 MB por resposta
    return new Response(t.conteudo, { headers: { ...h, "Content-Type": "application/json; charset=utf-8", "Content-Encoding": "gzip" } });
  },
  // ------------------------------------------------ público
  "GET ranking": async ({ url }) => {
    const r = reservaOk(url.searchParams.get("reserva")), mes = mesOk(url.searchParams.get("mes"));
    // o geral e o de cada classe saem da mesma conta; quem não tem abate na classe não aparece nela
    const linhas = await q(`with c as (select * from unnest($3::text[], $4::text[]) as c(especie, classe)),
        t as (select a.jogador, a.especie, c.classe, a.medalha, a.pontos, ${VALOR} as v,
            row_number() over (partition by a.jogador, a.especie order by a.medalha desc, a.pontos desc, a.feito_em, a.codigo) as vaga
          from pr_abates a join c on c.especie = a.especie where ($1::text is null or a.reserva = $1) and not a.oculto
          and ($2::text is null or to_char(a.feito_em at time zone 'America/Sao_Paulo', 'YYYY-MM') = $2)),
        m as (select * from t where vaga <= ${SOMAM}),
        g as (select m.jogador, case when grouping(m.classe) = 1 then 'geral' else m.classe end as classe, sum(m.v)::int as pontos, count(distinct m.especie)::int as especies,
          count(*) filter (where medalha = 4)::int as platinas, count(*) filter (where medalha = 3)::int as ouros, count(*) filter (where medalha = 2)::int as pratas,
          count(*) filter (where medalha = 1)::int as bronzes, sum(m.pontos)::float as soma from m group by grouping sets ((m.jogador, m.classe), (m.jogador))),
        o as (select j.apelido, g.*, row_number() over (partition by g.classe order by g.pontos desc, g.platinas desc, g.soma desc, j.apelido) as pos
          from g join pr_jogadores j on j.id = g.jogador and not j.bloqueado)
      select classe, apelido, pontos, especies, platinas, ouros, pratas, bronzes, soma from o where pos <= 200 order by classe, pos`, [r, mes, ...PARES]);
    const da = k => linhas.filter(x => x.classe === k).map(({ classe, ...x }) => x);
    const geral = da("geral"), classes = Object.fromEntries(CLASSES.map(c => [c, da(c)]));
    if (mes) return publico({ geral, classes, especies: [] });
    const especies = await q(`select distinct on (a.especie) ${LINHA}, (select count(distinct x.jogador)::int from pr_abates x
        join pr_jogadores y on y.id = x.jogador and not y.bloqueado where x.especie = a.especie and not x.oculto and ($1::text is null or x.reserva = $1)) as cacadores
      from pr_abates a join pr_jogadores j on j.id = a.jogador and not j.bloqueado where not a.oculto and ($1::text is null or a.reserva = $1)
      order by a.especie, a.medalha desc, a.pontos desc, a.feito_em`, [r]);
    return publico({ geral, classes, especies: especies.map(comClasse) });
  },
  "GET especie": async ({ url }) => {
    const tag = url.searchParams.get("tag"), r = reservaOk(url.searchParams.get("reserva"));
    if (!daBase(tag)) throw new Erro(404, "Espécie não encontrada.");
    const linhas = await q(`select * from (select distinct on (a.jogador) ${comTres("$2")} from pr_abates a
        join pr_jogadores j on j.id = a.jogador and not j.bloqueado where a.especie = $1 and not a.oculto and ($2::text is null or a.reserva = $2)
        order by a.jogador, a.medalha desc, a.pontos desc, a.feito_em) x order by medalha desc, pontos desc, feito_em limit 1000`, [tag, r]);
    // a ordem é a dos pontos do ranking; no empate, vale o melhor abate
    const soma = x => x.tres.reduce((t, a) => t + [0, 1, 2, 4, 8][a.m], 0);
    linhas.sort((a, b) => soma(b) - soma(a) || b.medalha - a.medalha || b.pontos - a.pontos || a.feito_em - b.feito_em).splice(200);
    return publico({ tag, linhas });
  },
  "GET cacador": async ({ url }) => {
    const [j] = await q("select id, apelido from pr_jogadores where lower(apelido) = lower($1) and not bloqueado", [(url.searchParams.get("apelido") || "").slice(0, 40)]);
    if (!j) throw new Erro(404, "Caçador não encontrado.");
    return publico({ apelido: j.apelido, linhas: (await q(`select * from (select distinct on (a.especie) ${comTres("null")} from pr_abates a join pr_jogadores j on j.id = a.jogador
      where a.jogador = $1 and not a.oculto order by a.especie, a.medalha desc, a.pontos desc, a.feito_em, a.codigo) x order by medalha desc, pontos desc`, [j.id])).map(comClasse) });
  },
  "GET abate": async ({ url, ip }) => {
    await limite("abate:" + ip, 120, 60);
    const codigo = Number(url.searchParams.get("codigo"));
    const [l] = Number.isSafeInteger(codigo) ? await q(`select ${LINHA}, a.municao, a.licenca, a.calibre_ok, a.carreira, a.identificador, a.jogador, j.ficha_publica
      from pr_abates a join pr_jogadores j on j.id = a.jogador where a.codigo = $1 and ${MELHOR}`, [codigo]) : [];
    if (!l) throw new Erro(404, "Esse abate não está mais no ranking.");
    const [t] = l.ficha_publica ? await q("select conteudo from pr_telas where jogador = $1 and carreira = $2 and rota = 'abates'", [l.jogador, l.carreira]) : [];
    let a = null;
    if (t) {
      const todos = JSON.parse(gunzipSync(t.conteudo, { maxOutputLength: 30_000_000 }).toString("utf8")), ts = Math.floor(new Date(l.feito_em).getTime() / 1000);
      a = (Array.isArray(todos) ? todos : []).find(x => x && x.identificador === l.identificador && x.ts === ts) || null;
    }
    return publico(fichaPublica(l, a));
  },
  // ------------------------------------------------ competição do mês
  "GET competicao": async ({ url }) => {
    const abertas = edicoes(), mes = mesOk(url.searchParams.get("mes")) || abertas[0];
    if (!abertas.includes(mes)) throw new Erro(404, "Essa competição não existe.");
    return publico(await competicao(mes));
  },
  "GET campeoes": async () => publico({ lista: await campeoes() }, 1800),
  // ------------------------------------------------ desafios
  "GET desafios": async () => {
    await garantirSemana();
    return publico({ lista: await listar() });
  },
  "POST desafio": async ({ req }) => {
    const j = await quem(req);
    if (j.bloqueado) throw new Erro(403, "A sua conta está bloqueada no ranking.");
    await limite("desafio:" + j.id, 10, 3600);
    const d = lerPedido(await corpoJson(req, 2000));
    if (typeof d === "string") throw new Erro(400, d);
    const [{ n }] = await q("select count(*)::int as n from pr_desafios where criador = $1 and fim > now()", [j.id]);
    if (n >= 3) throw new Erro(400, "Você já tem 3 desafios abertos.");
    await q(`insert into pr_desafios (id, criador, titulo, especie, sexo, arma, distancia_min, um_tiro, orgao, metrica, inicio, fim)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [d.id, j.id, d.titulo, d.especie, d.sexo, d.arma, d.distancia_min, d.um_tiro, d.orgao, d.metrica, d.inicio, d.fim]);
    return { ok: true, titulo: d.titulo };
  },
  "POST desafio_apagar": async ({ req }) => {
    const j = await quem(req), c = await corpoJson(req, 2000);
    const r = await q("delete from pr_desafios where id = $1 and not semanal and (criador = $2 or $3) returning id", [String(c.id || ""), j.id, j.admin]);
    if (!r.length) throw new Erro(404, "Só quem criou pode apagar.");
    return { ok: true };
  },
  // ------------------------------------------------ moderação
  "POST denunciar": async ({ req }) => {
    const j = await quem(req), c = await corpoJson(req, 2000);
    await limite("denunciar:" + j.id, 10, 86400, "Você já fez muitas denúncias hoje.");
    const motivo = String(c.motivo || "").replace(/\s+/g, " ").trim().slice(0, 300);
    if (motivo.length < 5) throw new Erro(400, "Escreva o motivo.");
    if (!Number.isSafeInteger(c.codigo)) throw new Erro(400, "Abate inválido.");
    const r = await q(`insert into pr_denuncias (abate, jogador, motivo) select codigo, $2, $3 from pr_abates where codigo = $1 and jogador <> $2
      on conflict (abate, jogador) do update set motivo = excluded.motivo returning abate`, [c.codigo, j.id, motivo]);
    if (!r.length) throw new Erro(404, "Esse abate não pode ser denunciado.");
    return { ok: true };
  },
  "GET moderacao": async ({ req }) => {
    await soAdmin(req);
    const denuncias = await q(`select ${LINHA}, a.oculto, j.bloqueado, count(*)::int as n, array_agg(d.motivo order by d.criado desc) as motivos
      from pr_denuncias d join pr_abates a on a.codigo = d.abate join pr_jogadores j on j.id = a.jogador
      group by a.codigo, a.carreira, a.identificador, a.feito_em, j.id order by max(d.criado) desc limit 100`);
    const jogadores = await q(`select j.apelido, j.bloqueado, j.criado, j.visto, (select count(*)::int from pr_abates a where a.jogador = j.id) as abates
      from pr_jogadores j order by j.bloqueado desc, j.criado desc limit 200`);
    return { denuncias, jogadores };
  },
  "POST moderar": async ({ req }) => {
    await soAdmin(req);
    const c = await corpoJson(req, 2000);
    let r = [];
    if (["ocultar", "mostrar"].includes(c.acao)) r = await q("update pr_abates set oculto = $2 where codigo = $1 returning codigo", [Number(c.codigo) || 0, c.acao === "ocultar"]);
    else if (c.acao === "dispensar") r = await q("delete from pr_denuncias where abate = $1 returning abate", [Number(c.codigo) || 0]);
    else if (["bloquear", "desbloquear"].includes(c.acao)) r = await q("update pr_jogadores set bloqueado = $2 where lower(apelido) = lower($1) and not admin returning id", [String(c.apelido || ""), c.acao === "bloquear"]);
    else throw new Erro(400, "Ação inválida.");
    if (!r.length) throw new Erro(404, "Não encontrado.");
    return { ok: true };
  },
};

export async function atender(req) {
  const url = new URL(req.url), nome = url.pathname.replace(/^\/api\//, "").replace(/\/$/, "");
  const chave = `${req.method} ${nome}`;
  try {
    if (!Object.hasOwn(rotas, chave)) throw new Erro(404, "Não existe.");
    const ip = hash((req.headers.get("x-real-ip") || "?") + "hs3").slice(0, 24);
    const r = await rotas[chave]({ req, url, ip });
    return r instanceof Response ? r : Response.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof Erro) return Response.json({ erro: e.message }, { status: e.status, headers: { "Cache-Control": "no-store" } });
    console.error(chave, e);
    return Response.json({ erro: "O servidor não respondeu agora." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
