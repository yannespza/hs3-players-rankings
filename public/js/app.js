"use strict";
let sessao = guarda.ler("hs3pr_sessao"), conta = null, meuSave = null, meuAba = "resumo", parte = "meus", dadosTela = null;
const abaDe = { meus: "resumo", reserva: "manejo" };
const minhas = {};   // telas já baixadas nesta visita
async function api(metodo, rota, corpo) {
  let r;
  try {
    r = await fetch("/api/" + rota, { method: metodo, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao && !/^(ranking|especie|cacador|abate\?|desafios$)/.test(rota) ? { Authorization: "Bearer " + sessao } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined });
  } catch { throw new Error("Sem internet agora. Tente de novo daqui a pouco."); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && sessao) { sessao = null; conta = null; guarda.pôr("hs3pr_sessao", null); desenharConta(); }
  if (!r.ok) throw Object.assign(new Error(d.erro || "O site não respondeu agora."), { status: r.status });
  return d;
}
const minhaTela = async rota => { const k = meuSave + rota; return minhas[k] || (minhas[k] = await api("GET", `minha?carreira=${encodeURIComponent(meuSave)}&rota=${rota}`)); };

// ------------------------------------------------ conta
function desenharConta() {
  $("conta").innerHTML = conta ? `<b>${esc(conta.apelido)}</b>${conta.admin ? `<button class="btn sec" data-f="ir" data-id="moderacao">Moderar</button>` : ""}<button class="btn sec" data-f="desconectar">Sair</button>` : `<button class="btn sec" data-f="entrar">Entrar</button>`;
}
async function verConta() {
  conta = await api("GET", "eu");
  if (!conta.carreiras.some(c => c.carreira === meuSave)) meuSave = conta.carreiras[0]?.carreira || null;
  desenharConta();
}
async function desconectar() {
  await api("POST", "desconectar", {}).catch(() => {});
  sessao = conta = meuSave = null;
  Object.keys(minhas).forEach(k => delete minhas[k]);
  histAbates = []; histFicha = null; env = null; censoAntigo = null;
  guarda.pôr("hs3pr_sessao", null);
  desenharConta();
  ir("ranking");
}

// ------------------------------------------------ telas
const PARTES = {
  meus: { titulo: "Suas caçadas", abas: [["resumo", "Resumo"], ["abates", "Abates"], ["trofeus", "Troféus"], ["colecao", "Coleção"], ["recordes", "Recordes"], ["linha", "Linha do tempo"]],
    convite: "Aqui ficam todos os seus abates, com a ficha de cada tiro. Só você vê." },
  reserva: { titulo: "Sua reserva", abas: [["manejo", "Manejo"], ["mapa", "Mapa"], ["jornal", "Jornal"]], convite: "Quantos animais vivem na sua reserva, quantos nasceram e morreram de velhice, e o seu mapa. Só você vê." } };
