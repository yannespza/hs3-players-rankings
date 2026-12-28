"use strict";
// Conta e envio do save pelo site. O save é lido aqui no navegador (leitura.worker.mjs) e não sobe: só o resultado sobe.
const PASTA_SAVE = "%LOCALAPPDATA%\\HS3\\Saved\\SaveGames", PASTA_LEITOR = "%LOCALAPPDATA%\\HS3PlayersRankings";
const LEITOR_URL = "https://github.com/yannespza/hs3-players-rankings/releases/latest/download/HS3PlayersRankings-Setup.exe";
let env = null;            // andamento do envio: { txt, parte (0 a 1), erro, feito }
let censoAntigo = null;    // histórico do Manejo trazido do leitor instalado; entra no primeiro envio deste save

// ------------------------------------------------ leitura no navegador
let trabalhador = null, pedidoN = 0;
const esperas = new Map();
function trabalho(msg, transferir = []) {
  if (!trabalhador) {
    trabalhador = new Worker("/js/leitura.worker.mjs", { type: "module" });
    trabalhador.onmessage = e => { const p = esperas.get(e.data.id); esperas.delete(e.data.id); if (p) e.data.erro ? p.nao(new Error(tr(e.data.erro))) : p.sim(e.data); };
    trabalhador.onerror = () => { esperas.forEach(p => p.nao(new Error(T`O navegador não conseguiu abrir a leitura.`))); esperas.clear(); trabalhador = null; };
  }
  return new Promise((sim, nao) => { const id = ++pedidoN; esperas.set(id, { sim, nao }); trabalhador.postMessage({ ...msg, id }, transferir); });
}
const dorme = ms => new Promise(r => setTimeout(r, ms));
function envPasso(txt, parte) { env = { txt, parte }; envDesenhar(); }
function envDesenhar() {
  const el = $("env-estado");
  if (!el) return;
  el.innerHTML = !env ? "" : env.erro ? `<p class="env-erro"><b>${T`Não deu certo.`}</b> ${esc(env.erro)}</p>`
    : env.feito ? `<div class="env-feito"><b>${T`${fmt(env.feito.validos)} abates lidos do save.`}</b>
        <span>${env.feito.novos === 1 ? T`1 novo entrou no ranking.` : env.feito.novos ? T`${fmt(env.feito.novos)} novos entraram no ranking.` : T`Nenhum abate novo desde o último envio.`}
        ${env.feito.fora ? " " + T`${fmt(env.feito.fora)} já estavam em outra conta e não entraram.` : ""}${env.feito.recusados ? " " + T`${fmt(env.feito.recusados)} não passaram na conferência do site.` : ""}</span>
        <span class="item-sub">${T`O ranking muda em até 2 minutos. Em cada espécie somam os seus 3 melhores; todos os abates ficam em Caçadas.`}${env.feito.avisos.includes("censo") ? " " + T`O histórico do leitor antigo não pôde ser lido e ficou de fora.` : ""}</span>
        <p><button class="btn" data-f="ir" data-id="meus">${T`Ver minhas caçadas`}</button> <button class="btn-papel" data-f="ir" data-id="ranking">${T`Ver o ranking`}</button>${noCelular ? "" : ` <button class="btn-papel" data-f="conectarAparelho">${T`Ver no celular`}</button>`}</p></div>`
      : `<p class="env-andando">${esc(env.txt)}</p><progress max="1" value="${env.parte}"></progress>`;
  const b = $("env-escolher");
  if (b) b.disabled = !!env && !env.erro && !env.feito;
}

// a leitura guarda o save aberto entre um passo e outro: um envio de cada vez
let fila = Promise.resolve();
const naFila = f => { const r = fila.then(f); fila = r.catch(() => {}); return r; };
const enviados = { conta: null, abates: new Set(), telas: {} };   // o que o site já aceitou nesta visita
const marcaDe = async bytes => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(b => b.toString(16).padStart(2, "0")).join("");

