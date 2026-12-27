"use strict";
// Ranking público: qualquer um vê, sem conta.
let rkRes = "", rkDados = {}, rkClasse = guarda.ler("hs3pr_classe") || "grandes";
// as classes: a divisão é do servidor (lib/classes.js); aqui ficam o nome, o que entra em cada uma e a silhueta
const CLASSES = {
  grandes: { nome: T`Grandes`, txt: T`Adultos com mais de 150 kg: bisão, uapiti, urso, nilgai, órix e veados-mula.`, tag: "Animals.Types.Elk" },
  medios: { nome: T`Médios`, txt: T`De 20 a 150 kg: veado-de-cauda-branca, carneiro, aoudad, javali, queixada, antilocapra, puma e lobo.`, tag: "Animals.Types.Deer.WhiteTail.Colorado" },
  pequenos: { nome: T`Pequenos`, txt: T`Menos de 20 kg: coelho, lebre, cão-da-pradaria, raposa, coiote e lince-pardo.`, tag: "Animals.Types.Rabbit.CottonTail.Colorado" },
  aves: { nome: T`Aves`, txt: T`Patos, gansos, perus, faisões, codornas, perdizes e pombas.`, tag: "Animals.Types.Bird.Duck.Black" } };
/** os cartões de escolha da classe, com quem lidera cada uma. `extra` é o cartão que junta todas. */
const cartoesClasse = (atual, f, lider, extra) => `<div class="cl-grade" role="group" aria-label="${T`Classe de caça`}">${[...Object.entries(CLASSES).map(([k, c]) => [k, c.nome, silCel(c.tag)]), ["geral", extra, `<span class="sil-cel cl-todas" aria-hidden="true">4</span>`]].map(([k, n, ic]) => {
  const l = lider(k);
  return `<button class="cl-cartao ${k === atual ? "ativo" : ""}" aria-pressed="${k === atual}" data-f="${f}" data-id="${k}">${ic}<span class="cl-txt"><b>${n}</b><small>${l ? `${esc(l.apelido)}<em>${l.valor}</em>` : T`ninguém ainda`}</small></span></button>`; }).join("")}</div>`;
let rkPilha = [];   // o que foi aberto por cima do ranking: {t: "especie" | "cacador" | "ficha", id, y}
const rkTopo = () => rkPilha[rkPilha.length - 1] || null;
const RK_TELAS = { especie: () => renderEspecie(), cacador: () => renderCacador(), ficha: () => renderFichaPublica() };
function rkEntrar(t, id) { rkPilha.push({ t, id, y: rolo().scrollTop }); rolo().scrollTop = 0; return renderRanking(); }
async function rkVoltar() { const x = rkPilha.pop(); await renderRanking(); rolo().scrollTop = x ? x.y : 0; }
const mesNome = m => new Date(m + "-01T00:00:00Z").toLocaleDateString(LOC, { month: "long", timeZone: "UTC" });
const buscarRk = async u => rkDados[u] || (rkDados[u] = await api("GET", u));
setInterval(() => { rkDados = {}; }, 120000);
// arma, distância, tiros e órgão: o resumo do tiro em cada linha do ranking
const SEM_VALOR = ["Flesh", "Bone", "Ribs"];
const orgaosTxt = l => { const o = (l || []).filter(x => !SEM_VALOR.includes(x)).map(x => ORGAOS_N[x]).filter(Boolean); return o.length ? o.join(", ") : (l || []).length ? T`só carne` : ""; };
const nTiros = n => n === 1 ? T`1 tiro` : T`${n} tiros`;
const tiroTxt = x => [nomeArma(x.arma), metros(x.distancia_m), nTiros(x.tiros), orgaosTxt(x.orgaos)].filter(Boolean).map(esc).join(" · ");
const sexoN = s => s === 1 ? T`Fêmea` : T`Macho`;
const linhaAbate = x => [sexoN(x.sexo), x.peso_kg != null ? num1(x.peso_kg) + " kg" : "", quandoIso(x.feito_em)].filter(Boolean).map(esc).join(" · ") + "<br>" + tiroTxt(x);
const medalhasTxt = l => l.filter(m => m[0]).map(([n, c]) => `${n} ${MED_NOMES[c].toLowerCase()}`).join(" · ");
const cartaoAbate = (x, dono) => `<div class="rk-cartao"><button class="ficha-l com-extra ${MED_N[x.medalha] || ""}" data-f="rkFicha" data-id="${esc(x.codigo)}">
      ${silCel(x.especie)}<div class="fl-txt"><b>${esc(nomeEspecie(x.especie))}</b><small>${dono ? `<span class="fl-dono">${esc(x.apelido)}</span> · ` : ""}${esc(nomeMapa(x.reserva))}${dono ? "" : " · " + quandoIso(x.feito_em)}</small></div>
      <div class="fl-num"><strong>${num1(x.pontos)} <small>pts</small></strong>${medSelo(MED_N[x.medalha])}</div><div class="fl-extra"><span>${tiroTxt(x)}</span></div></button>${x.cacadores > 1 ? `<button class="btn-papel" data-f="rkAbrir" data-id="${esc(x.especie)}">${T`Ver os ${x.cacadores} caçadores desta espécie`}</button>` : ""}</div>`;
