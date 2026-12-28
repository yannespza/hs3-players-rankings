"use strict";
// Desafios e moderação.
const METRICAS = { pontos: T`a maior pontuação`, peso: T`o maior peso`, distancia: T`o tiro mais longe` }, UNIDADE = { pontos: "pts", peso: "kg", distancia: "m" };
const ORGAO_NOME = { Heart: T`no coração`, Lungs: T`no pulmão`, Brain: T`no cérebro` };
// o título vem em português do servidor; aqui ele é refeito no idioma da página
const desTitulo = d => { const n = nomeEspecie(d.especie); return d.metrica === "peso" ? T`O mais pesado: ${n}` : d.metrica === "distancia" ? (d.semanal ? T`Tiro certeiro: ${n}` : T`Tiro mais longe: ${n}`) : T`Maior troféu: ${n}`; };
let desForm = false;
// que munição o jogo aceita em cada espécie e que munição cada arma usa (a arma pode guardar a família toda: "Shell.12G" vale para "Shell.12G.Slug")
let MUN = null;
const munDe = (arma, especie) => (MUN.especies[especie] || []).filter(m => (MUN.armas[arma] || []).some(w => m === w || m.startsWith(w + ".")));
/** espécie e arma se filtram: cada lista só mostra o que combina com o que está escolhido na outra */
function desFiltrar(f, armas, esps) {
  const E = f.elements.especie, A = f.elements.arma, esp = E.value, arma = A.value;
  const opcoes = (el, l, primeira, v) => { el.innerHTML = `<option value="">${primeira}</option>` + l.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join(""); el.value = v; };
  const le = esps.filter(([t]) => !arma || munDe(arma, t).length), la = armas.filter(([k]) => !esp || munDe(k, esp).length);
  opcoes(E, le, T`escolha`, esp);
  opcoes(A, la, T`qualquer`, arma);
  const mun = esp ? (arma ? munDe(arma, esp) : MUN.especies[esp]) : [];
  $("des-dica").innerHTML = [
    arma ? `${le.length === 1 ? T`1 espécie aceita esta arma.` : T`${le.length} espécies aceitam esta arma.`} <button type="button" class="btn-papel" data-limpa="arma">${T`Ver todas as espécies`}</button>` : "",
    esp ? `${T`${la.length} armas servem para esta espécie.`} <button type="button" class="btn-papel" data-limpa="especie">${T`Ver todas as armas`}</button>` : "",
    mun.length ? `<b>${arma ? T`Munição que vale com esta arma:` : T`Munição que vale nesta espécie:`}</b> ${mun.map(m => esc(tr(MUN.municoes[m] || m))).join(", ")}.` : ""].filter(Boolean).map(x => `<p>${x}</p>`).join("");
}
function desafioHtml(d) {
  const eu = conta && conta.apelido, regra = [d.sexo === 0 ? T`só macho` : d.sexo === 1 ? T`só fêmea` : "", d.reserva_nome ? T`só no ${d.reserva_nome}` : "", d.arma ? T`com ${nomeArma(d.arma)}` : "", d.distancia_min ? T`a ${d.distancia_min} m ou mais` : "", d.um_tiro ? T`com um tiro só` : "", d.orgao ? T`acertando ${ORGAO_NOME[d.orgao]}` : ""].filter(Boolean);
  return `<div class="desafio ${d.aberto ? "" : "encerrado"} ${d.semanal ? "semanal" : ""}"><div class="desafio-topo">${silCel(d.especie)}<b>${esc(desTitulo(d))}</b><span>${d.aberto ? T`até ${quandoHora(d.fim)}` : T`encerrado`}</span>
      <small>${d.semanal ? T`desafio da semana` : T`criado por ${esc(d.criador_apelido || "?")}`}</small>${conta && !d.semanal && (d.criador_apelido === eu || conta.admin) ? `<button class="btn-papel" data-f="desafioApagar" data-id="${esc(d.id)}">${T`Apagar`}</button>` : ""}</div>
    <small class="item-sub">${T`Vale ${METRICAS[d.metrica]}`}${regra.length ? ", " + esc(regra.join(", ")) : ""}. ${(BASE.especies[d.especie]?.reservas || []).map(nomeMapa).join(" / ")}. ${T`Abates desde ${quandoHora(d.inicio)}, com licença e calibre certo.`}</small>
    ${d.marcas.length ? `<ol class="desafio-rank">${(d.aberto ? d.marcas : d.marcas.slice(0, 3)).map(m => `<li class="${m.apelido === eu ? "placar-eu" : ""}"><b>${esc(m.apelido)}</b> · ${num1(m.valor)} ${UNIDADE[d.metrica]} ${medSelo(MED_N[m.medalha])} <small>${esc(nomeArma(m.arma))} · ${quandoIso(m.feito_em)}</small></li>`).join("")}</ol>` : `<p class="item-sub">${d.aberto ? T`Ninguém marcou ainda.` : T`Ninguém marcou.`}</p>`}</div>`;
}
async function renderDesafios() {
  const el = $("p-desafios");
  let l;
  try { l = (await buscarRk("desafios")).lista; } catch (e) { el.innerHTML = `<div class="conteudo"><p class="vazio">${esc(e.message)}</p></div>`; return; }
  if (desForm && conta && !MUN) try { MUN = await fetch("/base/armas.json").then(r => r.json()); } catch { moAviso(T`Sem internet agora. Tente de novo daqui a pouco.`, "erro"); desForm = false; }
  const ab = l.filter(d => d.aberto), en = l.filter(d => !d.aberto);
  const ordem = l => l.sort((a, b) => a[1].localeCompare(b[1], LOC));
  const esps = ordem(Object.entries(BASE.especies).filter(([, e]) => e.reservas.length).map(([t, e]) => [t, `${nomeEspecie(t)} (${e.reservas.map(nomeMapa).join(", ")})`]));
  const armas = ordem(Object.keys(MUN ? MUN.armas : {}).map(k => [k, nomeArma(k)]));
  el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${T`Desafios`}</h2><p>${T`Cace o que o desafio pede. Seu abate entra quando você envia o save.`}</p></header>
    <div class="cac-grade"><section class="cac-bloco largo">${ab.map(desafioHtml).join("") || `<p class="vazio">${T`Nenhum desafio aberto.`}</p>`}</section>
    <section class="cac-bloco largo"><h3>${T`Criar um desafio`}</h3>${!conta ? `<p>${T`Entre na sua conta para criar o seu.`}</p><button class="btn" data-f="entrar">${T`Entrar`}</button>` : !desForm ? `<button class="btn" data-f="desafioNovo">${T`Criar desafio`}</button>` : `<form id="f-desafio" class="desafio-form">
      <label>${T`Espécie`} <select name="especie" required></select></label>
      <label>${T`Arma`} <select name="arma"></select></label>
      <div id="des-dica" role="status"></div>
      <label>${T`Vale`} <select name="metrica">${Object.entries(METRICAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
      <label>${T`Sexo`} <select name="sexo"><option value="">${T`qualquer`}</option><option value="0">${T`macho`}</option><option value="1">${T`fêmea`}</option></select></label>
      <label>${T`Acertando`} <select name="orgao"><option value="">${T`qualquer lugar`}</option>${Object.entries(ORGAO_NOME).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
      <label>${T`Distância mínima (m)`} <input name="distancia_min" type="number" min="10" max="800" step="10" inputmode="numeric" placeholder="${T`nenhuma`}"></label>
      <label>${T`Prazo`} <select name="dias">${[1, 2, 3, 5, 7, 10, 14].map(n => `<option value="${n}" ${n === 7 ? "selected" : ""}>${n === 1 ? T`1 dia` : T`${n} dias`}</option>`).join("")}</select></label>
      <label class="des-um"><input type="checkbox" name="um_tiro"> ${T`Com um tiro só`}</label><button class="btn">${T`Lançar desafio`}</button></form><p class="item-sub">${T`Até 3 desafios abertos por pessoa.`}</p>`}</section>
    ${en.length ? `<section class="cac-bloco largo"><h3>${T`Encerrados`}</h3>${en.map(desafioHtml).join("")}</section>` : ""}</div></div>`;
  const form = $("f-desafio");
  if (form) {
    const filtrar = () => desFiltrar(form, armas, esps);
    filtrar();
    form.elements.especie.addEventListener("change", filtrar);
    form.elements.arma.addEventListener("change", filtrar);
    form.addEventListener("click", e => { const k = e.target.dataset.limpa; if (k) { form.elements[k].value = ""; filtrar(); } });
  }
  form?.addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.target), v = k => f.get(k) || null, b = e.target.querySelector("button.btn");
    b.disabled = true;
    try {
      await api("POST", "desafio", { especie: v("especie"), metrica: v("metrica"), sexo: v("sexo") === null ? null : +v("sexo"), arma: v("arma"), orgao: v("orgao"), distancia_min: v("distancia_min") ? +v("distancia_min") : null, dias: +v("dias"), um_tiro: f.has("um_tiro") });
      desForm = false;
      moAviso(T`Desafio lançado. Aparece para todos em até 2 minutos.`, "ok");
      renderDesafios();
    } catch (x) { moAviso(x.message, "erro"); b.disabled = false; }
  });
}
function confirmar(txt, botao, f) {
  const m = moModal(`<header class="mo-jan-topo"><h3>${T`Confirmar`}</h3></header><div class="mo-jan-corpo"><p>${esc(txt)}</p></div><footer class="mo-jan-rodape"><button class="btn sec" data-f="moFecharModal">${T`Voltar`}</button> <button class="btn" id="cf-sim">${esc(botao)}</button></footer>`);
  m.querySelector("#cf-sim").addEventListener("click", async () => { moFecharModal(); try { await f(); } catch (e) { moAviso(e.message, "erro"); } });
}
function denunciar(codigo, nome) {
  if (!conta) return entrar();
  const m = moModal(`<header class="mo-jan-topo"><div><h3>${T`Denunciar abate`}</h3><small>${T`De ${esc(nome)}. Só a moderação lê.`}</small></div><button class="mo-x" data-f="moFecharModal" aria-label="${T`Fechar`}">✕</button></header>
    <div class="mo-jan-corpo"><form class="entrar-form"><input name="motivo" class="den-motivo" aria-label="${T`Motivo`}" placeholder="${T`O que parece errado?`}" maxlength="300" required><button class="btn">${T`Enviar denúncia`}</button></form></div>`);
  m.querySelector("form").addEventListener("submit", async e => {
    e.preventDefault();
    try { await api("POST", "denunciar", { codigo: Number(codigo), motivo: e.target.motivo.value }); moFecharModal(); moAviso(T`Denúncia enviada.`, "ok"); } catch (x) { moAviso(x.message, "erro"); }
  });
}
async function renderModeracao() {
  const el = $("p-moderacao");
  if (!conta?.admin) return ir("ranking");
  let d;
  try { d = await api("GET", "moderacao"); } catch (e) { el.innerHTML = `<div class="conteudo"><p class="vazio">${esc(e.message)}</p></div>`; return; }
  const b = (acao, txt, x) => `<button class="btn-papel" data-f="moderar" data-acao="${acao}" data-codigo="${esc(x.codigo || "")}" data-apelido="${esc(x.apelido)}">${txt}</button>`;
  el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>Moderação</h2><p>Só você vê esta tela.</p></header><div class="cac-grade">
    <section class="cac-bloco largo"><h3>Denúncias (${d.denuncias.length})</h3>${d.denuncias.map(x => `<div class="mod-item"><div><b>${esc(x.apelido)}</b> · ${esc(nomeEspecie(x.especie))} · ${num1(x.pontos)} pts ${medSelo(MED_N[x.medalha])}<br><small>${linhaAbate(x)}</small>
      <ul>${x.motivos.map(m => `<li>${esc(m)}</li>`).join("")}</ul></div><div class="mod-acoes">${x.oculto ? b("mostrar", "Devolver ao ranking", x) : b("ocultar", "Tirar do ranking", x)}${b("dispensar", "Dispensar", x)}${x.bloqueado ? "" : b("bloquear", "Bloquear jogador", x)}</div></div>`).join("") || `<p class="vazio">Nenhuma denúncia.</p>`}</section>
    <section class="cac-bloco largo"><h3>Jogadores (${d.jogadores.length})</h3><div class="tabela-rola"><table class="tabela"><thead><tr><th>Apelido</th><th class="nr">Abates</th><th>Último envio</th><th></th></tr></thead><tbody>${d.jogadores.map(x => `<tr><td><b>${esc(x.apelido)}</b></td><td class="nr">${fmt(x.abates)}</td><td>${quandoHora(x.visto)}</td><td>${x.bloqueado ? b("desbloquear", "Desbloquear", x) : b("bloquear", "Bloquear", x)}</td></tr>`).join("")}</tbody></table></div></section></div></div>`;
}
