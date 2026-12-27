// Competição do mês. Cada classe tem o seu pódio, e a soma das quatro faz o Caçador do mês.
// Regras (as mesmas que a página mostra):
//  - vale abate feito no mês (horário de Brasília), com licença e calibre certos, que chegue até 48 h depois do fim;
//  - cada abate ganha uma nota de 0 a 100 pela tabela de medalhas da espécie e do sexo: prata 50, ouro 75, platina 90, máximo 100;
//  - bônus: +5 com um tiro só, +5 em órgão vital (coração, pulmão ou cérebro), +10 no animal do mês;
//  - em cada classe somam os 3 melhores abates, de espécies diferentes;
//  - empate: quem tem o melhor abate; depois, quem fechou a soma primeiro.
import base from "../public/base/base.json" with { type: "json" };
import { q } from "./banco.js";
import { CLASSE, CLASSES } from "./classes.js";

const BRASILIA = 3 * 3600_000;
export const PRIMEIRA = "2026-12";          // o primeiro mês que aparece
const TESTE = ["2026-12"];                  // edição de teste: começou com o mês no fim
export const SOMAM = 3, PRAZO_H = 48, BONUS = { um_tiro: 5, vital: 5, destaque: 10 };
const VITAIS = ["Heart", "Lungs", "Brain"];

export const mesDe = t => new Date(t - BRASILIA).toISOString().slice(0, 7);
export const somarMes = (m, n) => { const [a, b] = m.split("-").map(Number); return new Date(Date.UTC(a, b - 1 + n, 1)).toISOString().slice(0, 7); };
export const inicioDo = m => Date.parse(m + "-01T00:00:00Z") + BRASILIA;

const daReserva = Object.entries(base.especies).filter(([, e]) => e.reservas.length);
// Colorado e Texas têm o mesmo bicho com etiquetas diferentes: aqui contam como uma espécie só
const nomes = Object.fromEntries(CLASSES.map(c => [c, [...new Set(daReserva.filter(([t]) => CLASSE[t] === c).map(([, e]) => e.nome))].sort((a, b) => a.localeCompare(b, "pt-BR"))]));

/** o animal do mês de cada classe: passa por todas as espécies antes de repetir. Devolve as etiquetas (uma ou duas) de cada um. */
export function destaques(mes) {
  const [a, m] = mes.split("-").map(Number), n = a * 12 + m;
  return Object.fromEntries(CLASSES.map(c => { const nome = nomes[c][n % nomes[c].length]; return [c, daReserva.filter(([t, e]) => e.nome === nome && CLASSE[t] === c).map(([t]) => t)]; }));
}

// uma linha por espécie e sexo, com a tabela de medalhas, para o banco calcular a nota
const TAB = daReserva.flatMap(([t, e]) => [[0, e.macho, e.max], [1, e.femea, e.max_femea]].map(([sexo, f, max]) => ({ t, nome: e.nome, classe: CLASSE[t], sexo, b: f[0], p: f[1], o: f[2], l: f[3], max })));
const NOTA = `least(100, case when a.pontos >= t.l then 90 + 10 * (a.pontos - t.l) / greatest(t.max - t.l, 1) when a.pontos >= t.o then 75 + 15 * (a.pontos - t.o) / (t.l - t.o)
  when a.pontos >= t.p then 50 + 25 * (a.pontos - t.p) / (t.o - t.p) when t.b > 0 and a.pontos >= t.b then 25 + 25 * (a.pontos - t.b) / (t.p - t.b)
  when t.b > 0 then 25 * a.pontos / t.b else 50 * a.pontos / t.p end)`;

