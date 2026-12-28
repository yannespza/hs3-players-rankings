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
// A regra: o jogo dá o troféu, o troféu dá a medalha, a medalha dá os pontos, e somam os 3 melhores abates de cada espécie (a conta é do servidor).
// Na tela, "troféu" é sempre o número do jogo e "pontos" é sempre o do ranking.
const SOMAM = 3, PTS = { 1: 1, 2: 2, 3: 4, 4: 8 };
const ptsDe = l => (l || []).reduce((s, a) => s + PTS[a.m], 0);
/** os 3 abates que somam, um por linha: medalha, troféu e quanto cada um vale. `extra` é o texto que vai sob o melhor */
const tresHtml = (l, extra) => `<ol class="tres">${Array.from({ length: SOMAM }, (_, i) => { const a = (l || [])[i];
  return a ? `<li class="${MED_N[a.m]}"><b class="tres-med">${MED_NOMES[MED_N[a.m]]}</b><span>${sexoN(a.s)}, ${T`troféu ${num1(a.p)}`}${extra && !i ? `<small>${extra}</small>` : ""}</span><strong>+${PTS[a.m]}</strong></li>`
    : `<li class="falta"><b class="tres-med">–</b><span>${T`falta um abate`}</span><strong>0</strong></li>`; }).join("")}</ol>`;
const medalhasPts = () => `<span class="valores">${[4, 3, 2, 1].map(m => `<span class="valor ${MED_N[m]}">${MED_NOMES[MED_N[m]]} <b>${PTS[m]}</b></span>`).join("")}</span>`;
/** o bloco de uma espécie ou de um caçador: nome, total de pontos e os 3 abates que dão esse total */
const blocoTres = (x, { nome, pos, eu, den, topo = "" }) => `<article class="bloco3 ${eu ? "placar-eu" : ""}"><header>${pos ? `<span class="bloco3-pos">${pos}${idioma === "en" ? "" : "º"}</span>` : ""}${topo}<h4>${nome}</h4><span class="bloco3-pts"><strong>${fmt(ptsDe(x.tres))}</strong> ${ptsDe(x.tres) === 1 ? T`ponto` : T`pontos`}</span></header>
    ${tresHtml(x.tres, tiroTxt(x))}
    <footer><button class="btn-papel" data-f="rkFicha" data-id="${esc(x.codigo)}">${T`Ver a ficha do melhor`}</button>${den ? `<button class="rk-den" data-f="denunciar" data-codigo="${esc(x.codigo)}" data-apelido="${esc(x.apelido)}">⚑ ${T`Denunciar`}</button>` : ""}</footer></article>`;