const TELA_HTML = { resumo: resumoHtml, trofeus: trofeusHtml, colecao: colecaoHtml, recordes: recordesHtml, linha: linhaHtml, manejo: manejoHtml, mapa: mapaHtml, jornal: jornalHtml };
function ir(aba) {
  moFecharModal();
  document.body.dataset.aba = aba;
  document.querySelectorAll("#abas [data-id]").forEach(b => { const s = b.dataset.id === aba; b.classList.toggle("ativo", s); s ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  document.querySelectorAll(".painel-papel").forEach(p => p.classList.toggle("ativo", p.id === "p-" + aba));
  if (aba === "ranking") renderRanking();
  if (aba === "desafios") renderDesafios();
  if (aba === "moderacao") renderModeracao();
  if (PARTES[aba]) { parte = aba; meuAba = abaDe[aba]; renderMeus(); }
  if (aba === "enviar") renderEnviar();
}
const nomeSave = c => { const m = /^(\d{4})\.(\d\d)\.(\d\d)/.exec(c); return m ? `Save de ${m[3]}/${m[2]}/${m[1]}` : c; };
async function renderMeus() {
  const P = PARTES[parte], el = $("p-" + parte), outro = $(parte === "meus" ? "p-reserva" : "p-meus");
  outro.innerHTML = "";                                  // as duas partes usam os mesmos nomes por dentro
  if (!conta) { el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${P.titulo}</h2></header><p>${P.convite}</p>
      <p><button class="btn" data-f="entrar">Criar conta ou entrar</button> <button class="btn-papel" data-f="ir" data-id="enviar">Como funciona</button></p></div>`; return; }
  if (!meuSave) { el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${P.titulo}</h2></header><p class="vazio">Ainda não chegou nenhum save seu. Envie o save e as suas telas aparecem aqui.</p>
      <p><button class="btn" data-f="ir" data-id="enviar">Enviar o save</button></p></div>`; return; }
  const c = conta.carreiras.find(x => x.carreira === meuSave) || {};
  el.innerHTML = `<div class="conteudo cacadas"><header class="pag-topo"><h2>${P.titulo}</h2><p>Lido do save em ${new Date(c.atualizado).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}. Só você vê esta parte.</p>
      ${conta.carreiras.length > 1 ? `<select class="meus-save" data-m="trocarSave" aria-label="Save">${conta.carreiras.map(x => `<option value="${esc(x.carreira)}" ${x.carreira === meuSave ? "selected" : ""}>${nomeSave(x.carreira)} · ${fmt(x.abates)} abates</option>`).join("")}</select>` : ""}
      <div class="cac-abas" role="tablist">${P.abas.map(([k, n]) => `<button role="tab" aria-selected="${k === meuAba}" class="${k === meuAba ? "ativo" : ""}" data-f="meuIr" data-id="${k}">${n}</button>`).join("")}</div></header>
    <div id="cac-historico" class="cac-hist"><p class="item-sub">Carregando…</p></div></div>`;
  const aba = meuAba, alvo = $("cac-historico");
  dadosTela = null;
  try {
    if (aba === "abates") {
      [histAbates, ptResumo] = await Promise.all([minhaTela("abates"), minhaTela("pontuacao")]);
      if (meuAba === aba && alvo.isConnected) renderHistorico();
      return;
    }
    const d = await minhaTela(aba);
    if (meuAba === aba && alvo.isConnected) { dadosTela = d; desenharTela(); }
  } catch (e) { alvo.innerHTML = `<p class="vazio">${esc(e.message)}</p>`; if (!conta) renderMeus(); }
}
/** redesenha a tela aberta com os dados que já chegaram (filtro, seleção), sem perder o lugar */
function desenharTela() {
  if (!dadosTela) return;
  const y = rolo().scrollTop, x = [...document.querySelectorAll(".tabela-rola,.jn-lista")].map(e => [e.scrollLeft, e.scrollTop]);
  if (mapaL) { mapaL.remove(); mapaL = null; }
  $("cac-historico").innerHTML = TELA_HTML[meuAba](dadosTela);
  if (meuAba === "mapa") montarMapa(dadosTela);
  document.querySelectorAll(".tabela-rola,.jn-lista").forEach((e, i) => { if (x[i]) { e.scrollLeft = x[i][0]; e.scrollTop = x[i][1]; } });
  rolo().scrollTop = y;
}
// ------------------------------------------------ toques: data-f chama a função, data-m trata campos
const ACOES = { ir: d => { rkPilha = []; ir(d.id); }, entrar, desconectar, abrirVisuais, moFecharModal, fecharFichaAbate, escolherVisual: d => escolherVisual(d.id),
  abrirFichaAbate: d => abrirFichaAbate(Number(d.id), Number(d.ts)), histMais: () => { histVer += 60; renderHistorico(); },
  meuIr: d => { meuAba = abaDe[parte] = d.id; histFicha = null; renderMeus(); }, recFiltro: d => { recRes = d.id; desenharTela(); }, colFiltro: d => { colRes = d.id; desenharTela(); },
  resTrocar: d => { resSel = d.id; mjEsp = null; desenharTela(); }, jornalAbrir: d => { jornalN = Number(d.id); desenharTela(); if (innerWidth < 800) $("jornal").scrollIntoView({ behavior: "smooth" }); },
  mjAbrir: d => { mjEsp = mjEsp === d.id ? null : d.id; desenharTela(); $("mj-det")?.scrollIntoView({ behavior: "smooth", block: "start" }); },
  linhaFiltro: d => { linhaF = d.id; desenharTela(); }, linhaOrdem: () => { linhaNovos = !linhaNovos; desenharTela(); },
  desafioNovo: () => { desForm = true; renderDesafios(); }, desafioApagar: d => confirmar("Apagar este desafio e o resultado dele?", "Apagar", async () => { await api("POST", "desafio_apagar", { id: d.id }); rkDados = {}; moAviso("Desafio apagado. Some para todos em até 2 minutos.", "ok"); }),
  denunciar: d => denunciar(d.codigo, d.apelido), moderar: d => confirmar({ ocultar: "Tirar este abate do ranking?", mostrar: "Devolver este abate ao ranking?", dispensar: "Dispensar as denúncias deste abate?", bloquear: `Bloquear ${d.apelido}? Sai do ranking e dos desafios.`, desbloquear: `Desbloquear ${d.apelido}?` }[d.acao], "Confirmar", async () => { await api("POST", "moderar", { acao: d.acao, codigo: Number(d.codigo) || null, apelido: d.apelido }); renderModeracao(); }),
  rkMes: d => { rkMes = d.id; renderRanking(); },
  rkFiltro: d => { rkRes = d.id; renderRanking(); }, rkAbrir: d => rkEntrar("especie", d.id), rkCacador: d => rkEntrar("cacador", d.id), rkFicha: d => rkEntrar("ficha", d.id), rkVoltar: () => rkVoltar(),
  fichaPublica: async d => { try { conta.ficha_publica = (await api("POST", "ficha_publica", { valor: d.valor === "1" })).ficha_publica; renderEnviar(); moAviso(conta.ficha_publica ? "Ficha completa aberta para todos." : "Ficha fechada. Some para os outros em alguns minutos.", "ok"); } catch (e) { moAviso(e.message, "erro"); } },
  verAbate: async d => { ir("meus"); meuAba = abaDe.meus = "abates"; histFicha = { id: Number(d.id), ts: Number(d.ts) }; await renderMeus(); rolo().scrollTop = 0; },
  envEscolher: () => $("env-arq").click(), envCenso: () => $("env-censo").click(), copiarTxt: d => copiar(d.txt), copiarRec: () => copiar($("rec-cod").textContent),
  conectarAparelho, novaRecuperacao, apagarConta,
  atualizar: async () => { await verConta().catch(e => moAviso(e.message, "erro")); renderMeus(); } };
document.addEventListener("click", e => {
  const b = e.target.closest("[data-f]");
  if (b && Object.hasOwn(ACOES, b.dataset.f)) ACOES[b.dataset.f](b.dataset);
});
let espera;
const CAMPOS = { histEsp: v => { histFiltro.esp = v; histVer = 60; renderHistorico(); }, histRes: v => { histFiltro.res = v; histVer = 60; renderHistorico(); },
  histTxt: v => { histFiltro.txt = v; clearTimeout(espera); espera = setTimeout(renderHistorico, 250); }, trocarSave: v => { meuSave = v; histFicha = null; renderMeus(); },
  mapaEspecie: v => { mapaEsp = v; if (v) mapaVer.zonas = true; desenharTela(); }, mapaCamada: (v, e) => { mapaVer[e.dataset.id] = e.checked; montarMapa(dadosTela); } };
document.addEventListener("input", e => { const m = e.target.dataset && e.target.dataset.m; if (m && Object.hasOwn(CAMPOS, m)) CAMPOS[m](e.target.value, e.target); });

async function abrirEndereco() {
  const c = /^#c=([\w-]{8,9})$/.exec(location.hash);
  if (location.hash) history.replaceState(null, "", location.pathname);   // o código não fica no endereço
  if (!c) return "ranking";
  try { await trocar(c[1]); return "meus"; } catch (e) { moAviso(e.message, "erro"); return "ranking"; }
}
window.addEventListener("hashchange", async () => { if (location.hash) ir(await abrirEndereco()); });
(async () => {
  desenharConta();
  await baseChegou.catch(() => {});
  const aba = await abrirEndereco();
  if (sessao && !conta) await verConta().catch(() => {});
  ir(aba);
})();