/** lê o save e envia o resultado. `soNovos` (leitura automática) manda só os abates e as telas que mudaram nesta visita */
async function lerEEnviar(arq, passo, soNovos) {
  const quem = sessao, mesma = () => { if (sessao !== quem) throw new Error(T`Entre na sua conta antes de enviar.`); };
  if (enviados.conta !== quem) Object.assign(enviados, { conta: quem, abates: new Set(), telas: {} });
  passo(T`Preparando a leitura. Na primeira vez leva alguns segundos.`, 0.05);
  const pronto = trabalho({ tipo: "preparar" });
  pronto.catch(() => {});
  while (Date.now() - arq.lastModified < 5000) { passo(T`O jogo acabou de gravar o save. Esperando ele terminar…`, 0.08); await dorme(1000); }
  let dados;
  try { dados = await arq.arrayBuffer(); } catch { throw Object.assign(new Error(T`O jogo mexeu no save enquanto eu lia. Escolha o arquivo de novo.`), { mexeu: true }); }
  await pronto;
  passo(T`Lendo o save aqui no navegador…`, 0.3);
  const a = await trabalho({ tipo: "abrir", save: dados }, [dados]);
  if (a.erro === "formato") throw new Error(T`Não reconheci este save. Se o jogo atualizou há pouco, o formato pode ter mudado: avise para a leitura ser ajustada.`);
  if (a.erro) throw Object.assign(new Error(T`Não consegui ler este arquivo. Confira se é o saveslot_0.sav; se o jogo está aberto, espere uns segundos e escolha de novo.`), { mexeu: true });
  mesma();
  // o histórico do Manejo fica guardado no site: a contagem continua de onde parou, em qualquer aparelho
  let censo = null;
  try { censo = JSON.stringify(await api("GET", `minha?carreira=${encodeURIComponent(a.carreira)}&rota=censo`)); }
  catch (e) { if (e.status !== 404) throw e; censo = censoAntigo; }
  passo(T`Montando as suas telas…`, 0.45);
  const r = await trabalho({ tipo: "montar", mtime: arq.lastModified / 1000, censo });
  const feito = { validos: r.validos, novos: 0, fora: 0, recusados: 0, avisos: r.avisos, carreira: r.carreira };
  const chave = x => r.carreira + " " + x, lista = soNovos ? r.ranking.filter(x => !enviados.abates.has(chave(x.identificador))) : r.ranking;
  for (let i = 0; i < lista.length; i += 200) {
    mesma();
    passo(T`Enviando os abates (${Math.min(i + 200, lista.length)} de ${lista.length})…`, 0.5 + 0.2 * i / lista.length);
    const lote = lista.slice(i, i + 200), x = await api("POST", "abates", { carreira: r.carreira, lista: lote, versao: "site" });
    lote.forEach(l => enviados.abates.add(chave(l.identificador)));
    feito.novos += x.novos || 0; feito.fora += x.de_outra_conta || 0; feito.recusados += x.recusados || 0;
  }
  const nomes = Object.keys(r.telas), rotas = nomes.filter(t => t !== "censo").concat(nomes.includes("censo") ? ["censo"] : []);   // o histórico vai por último
  for (const [i, rota] of rotas.entries()) {
    mesma();
    const marca = await marcaDe(r.telas[rota]);
    if (soNovos && enviados.telas[chave(rota)] === marca) continue;
    passo(T`Enviando as suas telas…`, 0.7 + 0.3 * i / rotas.length);
    await apiTela(r.carreira, rota, r.telas[rota]);
    enviados.telas[chave(rota)] = marca;
  }
  censoAntigo = null;
  Object.keys(minhas).forEach(k => delete minhas[k]);
  rkDados = {};
  return feito;
}

/** envio pedido pela pessoa, com o andamento na tela. Devolve true se deu certo */
async function enviarSave(arq) {
  if (env && !env.erro && !env.feito) return false;
  try {
    if (!conta) throw new Error(T`Entre na sua conta antes de enviar.`);
    if (!/\.sav$/i.test(arq.name) || /^(saveslotinfo|gamesettings|enhancedinputusersettings)\.sav$/i.test(arq.name) || arq.size < 20_000)
      throw new Error(T`Esse não é o arquivo dos abates. O certo se chama saveslot_0.sav e é o maior da pasta.`);
    if (arq.size > 80_000_000) throw new Error(T`Esse arquivo é grande demais para ser um save do jogo.`);
    envPasso(T`Preparando a leitura. Na primeira vez leva alguns segundos.`, 0.05);
    const feito = await naFila(() => lerEEnviar(arq, envPasso, false));
    histAbates = []; histFicha = null; meuSave = feito.carreira;
    await verConta().catch(() => {});
    env = { feito };
    if (document.body.dataset.aba === "enviar") renderEnviar();
    return true;
  } catch (e) {
    env = { erro: e.message || T`Tente de novo.` };
    conta ? envDesenhar() : renderEnviar();
    return false;
  }
}

