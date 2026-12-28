// Desafios: o da semana nasce sozinho; os outros são criados pelos jogadores. As marcas saem direto dos abates enviados.
import { randomUUID } from "node:crypto";
import base from "../public/base/base.json" with { type: "json" };
import municao from "../public/base/armas.json" with { type: "json" };
import { q } from "./banco.js";

const DIA = 86400_000, BRASILIA = 3 * 3600_000;
export const METRICAS = { pontos: "a maior pontuação", peso: "o maior peso", distancia: "o tiro mais longe" };
export const ORGAOS = { Heart: "no coração", Lungs: "no pulmão", Brain: "no cérebro" };

/** segunda-feira 00:00 de Brasília da semana de `t` (ms) */
export const segunda = t => { const d = Math.floor((t - BRASILIA) / DIA); return (d - (d + 3) % 7) * DIA + BRASILIA; };

const grandes = Object.entries(base.especies).filter(([, e]) => e.grande && e.reservas.length).map(([t]) => t).sort();
const NOME_RES = { Colorado_BlockOut: "Colorado", Texas_a: "Texas" };

/** a mesma semana dá sempre o mesmo desafio; passa por todas as espécies antes de repetir */
export function daSemana(t) {
  const ini = segunda(t), n = Math.round(ini / (7 * DIA));
  const especie = grandes[n * 11 % grandes.length], metrica = ["pontos", "distancia", "peso"][n % 3], e = base.especies[especie];
  const titulo = { pontos: `Maior troféu: ${e.nome}`, distancia: `Tiro certeiro: ${e.nome}`, peso: `O mais pesado: ${e.nome}` }[metrica];
  return { id: "semana-" + new Date(ini - BRASILIA).toISOString().slice(0, 10), titulo, especie, reserva: null, metrica, um_tiro: metrica === "distancia",
    inicio: new Date(ini).toISOString(), fim: new Date(ini + 7 * DIA).toISOString() };
}

export async function garantirSemana(agora = Date.now()) {
  const d = daSemana(agora);
  await q(`insert into pr_desafios (id, titulo, especie, metrica, um_tiro, inicio, fim, semanal) values ($1, $2, $3, $4, $5, $6, $7, true)
    on conflict (id) do nothing`, [d.id, d.titulo, d.especie, d.metrica, d.um_tiro, d.inicio, d.fim]);
}

/** a arma tem alguma munição que o jogo aceita nesta espécie? (a mesma conta de public/js/desafios.js) */
export const armaServe = (arma, especie) => (municao.armas[arma] || []).some(w => (municao.especies[especie] || []).some(m => m === w || m.startsWith(w + ".")));

/** lê o pedido de criação; devolve a linha pronta ou o texto do erro */
export function lerPedido(c, agora = Date.now()) {
  const tem = (o, k) => typeof k === "string" && Object.hasOwn(o, k);
  const e = tem(base.especies, c.especie) ? base.especies[c.especie] : null;
  if (!e || !e.reservas.length) return "Escolha a espécie.";
  if (!tem(METRICAS, c.metrica)) return "Escolha o que vale no desafio.";
  if (![1, 2, 3, 5, 7, 10, 14].includes(c.dias)) return "O prazo vai de 1 a 14 dias.";
  if (c.sexo != null && ![0, 1].includes(c.sexo)) return "Sexo inválido.";
  if (c.arma != null && !tem(municao.armas, c.arma)) return "Arma inválida.";
  if (c.arma != null && !armaServe(c.arma, c.especie)) return "Essa arma não serve para essa espécie.";
  if (c.orgao != null && !tem(ORGAOS, c.orgao)) return "Órgão inválido.";
  if (c.distancia_min != null && !(Number.isInteger(c.distancia_min) && c.distancia_min >= 10 && c.distancia_min <= 800)) return "A distância mínima vai de 10 a 800 m.";
  const titulo = { pontos: "Maior troféu", peso: "O mais pesado", distancia: "Tiro mais longe" }[c.metrica] + ": " + e.nome;
  return { id: randomUUID(), titulo, especie: c.especie, sexo: c.sexo ?? null, arma: c.arma ?? null, distancia_min: c.distancia_min ?? null,
    um_tiro: c.um_tiro === true, orgao: c.orgao ?? null, metrica: c.metrica, inicio: new Date(agora).toISOString(), fim: new Date(agora + c.dias * DIA).toISOString() };
}

/** abertos e os encerrados dos últimos 30 dias, cada um com as 10 melhores marcas */
export async function listar() {
  const ds = await q(`select d.*, j.apelido as criador_apelido, d.fim > now() as aberto from pr_desafios d left join pr_jogadores j on j.id = d.criador
    where d.fim > now() - interval '30 days' and coalesce(j.bloqueado, false) = false
    order by d.semanal desc, d.fim > now() desc, case when d.fim > now() then d.fim end, d.fim desc limit 60`);
  // vale o abate feito no prazo, com licença e calibre certos, que chegou até 48 h depois do fim
  const marcas = await q(`select d.id, m.* from pr_desafios d cross join lateral (
      select * from (select distinct on (a.jogador) j.apelido, a.codigo, a.feito_em, a.reserva, a.medalha, a.arma, a.pontos::float as pontos,
          a.peso_kg::float as peso_kg, a.distancia_m::float as distancia_m,
          (case d.metrica when 'pontos' then a.pontos when 'peso' then a.peso_kg else a.distancia_m end)::float as valor
        from pr_abates a join pr_jogadores j on j.id = a.jogador and not j.bloqueado
        where a.especie = d.especie and a.feito_em >= d.inicio and a.feito_em < d.fim and a.recebido < d.fim + interval '48 hours'
          and a.licenca and a.calibre_ok and not a.oculto
          and (d.reserva is null or a.reserva = d.reserva) and (d.sexo is null or a.sexo = d.sexo) and (d.arma is null or a.arma = d.arma)
          and (d.distancia_min is null or a.distancia_m >= d.distancia_min) and (not d.um_tiro or a.tiros = 1) and (d.orgao is null or d.orgao = any(a.orgaos))
        order by a.jogador, valor desc nulls last, a.feito_em) x
      where x.valor is not null order by x.valor desc, x.feito_em limit 10) m where d.id = any($1)`, [ds.map(d => d.id)]);
  return ds.map(({ criador, ...d }) => ({ ...d, reserva_nome: NOME_RES[d.reserva] || null, marcas: marcas.filter(m => m.id === d.id).map(({ id, ...m }) => m) }));
}