const porNome = (a, b) => nomeEspecie(a.especie).localeCompare(nomeEspecie(b.especie), LOC);
async function renderRanking() {
  const el = $("p-ranking"), r = rkRes;
  if (rkTopo()) return RK_TELAS[rkTopo().t]();
  let d;
  try { d = await buscarRk("ranking?" + new URLSearchParams(r && { reserva: r })); } catch (e) { el.innerHTML = `<div class="conteudo"><p class="vazio">${esc(e.message)}</p></div>`; return; }
  if (r !== rkRes || rkTopo()) return;
  const eu = conta && conta.apelido, k = CLASSES[rkClasse] ? rkClasse : "geral", lista = k === "geral" ? d.geral : d.classes[k];
  const lider = c => { const l = (c === "geral" ? d.geral : d.classes[c])[0]; return l && { apelido: l.apelido, valor: `${fmt(l.pontos)} pts` }; };
  const especies = d.especies.filter(x => k === "geral" || x.classe === k).sort(porNome);
  el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${T`Ranking dos caçadores`}</h2><p>${T`Os melhores abates de cada um, lidos do save do jogo. Cada classe de caça tem o seu ranking.`}</p></header>
    ${cartoesClasse(k, "rkClasse", lider, T`Todas as classes`)}
    <div class="rk-topo">${seletorReserva(rkRes, "rkFiltro")}</div>
    <div class="rk-grade"><section><h3>${k === "geral" ? T`Todas as classes` : CLASSES[k].nome}</h3><p class="item-sub">${k === "geral" ? T`A soma das quatro classes.` : CLASSES[k].txt}</p>${lista.length ? `<table class="relatorio"><thead><tr><th>#</th><th>${T`Caçador`}</th><th class="nr">${T`Pontos`}</th><th class="nr so-largo">${T`Platina`}</th><th class="nr so-largo">${T`Ouro`}</th><th class="nr so-largo">${T`Prata`}</th><th class="nr so-largo">${T`Bronze`}</th><th class="nr so-largo">${T`Espécies`}</th></tr></thead><tbody>
      ${lista.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><button class="rk-nome" data-f="rkCacador" data-id="${esc(x.apelido)}">${esc(x.apelido)}</button>${x.apelido === eu ? ` <small>${T`(você)`}</small>` : ""}<small class="so-cel">${medalhasTxt([[x.platinas, "platina"], [x.ouros, "ouro"], [x.pratas, "prata"], [x.bronzes, "bronze"]])}</small></td>
        <td class="nr"><strong>${fmt(x.pontos)}</strong></td><td class="nr so-largo">${x.platinas}</td><td class="nr so-largo">${x.ouros}</td><td class="nr so-largo">${x.pratas}</td><td class="nr so-largo">${x.bronzes}</td><td class="nr so-largo">${x.especies}</td></tr>`).join("")}</tbody></table>
      <p class="item-sub">${T`Toque no nome para ver os abates do caçador. Conta a melhor medalha de cada espécie: platina 8, ouro 4, prata 2, bronze 1. Repetir a mesma espécie não soma.`}</p>` : `<p class="vazio">${T`Ninguém enviou abates daqui ainda. O primeiro lugar está livre.`}</p>`}</section>
    ${especies.length ? `<section><h3>${T`Por espécie`}</h3><p class="item-sub">${T`O melhor abate de cada espécie: vale a maior medalha e, no empate, mais pontos. Toque para abrir a ficha completa.`}</p><div class="rk-especies">${especies.map(x => cartaoAbate(x, true)).join("")}</div></section>` : `<section><p><button class="btn" data-f="ir" data-id="enviar">${T`Entrar no ranking`}</button></p></section>`}</div></div>`;
}
async function renderEspecie() {
  const el = $("p-ranking"), topo = rkTopo(), tag = topo.id, r = rkRes, e = BASE.especies[tag] || {};
  let d;
  try { d = await buscarRk(`especie?tag=${encodeURIComponent(tag)}${r ? "&reserva=" + r : ""}`); } catch (x) { d = { linhas: [], erro: x.message }; }
  if (topo !== rkTopo() || r !== rkRes) return;
  const eu = conta && conta.apelido;
  el.innerHTML = `<div class="conteudo"><button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button>
    <div class="rk-esp-cab">${e.emblema ? `<img src="/jogo/${esc(e.emblema)}" alt="" data-some>` : ""}<div><h2>${esc(nomeEspecie(tag))}</h2>
      <p>${e.macho ? e.femea && e.femea[3] !== e.macho[3] ? T`Platina do macho a partir de ${num1(e.macho[3])} pts` : T`Platina a partir de ${num1(e.macho[3])} pts` : ""}</p></div></div>
    ${(e.reservas || []).length > 1 ? `<div class="rk-topo">${seletorReserva(rkRes, "rkFiltro")}</div>` : ""}
    ${d.linhas.length ? `<table class="relatorio"><thead><tr><th>#</th><th>${T`Caçador`}</th><th class="nr">${T`Pontos`}</th><th>${T`Medalha`}</th></tr></thead><tbody>
      ${d.linhas.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><button class="rk-linha" data-f="rkFicha" data-id="${esc(x.codigo)}"><b>${esc(x.apelido)}</b><small>${linhaAbate(x)}</small><em>${T`Ver a ficha`}</em></button></td>
        <td class="nr"><strong>${num1(x.pontos)}</strong></td><td>${medSelo(MED_N[x.medalha]) || "–"}${x.apelido === eu ? "" : `<button class="rk-den" data-f="denunciar" data-codigo="${esc(x.codigo)}" data-apelido="${esc(x.apelido)}" title="${T`Denunciar este abate`}" aria-label="${T`Denunciar o abate de ${esc(x.apelido)}`}">⚑</button>`}</td></tr>`).join("")}</tbody></table>` : `<p class="vazio">${esc(d.erro || T`Ninguém tem essa espécie aqui ainda.`)}</p>`}</div>`;
}
async function renderCacador() {
  const el = $("p-ranking"), topo = rkTopo();
  let d;
  try { d = await buscarRk("cacador?apelido=" + encodeURIComponent(topo.id)); } catch (x) { d = { apelido: topo.id, linhas: [], erro: x.message }; }
  if (topo !== rkTopo()) return;
  const n = m => d.linhas.filter(x => x.medalha === m).length;
  el.innerHTML = `<div class="conteudo"><button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button><header class="pag-topo"><h2>${esc(d.apelido)}</h2>
      <p>${d.linhas.length ? T`O melhor abate de cada espécie: ${medalhasTxt([[n(4), "platina"], [n(3), "ouro"], [n(2), "prata"], [n(1), "bronze"]]) || T`sem medalha`}.` : ""}</p></header>
    ${d.linhas.length ? Object.entries(CLASSES).map(([k, c]) => { const l = d.linhas.filter(x => x.classe === k); return l.length ? `<h3>${c.nome}</h3><div class="rk-especies">${l.map(x => cartaoAbate(x, false)).join("")}</div>` : ""; }).join("") : `<p class="vazio">${esc(d.erro || T`Nenhum abate no ranking.`)}</p>`}</div>`;
}
async function renderFichaPublica() {
  const el = $("p-ranking"), topo = rkTopo();
  let a, erro;
  try { a = await buscarRk("abate?codigo=" + encodeURIComponent(topo.id)); } catch (x) { erro = x.message; }
  if (topo !== rkTopo()) return;
  el.innerHTML = `<div class="conteudo">${a ? fichaAbateHtml(a) : `<button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button><p class="vazio">${esc(erro)}</p>`}</div>`;
}
