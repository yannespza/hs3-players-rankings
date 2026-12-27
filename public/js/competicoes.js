"use strict";
// Competição do mês: pública, como o ranking. As contas são do servidor (lib/competicao.js).
let cpMes = "", cpClasse = "grandes";
const cpSoma = v => num1(v);
const cpDestaque = tags => nomeEspecie(tags[0]);
const cpAbate = a => `<li class="cp-abate">${silCel(a.especie)}<div><b>${esc(nomeEspecie(a.especie))}</b> ${medSelo(MED_N[a.medalha])}<small>${sexoN(a.sexo)} · ${num1(a.pontos)} pts · ${esc(nomeMapa(a.reserva))} · ${quandoIso(a.feito_em)}<br>${tiroTxt(a)}</small>
      <small class="cp-conta">${T`nota ${num1(a.nota)}`}${a.um_tiro ? ` <span>+5 ${T`um tiro só`}</span>` : ""}${a.vital ? ` <span>+5 ${T`órgão vital`}</span>` : ""}${a.destaque ? ` <span>+10 ${T`animal do mês`}</span>` : ""}</small></div><strong>${cpSoma(a.total)}</strong></li>`;
const cpRegras = () => `<section class="cac-bloco cp-regras"><h3>${T`Regras`}</h3><ol>
    <li>${T`<b>Quando:</b> do dia 1 ao último dia do mês, no horário de Brasília. Não precisa se inscrever: quem envia o save já participa.`}</li>
    <li>${T`<b>Quatro pódios:</b> Grandes, Médios, Pequenos e Aves. Cada classe tem o seu campeão.`}</li>
    <li>${T`<b>O que soma:</b> os seus 3 melhores abates da classe, de 3 espécies diferentes. Abater mais só melhora a sua marca, não acumula.`}</li>
    <li>${T`<b>Nota do abate:</b> de 0 a 100, pela tabela de medalhas do jogo para aquela espécie e sexo. Prata começa em 50, ouro em 75, platina em 90 e o troféu máximo vale 100. Assim um coelho excelente vale tanto quanto um uapiti excelente.`}</li>
    <li>${T`<b>Bônus:</b> +5 com um tiro só, +5 em órgão vital (coração, pulmão ou cérebro) e +10 no animal do mês da classe.`}</li>
    <li>${T`<b>Só vale limpo:</b> com a licença da espécie e o calibre certo.`}</li>
    <li>${T`<b>Caçador do mês:</b> a soma das quatro classes, até 12 abates.`}</li>
    <li>${T`<b>Empate:</b> ganha quem tem o melhor abate; depois, quem fechou a marca primeiro.`}</li>
    <li>${T`<b>Prazo do envio:</b> até 48 horas depois do fim do mês. Aí o resultado fecha.`}</li></ol></section>`;
