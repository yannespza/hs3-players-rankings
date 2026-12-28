"use strict";
// Ranking público: qualquer um vê, sem conta.
let rkRes = "", rkDados = {}, rkClasse = guarda.ler("hs3pr_rkclasse") || "geral";
// as classes: a divisão é do servidor (lib/classes.js); aqui ficam o nome, o que entra em cada uma e a silhueta
const CLASSES = {
  grandes: { nome: T`Grandes`, txt: T`Adultos com mais de 150 kg: bisão, uapiti, urso, nilgai, órix e veados-mula.`, tag: "Animals.Types.Elk" },
  medios: { nome: T`Médios`, txt: T`De 20 a 150 kg: veado-de-cauda-branca, carneiro, aoudad, javali, queixada, antilocapra, puma e lobo.`, tag: "Animals.Types.Deer.WhiteTail.Colorado" },
  pequenos: { nome: T`Pequenos`, txt: T`Menos de 20 kg: coelho, lebre, cão-da-pradaria, raposa, coiote e lince-pardo.`, tag: "Animals.Types.Rabbit.CottonTail.Colorado" },
  aves: { nome: T`Aves`, txt: T`Patos, gansos, perus, faisões, codornas, perdizes e pombas.`, tag: "Animals.Types.Bird.Duck.Black" } };
/** os cartões de escolha da classe, com quem lidera cada uma. `extra` é o cartão que junta todas; `antes` o põe em primeiro. */
const cartoesClasse = (atual, f, lider, extra, antes) => { const l1 = Object.entries(CLASSES).map(([k, c]) => [k, c.nome, silCel(c.tag)]), l2 = [["geral", extra, `<span class="sil-cel cl-todas" aria-hidden="true">4</span>`]];
  return `<div class="cl-grade" role="group" aria-label="${T`Classe de caça`}">${(antes ? [...l2, ...l1] : [...l1, ...l2]).map(([k, n, ic]) => {
  const l = lider(k);
  return `<button class="cl-cartao ${k === atual ? "ativo" : ""}" aria-pressed="${k === atual}" data-f="${f}" data-id="${k}">${ic}<span class="cl-txt"><b>${n}</b><small>${l ? `${esc(l.apelido)}<em>${l.valor}</em>` : T`ninguém ainda`}</small></span></button>`; }).join("")}</div>`; };
