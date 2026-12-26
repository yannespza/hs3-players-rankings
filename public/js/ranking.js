"use strict";
// Ranking público: qualquer um vê, sem conta.
let rkRes = "", rkDados = {}, rkEsp = null;
const buscarRk = async u => rkDados[u] || (rkDados[u] = await api("GET", u));
setInterval(() => { rkDados = {}; }, 120000);
const linhaAbate = x => [x.sexo === 1 ? "Fêmea" : "Macho", x.peso_kg != null ? num1(x.peso_kg) + " kg" : "", nomeArma(x.arma), metros(x.distancia_m), quandoIso(x.feito_em)].filter(Boolean).map(esc).join(" · ");
async function renderRanking() {
  const el = $("p-ranking"), r = rkRes;
  if (rkEsp) return renderEspecie();
  let d;
  try { d = await buscarRk("ranking" + (r ? "?reserva=" + r : "")); } catch (e) { el.innerHTML = `<div class="conteudo"><p class="vazio">${esc(e.message)}</p></div>`; return; }
  if (r !== rkRes || rkEsp) return;
  const eu = conta && conta.apelido;
  el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>Ranking dos caçadores</h2><p>Os melhores abates de cada um, lidos do save do jogo.</p></header>
    <div class="rk-topo">${seletorReserva(rkRes, "rkFiltro")}</div>
    <div class="rk-grade"><section><h3>Geral</h3>${d.geral.length ? `<table class="relatorio"><thead><tr><th>#</th><th>Caçador</th><th class="nr">Pontos</th><th class="nr so-largo">Platina</th><th class="nr so-largo">Ouro</th><th class="nr so-largo">Prata</th><th class="nr so-largo">Bronze</th><th class="nr so-largo">Espécies</th></tr></thead><tbody>
      ${d.geral.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><b>${esc(x.apelido)}</b>${x.apelido === eu ? " <small>(você)</small>" : ""}<small class="so-cel">${[[x.platinas, "platina"], [x.ouros, "ouro"], [x.pratas, "prata"], [x.bronzes, "bronze"]].filter(m => m[0]).map(m => m.join(" ")).join(" · ")}</small></td>
        <td class="nr"><strong>${fmt(x.pontos)}</strong></td><td class="nr so-largo">${x.platinas}</td><td class="nr so-largo">${x.ouros}</td><td class="nr so-largo">${x.pratas}</td><td class="nr so-largo">${x.bronzes}</td><td class="nr so-largo">${x.especies}</td></tr>`).join("")}</tbody></table>
      <p class="item-sub">Conta a melhor medalha de cada espécie: platina 8, ouro 4, prata 2, bronze 1. Repetir a mesma espécie não soma.</p>` : `<p class="vazio">Ninguém enviou abates daqui ainda. O primeiro lugar está livre.</p>`}</section>
    ${d.especies.length ? `<section><h3>Por espécie</h3><div class="rk-especies">${d.especies.slice().sort((a, b) => nomeEspecie(a.especie).localeCompare(nomeEspecie(b.especie), "pt-BR")).map(x => `<button class="ficha-l com-extra ${MED_N[x.medalha] || ""}" data-f="rkAbrir" data-id="${esc(x.especie)}">
      ${silCel(x.especie)}<div class="fl-txt"><b>${esc(nomeEspecie(x.especie))}</b><small><span class="fl-dono">${esc(x.apelido)}</span> · ${esc(nomeMapa(x.reserva))}</small></div>
      <div class="fl-num"><strong>${num1(x.pontos)} <small>pts</small></strong>${medSelo(MED_N[x.medalha])}</div></button>`).join("")}</div></section>` : `<section><p><button class="btn" data-f="ir" data-id="leitor">Baixar o leitor e entrar</button></p></section>`}</div></div>`;
}
async function renderEspecie() {
  const el = $("p-ranking"), tag = rkEsp, r = rkRes, e = BASE.especies[tag] || {};
  let d;
  try { d = await buscarRk(`especie?tag=${encodeURIComponent(tag)}${r ? "&reserva=" + r : ""}`); } catch (x) { d = { linhas: [], erro: x.message }; }
  if (tag !== rkEsp || r !== rkRes) return;
  const eu = conta && conta.apelido;
  el.innerHTML = `<div class="conteudo"><button class="btn-papel" data-f="rkVoltar">‹ Ranking</button>
    <div class="rk-esp-cab">${e.emblema ? `<img src="/jogo/${esc(e.emblema)}" alt="" data-some>` : ""}<div><h2>${esc(nomeEspecie(tag))}</h2>
      <p>${e.macho ? `Platina${e.femea && e.femea[3] !== e.macho[3] ? " do macho" : ""} a partir de ${num1(e.macho[3])} pts` : ""}</p></div></div>
    ${(e.reservas || []).length > 1 ? `<div class="rk-topo">${seletorReserva(rkRes, "rkFiltro")}</div>` : ""}
    ${d.linhas.length ? `<table class="relatorio"><thead><tr><th>#</th><th>Caçador</th><th class="nr">Pontos</th><th>Medalha</th></tr></thead><tbody>
      ${d.linhas.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><b>${esc(x.apelido)}</b><br><small>${linhaAbate(x)}</small></td>
        <td class="nr"><strong>${num1(x.pontos)}</strong></td><td>${medSelo(MED_N[x.medalha]) || "–"}</td></tr>`).join("")}</tbody></table>` : `<p class="vazio">${esc(d.erro || "Ninguém tem essa espécie aqui ainda.")}</p>`}</div>`;
}
