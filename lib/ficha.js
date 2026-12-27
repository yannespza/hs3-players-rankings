// A ficha que os outros veem. A tela "abates" veio do computador do jogador, então nada passa direto: nomes e imagens saem da
// base do site, textos só os conhecidos, números dentro do possível. Posição no mapa e número do animal ficam de fora.
import base from "../public/base/base.json" with { type: "json" };

const CLASSES = ["Filhote", "Jovem", "Adulto jovem", "Adulto", "Adulto maduro", "Veterano"];
const ESTADOS = ["acuado pelo cão", "fugindo", "investindo", "atacando", "espreitando", "desconfiado", "dormindo", "deitado", "comendo", "voando", "andando", "correndo", "parado"];
const LADOS = ["por trás", "diagonal, por trás", "de lado", "diagonal, de frente", "de frente"];
const VENTOS = { "sem vento": "sem vento", "de lado": "de lado", "de frente (do bicho para você)": "de frente (do bicho para o caçador)",
  "pelas suas costas (leva seu cheiro ao bicho)": "pelas costas do caçador (leva o cheiro ao bicho)" };
const POSTURAS = ["em pé", "agachado", "deitado"];
const TONS = ["mais vivo que o normal", "mais apagado que o normal"];
const ORGAOS = { Heart: "Coração", Lungs: "Pulmão", Artery: "Artéria", Brain: "Cérebro", Spine: "Coluna", Liver: "Fígado", Stomach: "Estômago", Guts: "Vísceras",
  Flesh: "Carne", Bone: "Osso", Ribs: "Costelas", Neck: "Pescoço", Skull: "Crânio" };
const ITENS = {
  Age: [25, "Idade do animal", "25 para adulto jovem ou mais velho; jovem (1 ano) não pontua."],
  License: [25, "Licença", "25 com a licença da espécie; sem licença, zero."],
  Movement: [10, "Animal parado", "10 só com o bicho parado na hora do tiro; andando ou correndo, zero."],
  Caliber: [20, "Calibre certo", "20 com calibre indicado para a espécie; fora disso, zero."],
  TimeOfSuffering: [30, "Sofrimento", "30 se cai em até uns 4 s; 20 até 10 s; 10 até 30 s; 5 até 40 s; zero se demora mais."],
  NeededShots: [30, "Um tiro só", "30 com 1 tiro; 20 com 2; 10 com 3; zero com 4 ou mais."],
  ShotPlacement: [30, "Local do tiro", "30 no coração; 20 no pulmão ou na artéria; 10 em coluna, cérebro, fígado, estômago ou tripas; zero só em carne e osso."] };
const MUNICAO = [[/^B_Pellet_(\d+G)_Bird_Medium$/, "D_Ammo_BirdshotMedium_$1"], [/^B_Pellet_(\d+G)_Bird$/, "D_Ammo_Birdshot_$1"], [/^B_(?:Pellet_)?(\d+G)_?Buck.*$/, "D_Ammo_Buckshot_$1"],
  [/^B_(?:Pellet_|Slug_)?(\d+G)_?Slug$/, "D_Ammo_Slug_$1"], [/^B_Slug_(\d+G).*$/, "D_Ammo_Slug_$1"], [/^B_(Arrow|Bolt)_(\w+)$/, "D_$1_$2"], [/^B_Ammo_(.+)$/, "D_Ammo_$1"]];
const MED = { 1: ["Bronze", "Bronze"], 2: ["Prata", "Silver"], 3: ["Ouro", "Gold"], 4: ["Platina", "Platinum"] };

const da = (o, k) => typeof k === "string" && Object.hasOwn(o, k) ? o[k] : null;
const n = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
const um = (v, lista) => lista.includes(v) ? v : null;
const sim = v => v === true ? true : v === false ? false : null;
const lista = (v, max) => Array.isArray(v) ? v.slice(0, max).filter(x => x && typeof x === "object") : [];
const img = f => f ? "/jogo/" + f : null;
const item = k => da(base.itens, k) || {};
function municao(b) {
  for (const [rx, para] of MUNICAO) if (rx.test(b || "")) return item(b.replace(rx, para) + "_StoreItem");
  return {};
}
const lado = g => g && typeof g === "object" ? { pontas: n(g.pontas, 0, 60), tamanho: n(g.tamanho, 0, 100) } : null;

