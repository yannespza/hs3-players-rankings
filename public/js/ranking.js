"use strict";
// Ranking público: qualquer um vê, sem conta.
let rkRes = "", rkMes = "", rkDados = {};
let rkPilha = [];   // o que foi aberto por cima do ranking: {t: "especie" | "cacador" | "ficha", id, y}
const rkTopo = () => rkPilha[rkPilha.length - 1] || null;
const RK_TELAS = { especie: () => renderEspecie(), cacador: () => renderCacador(), ficha: () => renderFichaPublica() };
function rkEntrar(t, id) { rkPilha.push({ t, id, y: rolo().scrollTop }); rolo().scrollTop = 0; return renderRanking(); }
async function rkVoltar() { const x = rkPilha.pop(); await renderRanking(); rolo().scrollTop = x ? x.y : 0; }
const mesDe = n => { const d = new Date(Date.now() - 3 * 3600_000); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)); };
const mesChave = d => d.toISOString().slice(0, 7), mesNome = d => d.toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" });
const buscarRk = async u => rkDados[u] || (rkDados[u] = await api("GET", u));
setInterval(() => { rkDados = {}; }, 120000);
// arma, distância, tiros e órgão: o resumo do tiro em cada linha do ranking
const SEM_VALOR = ["Flesh", "Bone", "Ribs"];
const orgaosTxt = l => { const o = (l || []).filter(x => !SEM_VALOR.includes(x)).map(x => ORGAOS_N[x]).filter(Boolean); return o.length ? o.join(", ") : (l || []).length ? "só carne" : ""; };
const tiroTxt = x => [nomeArma(x.arma), metros(x.distancia_m), `${x.tiros} ${x.tiros === 1 ? "tiro" : "tiros"}`, orgaosTxt(x.orgaos)].filter(Boolean).map(esc).join(" · ");
const linhaAbate = x => [x.sexo === 1 ? "Fêmea" : "Macho", x.peso_kg != null ? num1(x.peso_kg) + " kg" : "", quandoIso(x.feito_em)].filter(Boolean).map(esc).join(" · ") + "<br>" + tiroTxt(x);
const cartaoAbate = (x, dono) => `<div class="rk-cartao"><button class="ficha-l com-extra ${MED_N[x.medalha] || ""}" data-f="rkFicha" data-id="${esc(x.codigo)}">
      ${silCel(x.especie)}<div class="fl-txt"><b>${esc(nomeEspecie(x.especie))}</b><small>${dono ? `<span class="fl-dono">${esc(x.apelido)}</span> · ` : ""}${esc(nomeMapa(x.reserva))}${dono ? "" : " · " + quandoIso(x.feito_em)}</small></div>
      <div class="fl-num"><strong>${num1(x.pontos)} <small>pts</small></strong>${medSelo(MED_N[x.medalha])}</div><div class="fl-extra"><span>${tiroTxt(x)}</span></div></button>${x.cacadores > 1 ? `<button class="btn-papel" data-f="rkAbrir" data-id="${esc(x.especie)}">Ver os ${x.cacadores} caçadores desta espécie</button>` : ""}</div>`;
