"use strict";
// Reserva: Manejo, Mapa e Jornal. Só o dono vê.
let resSel = "", mjEsp = null, jornalN = 0, mapaL = null;
const CLASSES_IDADE = [T`Filhote`, T`Jovem`, T`Adulto jovem`, T`Adulto`, T`Adulto maduro`, T`Veterano`];
const NOMES_RES = { Colorado_BlockOut: "Colorado", Texas_a: "Texas" };
const pc = v => v == null ? "–" : Math.round(v * 100) + "%";
const escolherRes = l => { if (!l.includes(resSel)) resSel = l[0]; return l.length < 2 ? "" : `<div class="segmentos sel-reserva">${l.map(r => `<button class="${r === resSel ? "ativo" : ""}" data-f="resTrocar" data-id="${esc(r)}">${esc(NOMES_RES[r] || r)}</button>`).join("")}</div>`; };

// ---------------------------------------------------------------- Manejo
function miniSerie(pontos, titulo, fmtY) {
  const W = 420, H = 150, ml = 46, mr = 12, mt = 12, mb = 26;
  if (pontos.length < 2) return "";
  const xs = pontos.map(p => p[0]), ys = pontos.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) === x0 ? x0 + 1 : Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = (y1 - y0) * 0.15 || Math.abs(y1) * 0.05 || 1;
  y0 -= pad; y1 += pad;
  const X = v => ml + (v - x0) / (x1 - x0) * (W - ml - mr), Y = v => mt + (1 - (v - y0) / (y1 - y0)) * (H - mt - mb);
  const dia = t => diaMes(t * 1000);
  return `<div class="cz-graf"><h5>${titulo} <small>${T`agora ${fmtY(ys[ys.length - 1])}`}</small></h5><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">
      ${[y0 + (y1 - y0) * 0.1, (y0 + y1) / 2, y1 - (y1 - y0) * 0.1].map(v => `<line x1="${ml}" x2="${W - mr}" y1="${Y(v)}" y2="${Y(v)}" class="cz-g-grade"/><text x="${ml - 6}" y="${Y(v) + 4}" text-anchor="end" class="cz-g-txt">${fmtY(v)}</text>`).join("")}
      <line x1="${ml}" x2="${W - mr}" y1="${H - mb}" y2="${H - mb}" class="cz-g-eixo"/><text x="${ml}" y="${H - 8}" class="cz-g-txt">${dia(x0)}</text><text x="${W - mr}" y="${H - 8}" text-anchor="end" class="cz-g-txt">${dia(x1)}</text>
      <path d="${pontos.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("")}" class="cz-g-linha"/>
      ${pontos.map(p => `<g class="cz-g-ponto"><circle cx="${X(p[0])}" cy="${Y(p[1])}" r="12" class="cz-g-alvo"/><circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3" class="cz-g-marca"/><title>${dia(p[0])}: ${fmtY(p[1])}</title></g>`).join("")}</svg></div>`;
}
const idadeCurta = (dias, k) => dias == null ? (k != null ? CLASSES_IDADE[k] : "–") : `${k != null ? CLASSES_IDADE[k] + " · " : ""}${dias >= 730 ? T`${num1(dias / 365)} anos` : dias >= 365 ? T`${num1(dias / 365)} ano` : T`${dias} dias`}`;
const faltaVirada = (h, min) => T`${h < 1 ? T`menos de 1 hora` : Math.round(h) === 1 ? T`1 hora` : T`${fmt(Math.round(h))} horas`} do jogo (cerca de ${min >= 90 ? num1(min / 60) + " h" : Math.max(1, min) + " min"} jogando aqui)`;
function anoHtml(a, nome) {
  if (!a) return "";
  const p = a.previsao || {};
  const muda = [p.mudam ? T`${fmt(p.mudam)} mudam de classe de idade` : "", p.machos_bons_adultos ? T`${fmt(p.machos_bons_adultos)} machos de potencial 60%+ viram adultos` : "", p.viram_veteranos ? T`${fmt(p.viram_veteranos)} viram veteranos` : ""].filter(Boolean);
  return `<section class="cz-ano"><div class="cz-ano-topo"><b>${T`Ano ${a.ano} dos bichos`}</b><span>${T`Dia ${a.dia} do calendário do ${esc(nome)}`}</span></div>
    <div class="cz-ano-barra"><span style="width:${Math.round(a.fracao * 100)}%"></span></div>
    <p>${T`A virada para o ano ${a.ano + 1} vem em ${faltaVirada(a.falta_h, a.falta_min_reais)}. Nela, todos ficam 1 ano mais velhos${muda.length ? ": " + muda.join(", ") : ""}.`}</p>
    ${(p.por_especie || []).length ? `<p class="item-sub">${T`Quem mais muda de classe`}: ${p.por_especie.map(e => `${esc(trEsp(e[0]))} ${e[1]}`).join(" · ")}.</p>` : ""}</section>`;
}
function manejoHtml(d) {
  const l = Object.keys(d.reservas);
  if (!l.length) return `<p class="vazio">${T`Entre numa reserva e deixe o jogo salvar: os animais aparecem aqui.`}</p>`;
  const seletor = escolherRes(l), m = d.reservas[resSel], t = m.totais, nome = NOMES_RES[resSel] || resSel;
  const cont = v => v ? fmt(v) : "–";
  const linha = e => `<tr class="${e.tag === mjEsp ? "cz-sel" : ""}" data-f="mjAbrir" data-id="${esc(e.tag)}"><td><div class="esp">${silCel(e.tag)}<span><b>${esc(trEsp(e.nome))}</b>${e.raras ? `<small>${T`${e.raras} de pelagem rara`}</small>` : ""}</span></div></td>
      <td class="nr"><b>${fmt(e.vivos_n)}</b><br><small>♂ ${e.machos} · ♀ ${e.femeas}</small></td><td class="nr">${cont(e.bandos)}</td><td class="nr">${cont(e.novos)}</td><td class="nr">${cont(e.velhice)}</td><td class="nr">${cont(e.abatidos_n)}</td>
      <td class="nr">${e.idade_media ? idadeCurta(e.idade_media) : "–"}</td><td class="nr">${pc(e.pot_medio)}<br><small>${T`melhor ${pc(e.pot_max)}`}</small></td></tr>`;
  const det = m.especies.find(e => e.tag === mjEsp);
  const lista = (x, tipo) => `<tr${tipo === "abatidos" ? ` data-f="verAbate" data-id="${x[6]}" data-ts="${x[5]}" class="clica"` : ""}><td>${x[0] ? T`Fêmea` : T`Macho`}${x[4] ? " " + SELO_RARA : ""}</td><td>${idadeCurta(x[1], x[2])}</td><td class="nr">${pc(x[3])}</td><td>${x[5] ? quando(x[5]) : T`já estava`}</td></tr>`;
  const tab = (tit, l2, tipo, col, vazio, n) => `<div><h4>${tit} (${fmt(n ?? l2.length)})</h4>${l2.length ? `<div class="tabela-rola cz-lista"><table class="tabela"><thead><tr><th>${T`Sexo`}</th><th>${T`Idade`}</th><th class="nr">${T`Potencial`}</th><th>${col}</th></tr></thead><tbody>${l2.map(x => lista(x, tipo)).join("")}</tbody></table></div>` : `<p class="vazio">${vazio}</p>`}</div>`;
  const pot = det ? det.serie.filter(p => p[1] != null).map(p => [p[0], p[1]]) : [], tot = det ? det.serie.map(p => [p[0], p[3]]) : [];
  const nomes = x => x.slice(0, 5).map(e => `${e.n} ${esc(trMeio(e.especie_nome.toLowerCase()))}`).join(", ") + (x.length > 5 ? T` e mais ${x.slice(5).reduce((s, e) => s + e.n, 0)}` : "");
  return `${seletor}<div class="quadros mj-quadros">${quadro(T`Vivos`, fmt(t.vivos))}${quadro(T`Bandos`, fmt(t.bandos))}${quadro(T`Nasceram`, fmt(t.novos))}${quadro(T`Morreram de velhice`, fmt(t.velhice))}${quadro(T`Você abateu`, fmt(t.abatidos))}</div>
    <p class="item-sub">${m.desde ? T`Nascimentos e velhice contados desde ${quando(m.desde)}: o save só mostra quem está vivo, então a contagem compara um save enviado com o seguinte.` : ""} ${T`Aves e coelhos ficam de fora, porque o jogo não os guarda.`}</p>
    ${anoHtml(m.ano, nome)}
    <div class="tabela-rola"><table class="tabela cz-tab"><thead><tr><th>${T`Espécie`}</th><th class="nr">${T`Vivos`}</th><th class="nr">${T`Bandos`}</th><th class="nr">${T`Nasceram`}</th><th class="nr">${T`Velhice`}</th><th class="nr">${T`Você<br>abateu`}</th><th class="nr">${T`Idade<br>média`}</th><th class="nr">${T`Potencial`}</th></tr></thead><tbody>${m.especies.map(linha).join("")}</tbody></table></div>
    ${det ? `<section class="cz-det" id="mj-det"><h3>${esc(trEsp(det.nome))} · ${esc(nome)}</h3><div class="cz-grafs">${miniSerie(tot, T`Vivos na reserva`, v => fmt(Math.round(v)))}${miniSerie(pot, T`Potencial médio dos vivos`, v => num1(v * 100) + "%")}</div>
      <div class="cz-det-grade">${tab(T`Vivos`, det.vivos, "vivos", T`Nasceu`, T`Nenhum vivo.`)}${tab(T`Abatidos por você`, det.abatidos, "abatidos", T`Quando`, T`Nenhum abate aqui.`)}${tab(T`Morreram de velhice`, det.mortos, "mortos", T`Quando`, T`Nenhuma desde que o leitor conta.`, det.velhice)}</div></section>` : `<p class="item-sub">${T`Toque numa espécie para ver os animais um a um.`}</p>`}
    ${m.velhos.length ? `<div class="mj-alerta-censo"><b>${T`Vão morrer de velho em até 2 dias do jogo`}</b><ul>${m.velhos.map(v => `<li><b>${esc(trEsp(v.especie_nome))}</b>, ${T`macho`}, ${esc((tr(v.classe) || "").toLowerCase())}, ${T`potencial ${pc(v.pot)}`}${v.pelagem_rara ? ` · ${T`pelagem rara`}` : ""} · ${v.resta_h_jogo <= 0 ? T`a qualquer momento` : T`em cerca de ${v.resta_h_jogo} h do jogo`}</li>`).join("")}</ul></div>` : ""}
    ${m.renovacoes.length ? `<div class="mj-alerta-censo mj-renov"><b>${T`Renovações da população`}</b><ul>${m.renovacoes.map(g => `<li><b>${quando(g.ts)}</b>: ${T`chegaram <b>${fmt(g.novos)}</b>`} (${nomes(g.novos_especies)})${g.naturais ? ` · ${T`morreram de velhice <b>${fmt(g.naturais)}</b>`} (${nomes(g.naturais_especies)})` : ""}</li>`).join("")}</ul></div>` : ""}`;
}

