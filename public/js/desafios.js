"use strict";
// Desafios e moderação.
const METRICAS = { pontos: "a maior pontuação", peso: "o maior peso", distancia: "o tiro mais longe" }, UNIDADE = { pontos: "pts", peso: "kg", distancia: "m" };
const ORGAO_NOME = { Heart: "no coração", Lungs: "no pulmão", Brain: "no cérebro" };
const quandoHora = s => new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
let desForm = false;
function desafioHtml(d) {
  const eu = conta && conta.apelido, regra = [d.sexo === 0 ? "só macho" : d.sexo === 1 ? "só fêmea" : "", d.reserva_nome ? "só no " + d.reserva_nome : "", d.arma ? "com " + nomeArma(d.arma) : "", d.distancia_min ? `a ${d.distancia_min} m ou mais` : "", d.um_tiro ? "com um tiro só" : "", d.orgao ? "acertando " + ORGAO_NOME[d.orgao] : ""].filter(Boolean);
  return `<div class="desafio ${d.aberto ? "" : "encerrado"} ${d.semanal ? "semanal" : ""}"><div class="desafio-topo">${silCel(d.especie)}<b>${esc(d.titulo)}</b><span>${d.aberto ? "até " + quandoHora(d.fim) : "encerrado"}</span>
      <small>${d.semanal ? "desafio da semana" : "criado por " + esc(d.criador_apelido || "?")}</small>${conta && !d.semanal && (d.criador_apelido === eu || conta.admin) ? `<button class="btn-papel" data-f="desafioApagar" data-id="${esc(d.id)}">Apagar</button>` : ""}</div>
    <small class="item-sub">Vale ${METRICAS[d.metrica]}${regra.length ? ", " + esc(regra.join(", ")) : ""}. ${(BASE.especies[d.especie]?.reservas || []).map(nomeMapa).join(" e ")}. Abates desde ${quandoHora(d.inicio)}, com licença e calibre certo.</small>
    ${d.marcas.length ? `<ol class="desafio-rank">${(d.aberto ? d.marcas : d.marcas.slice(0, 3)).map(m => `<li class="${m.apelido === eu ? "placar-eu" : ""}"><b>${esc(m.apelido)}</b> · ${num1(m.valor)} ${UNIDADE[d.metrica]} ${medSelo(MED_N[m.medalha])} <small>${esc(nomeArma(m.arma))} · ${quandoIso(m.feito_em)}</small></li>`).join("")}</ol>` : `<p class="item-sub">${d.aberto ? "Ninguém marcou ainda." : "Ninguém marcou."}</p>`}</div>`;
}
async function renderDesafios() {
  const el = $("p-desafios");
  let l;
  try { l = (await buscarRk("desafios")).lista; } catch (e) { el.innerHTML = `<div class="conteudo"><p class="vazio">${esc(e.message)}</p></div>`; return; }
  const ab = l.filter(d => d.aberto), en = l.filter(d => !d.aberto);
  const esps = Object.entries(BASE.especies).filter(([, e]) => e.reservas.length).sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt-BR"));
  const armas = Object.entries(BASE.itens).filter(([k, i]) => /^ID_/.test(k) && i.nome).sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt-BR"));
  el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>Desafios</h2><p>Cace o que o desafio pede. Seu abate entra sozinho quando o leitor envia.</p></header>
    <div class="cac-grade"><section class="cac-bloco largo">${ab.map(desafioHtml).join("") || `<p class="vazio">Nenhum desafio aberto.</p>`}</section>
    <section class="cac-bloco largo"><h3>Criar um desafio</h3>${!conta ? `<p>Entre com o código do leitor para criar o seu.</p><button class="btn" data-f="entrar">Entrar</button>` : !desForm ? `<button class="btn" data-f="desafioNovo">Criar desafio</button>` : `<form id="f-desafio" class="desafio-form">
      <label>Espécie <select name="especie">${esps.map(([t, e]) => `<option value="${esc(t)}">${esc(e.nome)} (${e.reservas.map(nomeMapa).join(", ")})</option>`).join("")}</select></label>
      <label>Vale <select name="metrica">${Object.entries(METRICAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
      <label>Sexo <select name="sexo"><option value="">qualquer</option><option value="0">macho</option><option value="1">fêmea</option></select></label>
      <label>Arma <select name="arma"><option value="">qualquer</option>${armas.map(([k, i]) => `<option value="${esc(k)}">${esc(i.nome)}</option>`).join("")}</select></label>
      <label>Acertando <select name="orgao"><option value="">qualquer lugar</option>${Object.entries(ORGAO_NOME).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
      <label>Distância mínima (m) <input name="distancia_min" type="number" min="10" max="800" step="10" inputmode="numeric" placeholder="nenhuma"></label>
      <label>Prazo <select name="dias">${[1, 2, 3, 5, 7, 10, 14].map(n => `<option value="${n}" ${n === 7 ? "selected" : ""}>${n} ${n === 1 ? "dia" : "dias"}</option>`).join("")}</select></label>
      <label class="des-um"><input type="checkbox" name="um_tiro"> Com um tiro só</label><button class="btn">Lançar desafio</button></form><p class="item-sub">Até 3 desafios abertos por pessoa.</p>`}</section>
    ${en.length ? `<section class="cac-bloco largo"><h3>Encerrados</h3>${en.map(desafioHtml).join("")}</section>` : ""}</div></div>`;
  $("f-desafio")?.addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.target), v = k => f.get(k) || null, b = e.target.querySelector("button");
    b.disabled = true;
    try {
      const r = await api("POST", "desafio", { especie: v("especie"), metrica: v("metrica"), sexo: v("sexo") === null ? null : +v("sexo"), arma: v("arma"), orgao: v("orgao"), distancia_min: v("distancia_min") ? +v("distancia_min") : null, dias: +v("dias"), um_tiro: f.has("um_tiro") });
      desForm = false;
      moAviso(`Desafio lançado: ${r.titulo}. Aparece para todos em até 2 minutos.`, "ok");
      renderDesafios();
    } catch (x) { moAviso(x.message, "erro"); b.disabled = false; }
  });
}
function confirmar(txt, botao, f) {
  const m = moModal(`<header class="mo-jan-topo"><h3>Confirmar</h3></header><div class="mo-jan-corpo"><p>${esc(txt)}</p></div><footer class="mo-jan-rodape"><button class="btn sec" data-f="moFecharModal">Voltar</button> <button class="btn" id="cf-sim">${esc(botao)}</button></footer>`);
  m.querySelector("#cf-sim").addEventListener("click", async () => { moFecharModal(); try { await f(); } catch (e) { moAviso(e.message, "erro"); } });
}
function denunciar(codigo, nome) {
  if (!conta) return entrar();
  const m = moModal(`<header class="mo-jan-topo"><div><h3>Denunciar abate</h3><small>De ${esc(nome)}. Só a moderação lê.</small></div><button class="mo-x" data-f="moFecharModal" aria-label="Fechar">✕</button></header>
    <div class="mo-jan-corpo"><form class="entrar-form"><input name="motivo" class="den-motivo" aria-label="Motivo" placeholder="O que parece errado?" maxlength="300" required><button class="btn">Enviar</button></form></div>`);
  m.querySelector("form").addEventListener("submit", async e => {
    e.preventDefault();
    try { await api("POST", "denunciar", { codigo: Number(codigo), motivo: e.target.motivo.value }); moFecharModal(); moAviso("Denúncia enviada.", "ok"); } catch (x) { moAviso(x.message, "erro"); }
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
