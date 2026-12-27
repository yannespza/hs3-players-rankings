// Histórico de abates e ficha do abate, trazidos do Painel do Caçador HS3 (mesmo desenho).
"use strict";
let histAbates = [], histVer = 60, histFiltro = { esp: "", res: "", txt: "" };
// 22/12: o save guarda segundos do relógio do jogo, que anda 4 vezes mais rápido; aqui sai o tempo de verdade
const segReais = t => t == null ? null : t / 4;
const tempoMorte = t => { const s = segReais(t); return s == null ? "" : t >= 3600 ? (t < 86400 ? T`${Math.round(t / 3600)} h do jogo (achado depois)` : T`mais de 1 dia do jogo (achado depois)`) : s < 90 ? `${Math.max(1, Math.round(s))} s` : `${Math.round(s / 60)} min`; };
const num1 = v => v == null ? "–" : (Math.round(v * 10) / 10).toString().replace(".", idioma === "en" ? "." : ",");
let ptResumo = null;
function pontuacaoResumoHtml() {
  const r = ptResumo;
  if (!r || !r.itens || !r.itens.length) return "";
  const perde = r.itens.filter(i => i.perda > 0.05);
  return `<details class="pt-resumo"><summary><b>${T`Onde você perde pontos na nota da caçada`}</b> <small>${T`(${fmt(r.abates)} abates da carreira)`}</small></summary>
    <table class="tabela"><thead><tr><th>${T`Item`}</th><th>${T`Sua média`}</th><th>${T`Perdeu ponto em`}</th><th>${T`Como pontua`}</th></tr></thead><tbody>
    ${(perde.length ? perde : r.itens).map(i => `<tr><td><b>${esc(tr(i.nome))}</b></td><td>${T`${num1(i.media)} de ${num1(i.max)}`}</td><td>${T`${fmt(i.perdeu)} de ${fmt(i.abates)}`}</td><td><small>${esc(tr(i.dica))}</small></td></tr>`).join("")}
    </tbody></table></details>`;
}
// 14/12 (usuário, com a tela do HS3 Atlas de exemplo: "quero algo parecido, não igual, com imagens e ícones do próprio
// jogo"): cada abate do Histórico abre uma ficha própria. Imagens que o mod já exportou (emblema da espécie no Diário,
// etiqueta de licença, arma, munição, cão: /api/abates → figuras). Sem vista de cima nem trajetória da bala (ficam
// para quando houver um modelo 3D bom).
const MED_NOME = { 1: T`Bronze`, 2: T`Prata`, 3: T`Ouro`, 4: T`Platina` };
const MED_CLASSE = { 1: "bronze", 2: "prata", 3: "ouro", 4: "platina" };
let histFicha = null, histFichaScroll = 0;
// no celular quem rola é a página; no computador, o quadro da aba
const rolo = () => (innerWidth <= 820 ? null : document.querySelector(".painel-papel.ativo")) || document.scrollingElement;
function abrirFichaAbate(id, ts) {
  histFichaScroll = rolo().scrollTop || 0;
  histFicha = { id, ts };
  renderHistorico();
  rolo().scrollTop = 0;
}
function fecharFichaAbate() {
  histFicha = null;
  renderHistorico();
  rolo().scrollTop = histFichaScroll;
}
const horaJogo = h => h == null ? "" : `${String(Math.floor(h)).padStart(2, "0")}${idioma === "pt" ? "h" : ":"}${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")}`;
function faGalhada(g) {
  const lados = g ? [g.esq, g.dir].filter(Boolean) : [];
  if (!lados.length) return "";
  const ehGalhada = lados.some(x => x.pontas != null);
  const val = x => x.pontas ?? "?";
  if (ehGalhada) return lados.length === 2 ? T`${val(g.esq)} + ${val(g.dir)} pontas` : T`${val(lados[0])} pontas`;
  return T`Chifres de tamanho ${lados[0].tamanho ?? "?"}`;
}
// 22/12 (usuário aprovou a ficha nova): resumo numa frase, arma uma vez só, tiros lado a lado com a mesma escala de dano,
// a nota da caçada com o motivo deste abate, e "O animal" mais curto.
// O relógio do jogo anda 4 vezes mais rápido: o save guarda segundos do jogo, a tela mostra segundos de verdade.
const FA_ARTIGO = { "Pulmão": T`o pulmão`, "Coração": T`o coração`, "Estômago": T`o estômago`, "Fígado": T`o fígado`, "Coluna": T`a coluna`,
  "Artéria": T`a artéria`, "Cérebro": T`o cérebro`, "Vísceras": T`as vísceras` };