// ------------------------------------------------ leitura automática, sem instalar nada
// O navegador só deixa o site reler um arquivo que a pessoa arrastou para a página, e só enquanto a página está aberta.
// O acesso é de leitura. Ao fechar ou recarregar, o Chrome tira o acesso (a pasta do save é protegida): é preciso arrastar de novo.
const AUTO_OLHA = 20_000, AUTO_CALMA = 10_000, AUTO_ESPACO = 180_000;   // olha a cada 20 s; espera o save parar 10 s; envia no máximo a cada 3 min
const autoDa = () => typeof DataTransferItem !== "undefined" && "getAsFileSystemHandle" in DataTransferItem.prototype && matchMedia("(pointer: fine)").matches;
let auto = null, autoAviso = "";
function autoLigar(arquivo, visto) {
  autoDesligar();
  const a = auto = { arquivo, visto, tentou: Date.now(), enviou: Date.now(), falhas: 0, lendo: false, aviso: "" };
  // enquanto segura esta trava, o navegador não congela a aba que ficou atrás do jogo
  navigator.locks?.request("hs3pr-auto-" + Math.random(), () => new Promise(r => { a === auto ? a.soltar = r : r(); })).catch(() => {});
  a.relogio = setInterval(autoOlhar, AUTO_OLHA);
  autoDesenhar();
}
function autoDesligar(aviso = "") {
  if (auto) { clearInterval(auto.relogio); auto.soltar?.(); }
  auto = null; autoAviso = aviso;
  autoDesenhar();
}
async function autoOlhar() {
  const a = auto;
  if (!a || a.lendo) return;
  if (!conta) return autoDesligar();
  a.lendo = true;
  try {
    const arq = await a.arquivo.getFile(), agora = Date.now();
    if (arq.lastModified !== a.visto && agora - arq.lastModified >= AUTO_CALMA && agora - a.tentou >= AUTO_ESPACO) {
      a.enviando = true; autoDesenhar();
      a.tentou = agora;
      const f = await naFila(() => lerEEnviar(arq, () => {}, true));
      a.visto = arq.lastModified; a.enviou = Date.now();
      if (a !== auto) return;
      await verConta().catch(() => {});
      if (f.novos) moAviso(f.novos === 1 ? T`1 abate novo entrou no ranking.` : T`${fmt(f.novos)} abates novos entraram no ranking.`, "ok");
    }
    a.falhas = 0; a.aviso = "";
  } catch (e) {
    if (a !== auto) return;
    a.falhas++;
    if (e.name === "NotAllowedError" || e.name === "SecurityError") return autoDesligar(T`O navegador tirou o acesso ao arquivo. Arraste o save de novo para religar.`);
    // o jogo troca o arquivo ao salvar: some por um instante e volta
    if (e.name === "NotFoundError") { if (a.falhas >= 6) return autoDesligar(T`O arquivo do save sumiu dessa pasta. Arraste o save de novo para religar.`); }
    else if (e.mexeu) a.tentou = 0;      // o jogo gravou bem na hora: tenta na próxima olhada
    else a.aviso = e.message;
  } finally {
    a.lendo = a.enviando = false;
    if (a === auto) autoDesenhar();
  }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) autoOlhar(); });
