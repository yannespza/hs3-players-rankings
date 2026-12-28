"use strict";
let sessao = guarda.ler("hs3pr_sessao"), conta = null, meuSave = null, meuAba = "resumo", parte = "meus", dadosTela = null;
const abaDe = { meus: "resumo", reserva: "manejo" };
const minhas = {};   // telas já baixadas nesta visita
async function api(metodo, rota, corpo) {
  let r;
  try {
    r = await fetch("/api/" + rota, { method: metodo, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao && !/^(ranking|especie|cacador|abate\?|competicao|campeoes|desafios$)/.test(rota) ? { Authorization: "Bearer " + sessao } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined });
  } catch { throw new Error(T`Sem internet agora. Tente de novo daqui a pouco.`); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && sessao) { sessao = null; conta = null; guarda.pôr("hs3pr_sessao", null); desenharConta(); }
  if (!r.ok) throw Object.assign(new Error(tr(d.erro) || T`O site não respondeu agora.`), { status: r.status });
  return d;
}
const minhaTela = async rota => { const k = meuSave + rota; return minhas[k] || (minhas[k] = await api("GET", `minha?carreira=${encodeURIComponent(meuSave)}&rota=${rota}`)); };

// ------------------------------------------------ conta
function desenharConta() {
  $("conta").innerHTML = botaoIdioma() + (conta ? `${noCelular ? "" : `<button class="btn sec so-largo" data-f="conectarAparelho">${T`Ver no celular`}</button>`}<b>${esc(conta.apelido)}</b>${conta.admin ? `<button class="btn sec" data-f="ir" data-id="moderacao">${T`Moderar`}</button>` : ""}<button class="btn sec" data-f="desconectar">${T`Sair`}</button>` : `<button class="btn sec" data-f="entrar">${T`Entrar`}</button>`);
}
let contaVista = 0;
async function verConta() {
  conta = await api("GET", "eu");
  contaVista = Date.now();
  if (!conta.carreiras.some(c => c.carreira === meuSave)) meuSave = conta.carreiras[0]?.carreira || null;
  desenharConta();
}
/** o save é enviado num aparelho e visto em outro: ao voltar para a página, busca o que chegou */
async function buscarNovidades() {
  if (!conta) return false;
  const antes = JSON.stringify(conta.carreiras);
  await verConta();
  if (JSON.stringify(conta.carreiras) === antes) return false;
  Object.keys(minhas).forEach(k => delete minhas[k]);
  histAbates = []; histFicha = null; rkDados = {};
  const aba = document.body.dataset.aba;
  if (!document.querySelector(".mo-modal") && (PARTES[aba] || (aba === "enviar" && noCelular))) ir(aba);
  return true;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && !auto && Date.now() - contaVista > 15_000) buscarNovidades().catch(() => {}); });
// celular esperando o primeiro save do PC
setInterval(() => { if (noCelular && conta && !conta.carreiras.length && !document.hidden) buscarNovidades().catch(() => {}); }, 20_000);
const verSeChegou = async () => { try { if (!await buscarNovidades()) moAviso(T`Ainda não chegou nada novo do PC.`); } catch (e) { moAviso(e.message, "erro"); } };
async function desconectar() {
  await api("POST", "desconectar", {}).catch(() => {});
  sessao = conta = meuSave = null;
  Object.keys(minhas).forEach(k => delete minhas[k]);
  histAbates = []; histFicha = null; env = null; censoAntigo = null; autoDesligar();
  guarda.pôr("hs3pr_sessao", null);
  desenharConta();
  ir("ranking");
}

const botaoIdioma = () => `<button class="btn sec btn-idioma" data-f="abrirIdiomas" aria-label="${T`Idioma`}: ${IDIOMAS[idioma][0]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>${IDIOMAS[idioma][2]}</button>`;
function abrirIdiomas() {
  moModal(`<header class="mo-jan-topo"><div><h3>${T`Idioma`}</h3></div><button class="mo-x" data-f="moFecharModal" aria-label="${T`Fechar`}">✕</button></header>
    <div class="mo-jan-corpo"><div class="idi-lista">${Object.entries(IDIOMAS).map(([k, [n]]) => `<button class="idi-item ${k === idioma ? "ativo" : ""}" lang="${k}" data-f="trocarIdioma" data-id="${k}" aria-pressed="${k === idioma}">${n}${k === idioma ? " ✔" : ""}</button>`).join("")}</div>
      <p class="so-cel-bl"><button class="btn-papel" data-f="abrirVisuais">${T`Mudar as cores do site`}</button></p></div>`);
}

