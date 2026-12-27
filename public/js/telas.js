"use strict";
// Resumo, Troféus e Recordes do jogador, no desenho do Painel do Caçador.
const pts = v => v == null ? "–" : num1(v);
const nAbates = n => n === 1 ? T`1 abate` : T`${fmt(n)} abates`;
const quadro = (rot, v) => `<div><span>${rot}</span><b>${v}</b></div>`;
function resumoHtml(r) {
  if (!r.geral.abates) return `<p class="vazio">${T`Nenhum abate numa reserva ainda.`}</p>`;
  const bloco = (tit, n) => `<section class="cac-bloco largo"><h3>${tit}</h3>${n.abates ? `<div class="quadros">
      ${quadro(T`Abates`, fmt(n.abates))}${quadro(T`Espécies`, fmt(n.especies))}${quadro(T`Platina`, fmt(n.platinas))}${quadro(T`Ouro`, fmt(n.ouros))}${quadro(T`Prata`, fmt(n.pratas))}
      ${quadro(T`Tiro mais longo`, n.tiro_max ? metros(n.tiro_max) : "–")}${quadro(T`Um tiro só`, n.um_tiro_pct + "%")}${quadro(T`Pelagem rara`, fmt(n.raras))}</div>
      ${n.melhor ? `<div class="fichas" style="margin-top:10px"><button class="ficha-l ${n.melhor.medalha || ""}" data-f="verAbate" data-id="${n.melhor.id}" data-ts="${n.melhor.ts}">${silCel(n.melhor.tag, n.melhor.grupo)}
        <div class="fl-txt"><b>${esc(trEsp(n.melhor.especie))}</b><small>${T`Maior pontuação`} · ${quando(n.melhor.ts)}</small></div>
        <div class="fl-num"><strong>${pts(n.melhor.pontos)} <small>pts</small></strong>${medSelo(n.melhor.medalha)}</div></button></div>` : ""}` : `<p class="vazio">${T`Nenhum abate nesse período.`}</p>`}</section>`;
  return `<div class="cac-grade">${bloco(T`Últimos 7 dias`, r.semana)}${bloco(T`Carreira inteira`, r.geral)}${Object.entries(r.por_reserva).map(([k, n]) => bloco(esc(nomeMapa(k)), n)).join("")}</div>`;
}
function trofeusHtml(l) {
  if (!l.length) return `<p class="vazio">${T`Aqui entram os empalhados, os de ouro para cima e os de pelagem rara.`}</p>`;
  return `<p class="item-sub">${T`Empalhados, ouro para cima e pelagem rara.`}</p><div class="fichas">${l.map(a => `<button class="ficha-l com-extra ${MED_N[a.medalha_nivel] || ""}" data-f="verAbate" data-id="${Number(a.id)}" data-ts="${Number(a.ts)}">
    ${a.emblema ? `<img class="tr-emb" src="${esc(a.emblema)}" alt="" loading="lazy" data-some>` : silCel(a.especie, a.grupo)}
    <div class="fl-txt"><b>${esc(trEsp(a.especie_nome))}</b><small>${[tr(a.sexo_nome), nomeMapa(a.reserva), quando(a.ts)].filter(Boolean).map(esc).join(" · ")}</small></div>
    <div class="fl-num"><strong>${pts(a.pontos_trofeu)} <small>pts</small></strong>${medSelo(MED_N[a.medalha_nivel])}</div>
    <div class="fl-extra"><span>${num1(a.peso_kg)} kg</span><span>${esc(a.arma_nome || "")}</span><span>${metros(a.distancia_m)}</span>${a.empalhado ? T`<b>Empalhado</b>` : ""}${a.lendario ? SELO_RARA : ""}</div></button>`).join("")}</div>`;
}
let recRes = "";
const seletorReserva = (atual, f) => `<div class="segmentos sel-reserva">${["", "Colorado_BlockOut", "Texas_a"].map(r =>
  `<button class="${r === atual ? "ativo" : ""}" data-f="${f}" data-id="${r}">${r ? nomeMapa(r) : T`Todas`}</button>`).join("")}</div>`;
