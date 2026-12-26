"use strict";
let sessao = guarda.ler("hs3pr_sessao"), conta = null, meuSave = null, meuAba = "resumo", ptResumoOk = false;
const minhas = {};   // telas já baixadas nesta visita
async function api(metodo, rota, corpo) {
  let r;
  try {
    r = await fetch("/api/" + rota, { method: metodo, headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(sessao && !/^(ranking|especie)/.test(rota) ? { Authorization: "Bearer " + sessao } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined });
  } catch { throw new Error("Sem internet agora. Tente de novo daqui a pouco."); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && sessao) { sessao = null; conta = null; guarda.pôr("hs3pr_sessao", null); desenharConta(); }
  if (!r.ok) throw new Error(d.erro || "O site não respondeu agora.");
  return d;
}
const minhaTela = async rota => { const k = meuSave + rota; return minhas[k] || (minhas[k] = await api("GET", `minha?carreira=${encodeURIComponent(meuSave)}&rota=${rota}`)); };

// ------------------------------------------------ conta
function desenharConta() {
  $("conta").innerHTML = conta ? `<b>${esc(conta.apelido)}</b><button class="btn sec" data-f="desconectar">Sair</button>` : `<button class="btn sec" data-f="entrar">Entrar</button>`;
}
function entrar() {
  const m = moModal(`<header class="mo-jan-topo"><div><h3>Entrar</h3><small>No leitor do PC, clique em "Conectar o celular" e digite o código aqui.</small></div>
      <button class="mo-x" data-f="moFecharModal" aria-label="Fechar">✕</button></header>
    <div class="mo-jan-corpo"><form class="entrar-form" id="f-entrar"><input id="cod" aria-label="Código" placeholder="ABCD-2345" maxlength="9" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" required>
      <button class="btn">Entrar</button></form><p class="item-sub" id="erro-entrar" role="alert"></p>
      <p class="item-sub">Ainda não tem conta? Ela é criada no leitor. <button class="btn-papel" data-f="ir" data-id="leitor">Ver o leitor</button></p></div>`);
  m.querySelector("form").addEventListener("submit", async e => {
    e.preventDefault();
    try { await trocar($("cod").value); moFecharModal(); ir("meus"); } catch (x) { $("erro-entrar").textContent = x.message; }
  });
  $("cod").focus();
}
async function trocar(codigo) {
  sessao = (await api("POST", "trocar", { codigo })).sessao;
  guarda.pôr("hs3pr_sessao", sessao);
  await verConta();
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
  histAbates = []; histFicha = null;
  guarda.pôr("hs3pr_sessao", null);
  desenharConta();
  ir("ranking");
}

// ------------------------------------------------ telas
const ABAS_MEUS = [["resumo", "Resumo"], ["abates", "Abates"], ["trofeus", "Troféus"], ["recordes", "Recordes"]];
function ir(aba) {
  moFecharModal();
  document.body.dataset.aba = aba;
  document.querySelectorAll("#abas [data-id]").forEach(b => { const s = b.dataset.id === aba; b.classList.toggle("ativo", s); s ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  document.querySelectorAll(".painel-papel").forEach(p => p.classList.toggle("ativo", p.id === "p-" + aba));
  if (aba === "ranking") renderRanking();
  if (aba === "meus") renderMeus();
  if (aba === "leitor") renderLeitor();
}
const nomeSave = c => { const m = /^(\d{4})\.(\d\d)\.(\d\d)/.exec(c); return m ? `Save de ${m[3]}/${m[2]}/${m[1]}` : c; };
async function renderMeus() {
  const el = $("p-meus");
  if (!conta) { el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>Meus abates</h2></header><p>Aqui ficam todos os seus abates, com a ficha de cada tiro. Só você vê.</p>
      <p><button class="btn" data-f="entrar">Entrar com o código</button> <button class="btn-papel" data-f="ir" data-id="leitor">Ainda não tenho o leitor</button></p></div>`; return; }
  if (!meuSave) { el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>Meus abates</h2></header><p class="vazio">Ainda não chegou nada do leitor. Deixe ele aberto no PC: a primeira leitura leva menos de um minuto.</p>
      <p><button class="btn-papel" data-f="atualizar">Ver de novo</button></p></div>`; return; }
  const c = conta.carreiras.find(x => x.carreira === meuSave) || {};
  el.innerHTML = `<div class="conteudo cacadas"><header class="pag-topo"><h2>Suas caçadas</h2><p>Lido do save em ${new Date(c.atualizado).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}. Só você vê esta parte.</p>
      ${conta.carreiras.length > 1 ? `<select class="meus-save" data-m="trocarSave" aria-label="Save">${conta.carreiras.map(x => `<option value="${esc(x.carreira)}" ${x.carreira === meuSave ? "selected" : ""}>${nomeSave(x.carreira)} · ${fmt(x.abates)} abates</option>`).join("")}</select>` : ""}
      <div class="cac-abas" role="tablist">${ABAS_MEUS.map(([k, n]) => `<button role="tab" aria-selected="${k === meuAba}" class="${k === meuAba ? "ativo" : ""}" data-f="meuIr" data-id="${k}">${n}</button>`).join("")}</div></header>
    <div id="cac-historico" class="cac-hist"><p class="item-sub">Carregando…</p></div></div>`;
  const aba = meuAba, alvo = $("cac-historico");
  try {
    if (aba === "abates") {
      [histAbates, ptResumo] = await Promise.all([minhaTela("abates"), minhaTela("pontuacao")]);
      if (meuAba === aba && $("cac-historico")) renderHistorico();
      return;
    }
    const d = await minhaTela(aba);
    if (meuAba === aba) alvo.innerHTML = { resumo: resumoHtml, trofeus: trofeusHtml, recordes: recordesHtml }[aba](d);
  } catch (e) { alvo.innerHTML = `<p class="vazio">${esc(e.message)}</p>`; if (!conta) renderMeus(); }
}
function renderLeitor() {
  $("p-leitor").innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>O leitor</h2><p>Um programa pequeno para Windows que lê o seu save e envia os abates. Sem mod.</p></header>
    <div class="leitor"><section class="cac-bloco"><h3>Baixar</h3>
      <a class="btn" href="https://github.com/yannespza/hs3-players-rankings/releases/latest/download/HS3PlayersRankings-Setup.exe">Baixar para Windows</a>
      <ol><li>Abra o arquivo baixado. O Windows pode avisar que não conhece o programa, porque ele não tem assinatura paga: toque em "Mais informações" e em "Executar assim mesmo".</li>
      <li>Escolha o seu apelido e entre no ranking.</li><li>Deixe o leitor aberto. O jogo salva a cada poucos minutos, e o abate novo aparece aqui.</li></ol></section>
    <section class="cac-bloco"><h3>O que ele faz e o que não faz</h3><ul><li>Abre o arquivo do save só para leitura, com o jogo aberto ou fechado.</li><li>Não instala nada no jogo, não muda o save e não mexe na memória do jogo.</li>
      <li>Nenhum programa de fora pode prometer risco zero, mas ler um arquivo é bem diferente de usar um mod.</li><li>O código é aberto: <a href="https://github.com/yannespza/hs3-players-rankings" rel="noopener">veja no GitHub</a>.</li></ul></section>
    <section class="cac-bloco"><h3>O que fica à vista</h3><ul><li><b>Todos veem:</b> o seu apelido e, no ranking, o abate (espécie, reserva, sexo, pontos, medalha, peso, arma, distância, tiros e data).</li>
      <li><b>Só você vê:</b> a lista completa dos seus abates, com a ficha.</li><li><b>Nunca sai do seu PC:</b> o arquivo do save, o seu nome e número da Steam.</li>
      <li>"Sair do ranking", no leitor, apaga tudo.</li></ul></section>
    <section class="cac-bloco"><h3>PlayStation e Xbox</h3><p>Os consoles não deixam ler o save. O envio por foto da tela fica para mais adiante.</p></section></div></div>`;
}

// ------------------------------------------------ toques: data-f chama a função, data-m trata campos
const ACOES = { ir: d => { rkEsp = null; ir(d.id); }, entrar, desconectar, abrirVisuais, moFecharModal, fecharFichaAbate, escolherVisual: d => escolherVisual(d.id),
  abrirFichaAbate: d => abrirFichaAbate(Number(d.id), Number(d.ts)), histMais: () => { histVer += 60; renderHistorico(); },
  meuIr: d => { meuAba = d.id; histFicha = null; renderMeus(); }, recFiltro: d => { recRes = d.id; renderMeus(); },
  rkFiltro: d => { rkRes = d.id; renderRanking(); }, rkAbrir: d => { rkEsp = d.id; renderEspecie(); $("p-ranking").scrollTop = 0; }, rkVoltar: () => { rkEsp = null; renderRanking(); },
  verAbate: async d => { meuAba = "abates"; histFicha = { id: Number(d.id), ts: Number(d.ts) }; await renderMeus(); rolo().scrollTop = 0; },
  atualizar: async () => { await verConta().catch(e => moAviso(e.message, "erro")); renderMeus(); } };
document.addEventListener("click", e => {
  const b = e.target.closest("[data-f]");
  if (b && Object.hasOwn(ACOES, b.dataset.f)) ACOES[b.dataset.f](b.dataset);
});
let espera;
const CAMPOS = { histEsp: v => { histFiltro.esp = v; histVer = 60; renderHistorico(); }, histRes: v => { histFiltro.res = v; histVer = 60; renderHistorico(); },
  histTxt: v => { histFiltro.txt = v; clearTimeout(espera); espera = setTimeout(renderHistorico, 250); }, trocarSave: v => { meuSave = v; histFicha = null; renderMeus(); } };
document.addEventListener("input", e => { const m = e.target.dataset && e.target.dataset.m; if (m && Object.hasOwn(CAMPOS, m)) CAMPOS[m](e.target.value); });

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