// ---------------------------------------------------------------- Mapa
const ZONA_TIPO = { Eating: [T`Comer`, "comer"], Drinking: [T`Beber`, "beber"], Sleeping: [T`Descansar`, "dormir"], Roaming: [T`Circular`, "circular"] };
const mapaVer = { abates: true, lugares: true, estruturas: false, zonas: false, nevoa: true };
let mapaEsp = "";
function mapaHtml(d) {
  const l = Object.keys(d);
  if (!l.length) return `<p class="vazio">${T`Entre numa reserva e deixe o jogo salvar: o seu mapa aparece aqui.`}</p>`;
  const seletor = escolherRes(l), m = d[resSel], esps = [...new Set([...m.zonas.map(z => z[3]), ...m.abates.map(a => a[2])])].sort((a, b) => nomeEspecie(a).localeCompare(nomeEspecie(b), LOC));
  if (!esps.includes(mapaEsp)) mapaEsp = "";
  const cx = (k, n) => `<label><input type="checkbox" data-m="mapaCamada" data-id="${k}" ${mapaVer[k] ? "checked" : ""}><span>${n}</span></label>`;
  return `<div class="mp-topo">${seletor}<div class="mp-camadas">${cx("abates", T`Abates (${fmt(m.abates.length)})`)}${cx("lugares", T`Lugares`)}${cx("estruturas", T`Esperas e torres`)}${cx("zonas", T`Zonas`)}${cx("nevoa", T`Névoa`)}</div>
      <select data-m="mapaEspecie" aria-label="${T`Espécie`}"><option value="">${T`Todas as espécies`}</option>${esps.map(e => `<option value="${esc(e)}" ${e === mapaEsp ? "selected" : ""}>${esc(nomeEspecie(e))}</option>`).join("")}</select></div>
    <div id="mp-mapa" class="mp-mapa"></div>
    <p class="item-sub">${T`Descobertos por você: ${m.achou_lugares} de ${m.total_lugares} lugares e ${fmt(m.achou_zonas ?? m.zonas.length)} de ${fmt(m.total_zonas)} zonas. Zona que falta descobrir não aparece. O save não guarda onde os animais vivos estão.`}</p>
    <p class="mp-leg">${Object.values(ZONA_TIPO).map(([n, c]) => `<span><i class="mk-zona ${c}"></i>${n}</span>`).join("")}</p>`;
}
function montarMapa(d) {
  const el = $("mp-mapa"), m = d[resSel];
  if (!el || !m || typeof L === "undefined") return;
  if (mapaL) { mapaL.remove(); mapaL = null; }
  const S = 1000, lado = BASE.lados[resSel], ll = (x, y) => [-(y / lado + 0.5) * S, (x / lado + 0.5) * S], limites = [[-S, 0], [0, S]];
  mapaL = L.map(el, { crs: L.CRS.Simple, minZoom: -2, maxZoom: 4, zoomSnap: 0.25, attributionControl: false, maxBounds: [[-S * 1.1, -S * .1], [S * .1, S * 1.1]], preferCanvas: true });
  L.imageOverlay(`/mapas/${resSel}_${innerWidth <= 820 ? 2048 : 4096}.webp`, limites).addTo(mapaL);
  mapaL.fitBounds(limites);
  if (mapaVer.nevoa && m.nevoa) L.imageOverlay(nevoaImg(m.nevoa), limites, { opacity: .5, className: "mp-nevoa" }).addTo(mapaL);
  const icone = (html, t) => L.divIcon({ className: "", html, iconSize: [t, t], iconAnchor: [t / 2, t / 2] });
  if (mapaVer.zonas) for (const [x, y, tipo, esp] of m.zonas) {
    if (mapaEsp && esp !== mapaEsp) continue;
    const [n, c] = ZONA_TIPO[tipo] || [T`Zona`, ""];
    L.marker(ll(x, y), { icon: icone(`<div class="mk-zona ${c}">${silhueta(null, esp)}</div>`, 22) }).bindTooltip(`<b>${esc(nomeEspecie(esp))}</b><br>${n}`).addTo(mapaL);
  }
  for (const [x, y, cat, , nome, ic] of m.lugares) {
    if (!mapaVer[cat === "estrutura" || cat === "torre" ? "estruturas" : "lugares"]) continue;
    const f = BASE.mapa[ic];
    L.marker(ll(x, y), { icon: icone(f ? `<img class="mp-lugar ${cat}" src="/jogo/${esc(f)}" alt="">` : `<i class="mp-ponto"></i>`, cat === "estrutura" ? 16 : 24), zIndexOffset: cat === "estrutura" ? -200 : 0 }).bindTooltip(esc(tr(nome))).addTo(mapaL);
  }
  if (mapaVer.abates) for (const [x, y, esp, med, pts2, ts, id] of m.abates) {
    if (mapaEsp && esp !== mapaEsp) continue;
    const cor = getComputedStyle(document.body).getPropertyValue("--med-" + (MED_N[med] || "bronze")).trim() || "#a3441c";
    L.circleMarker(ll(x, y), { radius: med >= 3 ? 7 : 5, color: "#fff", weight: 1.5, fillColor: med ? cor : "#555", fillOpacity: 1 })
      .bindTooltip(`<b>${esc(nomeEspecie(esp))}</b><br>${num1(pts2)} pts · ${quando(ts)}`).on("click", () => ACOES.verAbate({ id, ts })).addTo(mapaL);
  }
}
function nevoaImg(b64) {
  const b = atob(b64), n = 256, c = document.createElement("canvas"), g = c.getContext("2d"), im = (c.width = c.height = n, g.createImageData(n, n));
  for (let i = 0; i < n * n; i++) if (!(b.charCodeAt(i >> 3) & (128 >> (i & 7)))) im.data[i * 4 + 3] = 255;
  g.putImageData(im, 0, 0);
  return c.toDataURL();
}