function autoDesenhar() {
  const el = $("env-auto");
  if (!el) return;
  const hora = t => new Date(t).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
  el.innerHTML = auto ? `<div class="env-feito"><b>${auto.enviando ? T`O jogo salvou. Lendo e enviando…` : T`Leitura automática ligada`}</b>
      <span>${T`Deixe esta página aberta enquanto joga; pode ficar atrás do jogo. Último envio às ${hora(auto.enviou)}.`}</span>
      ${auto.aviso ? `<span class="item-sub">${esc(auto.aviso)} ${T`Vou tentar de novo sozinho.`}</span>` : ""}
      <p><button class="btn-papel" data-f="autoDesligar">${T`Desligar`}</button></p></div>`
    : autoAviso ? `<p class="env-erro">${esc(autoAviso)}</p>` : "";
}
async function apiTela(carreira, rota, bytes) {
  let r;
  try { r = await fetch(`/api/tela?carreira=${encodeURIComponent(carreira)}&rota=${rota}`, { method: "POST", body: bytes, headers: { Authorization: "Bearer " + sessao, "Content-Type": "application/octet-stream" } }); }
  catch { throw new Error(T`Sem internet agora. Tente de novo daqui a pouco.`); }
  if (!r.ok) throw new Error(tr((await r.json().catch(() => ({}))).erro) || T`O site não aceitou o envio.`);
}
async function lerCensoAntigo(arq) {
  try {
    if (arq.size > 20_000_000) throw 0;
    const v = JSON.parse(await arq.text());
    if (!v || typeof v !== "object" || Array.isArray(v) || !Object.values(v).every(r => r && Array.isArray(r.fotos) && Array.isArray(r.eventos))) throw 0;
    censoAntigo = JSON.stringify(v);
    moAviso(T`Histórico pronto. Ele entra no próximo envio do save.`, "ok");
  } catch { censoAntigo = null; moAviso(T`Esse não é o histórico do leitor. O arquivo se chama manejo_ e termina em .json.`, "erro"); }
  renderEnviar();
}
document.addEventListener("change", e => {
  const f = e.target.files && e.target.files[0];
  if (e.target.id === "env-arq" && f) enviarSave(f);
  if (e.target.id === "env-censo" && f) lerCensoAntigo(f);
  if (e.target.id === "env-arq" || e.target.id === "env-censo") e.target.value = "";
});
// arrastar o save para a página
for (const ev of ["dragover", "drop"]) document.addEventListener(ev, e => {
  if (!e.dataTransfer || ![...e.dataTransfer.types].includes("Files")) return;
  e.preventDefault();                                     // em qualquer aba: sem isto o navegador abriria o arquivo
  if (ev !== "drop" || !e.dataTransfer.files[0]) return;
  if (!conta) { moAviso(T`Entre na sua conta antes de enviar.`, "erro"); return entrar(); }
  const item = autoDa() && [...e.dataTransfer.items].find(i => i.kind === "file"), pedido = item && item.getAsFileSystemHandle();   // só vale durante o evento
  const arq = e.dataTransfer.files[0];
  if (document.body.dataset.aba !== "enviar") ir("enviar");
  enviarSave(arq).then(async ok => {
    const h = ok && pedido && await pedido.catch(() => null);
    if (h && h.kind === "file" && conta) autoLigar(h, arq.lastModified);
  });
});
async function copiar(txt) {
  try { await navigator.clipboard.writeText(txt); moAviso(T`Copiado.`, "ok"); } catch { moAviso(T`Não deu para copiar. Selecione o texto e copie.`, "erro"); }
}