function tiro(t, i) {
  const m = municao(typeof t.municao === "string" ? t.municao : ""), a = item(t.arma);
  return { n: i + 1, arma_nome: a.nome || null, img_arma: img(a.img), calibre_nome: m.nome || null, img_municao: img(m.img),
    distancia_m: n(t.distancia_m, 0, 1500), estado: um(t.estado, ESTADOS), bicho_ms: n(t.bicho_ms, 0, 60), lado: um(t.lado, LADOS), angulo: n(t.angulo, 0, 360),
    atravessou: sim(t.atravessou), penetrou_cm: n(t.penetrou_cm, 0, 1000), energia_j: n(t.energia_j, 0, 30000), energia_saida_j: n(t.energia_saida_j, 0, 30000),
    velocidade_ms: n(t.velocidade_ms, 0, 2000), bagos: n(t.bagos, 0, 1000), postura: um(t.postura, POSTURAS), torre: sim(t.torre), acima_m: n(t.acima_m, -500, 500),
    vento: da(VENTOS, t.vento), vento_kmh: n(t.vento_kmh, 0, 200),
    orgaos_dano: (Array.isArray(t.orgaos_dano) ? t.orgaos_dano : []).slice(0, 12).map(o => {
      const tag = Array.isArray(o) ? /^Animals\.Organs\.(\w{2,20})(\.\w{2,20})?$/.exec(String(o[2])) : null;
      return tag && da(ORGAOS, tag[1]) && n(o[1], 0, 10000) != null ? [ORGAOS[tag[1]], Math.round(o[1]), tag[0]] : null;
    }).filter(Boolean) };
}

/** `l` é a linha conferida do ranking (vale mais que a tela); `a` é o abate da tela, ou null se a pessoa não abriu a ficha */
export function fichaPublica(l, a) {
  const e = base.especies[l.especie], femea = l.sexo === 1, arma = item(l.arma), mun = municao(l.municao);
  const f = { apelido: l.apelido, codigo: l.codigo, especie: l.especie, especie_nome: e.nome, grupo: e.grupo, grupo_nome: e.grupo_nome, reserva: l.reserva,
    ts: Math.floor(new Date(l.feito_em).getTime() / 1000), sexo: l.sexo, sexo_nome: femea ? "Fêmea" : "Macho", peso_kg: l.peso_kg, pontos_trofeu: l.pontos,
    medalha_nivel: l.medalha, distancia_m: l.distancia_m, tiros: l.tiros, licenca: l.licenca, calibre_compativel: l.calibre_ok, completa: !!a,
    arma_nome: arma.nome || null, calibre_nome: mun.nome || null, orgaos_nome: [...new Set(l.orgaos.map(o => da(ORGAOS, o)).filter(Boolean))], tiros_save: [],
    figuras: { emblema: img(e.emblema), arma: img(arma.img), municao: img(mun.img), med_trofeu: l.medalha ? img(base.medalhas["Animal." + MED[l.medalha][1]]) : null,
      medalhas: { lista: e[femea ? "femea" : "macho"].map((v, i) => [MED[i + 1][0], v]), max: femea ? e.max_femea : e.max } } };
  if (!a) return f;
  const p = a.pontuacao && typeof a.pontuacao === "object" ? a.pontuacao : {}, vistos = new Set();
  const caca = lista(p.caca, 20).filter(i => da(ITENS, i.item) && n(i.pts, 0, ITENS[i.item][0]) != null && !vistos.has(i.item) && vistos.add(i.item))
    .map(i => ({ item: i.item, nome: ITENS[i.item][1], dica: ITENS[i.item][2], pts: i.pts, max: ITENS[i.item][0] }));
  const total = caca.reduce((s, i) => s + i.pts, 0), max = caca.reduce((s, i) => s + i.max, 0);
  const nota = max ? (total / max >= 0.9 - 1e-6 ? 4 : total / max >= 0.75 - 1e-6 ? 3 : total / max >= 0.5 - 1e-6 ? 2 : 1) : null;
  const g = a.galhada && typeof a.galhada === "object" ? a.galhada : null, esq = g && lado(g.esq), dir = g && lado(g.dir);
  Object.assign(f, { hora_jogo: n(a.hora_jogo, 0, 24), dia_jogo: n(a.dia_jogo, 0, 1e6), idade_classe: um(a.idade_classe, CLASSES), idade_dias: n(a.idade_dias, 0, 20000),
    genetica: n(a.genetica, 0, 1.5), potencial: n(a.potencial, 0, 1.5), lendario: a.lendario === true, segundos_ate_morte: n(a.segundos_ate_morte, 0, 1e8),
    torre: sim(a.torre), pelo: a.pelo && um(a.pelo.tom, TONS) ? { tom: a.pelo.tom } : null, galhada: esq || dir ? { esq, dir } : null,
    tiros_save: lista(a.tiros_save, 20).map(tiro),
    pontuacao: { caca, total, max, creditos: n(p.creditos, 0, 1e7), xp: n(p.xp, 0, 1e7) } });
  if (nota) Object.assign(f.figuras, { med_caca: img(base.medalhas["Hunt." + MED[nota][1]]), med_caca_nome: MED[nota][0] });
  return f;
}