// ---------------------------------------------------------------- Jornal
function jornalHtml(d) {
  const ed = d.edicoes;
  if (!ed.length) return `<p class="vazio">${T`Cada dia do jogo em que você caça vira uma edição aqui.`}</p>`;
  const e = ed[Math.min(jornalN, ed.length - 1)];
  return `<section class="cac-bloco largo jn-bloco"><div class="jn-grade">
      <nav class="jn-lista" aria-label="${T`Edições`}">${ed.map((x, i) => `<button class="jn-item ${x === e ? "ativo" : ""}" data-f="jornalAbrir" data-id="${i}"><span class="jn-item-topo"><b>${T`Dia ${x.dia}`}</b> · ${esc(x.reserva_nome)} · ${quando(x.ts)}</span><span class="jn-item-tit">${esc(trFrase(x.manchete))}</span></button>`).join("")}
        <p class="item-sub">${d.total === 1 ? T`1 edição` : T`${fmt(d.total)} edições`}${d.total > ed.length ? T` (as ${ed.length} mais novas)` : ""}.</p></nav>
      <article class="jornal" id="jornal"><header class="jn-cab"><div class="jn-nome">${T`Gazeta do ${esc(e.reserva_nome)}`}</div><div class="jn-linha"><span>${T`Edição nº ${e.numero}`}</span><span>${T`Dia ${e.dia} do jogo`}</span><span>${quando(e.ts)}</span></div></header>
        <div class="jn-topo">${e.foto ? `<div class="jn-foto">${silCel(e.foto, null, "jn-sil")}</div>` : ""}<div><h2 class="jn-manchete">${esc(trFrase(e.manchete))}</h2>${e.sub ? `<p class="jn-sub">${esc(trFrase(e.sub))}</p>` : ""}</div></div>
        <div class="jn-colunas">${e.secoes.map(s => `<section class="jn-secao"><h4>${esc(tr(s.titulo))}</h4><ul>${s.itens.map(t => `<li>${esc(trFrase(t))}</li>`).join("")}</ul>${s.rodape ? `<p class="jn-rodape">${esc(trFrase(s.rodape))}</p>` : ""}</section>`).join("")}</div>
      </article></div></section>`;
}