// a regra do ranking: cada espécie tem 3 vagas e valem os 3 melhores abates dela (a conta é do servidor)
const VAGAS = 3, PTS = { 1: 1, 2: 2, 3: 4, 4: 8 };
const ptsVagas = v => (v || []).reduce((s, m) => s + PTS[m], 0);
const vagasHtml = v => `<span class="vagas">${Array.from({ length: VAGAS }, (_, i) => v && v[i] ? `<span class="vaga ${MED_N[v[i]]}">${MED_NOMES[MED_N[v[i]]]} <b>${PTS[v[i]]}</b></span>` : `<span class="vaga">${T`vaga`}</span>`).join("")}<strong>= ${ptsVagas(v)}</strong></span>`;
const medalhasPts = () => `<span class="vagas">${[4, 3, 2, 1].map(m => `<span class="vaga ${MED_N[m]}">${MED_NOMES[MED_N[m]]} <b>${PTS[m]}</b></span>`).join("")}</span>`;
function rkRegras() {
  moModal(`<header class="mo-jan-topo"><div><h3>${T`Regras do ranking`}</h3></div><button class="mo-x" data-f="moFecharModal" aria-label="${T`Fechar`}">✕</button></header>
    <div class="mo-jan-corpo regras"><p><b>${T`Cada espécie tem 3 vagas. Valem os seus 3 melhores abates dela.`}</b></p>
      <h4>${T`Quanto vale cada medalha`}</h4>${medalhasPts()}
      <h4>${T`Exemplo`}</h4><p>${T`Três platinas de veado-de-cauda-branca:`}</p>${vagasHtml([4, 4, 4])}
      <p>${T`Uma prata de raposa-vermelha, com duas vagas para preencher:`}</p>${vagasHtml([2])}
      <h4>${T`Como funciona`}</h4><ul>
        <li>${T`As vagas se preenchem sozinhas quando o save chega. Um abate melhor toma o lugar do pior dos três.`}</li>
        <li>${T`Cada espécie rende no máximo 24 pontos. Do quarto abate em diante, só conta se for melhor que um dos três. Para subir, cace espécies diferentes.`}</li>
        <li>${T`Vaga vazia não tira pontos: mostra o que falta caçar.`}</li>
        <li>${T`A medalha é a do jogo, pela pontuação do troféu. Macho e fêmea têm tabelas próprias.`}</li>
        <li>${T`Veado-de-cauda-branca, carneiro-selvagem, lince-pardo e coelho têm um tipo do Colorado e um do Texas. Cada tipo é uma espécie, com as suas 3 vagas.`}</li>
        <li>${T`Contam todos os abates do seu save feitos nas reservas, desde o começo. O tutorial fica de fora.`}</li>
        <li>${T`Grandes, Médios, Pequenos e Aves têm cada um o seu ranking. "Todas as classes" é a soma dos quatro.`}</li>
        <li>${T`No empate, fica na frente quem tem mais platinas nas vagas; depois, quem soma mais pontos de troféu.`}</li></ul>
      <p class="item-sub">${T`A competição do mês tem regras próprias, na aba Competições.`}</p></div>
    <footer class="mo-jan-rodape"><button class="btn sec" data-f="ir" data-id="competicoes">${T`Ver a competição`}</button> <button class="btn" data-f="moFecharModal">${T`Entendi`}</button></footer>`);
}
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
      <div class="fl-num"><strong>${num1(x.pontos)} <small>pts</small></strong>${medSelo(MED_N[x.medalha])}</div><div class="fl-extra"><span>${tiroTxt(x)}</span></div>${x.vagas ? `<div class="fl-extra">${vagasHtml(x.vagas)}</div>` : ""}</button>${x.cacadores > 1 ? `<button class="btn-papel" data-f="rkAbrir" data-id="${esc(x.especie)}">${T`Ver os ${x.cacadores} caçadores desta espécie`}</button>` : ""}</div>`;
const porNome = (a, b) => nomeEspecie(a.especie).localeCompare(nomeEspecie(b.especie), LOC);
// explicação do envio, no topo da página inicial. No PC começa aberta para quem ainda não enviou; quem fecha não a vê aberta de novo
const ajudaAberta = { como: null, parou: false };
const comoAberta = () => ajudaAberta.como ?? (innerWidth > 820 && guarda.ler("hs3pr_como") !== "0" && !(conta && conta.carreiras.length));
document.addEventListener("toggle", e => {
  const k = e.target.dataset && e.target.dataset.ajuda;
  if (!k || !e.target.isConnected || (k === "como" && e.target.open === comoAberta())) return;   // abrir por conta própria também dispara o evento
  ajudaAberta[k] = e.target.open;
  if (k === "como") guarda.pôr("hs3pr_como", e.target.open ? "1" : "0");
}, true);
const parouHtml = () => `<details class="cac-bloco guia-envio" data-ajuda="parou" ${ajudaAberta.parou ? "open" : ""}><summary><h3>${T`Parou de ler sozinho?`}</h3></summary><ul>
    <li>${T`<b>Veja se está ligado:</b> na aba Enviar tem que aparecer "Leitura automática ligada". Se não aparece, arraste o save de novo para a página.`}</li>
    <li>${T`<b>Fechou, recarregou ou trocou o idioma da página?</b> O navegador tira o acesso ao arquivo. Arraste de novo. Nada se perde: os abates feitos nesse tempo sobem juntos.`}</li>
    <li>${T`<b>Está ligado, mas o abate não apareceu?</b> Ele só sobe depois que o jogo salva: espere uns 5 minutos. No ranking valem os seus 3 melhores de cada espécie; a lista completa fica em Caçadas, em Abates.`}</li>
    <li>${T`<b>Desliga sempre depois de um tempo atrás do jogo?</b> O navegador pode ter posto a página para dormir. No Chrome, em Configurações, Desempenho, ponha este site na lista dos que ficam sempre ativos.`}</li>
    <li>${T`<b>Apareceu "Não reconheci este save"?</b> O jogo mudou o formato numa atualização e a leitura precisa ser ajustada. Os seus abates continuam no save e entram depois.`}</li>
    <li>${T`<b>Nada resolveu?</b> Use o botão "Escolher o save" na aba Enviar depois de jogar. Ele não depende da leitura automática.`}</li></ul></details>`;
const ajudaHtml = () => `<div class="guia-grade"><details class="cac-bloco guia-envio" data-ajuda="como" ${comoAberta() ? "open" : ""}><summary><h3>${T`Como entrar no ranking`}</h3></summary>
    ${noCelular ? `<p>${T`O PC envia o save e o celular mostra tudo.`} ${T`Não instala nada e não muda nada no jogo.`}</p>${passosCelular()}` : `<p>${T`O site lê o save do jogo aqui no navegador e envia só os abates. Não instala nada e não muda nada no jogo.`}</p><ol>
    <li>${T`Crie a conta: só um apelido, sem e-mail e sem senha.`}</li>
    <li>${T`Aperte <b>Windows + R</b>, cole este caminho e aperte Enter:`}<br><code>${esc(PASTA_SAVE)}</code> <button class="btn-papel" data-f="copiarTxt" data-txt="${esc(PASTA_SAVE)}">${T`Copiar`}</button></li>
    <li>${T`Abra a pasta que começa com "steam" e arraste o <b>saveslot_0.sav</b> para esta página.`}</li>
    <li>${T`Quando aparecer "Leitura automática ligada", deixe a página aberta e vá jogar. Ela pode ficar atrás do jogo: os abates novos sobem sozinhos quando o jogo salva.`}</li></ol>`}
    <p>${conta ? `<button class="btn" data-f="ir" data-id="enviar">${T`Ir para Enviar`}</button>` : `<button class="btn" data-f="entrar">${T`Criar conta ou entrar`}</button>`}</p>
    ${noCelular ? "" : `<p class="item-sub">${T`A leitura automática funciona no Chrome e no Edge. Em outro navegador, use "Escolher o save" na aba Enviar.`} ${T`Precisa do jogo de PC (Steam) e de um computador para enviar o save. Depois dá para ver tudo pelo celular.`}</p>`}</details>${parouHtml()}</div>`;
async function renderRanking() {
  const el = $("p-ranking"), r = rkRes;
  if (rkTopo()) return RK_TELAS[rkTopo().t]();
  let d;
  try { d = await buscarRk("ranking?" + new URLSearchParams(r && { reserva: r })); } catch (e) { el.innerHTML = `<div class="conteudo"><p class="vazio">${esc(e.message)}</p></div>`; return; }
  if (r !== rkRes || rkTopo()) return;
  const eu = conta && conta.apelido, k = CLASSES[rkClasse] ? rkClasse : "geral", lista = k === "geral" ? d.geral : d.classes[k];
  const lider = c => { const l = (c === "geral" ? d.geral : d.classes[c])[0]; return l && { apelido: l.apelido, valor: `${fmt(l.pontos)} pts` }; };
  const especies = d.especies.filter(x => k === "geral" || x.classe === k).sort(porNome);
  el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${T`Ranking dos caçadores`}</h2><p>${T`Os melhores abates de cada um, lidos do save do jogo. Cada classe de caça tem o seu ranking.`}</p></header>${ajudaHtml()}
    ${cartoesClasse(k, "rkClasse", lider, T`Todas as classes`, true)}
    <div class="regra-faixa"><p><b>${T`Cada espécie tem 3 vagas. Valem os seus 3 melhores abates dela.`}</b></p>${medalhasPts()}
      <p class="env-botoes"><button class="btn-papel" data-f="rkRegras">${T`Ver as regras`}</button>${eu ? ` <button class="btn-papel" data-f="rkCacador" data-id="${esc(eu)}">${T`Ver as minhas vagas`}</button>` : ""}</p></div>
    <div class="rk-topo">${seletorReserva(rkRes, "rkFiltro")}</div>
    <div class="rk-grade"><section><h3>${k === "geral" ? T`Todas as classes` : CLASSES[k].nome}</h3><p class="item-sub">${k === "geral" ? T`A soma das quatro classes.` : CLASSES[k].txt}</p>${lista.length ? `<table class="relatorio"><thead><tr><th>#</th><th>${T`Caçador`}</th><th class="nr">${T`Pontos`}</th><th class="nr so-largo">${T`Platina`}</th><th class="nr so-largo">${T`Ouro`}</th><th class="nr so-largo">${T`Prata`}</th><th class="nr so-largo">${T`Bronze`}</th><th class="nr so-largo">${T`Espécies`}</th></tr></thead><tbody>
      ${lista.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><button class="rk-nome" data-f="rkCacador" data-id="${esc(x.apelido)}">${esc(x.apelido)}</button>${x.apelido === eu ? ` <small>${T`(você)`}</small>` : ""}<small class="so-cel">${medalhasTxt([[x.platinas, "platina"], [x.ouros, "ouro"], [x.pratas, "prata"], [x.bronzes, "bronze"]])}</small></td>
        <td class="nr"><strong>${fmt(x.pontos)}</strong></td><td class="nr so-largo">${x.platinas}</td><td class="nr so-largo">${x.ouros}</td><td class="nr so-largo">${x.pratas}</td><td class="nr so-largo">${x.bronzes}</td><td class="nr so-largo">${x.especies}</td></tr>`).join("")}</tbody></table>
      <p class="item-sub">${T`As medalhas são as das vagas: a soma delas dá os pontos. Toque no nome para ver as vagas de cada espécie.`}</p>` : `<p class="vazio">${T`Ninguém enviou abates daqui ainda. O primeiro lugar está livre.`}</p>`}</section>
    ${especies.length ? `<section><h3>${T`Recordes por espécie`}</h3><p class="item-sub">${T`O melhor abate de cada espécie entre todos os caçadores. O número grande é a pontuação do troféu no jogo. Toque para abrir a ficha completa.`}</p><div class="rk-especies">${especies.map(x => cartaoAbate(x, true)).join("")}</div></section>` : `<section><p><button class="btn" data-f="ir" data-id="enviar">${T`Entrar no ranking`}</button></p></section>`}</div></div>`;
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
      ${d.linhas.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><button class="rk-linha" data-f="rkFicha" data-id="${esc(x.codigo)}"><b>${esc(x.apelido)}</b><small>${linhaAbate(x)}<br>${vagasHtml(x.vagas)}</small><em>${T`Ver a ficha`}</em></button></td>
        <td class="nr"><strong>${num1(x.pontos)}</strong></td><td>${medSelo(MED_N[x.medalha]) || "–"}${x.apelido === eu ? "" : `<button class="rk-den" data-f="denunciar" data-codigo="${esc(x.codigo)}" data-apelido="${esc(x.apelido)}" title="${T`Denunciar este abate`}" aria-label="${T`Denunciar o abate de ${esc(x.apelido)}`}">⚑</button>`}</td></tr>`).join("")}</tbody></table>` : `<p class="vazio">${esc(d.erro || T`Ninguém tem essa espécie aqui ainda.`)}</p>`}</div>`;
}
async function renderCacador() {
  const el = $("p-ranking"), topo = rkTopo();
  let d;
  try { d = await buscarRk("cacador?apelido=" + encodeURIComponent(topo.id)); } catch (x) { d = { apelido: topo.id, linhas: [], erro: x.message }; }
  if (topo !== rkTopo()) return;
  const vagas = d.linhas.flatMap(x => x.vagas || []), n = m => vagas.filter(x => x === m).length, todas = Object.entries(BASE.especies).filter(([, e]) => (e.reservas || []).length);
  const tem = new Set(d.linhas.map(x => x.especie)), falta = todas.filter(([t]) => !tem.has(t)).map(([t, e]) => `${nomeEspecie(t)} (${e.reservas.map(nomeMapa).join(", ")})`).sort((a, b) => a.localeCompare(b, LOC));
  el.innerHTML = `<div class="conteudo"><button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button><header class="pag-topo"><h2>${esc(d.apelido)}</h2>
      ${d.linhas.length ? `<p><b>${T`${fmt(ptsVagas(vagas))} pontos no ranking`}</b> · ${T`${vagas.length} de ${todas.length * VAGAS} vagas preenchidas`}<br>${medalhasTxt([[n(4), "platina"], [n(3), "ouro"], [n(2), "prata"], [n(1), "bronze"]]) || T`sem medalha`}</p>` : ""}</header>
    ${d.linhas.length ? `<p class="item-sub">${T`Cada espécie tem 3 vagas. Valem os seus 3 melhores abates dela.`} <button class="btn-papel" data-f="rkRegras">${T`Ver as regras`}</button></p>` : ""}
    ${d.linhas.length ? Object.entries(CLASSES).map(([k, c]) => { const l = d.linhas.filter(x => x.classe === k); return l.length ? `<h3>${c.nome}</h3><div class="rk-especies">${l.map(x => cartaoAbate(x, false)).join("")}</div>` : ""; }).join("") + (falta.length ? `<h3>${T`Espécies que faltam`}</h3><p class="item-sub">${falta.map(esc).join(" · ")}</p>` : "") : `<p class="vazio">${esc(d.erro || T`Nenhum abate no ranking.`)}</p>`}</div>`;
}
async function renderFichaPublica() {
  const el = $("p-ranking"), topo = rkTopo();
  let a, erro;
  try { a = await buscarRk("abate?codigo=" + encodeURIComponent(topo.id)); } catch (x) { erro = x.message; }
  if (topo !== rkTopo()) return;
  el.innerHTML = `<div class="conteudo">${a ? fichaAbateHtml(a) : `<button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button><p class="vazio">${esc(erro)}</p>`}</div>`;
}