// ------------------------------------------------ conta
const ACEITE = T`Aceito que o meu apelido e os meus melhores abates apareçam no ranking, com a ficha de cada um (arma, tiros, vento e horário do jogo). O lugar no mapa e o arquivo do save não aparecem.`;
function entrar() {
  const criar = `<form id="f-criar"><h4>${T`Primeira vez`}</h4>
        ${noCelular ? "" : `<p class="item-sub">${T`Já criou a conta no celular? Não crie outra: use o código dele em "Já tenho conta".`}</p>`}
        <label for="apelido">${T`Apelido que aparece no ranking`}</label>
        <input id="apelido" maxlength="24" minlength="2" autocomplete="nickname" spellcheck="false" required>
        <label class="conta-aceite"><input type="checkbox" id="aceite" required><span>${ACEITE}</span></label>
        <button class="btn">${T`Criar conta`}</button><p class="item-sub" id="erro-criar" role="alert"></p></form>`;
  const ja = `<form id="f-entrar"><h4>${T`Já tenho conta`}</h4>
        ${noCelular ? `<ol><li>${T`No PC, entre no site e clique em <b>Ver no celular</b>, no topo.`}</li><li>${T`Aponte a câmera deste celular para o QR code. Pronto.`}</li></ol>` : ""}
        <label for="cod">${noCelular ? T`Ou digite o código que aparece embaixo do QR code, ou o seu código de recuperação:` : T`Código de recuperação, ou o código de 8 letras do outro aparelho`}</label>
        <div class="entrar-form"><input id="cod" placeholder="ABCD-2345" maxlength="19" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button class="btn sec">${T`Entrar`}</button></div>
        <p class="item-sub" id="erro-entrar" role="alert"></p></form>`;
  const m = moModal(`<header class="mo-jan-topo"><div><h3>${T`Entrar no ranking`}</h3><small>${T`Não precisa de e-mail nem de senha.`}</small></div>
      <button class="mo-x" data-f="moFecharModal" aria-label="${T`Fechar`}">✕</button></header>
    <div class="mo-jan-corpo conta-jan">${noCelular ? `<div id="ent-pergunta"><h4>${T`Você já usa o site no PC?`}</h4>
        <p class="env-botoes"><button class="btn" data-f="entrarPasso" data-id="ja">${T`Sim, já tenho conta`}</button> <button class="btn sec" data-f="entrarPasso" data-id="criar">${T`Não, é a primeira vez`}</button></p>
        <p class="item-sub">${T`A conta é uma só para o PC e o celular. O PC envia o save; o celular mostra tudo.`}</p></div>
      <div id="ent-ja" hidden>${ja}</div><div id="ent-criar" hidden>${criar}</div>` : criar + ja}</div>`);
  m.querySelector("#f-criar").addEventListener("submit", async e => {
    e.preventDefault();
    const b = e.target.querySelector("button");
    b.disabled = true;
    try {
      const c = await api("POST", "entrar", { apelido: $("apelido").value, aceite: 2 });
      await abrirSessao(c.sessao);
      ir("enviar");
      mostrarRecuperacao(c.recuperacao, true);
    } catch (x) { $("erro-criar").textContent = x.message; b.disabled = false; }
  });
  m.querySelector("#f-entrar").addEventListener("submit", async e => {
    e.preventDefault();
    try { if (await trocar($("cod").value)) { moFecharModal(); ir(conta.carreiras.length ? "meus" : "enviar"); } } catch (x) { $("erro-entrar").textContent = x.message; }
  });
  if (!noCelular) $("apelido").focus();
}
function entrarPasso(id) {
  $("ent-pergunta").hidden = true;
  $("ent-" + id).hidden = false;
  if (id === "criar") $("apelido").focus();
}
async function abrirSessao(s) {
  sessao = s;
  guarda.pôr("hs3pr_sessao", sessao);
  await verConta();
}
/** entra com o código curto de outro aparelho (8 letras) ou com o de recuperação (16). Devolve false se ficou esperando a pessoa confirmar a troca de conta */
async function trocar(codigo, confirmado) {
  const limpo = String(codigo).replace(/[^a-z0-9]/gi, "");
  if (limpo.length > 8) { await abrirSessao((await api("POST", "voltar", { codigo })).sessao); return true; }
  const r = await api("POST", "trocar", { codigo, ...(confirmado ? { trocar: true } : {}) });
  if (r.outra) {
    if (!conta) await verConta();
    setTimeout(() => confirmar(T`Este aparelho está na conta ${conta.apelido}. Trocar para a conta ${r.outra}? Para voltar à de agora, você vai precisar do código dela.`, T`Trocar de conta`, async () => {
      autoDesligar();
      Object.keys(minhas).forEach(k => delete minhas[k]);
      histAbates = []; histFicha = null; env = null;
      await trocar(codigo, true);
      ir("meus");
    }), 0);
    return false;
  }
  if (r.mesma) { await verConta(); moAviso(T`Este aparelho já está nesta conta.`, "ok"); } else { await abrirSessao(r.sessao); moAviso(T`Pronto: você entrou como ${conta.apelido}.`, "ok"); }
  return true;
}
function mostrarRecuperacao(cod, nova) {
  moModal(`<header class="mo-jan-topo"><div><h3>${nova ? T`Conta criada. Guarde este código` : T`Seu novo código de recuperação`}</h3></div></header>
    <div class="mo-jan-corpo conta-jan"><p class="conta-codigo" id="rec-cod">${esc(cod)}</p>
      <p>${T`É a chave da sua conta. Com ele você entra em outro navegador, no celular ou depois de limpar o histórico. Não dá para ver este código de novo, e sem ele não há como recuperar a conta.`}</p>
      <p class="item-sub">${T`Anote num lugar seguro e não mostre a ninguém.`}${nova ? "" : " " + T`O código antigo deixou de valer.`}</p></div>
    <footer class="mo-jan-rodape"><button class="btn sec" data-f="copiarRec">${T`Copiar`}</button> <button class="btn" data-f="recGuardada">${T`Já guardei`}</button></footer>`);
}
/** o desenho do QR code, com a margem branca que a câmera precisa */
function qrSvg(txt) {
  const q = qrcode(0, "M");
  q.addData(txt);
  q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (q.isDark(l, c)) d += `M${c + 4} ${l + 4}h1v1h-1z`;
  return `<svg class="conta-qr" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="${T`QR code para entrar pelo celular`}"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
/** liga o outro aparelho à mesma conta. No PC mostra o QR code; no celular, o código para digitar no PC */
async function conectarAparelho() {
  let c;
  try { c = await api("POST", "codigo", {}); } catch (e) { return moAviso(e.message, "erro"); }
  const codigo = `<p class="conta-codigo">${esc(c.codigo)}</p>`, host = esc(location.host);
  const m = moModal(`<header class="mo-jan-topo"><div><h3>${noCelular ? T`Agora ligue o seu PC` : T`Ver no celular`}</h3></div><button class="mo-x" data-f="moFecharModal" aria-label="${T`Fechar`}">✕</button></header>
    <div class="mo-jan-corpo conta-jan">${noCelular ? `<ol><li>${T`No PC, abra <b>${host}</b> e clique em <b>Entrar</b>.`}</li><li>${T`Em "Já tenho conta", digite este código:`}${codigo}</li><li>${T`Envie o save pelo PC. Tudo aparece aqui também.`}</li></ol>`
    : `<p>${T`Aponte a câmera do celular para o QR code e abra o link. Ele entra na sua conta sem digitar nada.`}</p>${qrSvg(`${location.origin}/#c=${c.codigo}`)}
      <p class="item-sub">${T`Sem câmera, ou é outro computador? Abra <b>${host}</b> nele, toque em "Entrar" e digite em "Já tenho conta":`}</p>${codigo}`}
      <p id="con-estado" role="status">${T`Esperando o outro aparelho…`}</p>
      <p class="item-sub">${T`Não mostre a ninguém: quem usar este código entra na sua conta. Ele vale ${c.minutos} minutos e serve uma vez. O outro aparelho fica conectado por 90 dias.`}</p></div>`);
  const fim = Date.now() + c.minutos * 60_000;
  while (m.isConnected) {
    await dorme(3000);
    if (!m.isConnected || document.hidden) continue;
    if (Date.now() > fim) { m.querySelector("#con-estado").textContent = T`O código venceu. Feche e peça outro.`; return; }
    const r = await api("GET", "codigo").catch(() => null);
    if (!conta) return;
    if (r && !r.esperando && m.isConnected && Date.now() < fim - 5000) {
      m.querySelector("#con-estado").innerHTML = `<b class="con-ok">✔ ${T`Aparelho conectado.`}</b> ${noCelular ? T`Agora envie o save pelo PC.` : T`Pode fechar esta janela.`}`;
      return;
    }
  }
}
const novaRecuperacao = () => confirmar(T`Criar um código de recuperação novo? O antigo deixa de valer.`, T`Criar código`, async () => mostrarRecuperacao((await api("POST", "nova_recuperacao", {})).recuperacao, false));
const apagarConta = () => confirmar(T`Apagar a sua conta e tudo o que você enviou (abates, telas e desafios)? Não dá para desfazer. O save do jogo não muda.`, T`Apagar tudo`, async () => {
  await api("POST", "apagar", {});
  sessao = null;
  await desconectar();
  moAviso(T`Conta apagada.`, "ok");
});