// ---------------------------------------------------------------- Linha do tempo e Coleção (em Caçadas)
let linhaF = "", linhaNovos = true, colRes = "";
const LINHA_GRUPO = { especie: T`Espécies`, medalha: T`Medalhas`, pelagem: T`Pelagens raras`, recorde: T`Recordes`, conta: T`Marcas`, inicio: T`Marcas`, reserva: T`Marcas` };
const imgMedalha = cor => { const a = BASE.medalhas["Animal." + { bronze: "Bronze", prata: "Silver", ouro: "Gold", platina: "Platinum" }[cor]]; return a ? `<img class="img-jogo" src="/jogo/${a}" alt="${MED_NOMES[cor]}" loading="lazy" data-some>` : `<i class="col-ponto m-${cor}"></i>`; };
function linhaHtml(d) {
  let l = d.marcos.filter(m => !linhaF || LINHA_GRUPO[m.tipo] === linhaF), ant = null;
  if (linhaNovos) l = l.slice().reverse();
  return `<section class="cac-bloco largo"><div class="lt-filtros"><div class="segmentos">${["", ...new Set(Object.values(LINHA_GRUPO))].map(g => `<button class="${g === linhaF ? "ativo" : ""}" data-f="linhaFiltro" data-id="${g}">${g || T`Tudo`}</button>`).join("")}</div>
      <button class="btn-papel" data-f="linhaOrdem">${linhaNovos ? T`Do começo` : T`Mais novos primeiro`}</button></div>
    ${l.length ? `<ol class="linha-tempo">${l.map(m => { const dia = quando(m.ts), cab = dia !== ant ? `<li class="lt-data">${dia}</li>` : ""; ant = dia;
    return `${cab}<li class="lt-marco lt-${esc(m.tipo)} clica" data-f="verAbate" data-id="${m.id}" data-ts="${m.ts}"><span class="lt-ic">${m.tipo === "medalha" && m.medalha ? imgMedalha(m.medalha) : silCel(m.tag)}</span><div><b>${esc(trFrase(m.titulo))}</b><p>${esc(trFrase(m.texto))}</p></div></li>`; }).join("")}</ol>` : `<p class="vazio">${T`Nada aqui ainda.`}</p>`}</section>`;
}
function colecaoHtml(d) {
  const l = d.filter(e => !colRes || e.reservas.includes(colRes)), feitas = l.reduce((s, e) => s + e.feitas, 0), total = l.reduce((s, e) => s + e.total, 0), M = ["bronze", "prata", "ouro", "platina"];
  const cel = (e, k) => !(k in e.celulas) ? `<td class="col-na">–</td>` : e.celulas[k] ? `<td class="col-feita clica" data-f="verAbate" data-id="${e.celulas[k].id}" data-ts="${e.celulas[k].ts}" title="${num1(e.celulas[k].pts)} pts">${imgMedalha(M[k[1] - 1])}</td>` : `<td class="col-falta"><i class="col-vazio"></i></td>`;
  return `<p class="item-sub">${T`Caça grande e predadores: macho e fêmea em cada medalha.`}</p>${seletorReserva(colRes, "colFiltro")}
    <div class="col-resumo"><span>${T`<strong>${feitas}</strong> de ${total}`}</span><span>${T`<strong>${l.filter(e => e.feitas === e.total).length}</strong> espécies completas`}</span></div>
    <div class="col-cards">${l.map(e => `<div class="col-card ${e.feitas === e.total ? "completa" : e.feitas ? "" : "zerada"}"><div class="col-cab">${silCel(e.tag)}<div class="col-nome"><b>${esc(trEsp(e.nome))}</b><small>${e.reservas.map(nomeMapa).map(esc).join(", ")} · ${nAbates(e.abates)}</small></div><span class="col-conta"><strong>${e.feitas}</strong>/${e.total}</span></div>
      <div class="col-barra"><i style="width:${Math.round(100 * e.feitas / e.total)}%"></i></div>
      <table class="col-tab"><thead><tr><th></th>${M.map(m => `<th><span class="col-abr m-${m}">${MED_NOMES[m].slice(0, 2).toLowerCase()}</span></th>`).join("")}</tr></thead><tbody>${[["♂", 0], ["♀", 1]].map(([s, n]) => `<tr><th>${s}</th>${[1, 2, 3, 4].map(k => cel(e, `${n}${k}`)).join("")}</tr>`).join("")}</tbody></table>
      ${e.pelagens.length ? `<div class="col-pel">${e.pelagens.map(p => `<span class="feita">✓ ${esc(tr(p))}</span>`).join("")}</div>` : ""}</div>`).join("")}</div>`;
}