const FA_SEM_VALOR = ["Carne", "Costelas", "Osso", "Ossos"];
const faLista = l => l.length < 2 ? l.join("") : T`${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;
const faOrgaos = t => (t.orgaos_dano || []).map(o => o[0]).filter(n => !FA_SEM_VALOR.includes(n));
const faPegou = t => { const o = faOrgaos(t); return o.length ? T`pegou ${faLista(o.map(n => FA_ARTIGO[n] || tr(n).toLowerCase()))}` : (t.orgaos_dano || []).length ? T`pegou só carne` : ""; };
// o tiro que matou: o de maior dano em órgão. Se nenhum pegou órgão (ou só há um tiro), não marca nada.
function faTiroFatal(tiros) {
  if (tiros.length < 2) return -1;
  const dano = tiros.map(t => (t.orgaos_dano || []).filter(o => !FA_SEM_VALOR.includes(o[0])).reduce((s, o) => s + o[1], 0));
  const m = Math.max(...dano);
  return m > 0 ? dano.indexOf(m) : -1;
}
function faFrase(a, tiros) {
  const s = a.segundos_ate_morte, n = tiros.length;
  if (!n) return "";
  const naHora = s != null && s < 1, voando = tiros[0].estado === "voando";
  const correu = a.andou_m > 0 && !naHora && !voando ? T`correu ${metros(a.andou_m)}` : "";
  const morreu = s == null ? "" : naHora ? T`caiu na hora` : s >= 3600 ? T`foi achado bem depois` : n > 1 ? T`morreu ${tempoMorte(s)} depois do primeiro tiro` : T`morreu em ${tempoMorte(s)}`;
  const fim = faLista([correu, morreu].filter(Boolean));
  const d = tiros[0].distancia_m != null ? metros(tiros[0].distancia_m) : "", p = faPegou(tiros[0]), k = faTiroFatal(tiros);
  const ini = n === 1 ? (d && p ? T`Um tiro de ${d} que ${p}` : d ? T`Um tiro de ${d}` : p ? T`Um tiro que ${p}` : T`Um tiro`)
    : n === 2 ? T`2 tiros: o 1º ${p || T`acertou`}, o 2º ${faPegou(tiros[1]) || T`acertou`}`
      : k >= 0 ? T`${n} tiros: o ${k + 1}º ${faPegou(tiros[k])}` : T`${n} tiros`;
  return `${ini}.${fim ? ` ${fim[0].toUpperCase()}${fim.slice(1)}.` : ""}`;
}
// por que este abate perdeu pontos em cada item da nota
function faMotivo(i, a, tiros) {
  const orgs = [...new Set(tiros.flatMap(faOrgaos))];
  switch (i.item) {
    case "Age": return a.idade_classe ? T`${tr(a.idade_classe).toLowerCase()}: só pontua de adulto jovem em diante` : T`novo demais para pontuar`;
    case "License": return T`sem a licença da espécie`;
    // em ~15 dos abates o jogo tira o ponto com o bicho parado no 1º tiro: ou ele se mexia em outro, ou não dá para saber
    case "Movement": {
      const k = tiros.findIndex(x => x.bicho_ms > 0.3), x = tiros[k];
      if (!x) return T`o jogo contou como em movimento`;
      const como = x.estado ? tr(x.estado) : T`em movimento`, kmh = num1(x.bicho_ms * 3.6);
      return k > 0 ? T`no ${k + 1}º tiro estava ${como} a ${kmh} km/h` : T`estava ${como} a ${kmh} km/h`;
    }
    case "Caliber": return T`${tr(a.calibre_nome) || T`o calibre`} não é indicado para a espécie`;
    case "TimeOfSuffering": return a.segundos_ate_morte == null ? T`demorou a morrer` : a.segundos_ate_morte >= 3600 ? T`foi achado bem depois` : T`levou ${tempoMorte(a.segundos_ate_morte)}; cheio é até 4 s`;
    case "NeededShots": return T`${tiros.length || a.tiros || "2+"} tiros`;
    case "ShotPlacement": if (!orgs.length) return T`só carne e osso`;
      const pegou = T`pegou ${faLista(orgs.map(n => FA_ARTIGO[n] || tr(n).toLowerCase()))}`;
      return orgs.includes("Coração") ? pegou : T`${pegou}; o coração vale 30`;
  }
  return "";
}
function faNotaHtml(a, p, f, tiros) {
  const itens = (p.caca || []).slice().sort((x, y) => (y.max - y.pts) - (x.max - x.pts));
  return `<section class="fa-caixa fa-nota">
    <div class="fa-med ${({ Bronze: "bronze", Prata: "prata", Ouro: "ouro", Platina: "platina" })[f.med_caca_nome] || "nota"}">
      ${faSelo(f.med_caca, Math.round(100 * p.total / (p.max || 1)) + "%")}
      <div><span>${T`Nota da caçada`}</span><b>${T`${num1(p.total)} de ${num1(p.max)}`}</b><small>${[f.med_caca_nome ? esc(tr(f.med_caca_nome)) : "", itens.some(i => i.pts < i.max) ? "" : T`nota cheia`].filter(Boolean).join(" · ")}</small></div></div>
    <ul class="fa-itens">${itens.map(i => { const cheio = i.pts >= i.max; return `<li class="${cheio ? "ok" : i.pts > 0 ? "meio" : "zero"}" title="${esc(tr(i.dica) || "")}"><i aria-hidden="true"></i><span><b>${esc(tr(i.nome))}</b>${cheio ? "" : `<small>${esc(faMotivo(i, a, tiros))}</small>`}</span><em>${num1(i.pts)}/${num1(i.max)}</em></li>`; }).join("")}</ul>
  </section>`;
}
function faArmasHtml(a, tiros, f) {
  const usos = [];
  (tiros.length ? tiros : [{ arma_nome: a.arma_nome, calibre_nome: a.calibre_nome, img_arma: f.arma, img_municao: f.municao }]).forEach(t => {
    const nome = t.arma_nome || a.arma_nome || T`Arma`, cal = t.calibre_nome || (nome === a.arma_nome || !a.arma_nome ? a.calibre_nome : "") || "";
    if (!usos.some(u => u.nome === nome && u.cal === cal)) usos.push({ nome, cal, img: t.img_arma, mun: t.img_municao });
  });
  return usos.map(u => `<div class="fa-arma">
      ${u.img ? `<img class="fa-arma-img" src="${esc(u.img)}" alt="" data-some>` : ""}
      <div class="fa-arma-nome"><b>${esc(u.nome)}</b>${a.tem_luneta && usos.length === 1 ? T`<small>com luneta</small>` : ""}</div>
      ${u.mun || u.cal ? `<div class="fa-mun">${u.mun ? `<img class="fa-mun-img" src="${esc(u.mun)}" alt="" data-some>` : ""}${u.cal ? `<div><b>${esc(tr(u.cal))}</b><small>${T`munição`}</small></div>` : ""}</div>` : ""}
    </div>`).join("");
}
function faTiroHtml(t, i, fatal, maxDano, variasArmas, publica) {
  const lin = (rot, v, sub) => v ? `<div><dt>${rot}</dt><dd>${v}${sub ? ` <small>${sub}</small>` : ""}</dd></div>` : "";
  const orgs = t.orgaos_dano || [];
  return `<article class="fa-tiro${fatal ? " fatal" : ""}">
    <header><b>${T`${t.n || i + 1}º tiro`}${t.distancia_m != null ? ` · ${metros(t.distancia_m)}` : ""}</b>${fatal ? `<span class="fa-fatal">${T`O que matou`}</span>` : ""}</header>
    ${variasArmas ? `<div class="fa-tiro-arma">${esc(t.arma_nome || "")}</div>` : ""}
    ${orgs.length ? `<div class="fa-orgaos">${orgs.map(o => `<span>${imgTag(orgaoTag(o[2]), "", "ic-jogo fa-org-ic")}${esc(tr(o[0]))}</span><div class="fa-barra"><i class="${FA_SEM_VALOR.includes(o[0]) ? "leve" : ""}" style="width:${Math.max(2, Math.round(100 * o[1] / maxDano))}%"></i></div><b>${fmt(o[1])}</b>`).join("")}</div>`
      : (t.orgaos_nome || []).length ? `<div class="fa-tiro-arma">${esc(t.orgaos_nome.map(tr).join(", "))}</div>` : ""}
    <dl class="fa-dados">
      ${lin(T`O bicho`, t.estado ? esc(tr(t.estado)) + (t.bicho_ms > 0.3 ? `, ${num1(t.bicho_ms * 3.6)} km/h` : "") : "")}
      ${lin(T`Ângulo`, t.lado ? esc(tr(t.lado)) : "", t.angulo != null ? `(${t.angulo}°)` : "")}
      ${lin(T`A bala`, t.atravessou == null ? "" : t.atravessou ? T`atravessou` : T`ficou dentro`, [t.penetrou_cm ? T`${Math.round(t.penetrou_cm)} cm no corpo` : "", t.energia_saida_j ? T`saiu com ${fmt(t.energia_saida_j)} J` : ""].filter(Boolean).join(" · "))}
      ${lin(T`Bagos`, t.bagos ? T`${t.bagos} pegaram` : "")}
      ${lin(T`Chegou com`, t.energia_j ? `${fmt(t.energia_j)} J` : "", t.velocidade_ms ? T`a ${fmt(t.velocidade_ms)} m/s` : "")}
      ${lin(publica ? T`Caçador` : T`Você`, t.postura ? `${t.torre ? T`${esc(tr(t.postura))} na torre` : esc(tr(t.postura))}${t.acima_m != null && Math.abs(t.acima_m) >= 1 ? `, ${t.acima_m > 0 ? T`${num1(Math.abs(t.acima_m))} m acima` : T`${num1(Math.abs(t.acima_m))} m abaixo`}` : ""}` : "")}
      ${lin(T`Vento`, t.vento ? (t.vento === "sem vento" ? T`sem vento` : `${num1(t.vento_kmh)} km/h ${esc(tr(t.vento))}`) : "")}
    </dl>
  </article>`;
}
// medalha com a imagem do próprio jogo (tela de abate); sem a imagem, o selo desenhado pelo app
const faSelo = (img, txt) => `${img ? `<img class="fa-med-img" src="${esc(img)}" alt="" data-some="selo">` : ""}<div class="fa-selo" aria-hidden="true"${img ? " hidden" : ""}>${esc(txt)}</div>`;
// o recorde conta a carreira inteira naquela reserva
function faRecordeHtml(a) {
  const r = a.recorde_especie, esp = esc(trMeio(a.especie_nome || ""));
  if (!r || !a.pontos_trofeu) return "";
  const onde = esc(nomeMapa(a.reserva));
  if (r.id === a.id || a.pontos_trofeu >= r.pontos) return `<div class="fa-recorde">${r.n > 1 ? T`É o seu recorde de ${esp} no ${onde}, o maior troféu entre ${r.n} abates.` : T`É o seu primeiro abate com pontos de ${esp} no ${onde}.`}</div>`;
  return `<div class="fa-recorde">${T`Seu recorde no ${onde}`}: <b>${num1(r.pontos)} pts</b>${r.peso_kg ? `, ${num1(r.peso_kg)} kg` : ""}${r.ts ? ` (${quando(r.ts)})` : ""}. ${T`Este ficou a ${num1(r.pontos - a.pontos_trofeu)} pts.`}
    ${r.do_save || !r.ts ? "" : `<button class="btn-papel" data-f="abrirFichaAbate" data-id="${Number(r.id || 0)}" data-ts="${Number(r.ts || 0)}">${T`Abrir o recorde`}</button>`}</div>`;
}
function fichaAbateHtml(a) {
  const f = a.figuras || {}, p = a.pontuacao, med = a.medalha_nivel || 0, tiros = a.tiros_save || [];
  const ml = (f.medalhas && f.medalhas.lista) || [];
  const prox = a.pontos_trofeu ? ml.find(m => m[1] > a.pontos_trofeu) : null;
  const licItem = p ? (p.caca || []).find(i => i.item === "License") : null;
  const chips = [
    faGalhada(a.galhada) ? `<span class="fa-chip">${esc(faGalhada(a.galhada))}</span>` : "",
    a.lendario ? `<span class="fa-chip forte">${T`Pelagem rara`}</span>` : a.pelo && a.pelo.tom && a.pelo.tom !== "comum" ? `<span class="fa-chip">${T`Pelo ${esc(tr(a.pelo.tom))}`}</span>` : "",
  ].filter(Boolean).join("");
  // 19/12: "você no torre" → "você na torre" (o artigo vai junto com o lugar)
  const onde = a.torre === true ? T`na torre` : a.torre === false ? T`no chão` : "";
  const frase = faFrase(a, tiros), fatal = faTiroFatal(tiros);
  const maxDano = Math.max(1, ...tiros.flatMap(t => (t.orgaos_dano || []).map(o => o[1])));
  const variasArmas = new Set(tiros.map(t => t.arma_nome)).size > 1;
  const dado = (rot, v, sub) => v ? `<div class="fa-stat"><span>${rot}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ""}</div>` : "";
  const creditos = p && p.creditos != null ? p.creditos : a.creditos_jogo, xp = p && p.xp != null ? p.xp : a.xp_jogo;
  const extras = [
    licItem ? `<span class="${licItem.pts > 0 ? "" : "ruim"}">${f.licenca ? `<img src="${esc(f.licenca)}" alt="" data-some>` : ""}${licItem.pts > 0 ? T`Com licença` : T`Sem licença`}</span>` : "",
    a.calibre_nome && a.calibre_compativel != null ? `<span class="${a.calibre_compativel ? "" : "ruim"}">${a.calibre_compativel ? T`Calibre certo` : T`Calibre errado`}</span>` : "",
  ].filter(Boolean).join("");
  return `<div class="fa">
  <div class="fa-topo">
    ${a.apelido ? `<button class="btn-papel" data-f="rkVoltar">${T`‹ Voltar`}</button><button class="btn-papel" data-f="rkCacador" data-id="${esc(a.apelido)}">${T`Abates de ${esc(a.apelido)}`}</button><button class="btn-papel" data-f="rkAbrir" data-id="${esc(a.especie)}">${T`Ranking da espécie`}</button>${conta && conta.apelido === a.apelido ? "" : `<button class="btn-papel" data-f="denunciar" data-codigo="${esc(a.codigo)}" data-apelido="${esc(a.apelido)}">${T`Denunciar`}</button>`}`
      : `<button class="btn-papel" data-f="fecharFichaAbate">${T`‹ Histórico`}</button>`}
  </div>
  <section class="fa-cab">
    <div class="fa-id">
      ${f.emblema ? `<img class="fa-emblema" src="${esc(f.emblema)}" alt="" data-some>` : silhueta(a.grupo || "outro", a.especie)}
      <div class="fa-id-txt">
        <div class="fa-sobre">${a.apelido ? T`Ficha do abate de <b>${esc(a.apelido)}</b>` : T`Ficha do abate`}${a.reserva ? ` · ${esc(nomeMapa(a.reserva))}` : ""}</div>
        <h2 class="fa-nome">${esc(trEsp(a.especie_nome) || "Animal")}</h2>
        <div class="fa-resumo">${[a.sexo_nome && a.sexo_nome !== "?" ? tr(a.sexo_nome) : "", tr(a.idade_classe) || "", a.peso_kg ? num1(a.peso_kg) + " kg" : ""].filter(Boolean).map(esc).join(" · ")}</div>
        <div class="fa-quando">${[quando(a.ts), a.id ? T`animal ${a.id}` : ""].filter(Boolean).map(esc).join(" · ")}</div>
        ${chips ? `<div class="fa-chips">${chips}</div>` : ""}
      </div>
    </div>
    ${frase ? `<p class="fa-frase">${esc(frase)}</p>` : ""}
    <div class="fa-mini">
      ${a.hora_jogo != null || a.dia_jogo != null ? `<div><span>${T`No jogo`}</span><b>${[horaJogo(a.hora_jogo), a.dia_jogo != null ? T`dia ${a.dia_jogo}` : ""].filter(Boolean).join(" · ")}</b></div>` : ""}
      ${creditos != null ? `<div><span>${imgTag("Currency.Credits", "", "img-jogo fa-moeda")}${T`Rendeu`}</span><b>$ ${fmt(creditos)}</b></div>` : ""}
      ${xp != null ? `<div><span>${imgTag("Currency.Experience", "", "ic-jogo fa-moeda")}${T`Experiência`}</span><b>${fmt(xp)} XP</b></div>` : ""}
    </div>
  </section>
  <div class="fa-corpo">
    <div class="fa-col">
      ${a.pontos_trofeu ? `<section class="fa-caixa fa-trofeu"><div class="fa-med ${MED_CLASSE[med] || "sem"}">
        ${faSelo(f.med_trofeu, (MED_NOME[med] || "–").toUpperCase())}
        <div><span>${T`Troféu`}</span><b>${num1(a.pontos_trofeu)} pts</b><small>${med ? esc(MED_NOME[med]) : T`Sem medalha`}${prox ? ` · ${T`${esc(tr(prox[0]).toLowerCase())} a partir de ${num1(prox[1])}`}` : f.medalhas && f.medalhas.max ? ` · ${T`máximo ${num1(f.medalhas.max)}`}` : ""}</small></div></div>
        ${faRecordeHtml(a)}</section>` : ""}
      <section class="fa-caixa fa-animal">
        <h3>${T`O animal`}</h3>
        <div class="fa-stats">
          ${dado(T`Genética`, a.genetica != null ? pct(a.genetica) : "")}
          ${dado(T`Potencial`, a.potencial != null ? pct(a.potencial) : "")}
          ${dado(T`Idade`, a.idade_dias ? esc(idadeAnos(a.idade_dias)) : "")}
        </div>
        ${extras ? `<div class="fa-extras">${extras}</div>` : ""}
      </section>
    </div>
    ${p && (p.caca || []).length ? faNotaHtml(a, p, f, tiros) : ""}
  </div>
  <section class="fa-caixa fa-tiros">
    <div class="fa-h3"><h3>${tiros.length > 1 ? T`Os ${tiros.length} tiros` : T`O tiro`}</h3><small>${[!tiros.length && a.distancia_m != null ? metros(a.distancia_m) : "", !tiros.length && a.tiros > 1 ? nTiros(a.tiros) : "", onde ? (a.apelido ? T`caçador ${onde}` : T`você ${onde}`) : ""].filter(Boolean).map(esc).join(" · ")}</small></div>
    ${faArmasHtml(a, tiros, f)}
    ${tiros.length ? `<div class="fa-lado">${tiros.map((t, i) => faTiroHtml(t, i, i === fatal, maxDano, variasArmas, !!a.apelido)).join("")}</div>`
      : `${(a.orgaos_nome || []).length ? `<div><b>${esc(a.orgaos_nome.map(tr).join(", "))}</b>${a.vital ? " (vital)" : ""}</div>` : ""}<p class="item-sub">${a.apelido ? T`${esc(a.apelido)} ainda não abriu a ficha completa para os outros. Por isso faltam o vento, o horário do jogo e o detalhe de cada tiro.` : T`Os detalhes de cada tiro aparecem quando o jogo salvar este abate.`}</p>`}
  </section>