// ------------------------------------------------ telas
const NOMES_ABAS = { ranking: T`Ranking`, competicoes: T`Competições`, desafios: T`Desafios`, meus: T`Caçadas`, reserva: T`Reserva`, enviar: T`Enviar`, visual: T`Visual` };
const PARTES = {
  meus: { titulo: T`Suas caçadas`, abas: [["resumo", T`Resumo`], ["abates", T`Abates`], ["trofeus", T`Troféus`], ["colecao", T`Coleção`], ["recordes", T`Recordes`], ["linha", T`Linha do tempo`]],
    convite: T`Aqui ficam todos os seus abates, com a ficha de cada tiro. Só você vê.` },
  reserva: { titulo: T`Sua reserva`, abas: [["manejo", T`Manejo`], ["mapa", T`Mapa`], ["jornal", T`Jornal`]], convite: T`Quantos animais vivem na sua reserva, quantos nasceram e morreram de velhice, e o seu mapa. Só você vê.` } };
const TELA_HTML = { resumo: resumoHtml, trofeus: trofeusHtml, colecao: colecaoHtml, recordes: recordesHtml, linha: linhaHtml, manejo: manejoHtml, mapa: mapaHtml, jornal: jornalHtml };
function ir(aba) {
  moFecharModal();
  document.body.dataset.aba = aba;
  document.querySelectorAll("#abas [data-id]").forEach(b => { const s = b.dataset.id === aba; b.classList.toggle("ativo", s); s ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  document.querySelectorAll(".painel-papel").forEach(p => p.classList.toggle("ativo", p.id === "p-" + aba));
  if (innerWidth <= 820) rolo().scrollTop = 0;      // as abas dividem a mesma rolagem: cada uma abre do começo
  if (aba === "ranking") renderRanking();
  if (aba === "desafios") renderDesafios();
  if (aba === "competicoes") renderCompeticoes();
  if (aba === "moderacao") renderModeracao();
  if (PARTES[aba]) { parte = aba; meuAba = abaDe[aba]; renderMeus(); }
  if (aba === "enviar") renderEnviar();
}
const nomeSave = c => { const m = /^(\d{4})\.(\d\d)\.(\d\d)/.exec(c); return m ? T`Save de ${quandoIso(`${m[1]}-${m[2]}-${m[3]}T12:00:00`)}` : c; };
async function renderMeus() {
  const P = PARTES[parte], el = $("p-" + parte), outro = $(parte === "meus" ? "p-reserva" : "p-meus");
  outro.innerHTML = "";                                  // as duas partes usam os mesmos nomes por dentro
  if (!conta) { el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${P.titulo}</h2></header><p>${P.convite}</p>
      <p><button class="btn" data-f="entrar">${T`Criar conta ou entrar`}</button> <button class="btn-papel" data-f="ir" data-id="enviar">${T`Como funciona`}</button></p></div>`; return; }
  if (!meuSave) { el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${P.titulo}</h2></header>${noCelular ? `<p class="vazio">${T`Falta enviar o save pelo PC. Assim que ele chegar, esta tela se enche sozinha.`}</p>
      <p><button class="btn" data-f="conectarAparelho">${T`Ligar o PC`}</button> <button class="btn-papel" data-f="verSeChegou">${T`Já enviei, atualizar`}</button></p></div>`
    : `<p class="vazio">${T`Ainda não chegou nenhum save seu. Envie o save e as suas telas aparecem aqui.`}</p>
      <p><button class="btn" data-f="ir" data-id="enviar">${T`Enviar o save`}</button></p></div>`}`; return; }
  const c = conta.carreiras.find(x => x.carreira === meuSave) || {};
  el.innerHTML = `<div class="conteudo cacadas"><header class="pag-topo"><h2>${P.titulo}</h2><p>${T`Lido do save em ${quandoHora(c.atualizado)}. Só você vê esta parte.`}</p>
      ${conta.carreiras.length > 1 ? `<select class="meus-save" data-m="trocarSave" aria-label="${T`Save`}">${conta.carreiras.map(x => `<option value="${esc(x.carreira)}" ${x.carreira === meuSave ? "selected" : ""}>${nomeSave(x.carreira)} · ${nAbates(x.abates)}</option>`).join("")}</select>` : ""}
      <div class="cac-abas" role="tablist">${P.abas.map(([k, n]) => `<button role="tab" aria-selected="${k === meuAba}" class="${k === meuAba ? "ativo" : ""}" data-f="meuIr" data-id="${k}">${n}</button>`).join("")}</div></header>
    <div id="cac-historico" class="cac-hist"><p class="item-sub">${T`Carregando…`}</p></div></div>`;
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
  desafioNovo: () => { desForm = true; renderDesafios(); }, desafioApagar: d => confirmar(T`Apagar este desafio e o resultado dele?`, T`Apagar`, async () => { await api("POST", "desafio_apagar", { id: d.id }); rkDados = {}; moAviso(T`Desafio apagado. Some para todos em até 2 minutos.`, "ok"); }),
  denunciar: d => denunciar(d.codigo, d.apelido), moderar: d => confirmar({ ocultar: T`Tirar este abate do ranking?`, mostrar: T`Devolver este abate ao ranking?`, dispensar: T`Dispensar as denúncias deste abate?`, bloquear: T`Bloquear ${d.apelido}? Sai do ranking e dos desafios.`, desbloquear: T`Desbloquear ${d.apelido}?` }[d.acao], T`Confirmar`, async () => { await api("POST", "moderar", { acao: d.acao, codigo: Number(d.codigo) || null, apelido: d.apelido }); renderModeracao(); }),
  rkClasse: d => { rkClasse = d.id; guarda.pôr("hs3pr_rkclasse", d.id); renderRanking(); }, cpClasse: d => { cpClasse = d.id; renderCompeticoes(); }, cpMes: d => { cpMes = d.id; renderCompeticoes(); },
  abrirIdiomas, trocarIdioma: d => trocarIdioma(d.id),
  rkFiltro: d => { rkRes = d.id; renderRanking(); }, rkAbrir: d => rkEntrar("especie", d.id), rkCacador: d => rkEntrar("cacador", d.id), rkFicha: d => rkEntrar("ficha", d.id), rkRegras, rkVoltar: () => rkVoltar(),
  fichaPublica: async d => { try { conta.ficha_publica = (await api("POST", "ficha_publica", { valor: d.valor === "1" })).ficha_publica; renderEnviar(); moAviso(conta.ficha_publica ? T`Ficha completa aberta para todos.` : T`Ficha fechada. Some para os outros em alguns minutos.`, "ok"); } catch (e) { moAviso(e.message, "erro"); } },
  verAbate: async d => { ir("meus"); meuAba = abaDe.meus = "abates"; histFicha = { id: Number(d.id), ts: Number(d.ts) }; await renderMeus(); rolo().scrollTop = 0; },
  envEscolher: () => $("env-arq").click(), envCenso: () => $("env-censo").click(), copiarTxt: d => copiar(d.txt), copiarRec: () => copiar($("rec-cod").textContent),
  conectarAparelho, verSeChegou, entrarPasso: d => entrarPasso(d.id), recGuardada: () => { moFecharModal(); if (noCelular && !conta?.carreiras.length) conectarAparelho(); }, novaRecuperacao, apagarConta, autoDesligar: () => autoDesligar(),
  atualizar: async () => { await verConta().catch(e => moAviso(e.message, "erro")); renderMeus(); } };
document.addEventListener("click", e => {
  const b = e.target.closest("[data-f]");
  if (b && Object.hasOwn(ACOES, b.dataset.f)) ACOES[b.dataset.f](b.dataset);
});
// Rede de segurança: se o navegador disser que o menu de baixo passa do que se vê, ele sobe a diferença. Teclado aberto não conta.
function subirMenu() {
  const v = window.visualViewport, m = $("abas");
  if (!v || !m || innerWidth > 820 || v.scale > 1.01 || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "")) return;
  const sobra = innerHeight - v.height - v.offsetTop;
  m.style.setProperty("--sobe", sobra > 4 && sobra < 140 ? Math.round(sobra) + "px" : "0px");
}
for (const ev of ["resize", "scroll"]) window.visualViewport?.addEventListener(ev, subirMenu);
window.addEventListener("resize", subirMenu);
subirMenu();
let espera;
const CAMPOS = { histEsp: v => { histFiltro.esp = v; histVer = 60; renderHistorico(); }, histRes: v => { histFiltro.res = v; histVer = 60; renderHistorico(); },
  histTxt: v => { histFiltro.txt = v; clearTimeout(espera); espera = setTimeout(renderHistorico, 250); }, trocarSave: v => { meuSave = v; histFicha = null; renderMeus(); },
  mapaEspecie: v => { mapaEsp = v; if (v) mapaVer.zonas = true; desenharTela(); }, mapaCamada: (v, e) => { mapaVer[e.dataset.id] = e.checked; montarMapa(dadosTela); } };
document.addEventListener("input", e => { const m = e.target.dataset && e.target.dataset.m; if (m && Object.hasOwn(CAMPOS, m)) CAMPOS[m](e.target.value, e.target); });

async function abrirEndereco() {
  const c = /^#c=([\w-]{8,9})$/.exec(location.hash);
  if (location.hash) history.replaceState(null, "", location.pathname);   // o código não fica no endereço
  if (!c) return "ranking";
  try { return await trocar(c[1]) ? conta.carreiras.length || noCelular ? "meus" : "enviar" : "ranking"; } catch (e) { moAviso(e.message, "erro"); return "ranking"; }
}
window.addEventListener("hashchange", async () => { if (location.hash) ir(await abrirEndereco()); });
(async () => {
  document.querySelectorAll("#abas [data-id] span, #abas .trilho-config span").forEach(s => { s.textContent = NOMES_ABAS[s.closest("button").dataset.id || "visual"]; });
  desenharConta();
  await baseChegou.catch(() => {});
  const aba = await abrirEndereco();
  if (sessao && !conta) await verConta().catch(() => {});
  // troca de idioma recarrega a página: volta para a aba em que a pessoa estava
  let volta = null;
  try { volta = sessionStorage.getItem("hs3pr_aba"); sessionStorage.removeItem("hs3pr_aba"); } catch { /* sem guarda */ }
  ir(aba === "ranking" && volta && $("p-" + volta) ? volta : aba);
})();