const abatesDo = mes => q(`with t as (select * from unnest($1::text[], $2::text[], $3::text[], $4::int[], $5::numeric[], $6::numeric[], $7::numeric[], $8::numeric[], $9::numeric[])
      as t(tag, nome, classe, sexo, b, p, o, l, max)),
    n as (select a.*, t.nome, t.classe, round(${NOTA}, 1) as nota, a.tiros = 1 as um_tiro, a.orgaos && $10::text[] as vital, a.especie = any($11::text[]) as destaque
      from pr_abates a join t on t.tag = a.especie and t.sexo = a.sexo
      where a.feito_em >= $12 and a.feito_em < $13 and a.recebido < $13::timestamptz + make_interval(hours => ${PRAZO_H}) and a.licenca and a.calibre_ok and not a.oculto),
    v as (select n.*, nota + case when um_tiro then ${BONUS.um_tiro} else 0 end + case when vital then ${BONUS.vital} else 0 end + case when destaque then ${BONUS.destaque} else 0 end as total from n),
    u as (select v.*, row_number() over (partition by jogador, classe, nome order by total desc, feito_em, codigo) as repetido from v),
    w as (select u.*, row_number() over (partition by jogador, classe order by total desc, feito_em, codigo) as pos from u where repetido = 1)
  select j.apelido, w.classe, w.especie, w.reserva, w.sexo, w.pontos::float as pontos, w.medalha, w.arma, w.distancia_m::float as distancia_m, w.tiros, w.orgaos, w.feito_em,
      w.nota::float as nota, w.um_tiro, w.vital, w.destaque, w.total::float as total
    from w join pr_jogadores j on j.id = w.jogador and not j.bloqueado where w.pos <= ${SOMAM} order by w.pos`,
[TAB.map(x => x.t), TAB.map(x => x.nome), TAB.map(x => x.classe), TAB.map(x => x.sexo), TAB.map(x => x.b), TAB.map(x => x.p), TAB.map(x => x.o), TAB.map(x => x.l),
  TAB.map(x => x.max), VITAIS, Object.values(destaques(mes)).flat(), new Date(inicioDo(mes)).toISOString(), new Date(inicioDo(somarMes(mes, 1))).toISOString()]);

const um = v => Math.round(v * 10) / 10;
const ordenar = l => l.sort((a, b) => b.total - a.total || b.melhor - a.melhor || a.fechou.localeCompare(b.fechou) || a.apelido.localeCompare(b.apelido));

/** a classificação de um mês: { classes: { grandes: [...] }, geral: [...] } */
export async function classificar(mes, max = 100) {
  const por = new Map();
  for (const { apelido, classe, ...a } of await abatesDo(mes)) {
    const j = por.get(apelido) || por.set(apelido, {}).get(apelido);
    (j[classe] ??= []).push({ ...a, feito_em: new Date(a.feito_em).toISOString() });
  }
  const linha = (apelido, abates) => ({ apelido, total: um(abates.reduce((s, a) => s + a.total, 0)), melhor: Math.max(...abates.map(a => a.total)),
    fechou: abates.map(a => a.feito_em).sort().at(-1) });
  const classes = Object.fromEntries(CLASSES.map(c => [c, ordenar([...por].filter(([, j]) => j[c]).map(([ap, j]) => ({ ...linha(ap, j[c]), abates: j[c] }))).slice(0, max)]));
  const geral = ordenar([...por].map(([ap, j]) => ({ ...linha(ap, Object.values(j).flat()), por: Object.fromEntries(CLASSES.map(c => [c, um((j[c] || []).reduce((s, a) => s + a.total, 0))])) }))).slice(0, max);
  return { classes, geral };
}

const situacao = (mes, agora) => { const fim = inicioDo(somarMes(mes, 1)); return agora < fim ? "aberta" : agora < fim + PRAZO_H * 3600_000 ? "apurando" : "encerrada"; };
/** os meses que já podem ser abertos, do mais novo para o mais antigo */
export function edicoes(agora = Date.now()) {
  const l = [];
  for (let m = mesDe(agora); m >= PRIMEIRA && l.length < 24; m = somarMes(m, -1)) l.push(m);
  return l;
}

export async function competicao(mes, agora = Date.now()) {
  const prox = somarMes(mesDe(agora), 1);
  return { mes, teste: TESTE.includes(mes), situacao: situacao(mes, agora), inicio: new Date(inicioDo(mes)).toISOString(), fim: new Date(inicioDo(somarMes(mes, 1))).toISOString(),
    destaques: destaques(mes), edicoes: edicoes(agora), proxima: { mes: prox, destaques: destaques(prox) }, ...await classificar(mes) };
}

/** os campeões das edições encerradas (as de teste não valem título) */
export async function campeoes(agora = Date.now()) {
  const meses = edicoes(agora).filter(m => situacao(m, agora) === "encerrada" && !TESTE.includes(m)).slice(0, 12);
  return Promise.all(meses.map(async mes => {
    const { classes, geral } = await classificar(mes, 1), v = l => l[0] ? { apelido: l[0].apelido, total: l[0].total } : null;
    return { mes, geral: v(geral), classes: Object.fromEntries(CLASSES.map(c => [c, v(classes[c])])) };
  }));
}