async function renderCompeticoes() {
  const el = $("p-competicoes"), pedido = cpMes;
  let d, camp = [];
  try { [d, camp] = await Promise.all([buscarRk("competicao" + (cpMes ? "?mes=" + cpMes : "")), buscarRk("campeoes").then(x => x.lista).catch(() => [])]); }
  catch (e) { el.innerHTML = `<div class="conteudo"><p class="vazio">${esc(e.message)}</p></div>`; return; }
  if (pedido !== cpMes) return;
  const eu = conta && conta.apelido, k = CLASSES[cpClasse] ? cpClasse : "geral", lista = k === "geral" ? d.geral : d.classes[k];
  const lider = c => { const l = (c === "geral" ? d.geral : d.classes[c])[0]; return l && { apelido: l.apelido, valor: cpSoma(l.total) }; };
  const dias = Math.ceil((Date.parse(d.fim) - Date.now()) / 86400_000), fim = quandoHora(Date.parse(d.fim) - 60_000), mes = mesNome(d.mes);
  const estado = d.situacao === "aberta" ? (dias > 1 ? T`Vai até ${fim}. Faltam ${dias} dias.` : T`Vai até ${fim}. É o último dia.`)
    : d.situacao === "apurando" ? T`O mês acabou. Ainda entram os saves enviados até 48 horas depois do fim.` : T`Encerrada.`;
  const pos = lista.findIndex(x => x.apelido === eu);
  const linha = (x, i) => `<li class="cp-linha ${x.apelido === eu ? "placar-eu" : ""} ${i < 3 ? "p" + (i + 1) : ""}"><details ${i === 0 || x.apelido === eu ? "open" : ""}><summary><span class="cp-pos">${i + 1}</span><b>${esc(x.apelido)}</b>${x.apelido === eu ? ` <small>${T`(você)`}</small>` : ""}<strong>${cpSoma(x.total)}</strong></summary>
      ${k === "geral" ? `<ul class="cp-por">${Object.entries(CLASSES).map(([c, v]) => `<li><span>${v.nome}</span><b>${x.por[c] ? cpSoma(x.por[c]) : "–"}</b></li>`).join("")}</ul>` : `<ul class="cp-abates">${x.abates.map(cpAbate).join("")}</ul>`}</details></li>`;
  el.innerHTML = `<div class="conteudo"><header class="pag-topo"><h2>${T`Competição de ${mes}`}${d.teste ? ` <span class="cp-teste">${T`edição de teste`}</span>` : ""}</h2><p>${estado}${d.teste ? ` ${T`Serve para experimentar as regras; a primeira que vale título é a de ${mesNome(d.proxima.mes)}.`}` : ""}</p></header>
    ${d.edicoes.length > 1 ? `<div class="rk-topo"><div class="segmentos">${d.edicoes.slice(0, 6).map(m => `<button class="${m === d.mes ? "ativo" : ""}" data-f="cpMes" data-id="${m}">${mesNome(m)}</button>`).join("")}</div></div>` : ""}
    ${cartoesClasse(k, "cpClasse", lider, T`Caçador do mês`)}
    <div class="rk-grade cp-grade"><section><h3>${k === "geral" ? T`Caçador do mês` : CLASSES[k].nome}</h3>
      ${k === "geral" ? `<p class="item-sub">${T`A soma das quatro classes.`}</p>` : `<p class="cp-animal">${silCel(d.destaques[k][0])}<span>${T`Animal do mês`}: <b>${esc(cpDestaque(d.destaques[k]))}</b> <em>+10</em></span></p>`}
      ${lista.length ? `<ol class="cp-lista">${lista.map(linha).join("")}</ol>` : `<p class="vazio">${T`Ninguém marcou nesta classe ainda. O primeiro lugar está livre.`}</p>`}
      ${d.situacao !== "aberta" ? "" : !eu ? `<p><button class="btn" data-f="ir" data-id="enviar">${T`Participar`}</button></p>` : pos < 0 && k !== "geral" ? `<p class="item-sub">${T`Você ainda não tem abate que valha nesta classe neste mês.`}</p>` : ""}
      ${d.situacao === "aberta" && eu ? `<p><button class="btn sec" data-f="ir" data-id="enviar">${T`Enviar o save`}</button></p>` : ""}</section>
    ${cpRegras()}
    <section class="cac-bloco"><h3>${T`Em ${mesNome(d.proxima.mes)}`}</h3><p>${T`Os animais do mês da próxima competição:`}</p><ul class="cp-prox">${Object.entries(CLASSES).map(([c, v]) => `<li>${silCel(d.proxima.destaques[c][0])}<span><small>${v.nome}</small><b>${esc(cpDestaque(d.proxima.destaques[c]))}</b></span></li>`).join("")}</ul></section>
    <section class="cac-bloco"><h3>${T`Campeões`}</h3>${camp.length ? camp.map(x => `<div class="cp-camp"><h4>${cap(mesNome(x.mes))} ${x.mes.slice(0, 4)}</h4><ul>${[["geral", T`Caçador do mês`, x.geral], ...Object.entries(CLASSES).map(([c, v]) => [c, v.nome, x.classes[c]])].map(([c, n, v]) => `<li class="${c}"><span>${n}</span><b>${v ? esc(v.apelido) : "–"}</b><em>${v ? cpSoma(v.total) : ""}</em></li>`).join("")}</ul></div>`).join("") : `<p>${T`Os campeões de cada mês ficam gravados aqui.`}</p>`}</section></div></div>`;
}