async function renderRanking() {
  const el = $("p-ranking"), r = rkRes, mes = rkMes;
  if (rkTopo()) return RK_TELAS[rkTopo().t]();
  let d;
  try { d = await buscarRk("ranking?" + new URLSearchParams({ ...(r && { reserva: r }), ...(mes && { mes }) })); } catch (e) { el.innerHTML = `<div class="conteudo"><p class="vazio">${esc(e.message)}</p></div>`; return; }
  if (r !== rkRes || mes !== rkMes || rkTopo()) return;
  const eu = conta && conta.apelido;
  el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>Ranking dos caçadores</h2><p>Os melhores abates de cada um, lidos do save do jogo.</p></header>
    <div class="rk-topo"><div class="segmentos">${[["", "Sempre"], ...[0, 1].map(n => [mesChave(mesDe(n)), mesNome(mesDe(n))])].map(([k, n]) => `<button class="${k === rkMes ? "ativo" : ""}" data-f="rkMes" data-id="${k}">${n}</button>`).join("")}</div>${seletorReserva(rkRes, "rkFiltro")}</div>
    <div class="rk-grade"><section><h3>${mes ? `Liga de ${mesNome(new Date(mes + "-01T00:00:00Z"))}` : "Geral"}</h3>${d.geral.length ? `<table class="relatorio"><thead><tr><th>#</th><th>Caçador</th><th class="nr">Pontos</th><th class="nr so-largo">Platina</th><th class="nr so-largo">Ouro</th><th class="nr so-largo">Prata</th><th class="nr so-largo">Bronze</th><th class="nr so-largo">Espécies</th></tr></thead><tbody>
      ${d.geral.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><button class="rk-nome" data-f="rkCacador" data-id="${esc(x.apelido)}">${esc(x.apelido)}</button>${x.apelido === eu ? " <small>(você)</small>" : ""}<small class="so-cel">${[[x.platinas, "platina"], [x.ouros, "ouro"], [x.pratas, "prata"], [x.bronzes, "bronze"]].filter(m => m[0]).map(m => m.join(" ")).join(" · ")}</small></td>
        <td class="nr"><strong>${fmt(x.pontos)}</strong></td><td class="nr so-largo">${x.platinas}</td><td class="nr so-largo">${x.ouros}</td><td class="nr so-largo">${x.pratas}</td><td class="nr so-largo">${x.bronzes}</td><td class="nr so-largo">${x.especies}</td></tr>`).join("")}</tbody></table>
      <p class="item-sub">Toque no nome para ver os abates do caçador. Conta a melhor medalha de cada espécie: platina 8, ouro 4, prata 2, bronze 1. Repetir a mesma espécie não soma.${mes ? " Na liga entram só os abates feitos no mês." : ""}</p>` : `<p class="vazio">Ninguém enviou abates daqui ainda. O primeiro lugar está livre.</p>`}</section>
    ${d.especies.length ? `<section><h3>Por espécie</h3><p class="item-sub">O melhor abate de cada espécie: vale a maior medalha e, no empate, mais pontos. Toque para abrir a ficha completa.</p><div class="rk-especies">${d.especies.slice().sort((a, b) => nomeEspecie(a.especie).localeCompare(nomeEspecie(b.especie), "pt-BR")).map(x => cartaoAbate(x, true)).join("")}</div></section>` : mes ? "" : `<section><p><button class="btn" data-f="ir" data-id="leitor">Baixar o leitor e entrar</button></p></section>`}</div></div>`;
}
async function renderEspecie() {
  const el = $("p-ranking"), topo = rkTopo(), tag = topo.id, r = rkRes, e = BASE.especies[tag] || {};
  let d;
  try { d = await buscarRk(`especie?tag=${encodeURIComponent(tag)}${r ? "&reserva=" + r : ""}`); } catch (x) { d = { linhas: [], erro: x.message }; }
  if (topo !== rkTopo() || r !== rkRes) return;
  const eu = conta && conta.apelido;
  el.innerHTML = `<div class="conteudo"><button class="btn-papel" data-f="rkVoltar">‹ Voltar</button>
    <div class="rk-esp-cab">${e.emblema ? `<img src="/jogo/${esc(e.emblema)}" alt="" data-some>` : ""}<div><h2>${esc(nomeEspecie(tag))}</h2>
      <p>${e.macho ? `Platina${e.femea && e.femea[3] !== e.macho[3] ? " do macho" : ""} a partir de ${num1(e.macho[3])} pts` : ""}</p></div></div>
    ${(e.reservas || []).length > 1 ? `<div class="rk-topo">${seletorReserva(rkRes, "rkFiltro")}</div>` : ""}
    ${d.linhas.length ? `<table class="relatorio"><thead><tr><th>#</th><th>Caçador</th><th class="nr">Pontos</th><th>Medalha</th></tr></thead><tbody>
      ${d.linhas.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><button class="rk-linha" data-f="rkFicha" data-id="${esc(x.codigo)}"><b>${esc(x.apelido)}</b><small>${linhaAbate(x)}</small><em>Ver a ficha</em></button></td>
        <td class="nr"><strong>${num1(x.pontos)}</strong></td><td>${medSelo(MED_N[x.medalha]) || "–"}${x.apelido === eu ? "" : `<button class="rk-den" data-f="denunciar" data-codigo="${esc(x.codigo)}" data-apelido="${esc(x.apelido)}" title="Denunciar este abate" aria-label="Denunciar o abate de ${esc(x.apelido)}">⚑</button>`}</td></tr>`).join("")}</tbody></table>` : `<p class="vazio">${esc(d.erro || "Ninguém tem essa espécie aqui ainda.")}</p>`}</div>`;
}
async function renderCacador() {
  const el = $("p-ranking"), topo = rkTopo();
  let d;
  try { d = await buscarRk("cacador?apelido=" + encodeURIComponent(topo.id)); } catch (x) { d = { apelido: topo.id, linhas: [], erro: x.message }; }
  if (topo !== rkTopo()) return;
  const n = m => d.linhas.filter(x => x.medalha === m).length;
  el.innerHTML = `<div class="conteudo"><button class="btn-papel" data-f="rkVoltar">‹ Voltar</button><header class="pag-topo"><h2>${esc(d.apelido)}</h2>
      <p>${d.linhas.length ? `O melhor abate de cada espécie: ${[[n(4), "platina"], [n(3), "ouro"], [n(2), "prata"], [n(1), "bronze"]].filter(m => m[0]).map(m => m.join(" ")).join(" · ") || "sem medalha"}.` : ""}</p></header>
    ${d.linhas.length ? `<div class="rk-especies">${d.linhas.map(x => cartaoAbate(x, false)).join("")}</div>` : `<p class="vazio">${esc(d.erro || "Nenhum abate no ranking.")}</p>`}</div>`;
}
async function renderFichaPublica() {
  const el = $("p-ranking"), topo = rkTopo();
  let a, erro;
  try { a = await buscarRk("abate?codigo=" + encodeURIComponent(topo.id)); } catch (x) { erro = x.message; }
  if (topo !== rkTopo()) return;
  el.innerHTML = `<div class="conteudo">${a ? fichaAbateHtml(a) : `<button class="btn-papel" data-f="rkVoltar">‹ Voltar</button><p class="vazio">${esc(erro)}</p>`}</div>`;
}