function recordesHtml(d) {
  const rec = d.recordes.filter(r => !recRes || r.reserva === recRes);
  const tiro = (tit, x, v, extra) => !x ? "" : `<button class="ficha-l com-extra" data-f="verAbate" data-id="${x.id}" data-ts="${x.ts}">${silCel(x.tag, x.grupo)}
      <div class="fl-txt"><b>${tit}</b><small>${esc(trEsp(x.especie))} · ${esc(nomeMapa(x.reserva))}</small></div><div class="fl-num"><strong>${v}</strong></div>
      <div class="fl-extra"><span>${quando(x.ts)}</span>${extra ? `<span>${extra}</span>` : ""}</div></button>`;
  const t = d.recordes_tiro, m = x => x ? `${fmt(Math.round(x.valor))} <small>m</small>` : "";
  return `<div class="cac-grade"><section class="cac-bloco largo"><h3>${T`Recordes por espécie`}</h3>${seletorReserva(recRes, "recFiltro")}
      <div class="fichas" style="margin-top:10px">${rec.map(r => `<button class="ficha-l com-extra ${r.medalha || ""}" data-f="verAbate" data-id="${r.id}" data-ts="${r.pontos_ts}">${silCel(r.tag, r.grupo)}
        <div class="fl-txt"><b>${esc(trEsp(r.especie))}</b><small>${esc(nomeMapa(r.reserva))} · ${nAbates(r.abates)}</small></div>
        <div class="fl-num"><strong>${pts(r.pontos)} <small>pts</small></strong>${medSelo(r.medalha)}</div>
        <div class="fl-extra"><span>${T`Troféu`}: <b>${quando(r.pontos_ts)}</b></span><span>${T`Maior peso`}: <b>${num1(r.peso)} kg</b></span>${r.platina_ts ? `<span>${T`1ª platina`}: <b>${quando(r.platina_ts)}</b></span>` : ""}</div></button>`).join("")
      || `<p class="vazio">${T`Sem abates aqui ainda.`}</p>`}</div></section>
    <section class="cac-bloco largo"><h3>${T`Recordes de tiro`}</h3><div class="fichas">${tiro(T`Tiro mais longo`, t.longe, m(t.longe))}${tiro(T`Abate limpo mais longe`, t.limpo, m(t.limpo), T`um tiro só, em órgão vital`)}
      ${tiro(T`Bala que atravessou mais longe`, t.atravessou, m(t.atravessou))}${tiro(T`Tiro com mais energia`, t.energia, t.energia ? `${fmt(t.energia.valor)} <small>J</small>` : "", t.energia && t.energia.dist ? T`a ${metros(t.energia.dist)}` : "")}</div></section>
    <section class="cac-bloco largo"><h3>${T`Por arma`}</h3><div class="tabela-rola"><table class="tabela"><thead><tr><th>${T`Arma`}</th><th class="nr">${T`Abates`}</th><th class="nr">${T`Distância média`}</th><th class="nr">${T`Mais longo`}</th><th class="nr">${T`Um tiro só`}</th><th class="nr">${T`Órgão vital`}</th></tr></thead>
      <tbody>${d.armas.map(a => `<tr${a.confianca ? ` class="arma-confianca"` : ""}><td><div class="arma-nome">${a.img ? `<img src="${esc(a.img)}" alt="" loading="lazy" data-some>` : ""}<span><b>${esc(a.arma)}</b>${a.confianca ? ` <span class="selo-confianca" title="${T`Pelo menos 5 abates e a que mais acerta órgão vital`}">${T`arma de confiança`}</span>` : ""}</span></div></td>
        <td class="nr">${fmt(a.abates)}</td><td class="nr">${a.dist_media ?? "–"} m</td><td class="nr">${a.dist_max ?? "–"} m</td><td class="nr">${a.um_tiro_pct}%</td><td class="nr">${a.vital_pct}%</td></tr>`).join("")}</tbody></table></div></section></div>`;
}