/** quanto de troféu cada medalha pede nesta espécie */
function tabelaMedalhas(e) {
  if (!e.macho) return "";
  const igual = !e.femea || e.femea.join() === e.macho.join(), linha = (n, f) => `<tr><th>${n}</th>${f.map(v => `<td>${num1(v)}</td>`).join("")}</tr>`;
  return `<table class="pede"><caption>${T`Troféu mínimo de cada medalha`}</caption><thead><tr><td></td>${[1, 2, 3, 4].map(m => `<th class="${MED_N[m]}">${MED_NOMES[MED_N[m]]}</th>`).join("")}</tr></thead><tbody>${igual ? linha(T`Todos`, e.macho) : linha(T`Macho`, e.macho) + linha(T`Fêmea`, e.femea)}</tbody></table>`;
}
function rkRegras() {
  moModal(`<header class="mo-jan-topo"><div><h3>${T`Regras do ranking`}</h3></div><button class="mo-x" data-f="moFecharModal" aria-label="${T`Fechar`}">✕</button></header>
    <div class="mo-jan-corpo regras"><h4>${T`Em 3 passos`}</h4><ol>
        <li>${T`<b>O jogo dá o troféu.</b> Cada animal abatido recebe um número, como 83.`}</li>
        <li>${T`<b>O troféu dá a medalha.</b> Cada espécie tem a sua tabela, e a fêmea pode pedir menos que o macho.`}</li>
        <li>${T`<b>A medalha dá os pontos.</b> Em cada espécie, somam os seus 3 melhores abates.`}</li></ol>
      ${medalhasPts()}
      <h4>${T`Exemplo: veado-mula das Montanhas Rochosas`}</h4>${tresHtml([{ m: 2, p: 83, s: 1 }, { m: 2, p: 150, s: 0 }])}
      <p>${T`Dá <b>4 pontos</b>. O terceiro lugar está livre: um bronze levaria a 5, uma platina a 12.`}</p>
      <h4>${T`Bom saber`}</h4><ul>
        <li>${T`Cada espécie dá no máximo 24 pontos, com três platinas. Do quarto abate em diante, só conta se for melhor que um dos três.`}</li>
        <li>${T`Para subir, melhore as suas medalhas ou cace espécies novas.`}</li>
        <li>${T`Veado-de-cauda-branca, carneiro-selvagem, lince-pardo e coelho têm um tipo do Colorado e um do Texas, e cada tipo conta como uma espécie.`}</li>
        <li>${T`Contam todos os abates do seu save feitos nas reservas, desde o começo. O tutorial fica de fora.`}</li>
        <li>${T`Grandes, Médios, Pequenos e Aves têm cada um o seu ranking. "Todas as classes" é a soma dos quatro.`}</li>
        <li>${T`No empate, fica na frente quem tem mais platinas; depois, quem soma mais troféu.`}</li></ul>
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
const cartaoRecorde = x => `<div class="rk-cartao"><button class="ficha-l com-extra ${MED_N[x.medalha] || ""}" data-f="rkFicha" data-id="${esc(x.codigo)}">
      ${silCel(x.especie)}<div class="fl-txt"><b>${esc(nomeEspecie(x.especie))}</b><small><span class="fl-dono">${esc(x.apelido)}</span> · ${esc(nomeMapa(x.reserva))}</small></div>
      <div class="fl-num"><strong><small>${T`troféu`}</small> ${num1(x.pontos)}</strong>${medSelo(MED_N[x.medalha])}</div><div class="fl-extra"><span>${tiroTxt(x)}</span></div></button><button class="btn-papel" data-f="rkAbrir" data-id="${esc(x.especie)}">${x.cacadores > 1 ? T`Comparar os ${x.cacadores} caçadores` : T`Ver esta espécie`}</button></div>`;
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
    <div class="regra-faixa"><p><b>${T`Em cada espécie, somam os seus 3 melhores abates.`}</b></p>${medalhasPts()}
      <p class="env-botoes"><button class="btn-papel" data-f="rkRegras">${T`Ver as regras`}</button>${eu && conta.carreiras.length ? ` <button class="btn-papel" data-f="rkCacador" data-id="${esc(eu)}">${T`Ver os meus pontos`}</button>` : ""}</p></div>
    ${eu && !conta.carreiras.length ? `<p class="vazio">${T`Você está na conta <b>${esc(eu)}</b>, que ainda não enviou nenhum save. Se os seus abates estão em outra conta, toque em Sair e entre com o código dela.`}</p>` : ""}
    <div class="rk-topo">${seletorReserva(rkRes, "rkFiltro")}</div>
    <div class="rk-grade"><section><h3>${k === "geral" ? T`Todas as classes` : CLASSES[k].nome}</h3><p class="item-sub">${k === "geral" ? T`A soma das quatro classes.` : CLASSES[k].txt}</p>${lista.length ? `<table class="relatorio"><thead><tr><th>#</th><th>${T`Caçador`}</th><th class="nr">${T`Pontos`}</th><th class="nr so-largo">${T`Platina`}</th><th class="nr so-largo">${T`Ouro`}</th><th class="nr so-largo">${T`Prata`}</th><th class="nr so-largo">${T`Bronze`}</th><th class="nr so-largo">${T`Espécies`}</th></tr></thead><tbody>
      ${lista.map((x, i) => `<tr class="${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><td class="pos">${i + 1}</td><td class="cacador"><button class="rk-nome" data-f="rkCacador" data-id="${esc(x.apelido)}">${esc(x.apelido)}</button>${x.apelido === eu ? ` <small>${T`(você)`}</small>` : ""}<small class="so-cel">${medalhasTxt([[x.platinas, "platina"], [x.ouros, "ouro"], [x.pratas, "prata"], [x.bronzes, "bronze"]])}</small></td>
        <td class="nr"><strong>${fmt(x.pontos)}</strong></td><td class="nr so-largo">${x.platinas}</td><td class="nr so-largo">${x.ouros}</td><td class="nr so-largo">${x.pratas}</td><td class="nr so-largo">${x.bronzes}</td><td class="nr so-largo">${x.especies}</td></tr>`).join("")}</tbody></table>
      <p class="item-sub">${T`As medalhas são só as que somam: até 3 por espécie. Toque no nome para ver de onde vêm os pontos.`}</p>` : `<p class="vazio">${T`Ninguém enviou abates daqui ainda. O primeiro lugar está livre.`}</p>`}</section>
    ${especies.length ? `<section><h3>${T`Maior troféu de cada espécie`}</h3><p class="item-sub">${T`O melhor abate entre todos os caçadores. Aqui o número é o troféu do jogo, não os pontos do ranking.`}</p><div class="rk-especies">${especies.map(cartaoRecorde).join("")}</div></section>` : `<section><p><button class="btn" data-f="ir" data-id="enviar">${T`Entrar no ranking`}</button></p></section>`}</div></div>`;
}
async function renderEspecie() {
  const el = $("p-ranking"), topo = rkTopo(), tag = topo.id, r = rkRes, e = BASE.especies[tag] || {};
  let d;
  try { d = await buscarRk(`especie?tag=${encodeURIComponent(tag)}${r ? "&reserva=" + r : ""}`); } catch (x) { d = { linhas: [], erro: x.message }; }
  if (topo !== rkTopo() || r !== rkRes) return;
  const eu = conta && conta.apelido;
  el.innerHTML = `<div class="conteudo"><button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button>
    <div class="rk-esp-cab">${e.emblema ? `<img src="/jogo/${esc(e.emblema)}" alt="" data-some>` : ""}<div><h2>${esc(nomeEspecie(tag))}</h2>
      <p>${T`Quem soma mais pontos nesta espécie`}</p></div></div>
    <p class="item-sub">${T`Somam os 3 melhores abates de cada um. A medalha sai do troféu do jogo e dá os pontos.`} <button class="btn-papel" data-f="rkRegras">${T`Ver as regras`}</button></p>
    ${(e.reservas || []).length > 1 ? `<div class="rk-topo">${seletorReserva(rkRes, "rkFiltro")}</div>` : ""}
    ${d.linhas.length ? `<div class="blocos3">${d.linhas.map((x, i) => blocoTres(x, { nome: `<button class="rk-nome" data-f="rkCacador" data-id="${esc(x.apelido)}">${esc(x.apelido)}</button>${x.apelido === eu ? ` <small>${T`(você)`}</small>` : ""}`, pos: i + 1, eu: x.apelido === eu, den: x.apelido !== eu })).join("")}</div>` : `<p class="vazio">${esc(d.erro || T`Ninguém tem essa espécie aqui ainda.`)}</p>`}
    ${tabelaMedalhas(e)}</div>`;
}
async function renderCacador() {
  const el = $("p-ranking"), topo = rkTopo();
  let d;
  try { d = await buscarRk("cacador?apelido=" + encodeURIComponent(topo.id)); } catch (x) { d = { apelido: topo.id, linhas: [], erro: x.message }; }
  if (topo !== rkTopo()) return;
  const contam = d.linhas.flatMap(x => x.tres || []), n = m => contam.filter(a => a.m === m).length, todas = Object.entries(BASE.especies).filter(([, e]) => (e.reservas || []).length);
  const tem = new Set(d.linhas.map(x => x.especie)), falta = todas.filter(([t]) => !tem.has(t)).map(([t, e]) => `${nomeEspecie(t)} (${e.reservas.map(nomeMapa).join(", ")})`).sort((a, b) => a.localeCompare(b, LOC));
  el.innerHTML = `<div class="conteudo"><button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button><header class="pag-topo"><h2>${esc(d.apelido)}</h2>
      ${d.linhas.length ? `<p><b>${T`${fmt(ptsDe(contam))} pontos no ranking`}</b><br>${medalhasTxt([[n(4), "platina"], [n(3), "ouro"], [n(2), "prata"], [n(1), "bronze"]]) || T`sem medalha`}</p>` : ""}</header>
    ${d.linhas.length ? `<p class="item-sub">${T`Em cada espécie somam os 3 melhores abates. Contam ${contam.length}, de ${todas.length * SOMAM} possíveis.`} <button class="btn-papel" data-f="rkRegras">${T`Ver as regras`}</button></p>` : ""}
    ${d.linhas.length ? Object.entries(CLASSES).map(([k, c]) => { const l = d.linhas.filter(x => x.classe === k); return l.length ? `<h3>${c.nome}</h3><div class="blocos3">${l.sort((a, b) => ptsDe(b.tres) - ptsDe(a.tres)).map(x => blocoTres(x, { topo: silCel(x.especie), nome: `<button class="rk-nome" data-f="rkAbrir" data-id="${esc(x.especie)}">${esc(nomeEspecie(x.especie))}</button> <small>${esc((BASE.especies[x.especie]?.reservas || []).map(nomeMapa).join(", "))}</small>` })).join("")}</div>` : ""; }).join("") + (falta.length ? `<h3>${T`Espécies que faltam`}</h3><p class="item-sub">${falta.map(esc).join(" · ")}</p>` : "") : `<p class="vazio">${esc(d.erro || T`Nenhum abate no ranking.`)}</p>`}</div>`;
}
async function renderFichaPublica() {
  const el = $("p-ranking"), topo = rkTopo();
  let a, erro;
  try { a = await buscarRk("abate?codigo=" + encodeURIComponent(topo.id)); } catch (x) { erro = x.message; }
  if (topo !== rkTopo()) return;
  el.innerHTML = `<div class="conteudo">${a ? fichaAbateHtml(a) : `<button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button><p class="vazio">${esc(erro)}</p>`}</div>`;
}