// ------------------------------------------------ página
const passosCelular = () => `<ol><li>${T`Crie a conta aqui no celular ou no PC. É uma só para os dois.`}</li>
    <li>${T`No PC onde você joga, abra <b>${esc(location.host)}</b> e entre na mesma conta.`}</li>
    <li>${T`Envie o save pelo PC. Os seus abates, troféus e o mapa aparecem aqui também.`}</li></ol>`;
function renderEnviar() {
  const vista = `<section class="cac-bloco"><h3>${T`O que fica à vista`}</h3><ul>
      <li>${T`<b>Todos veem:</b> o seu apelido, os desafios que você cria, o seu melhor abate de cada espécie com a ficha completa (arma, cada tiro, distância, órgãos, vento, horário do jogo e nota da caçada), a medalha e o troféu dos seus 3 melhores de cada espécie e o resumo dos abates que somam na competição do mês.`}${conta ? ` <br>${conta.ficha_publica ? T`A ficha completa está <b>aberta</b>.` : T`A ficha completa está <b>fechada</b>.`} <button class="btn-papel" data-f="fichaPublica" data-valor="${conta.ficha_publica ? 0 : 1}">${conta.ficha_publica ? T`Fechar para os outros` : T`Abrir para todos`}</button>` : ""}</li>
      <li>${T`<b>Só você vê:</b> a lista completa dos seus abates, o lugar deles no mapa, o Manejo, o Jornal e a Linha do tempo.`}</li>
      <li>${T`<b>Nunca sai do seu computador:</b> o arquivo do save, o seu nome e o seu número da Steam.`}</li></ul></section>`;
  const leitor = `<section class="cac-bloco"><h3>${T`Leitor instalado (opcional)`}</h3>
      <p>${T`Para enviar sempre, mesmo com o site fechado, existe o leitor: um programa pequeno para Windows que fica aberto e envia sozinho sempre que o jogo salva. Ele só lê o save: não é mod e não muda nada no jogo.`}</p>
      <a class="btn sec" href="${LEITOR_URL}">${T`Baixar o leitor para Windows`}</a>
      <ul><li>${T`<b>Aviso sincero:</b> é um programa novo e sem assinatura paga. O Windows avisa que não o conhece (clique em "Mais informações" e em "Executar assim mesmo") e alguns antivírus desconfiam de programas assim. Se isso incomodar, fique no envio pelo site, que não instala nada.`}</li>
      <li>${T`<b>Conta criada aqui no site:</b> no leitor, escolha "Já tenho conta" e digite o código de recuperação.`}</li>
      <li>${T`<b>Para tirar do PC:</b> no menu Iniciar, abra "Desinstalar HS3 Player's Rankings", ou use o botão "Desinstalar" dentro do leitor. Sai o programa e tudo o que ele guardou; a sua conta no site continua.`}</li>
      <li>${T`O código é aberto: <a href="https://github.com/yannespza/hs3-players-rankings" rel="noopener">veja no GitHub</a>.`}</li></ul></section>`;
  const consoles = `<section class="cac-bloco"><h3>${T`PlayStation e Xbox`}</h3><p>${T`Os consoles não dão acesso ao arquivo do save, então por enquanto o ranking é só do jogo de PC.`}</p></section>`;
  if (!conta && noCelular) {
    $("p-enviar").innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${T`Entre no ranking`}</h2><p>${T`O PC envia o save e o celular mostra tudo.`}</p></header>
      <div class="leitor"><section class="cac-bloco"><h3>${T`Como funciona`}</h3>${passosCelular()}
        <p><button class="btn" data-f="entrar">${T`Criar conta ou entrar`}</button></p></section>${vista}${consoles}</div></div>`;
    return;
  }
  if (!conta) {
    $("p-enviar").innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${T`Entre no ranking`}</h2><p>${T`Sem instalar nada: o site lê o seu save aqui no navegador e envia só os abates.`}</p></header>
      <div class="leitor"><section class="cac-bloco"><h3>${T`Como funciona`}</h3><ol>
        <li>${T`Crie a conta: só um apelido, sem e-mail e sem senha.`}</li>
        <li>${T`Escolha o arquivo do save do Hunting Simulator 3 no seu computador.`}</li>
        <li>${T`Pronto: seus abates entram no ranking e você ganha as suas telas (Caçadas, Manejo, Mapa e Jornal).`}</li></ol>
        <p><button class="btn" data-f="entrar">${T`Criar conta ou entrar`}</button></p>
        <p class="item-sub">${T`Precisa do jogo de PC (Steam) e de um computador para enviar o save. Depois dá para ver tudo pelo celular.`}</p></section>
      ${vista}${leitor}${consoles}</div></div>`;
    return;
  }
  const ultimos = conta.carreiras.map(c => `<li>${nomeSave(c.carreira)}: <b>${nAbates(c.abates)}</b>, ${T`enviado em ${quandoHora(c.atualizado)}`}</li>`).join("");
  const suaConta = `<section class="cac-bloco"><h3>${T`Sua conta`}</h3><p>${T`Você entrou como <b>${esc(conta.apelido)}</b>.`}</p>
      <p class="env-botoes"><button class="btn-papel" data-f="conectarAparelho">${noCelular ? T`Ligar o PC` : T`Ver no celular`}</button> <button class="btn-papel" data-f="novaRecuperacao">${T`Novo código de recuperação`}</button> <button class="btn-papel" data-f="desconectar">${T`Sair deste aparelho`}</button></p>
      <p class="item-sub">${T`A conta é uma só para o PC e o celular. O código de recuperação é a chave dela: quem perde o código e sai de todos os aparelhos perde a conta.`}</p></section>`;
  const sair = `<section class="cac-bloco"><h3>${T`Sair do ranking`}</h3><p>${T`Apaga a conta e tudo o que foi enviado. O save do jogo não muda.`}</p>
      <p><button class="btn-papel perigo" data-f="apagarConta">${T`Apagar minha conta e meus dados`}</button></p></section>`;
  const bloqueado = conta.bloqueado ? `<p class="vazio">${T`A sua conta está bloqueada no ranking pela moderação.`}</p>` : "";
  if (noCelular) {
    $("p-enviar").innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${T`Enviar o save`}</h2><p>${T`O PC envia o save e o celular mostra tudo.`}</p></header>
      <div class="leitor">${bloqueado}<section class="cac-bloco env"><h3>${ultimos ? T`O que já chegou` : T`Falta enviar o save pelo PC`}</h3>${ultimos ? `<ul>${ultimos}</ul>` : passosCelular()}
        <p class="env-botoes">${ultimos ? "" : `<button class="btn" data-f="conectarAparelho">${T`Ligar o PC`}</button> `}<button class="btn-papel" data-f="verSeChegou">${T`Já enviei, atualizar`}</button></p>
        <details class="env-aqui"><summary>${T`O arquivo do save está neste aparelho?`}</summary><input type="file" id="env-arq" hidden>
          <p><button class="btn-papel" id="env-escolher" data-f="envEscolher">${T`Escolher o save`}</button></p></details>
        <div id="env-estado" role="status" aria-live="polite"></div></section>
      ${suaConta}${vista}${consoles}${sair}</div></div>`;
    envDesenhar();
    return;
  }
  $("p-enviar").innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${T`Enviar o save`}</h2><p>${T`O site lê o save aqui no navegador e envia só os abates. O arquivo não sai do seu computador e nada é instalado.`}</p></header>
    <div class="leitor">${bloqueado}
    <section class="cac-bloco env"><h3>${conta.carreiras.length ? T`Enviar de novo` : T`Primeiro envio`}</h3>
      <input type="file" id="env-arq" accept=".sav" hidden>
      <button class="btn env-botao" id="env-escolher" data-f="envEscolher">${T`Escolher o save`}</button> <span class="item-sub">${T`ou arraste o arquivo para esta página`}</span>
      <div id="env-estado" role="status" aria-live="polite"></div>
      <h4>${T`Onde fica o save`}</h4><ol>
        <li>${T`Clique em "Escolher o save".`}</li>
        <li>${T`Na janela que abrir, cole este caminho no campo "Nome" e aperte Enter:`}<br><code class="env-caminho">${esc(PASTA_SAVE)}</code> <button class="btn-papel" data-f="copiarTxt" data-txt="${esc(PASTA_SAVE)}">${T`Copiar`}</button></li>
        <li>${T`Abra a pasta que começa com "steam" e escolha <b>saveslot_0.sav</b>.`}</li></ol>
      <p class="item-sub">${T`Da segunda vez em diante a janela já abre nessa pasta. Envie de novo depois de jogar: abate novo só entra com um envio, e nos desafios e na competição vale o que chegar até 48 horas depois do fim.`}</p>
      ${ultimos ? `<h4>${T`O que já chegou`}</h4><ul>${ultimos}</ul>` : ""}</section>
    <section class="cac-bloco env"><h3>${T`Automático, sem instalar nada`}</h3>
      <p>${T`Arraste o save para esta página em vez de escolher. Enquanto ela ficar aberta, o site relê o arquivo sozinho e envia os abates novos a cada vez que o jogo salva.`}</p>
      <div id="env-auto" role="status" aria-live="polite"></div>
      ${autoDa() ? `<ol><li>${T`Aperte <b>Windows + R</b>, cole este caminho e aperte Enter:`}<br><code>${esc(PASTA_SAVE)}</code> <button class="btn-papel" data-f="copiarTxt" data-txt="${esc(PASTA_SAVE)}">${T`Copiar`}</button></li>
        <li>${T`Abra a pasta que começa com "steam" e arraste o <b>saveslot_0.sav</b> para esta página.`}</li>
        <li>${T`Deixe a página aberta e vá jogar.`}</li></ol>
      <p class="item-sub">${T`O site não acha a pasta sozinho nem continua depois de fechar a página: é uma proteção do navegador. Se fechar ou recarregar, arraste o arquivo de novo. O site só lê; ele não consegue mudar o save.`}</p>`
      : `<p class="item-sub">${T`Funciona no Chrome e no Edge, no computador. Neste navegador, use "Escolher o save".`}</p>`}</section>
    ${parouHtml()}
    ${suaConta}
    ${vista}
    <section class="cac-bloco"><h3>${T`Usava o leitor instalado?`}</h3>
      <p>${T`O Manejo conta nascimentos e mortes de velhice comparando um save com o seguinte. Para não recomeçar do zero, traga o histórico que o leitor guardou. Só precisa uma vez, antes do primeiro envio por aqui.`}</p>
      <input type="file" id="env-censo" accept=".json" hidden>
      <p><button class="btn-papel" data-f="envCenso">${T`Escolher o histórico`}</button> ${censoAntigo ? `<b>${T`Histórico pronto: entra no próximo envio.`}</b>` : ""}</p>
      <p class="item-sub">${T`Na janela, cole`} <code>${esc(PASTA_LEITOR)}</code> <button class="btn-papel" data-f="copiarTxt" data-txt="${esc(PASTA_LEITOR)}">${T`Copiar`}</button> ${T`e escolha o arquivo que começa com "manejo_". Quem atualizou o leitor para a versão 1.0.9 ou mais nova não precisa disso: ele mesmo envia o histórico.`}</p></section>
    ${leitor}${consoles}
    ${sair}</div></div>`;
  envDesenhar();
  autoDesenhar();
}