</div>`;
}
function renderHistorico() {
  const el = $("cac-historico");
  if (histFicha) {
    const a = histAbates.find(x => x.ts === histFicha.ts && x.id === histFicha.id);
    if (a) { el.innerHTML = fichaAbateHtml(a); return; }
    histFicha = null;
  }
  const especies = [...new Set(histAbates.map(a => a.especie_nome || a.grupo_nome).filter(Boolean))].sort((x, y) => trEsp(x).localeCompare(trEsp(y), LOC));
  const reservas = [...new Set(histAbates.map(a => a.reserva).filter(Boolean))];
  const f = histFiltro, txt = f.txt.trim().toLowerCase();
  const lista = histAbates.filter(a => (!f.esp || (a.especie_nome || a.grupo_nome) === f.esp) && (!f.res || a.reserva === f.res)
    && (!txt || JSON.stringify([a.especie_nome, a.arma_nome, a.calibre_nome, a.orgaos_nome, a.sexo_nome, tr(a.especie_nome), tr(a.calibre_nome), (a.orgaos_nome || []).map(tr), tr(a.sexo_nome)]).toLowerCase().includes(txt)));
  const card = a => `<button type="button" class="hist-i hist-btn" data-f="abrirFichaAbate" data-id="${Number(a.id || 0)}" data-ts="${Number(a.ts || 0)}">
    ${a.figuras && a.figuras.emblema ? `<img class="hist-emb" src="${esc(a.figuras.emblema)}" alt="" loading="lazy" data-some>` : silhueta(a.grupo || "outro", a.especie)}<span class="hist-nome"><b>${esc(trEsp(a.especie_nome) || "Animal")}</b>
      <small>${[a.sexo_nome && a.sexo_nome !== "?" ? tr(a.sexo_nome) : "", tr(a.idade_classe) || "", a.peso_kg ? num1(a.peso_kg) + " kg" : "", a.pontos_trofeu ? num1(a.pontos_trofeu) + " pts" : "", metros(a.distancia_m)].filter(x => x && x !== "–").map(esc).join(" · ")}</small>
      <small>${[a.arma_nome, tr(a.calibre_nome), a.tiros > 1 ? nTiros(a.tiros) : "", a.hora_jogo != null ? T`${horaJogo(a.hora_jogo)} no jogo` : ""].filter(Boolean).map(esc).join(" · ")}</small></span>
      ${a.medalha_nivel ? `<span class="med-selo ${MED_CLASSE[a.medalha_nivel] || ""}">${esc(MED_NOME[a.medalha_nivel] || "")}</span>` : ""}
      <span class="hist-quando">${quando(a.ts)}${a.dia_jogo != null ? `<small>${T`dia ${a.dia_jogo}`}</small>` : ""}</span></button>`;
  el.innerHTML = `${pontuacaoResumoHtml()}<div class="hist-filtros">
      <select data-m="histEsp"><option value="">${T`Todas as espécies`}</option>${especies.map(e => `<option value="${esc(e)}" ${e === f.esp ? "selected" : ""}>${esc(trEsp(e))}</option>`).join("")}</select>
      <select data-m="histRes"><option value="">${T`Todas as reservas`}</option>${reservas.map(r => `<option value="${esc(r)}" ${r === f.res ? "selected" : ""}>${esc(nomeMapa(r))}</option>`).join("")}</select>
      <input placeholder="${T`Buscar arma, órgão…`}" value="${esc(f.txt)}" data-m="histTxt">
      <span class="hist-n">${T`${lista.length} de ${histAbates.length} abates`}</span></div>
    ${lista.length ? `<div class="hist-lista">${lista.slice(0, histVer).map(card).join("")}</div>` : `<p class="vazio">${T`Nenhum abate com esse filtro.`}</p>`}
    ${lista.length > histVer ? `<button class="btn-papel hist-mais" data-f="histMais">${T`Mostrar mais (${lista.length - histVer})`}</button>` : ""}`;
  const i = el.querySelector(".hist-filtros input");
  if (i && txt) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

