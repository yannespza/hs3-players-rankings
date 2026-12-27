// Histórico de abates e ficha do abate, trazidos do Painel do Caçador HS3 (mesmo desenho).
"use strict";
let histAbates = [], histVer = 60, histFiltro = { esp: "", res: "", txt: "" };
// 22/12: o save guarda segundos do relógio do jogo, que anda 4 vezes mais rápido; aqui sai o tempo de verdade
const segReais = t => t == null ? null : t / 4;
const tempoMorte = t => { const s = segReais(t); return s == null ? "" : t >= 3600 ? (t < 86400 ? `${Math.round(t / 3600)} h do jogo (achado depois)` : "mais de 1 dia do jogo (achado depois)") : s < 90 ? `${Math.max(1, Math.round(s))} s` : `${Math.round(s / 60)} min`; };
const num1 = v => v == null ? "–" : (Math.round(v * 10) / 10).toString().replace(".", ",");
let ptResumo = null;
function pontuacaoResumoHtml() {
  const r = ptResumo;
  if (!r || !r.itens || !r.itens.length) return "";
  const perde = r.itens.filter(i => i.perda > 0.05);
  return `<details class="pt-resumo"><summary><b>Onde você perde pontos na nota da caçada</b> <small>(${fmt(r.abates)} abates da carreira)</small></summary>
    <table class="tabela"><thead><tr><th>Item</th><th>Sua média</th><th>Perdeu ponto em</th><th>Como pontua</th></tr></thead><tbody>
    ${(perde.length ? perde : r.itens).map(i => `<tr><td><b>${esc(i.nome)}</b></td><td>${num1(i.media)} de ${num1(i.max)}</td><td>${fmt(i.perdeu)} de ${fmt(i.abates)}</td><td><small>${esc(i.dica)}</small></td></tr>`).join("")}
    </tbody></table></details>`;
}
// 14/12 (usuário, com a tela do HS3 Atlas de exemplo: "quero algo parecido, não igual, com imagens e ícones do próprio
// jogo"): cada abate do Histórico abre uma ficha própria. Imagens que o mod já exportou (emblema da espécie no Diário,
// etiqueta de licença, arma, munição, cão: /api/abates → figuras). Sem vista de cima nem trajetória da bala (ficam
// para quando houver um modelo 3D bom).
const MED_NOME = { 1: "Bronze", 2: "Prata", 3: "Ouro", 4: "Platina" };
const MED_CLASSE = { 1: "bronze", 2: "prata", 3: "ouro", 4: "platina" };
let histFicha = null, histFichaScroll = 0;
const rolo = () => document.querySelector(".painel-papel.ativo") || document.scrollingElement;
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
const horaJogo = h => h == null ? "" : `${String(Math.floor(h)).padStart(2, "0")}h${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")}`;
function faGalhada(g) {
  const lados = g ? [g.esq, g.dir].filter(Boolean) : [];
  if (!lados.length) return "";
  const ehGalhada = lados.some(x => x.pontas != null);
  const val = x => ehGalhada ? (x.pontas != null ? x.pontas : "?") : (x.tamanho != null ? `tamanho ${x.tamanho}` : "?");
  if (ehGalhada) return lados.length === 2 ? `${val(g.esq)} + ${val(g.dir)} pontas` : `${val(lados[0])} pontas`;
  return `Chifres ${val(lados[0])}`;
}
// 22/12 (usuário aprovou a ficha nova): resumo numa frase, arma uma vez só, tiros lado a lado com a mesma escala de dano,
// a nota da caçada com o motivo deste abate, e "O animal" mais curto.
// O relógio do jogo anda 4 vezes mais rápido: o save guarda segundos do jogo, a tela mostra segundos de verdade.
const FA_ARTIGO = { "Pulmão": "o pulmão", "Coração": "o coração", "Estômago": "o estômago", "Fígado": "o fígado", "Coluna": "a coluna",
  "Artéria": "a artéria", "Cérebro": "o cérebro", "Vísceras": "as vísceras" };
const FA_SEM_VALOR = ["Carne", "Costelas", "Osso", "Ossos"];
const faLista = l => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;
const faOrgaos = t => (t.orgaos_dano || []).map(o => o[0]).filter(n => !FA_SEM_VALOR.includes(n));
const faPegou = t => { const o = faOrgaos(t); return o.length ? "pegou " + faLista(o.map(n => FA_ARTIGO[n] || n.toLowerCase())) : (t.orgaos_dano || []).length ? "pegou só carne" : ""; };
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
  const correu = a.andou_m > 0 && !naHora && !voando ? `correu ${metros(a.andou_m)}` : "";
  const morreu = s == null ? "" : naHora ? "caiu na hora" : s >= 3600 ? "foi achado bem depois" : `morreu ${n > 1 ? `${tempoMorte(s)} depois do primeiro tiro` : `em ${tempoMorte(s)}`}`;
  const fim = faLista([correu, morreu].filter(Boolean));
  const dist = tiros[0].distancia_m != null ? ` de ${metros(tiros[0].distancia_m)}` : "";
  const ini = n === 1 ? `Um tiro${dist}${faPegou(tiros[0]) ? ` que ${faPegou(tiros[0])}` : ""}`
    : n === 2 ? `2 tiros: ${tiros.map((t, i) => [`o ${i + 1}º`, faPegou(t) || "acertou"].join(" ")).join(", ")}`
      : `${n} tiros${(k => k >= 0 ? `: o ${k + 1}º ${faPegou(tiros[k])}` : "")(faTiroFatal(tiros))}`;
  return `${ini}.${fim ? ` ${fim[0].toUpperCase()}${fim.slice(1)}.` : ""}`;
}
// por que este abate perdeu pontos em cada item da nota
function faMotivo(i, a, tiros) {
  const orgs = [...new Set(tiros.flatMap(faOrgaos))];
  switch (i.item) {
    case "Age": return a.idade_classe ? `${a.idade_classe.toLowerCase()}: só pontua de adulto jovem em diante` : "novo demais para pontuar";
    case "License": return "sem a licença da espécie";
    // em ~15 dos abates o jogo tira o ponto com o bicho parado no 1º tiro: ou ele se mexia em outro, ou não dá para saber
    case "Movement": {
      const k = tiros.findIndex(x => x.bicho_ms > 0.3), x = tiros[k];
      return x ? `${k > 0 ? `no ${k + 1}º tiro ` : ""}estava ${x.estado || "em movimento"} a ${num1(x.bicho_ms * 3.6)} km/h` : "o jogo contou como em movimento";
    }
    case "Caliber": return `${a.calibre_nome || "o calibre"} não é indicado para a espécie`;
    case "TimeOfSuffering": return a.segundos_ate_morte == null ? "demorou a morrer" : a.segundos_ate_morte >= 3600 ? "foi achado bem depois" : `levou ${tempoMorte(a.segundos_ate_morte)}; cheio é até 4 s`;
    case "NeededShots": return `${tiros.length || a.tiros || "mais de 1"} tiros`;
    case "ShotPlacement": return orgs.length ? `pegou ${faLista(orgs.map(n => FA_ARTIGO[n] || n.toLowerCase()))}${orgs.includes("Coração") ? "" : "; o coração vale 30"}` : "só carne e osso";
  }
  return "";
}
function faNotaHtml(a, p, f, tiros) {
  const itens = (p.caca || []).slice().sort((x, y) => (y.max - y.pts) - (x.max - x.pts));
  return `<section class="fa-caixa fa-nota">
    <div class="fa-med ${({ Bronze: "bronze", Prata: "prata", Ouro: "ouro", Platina: "platina" })[f.med_caca_nome] || "nota"}">
      ${faSelo(f.med_caca, Math.round(100 * p.total / (p.max || 1)) + "%")}
      <div><span>Nota da caçada</span><b>${num1(p.total)} de ${num1(p.max)}</b><small>${f.med_caca_nome ? esc(f.med_caca_nome) : ""}${itens.some(i => i.pts < i.max) ? "" : `${f.med_caca_nome ? " · " : ""}nota cheia`}</small></div></div>
    <ul class="fa-itens">${itens.map(i => { const cheio = i.pts >= i.max; return `<li class="${cheio ? "ok" : i.pts > 0 ? "meio" : "zero"}" title="${esc(i.dica || "")}"><i aria-hidden="true"></i><span><b>${esc(i.nome)}</b>${cheio ? "" : `<small>${esc(faMotivo(i, a, tiros))}</small>`}</span><em>${num1(i.pts)}/${num1(i.max)}</em></li>`; }).join("")}</ul>
  </section>`;
}
function faArmasHtml(a, tiros, f) {
  const usos = [];
  (tiros.length ? tiros : [{ arma_nome: a.arma_nome, calibre_nome: a.calibre_nome, img_arma: f.arma, img_municao: f.municao }]).forEach(t => {
    const nome = t.arma_nome || a.arma_nome || "Arma", cal = t.calibre_nome || (nome === a.arma_nome || !a.arma_nome ? a.calibre_nome : "") || "";
    if (!usos.some(u => u.nome === nome && u.cal === cal)) usos.push({ nome, cal, img: t.img_arma, mun: t.img_municao });
  });
  return usos.map(u => `<div class="fa-arma">
      ${u.img ? `<img class="fa-arma-img" src="${esc(u.img)}" alt="" data-some>` : ""}
      <div class="fa-arma-nome"><b>${esc(u.nome)}</b>${a.tem_luneta && usos.length === 1 ? "<small>com luneta</small>" : ""}</div>
      ${u.mun || u.cal ? `<div class="fa-mun">${u.mun ? `<img class="fa-mun-img" src="${esc(u.mun)}" alt="" data-some>` : ""}${u.cal ? `<div><b>${esc(u.cal)}</b><small>munição</small></div>` : ""}</div>` : ""}
    </div>`).join("");
}
function faTiroHtml(t, i, fatal, maxDano, variasArmas, publica) {
  const lin = (rot, v, sub) => v ? `<div><dt>${rot}</dt><dd>${v}${sub ? ` <small>${sub}</small>` : ""}</dd></div>` : "";
  const orgs = t.orgaos_dano || [];
  return `<article class="fa-tiro${fatal ? " fatal" : ""}">
    <header><b>${t.n || i + 1}º tiro${t.distancia_m != null ? ` · ${metros(t.distancia_m)}` : ""}</b>${fatal ? `<span class="fa-fatal">O que matou</span>` : ""}</header>
    ${variasArmas ? `<div class="fa-tiro-arma">${esc(t.arma_nome || "")}</div>` : ""}
    ${orgs.length ? `<div class="fa-orgaos">${orgs.map(o => `<span>${imgTag(orgaoTag(o[2]), "", "ic-jogo fa-org-ic")}${esc(o[0])}</span><div class="fa-barra"><i class="${FA_SEM_VALOR.includes(o[0]) ? "leve" : ""}" style="width:${Math.max(2, Math.round(100 * o[1] / maxDano))}%"></i></div><b>${fmt(o[1])}</b>`).join("")}</div>`
      : (t.orgaos_nome || []).length ? `<div class="fa-tiro-arma">${esc(t.orgaos_nome.join(", "))}</div>` : ""}
    <dl class="fa-dados">
      ${lin("O bicho", t.estado ? esc(t.estado) + (t.bicho_ms > 0.3 ? `, ${num1(t.bicho_ms * 3.6)} km/h` : "") : "")}
      ${lin("Ângulo", t.lado ? esc(t.lado) : "", t.angulo != null ? `(${t.angulo}°)` : "")}
      ${lin("A bala", t.atravessou == null ? "" : t.atravessou ? "atravessou" : "ficou dentro", [t.penetrou_cm ? `${Math.round(t.penetrou_cm)} cm no corpo` : "", t.energia_saida_j ? `saiu com ${fmt(t.energia_saida_j)} J` : ""].filter(Boolean).join(" · "))}
      ${lin("Bagos", t.bagos ? `${t.bagos} pegaram` : "")}
      ${lin("Chegou com", t.energia_j ? `${fmt(t.energia_j)} J` : "", t.velocidade_ms ? `a ${fmt(t.velocidade_ms)} m/s` : "")}
      ${lin(publica ? "Caçador" : "Você", t.postura ? `${esc(t.postura)}${t.torre ? " na torre" : ""}${t.acima_m != null && Math.abs(t.acima_m) >= 1 ? `, ${num1(Math.abs(t.acima_m))} m ${t.acima_m > 0 ? "acima" : "abaixo"}` : ""}` : "")}
      ${lin("Vento", t.vento ? (t.vento === "sem vento" ? "sem vento" : `${num1(t.vento_kmh)} km/h ${esc(t.vento)}`) : "")}
    </dl>
  </article>`;
}
// medalha com a imagem do próprio jogo (tela de abate); sem a imagem, o selo desenhado pelo app
const faSelo = (img, txt) => `${img ? `<img class="fa-med-img" src="${esc(img)}" alt="" data-some="selo">` : ""}<div class="fa-selo" aria-hidden="true"${img ? " hidden" : ""}>${esc(txt)}</div>`;
// o recorde conta a carreira inteira naquela reserva
function faRecordeHtml(a) {
  const r = a.recorde_especie, esp = esc(a.especie_nome || "espécie");
  if (!r || !a.pontos_trofeu) return "";
  const onde = a.reserva ? ` no ${esc(nomeMapa(a.reserva))}` : "";
  if (r.id === a.id || a.pontos_trofeu >= r.pontos) return `<div class="fa-recorde">${r.n > 1 ? `É o seu recorde de ${esp}${onde}, o maior troféu entre ${r.n} abates.` : `É o seu primeiro ${esp} com pontos${onde}.`}</div>`;
  return `<div class="fa-recorde">Seu recorde${onde}: <b>${num1(r.pontos)} pts</b>${r.peso_kg ? `, ${num1(r.peso_kg)} kg` : ""}${r.do_save ? " (de antes do app)" : r.ts ? ` (${quando(r.ts)})` : ""}. Este ficou a ${num1(r.pontos - a.pontos_trofeu)} pts.
    ${r.do_save || !r.ts ? "" : `<button class="btn-papel" data-f="abrirFichaAbate" data-id="${Number(r.id || 0)}" data-ts="${Number(r.ts || 0)}">Abrir o recorde</button>`}</div>`;
}
function fichaAbateHtml(a) {
  const f = a.figuras || {}, p = a.pontuacao, med = a.medalha_nivel || 0, tiros = a.tiros_save || [];
  const ml = (f.medalhas && f.medalhas.lista) || [];
  const prox = a.pontos_trofeu ? ml.find(m => m[1] > a.pontos_trofeu) : null;
  const licItem = p ? (p.caca || []).find(i => i.item === "License") : null;
  const chips = [
    a.rank_reserva ? `<span class="fa-chip forte">${a.rank_reserva.posicao}º melhor macho da reserva (de ${a.rank_reserva.de})</span>` : "",
    faGalhada(a.galhada) ? `<span class="fa-chip">${esc(faGalhada(a.galhada))}</span>` : "",
    a.lendario ? `<span class="fa-chip forte">Pelagem rara</span>` : a.pelo && a.pelo.tom && a.pelo.tom !== "comum" ? `<span class="fa-chip">Pelo ${esc(a.pelo.tom)}</span>` : "",
    a.multa_fiscal ? `<span class="fa-chip ruim">Multa do fiscal $${fmt(a.multa_fiscal.valor)}</span>` : "",
  ].filter(Boolean).join("");
  // 19/12: "você no torre" → "você na torre" (o artigo vai junto com o lugar)
  const onde = ({ torre: "na torre", esconderijo: "no esconderijo", estrutura: "na estrutura de caça" })[a.estrutura_tipo] || (a.torre === false ? "no chão" : "");
  const frase = faFrase(a, tiros), fatal = faTiroFatal(tiros);
  const maxDano = Math.max(1, ...tiros.flatMap(t => (t.orgaos_dano || []).map(o => o[1])));
  const variasArmas = new Set(tiros.map(t => t.arma_nome)).size > 1;
  const ci = a.censo_info, vida = ci && ci.vida && ci.vida.dias_jogo;
  const dado = (rot, v, sub) => v ? `<div class="fa-stat"><span>${rot}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ""}</div>` : "";
  const creditos = p && p.creditos != null ? p.creditos : a.creditos_jogo, xp = p && p.xp != null ? p.xp : a.xp_jogo;
  const extras = [
    a.clima ? `<span>${esc(a.clima)}</span>` : "",
    licItem ? `<span class="${licItem.pts > 0 ? "" : "ruim"}">${f.licenca ? `<img src="${esc(f.licenca)}" alt="" data-some>` : ""}${licItem.pts > 0 ? "Com licença" : "Sem licença"}</span>` : "",
    a.calibre_nome && a.calibre_compativel != null ? `<span class="${a.calibre_compativel ? "" : "ruim"}">Calibre ${a.calibre_compativel ? "certo" : "errado"}</span>` : "",
    a.cao && a.cao.nome ? `<span title="${esc(f.cao_raca || "")}">${f.cao ? `<img src="${esc(f.cao)}" alt="" data-some>` : ""}${a.caes && a.caes.length > 1 ? "Com os cães " + esc(a.caes.map(c => c.nome).join(" e ")) : "Com o cão " + esc(a.cao.nome)}</span>` : "",
  ].filter(Boolean).join("");
  return `<div class="fa">
  <div class="fa-topo">
    ${a.apelido ? `<button class="btn-papel" data-f="rkVoltar">‹ Voltar</button><button class="btn-papel" data-f="rkCacador" data-id="${esc(a.apelido)}">Abates de ${esc(a.apelido)}</button><button class="btn-papel" data-f="rkAbrir" data-id="${esc(a.especie)}">Ranking da espécie</button>${conta && conta.apelido === a.apelido ? "" : `<button class="btn-papel" data-f="denunciar" data-codigo="${esc(a.codigo)}" data-apelido="${esc(a.apelido)}">Denunciar</button>`}`
      : `<button class="btn-papel" data-f="fecharFichaAbate">‹ Histórico</button>`}
  </div>
  <section class="fa-cab">
    <div class="fa-id">
      ${f.emblema ? `<img class="fa-emblema" src="${esc(f.emblema)}" alt="" data-some>` : silhueta(a.grupo || "outro", a.especie)}
      <div class="fa-id-txt">
        <div class="fa-sobre">Ficha do abate${a.apelido ? ` de <b>${esc(a.apelido)}</b>` : ""}${a.reserva ? ` · ${esc(nomeMapa(a.reserva))}` : ""}</div>
        <h2 class="fa-nome">${esc(a.especie_nome || a.grupo_nome || "Animal")}</h2>
        <div class="fa-resumo">${[a.sexo_nome && a.sexo_nome !== "?" ? a.sexo_nome : "", a.idade_classe || "", a.peso_kg ? num1(a.peso_kg) + " kg" : ""].filter(Boolean).map(esc).join(" · ")}</div>
        <div class="fa-quando">${[quando(a.ts), a.id ? `animal ${a.id}` : "", a.acao_nome ? a.acao_nome.toLowerCase() : ""].filter(Boolean).map(esc).join(" · ")}</div>
        ${chips ? `<div class="fa-chips">${chips}</div>` : ""}
      </div>
    </div>
    ${frase ? `<p class="fa-frase">${esc(frase)}</p>` : ""}
    <div class="fa-mini">
      ${a.hora_jogo != null || a.dia_jogo != null ? `<div><span>No jogo</span><b>${[horaJogo(a.hora_jogo), a.dia_jogo != null ? `dia ${a.dia_jogo}` : ""].filter(Boolean).join(" · ")}</b></div>` : ""}
      ${creditos != null ? `<div><span>${imgTag("Currency.Credits", "", "img-jogo fa-moeda")}Rendeu</span><b>$ ${fmt(creditos)}</b></div>` : ""}
      ${xp != null ? `<div><span>${imgTag("Currency.Experience", "", "ic-jogo fa-moeda")}Experiência</span><b>${fmt(xp)} XP</b></div>` : ""}
      ${a.nota_manejo ? `<div><span>Manejo</span><b class="${a.nota_manejo.pontos < 0 ? "ruim" : a.nota_manejo.pontos > 0 ? "bom" : ""}">${a.nota_manejo.pontos > 0 ? "+" : ""}${a.nota_manejo.pontos} ponto${Math.abs(a.nota_manejo.pontos) === 1 ? "" : "s"}</b>${(a.nota_manejo.motivos || []).length ? `<small>${esc(a.nota_manejo.motivos.map(m => m.replace(/^[+-]?\d+ /, "")).join(" · "))}</small>` : ""}</div>` : ""}
    </div>
  </section>
  <div class="fa-corpo">
    <div class="fa-col">
      ${a.pontos_trofeu ? `<section class="fa-caixa fa-trofeu"><div class="fa-med ${MED_CLASSE[med] || "sem"}">
        ${faSelo(f.med_trofeu, (MED_NOME[med] || "–").toUpperCase())}
        <div><span>Troféu</span><b>${num1(a.pontos_trofeu)} pts</b><small>${med ? esc(MED_NOME[med]) : "Sem medalha"}${prox ? ` · ${esc(prox[0].toLowerCase())} a partir de ${num1(prox[1])}` : f.medalhas && f.medalhas.max ? ` · máximo ${num1(f.medalhas.max)}` : ""}</small></div></div>
        ${faRecordeHtml(a)}</section>` : ""}
      <section class="fa-caixa fa-animal">
        <h3>O animal</h3>
        <div class="fa-stats">
          ${dado("Genética", a.genetica != null ? pct(a.genetica) : "")}
          ${dado("Potencial", a.potencial != null ? pct(a.potencial) : "")}
          ${dado("Bando", ci ? `${ci.n} animais` : "", ci ? `${ci.machos} ♂ · ${ci.femeas} ♀` : "")}
          ${dado("Idade", a.idade_dias ? esc(idadeAnos(a.idade_dias)) : "", vida != null ? `viveria mais ${num1(vida)} dia${vida === 1 ? "" : "s"} do jogo` : "")}
        </div>
        ${extras ? `<div class="fa-extras">${extras}</div>` : ""}
        ${a.multa_fiscal ? `<div class="fa-manejo ruim"><b>Multa do fiscal $${fmt(a.multa_fiscal.valor)}:</b> ${esc(a.multa_fiscal.motivo)}</div>` : ""}
      </section>
    </div>
    ${p && (p.caca || []).length ? faNotaHtml(a, p, f, tiros) : ""}
  </div>
  <section class="fa-caixa fa-tiros">
    <div class="fa-h3"><h3>${tiros.length > 1 ? `Os ${tiros.length} tiros` : "O tiro"}</h3><small>${[!tiros.length && a.distancia_m != null ? metros(a.distancia_m) : "", !tiros.length && a.tiros > 1 ? `${a.tiros} tiros` : "", onde ? `${a.apelido ? "caçador" : "você"} ${onde}` : ""].filter(Boolean).map(esc).join(" · ")}</small></div>
    ${faArmasHtml(a, tiros, f)}
    ${tiros.length ? `<div class="fa-lado">${tiros.map((t, i) => faTiroHtml(t, i, i === fatal, maxDano, variasArmas, !!a.apelido)).join("")}</div>`
      : `${(a.orgaos_nome || []).length ? `<div><b>${esc(a.orgaos_nome.join(", "))}</b>${a.vital ? " (vital)" : ""}</div>` : ""}<p class="item-sub">${a.apelido ? `${esc(a.apelido)} ainda não abriu a ficha completa para os outros. Por isso faltam o vento, o horário do jogo e o detalhe de cada tiro.` : "Os detalhes de cada tiro aparecem quando o jogo salvar este abate."}</p>`}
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
  const especies = [...new Set(histAbates.map(a => a.especie_nome || a.grupo_nome).filter(Boolean))].sort();
  const reservas = [...new Set(histAbates.map(a => a.reserva).filter(Boolean))];
  const f = histFiltro, txt = f.txt.trim().toLowerCase();
  const lista = histAbates.filter(a => (!f.esp || (a.especie_nome || a.grupo_nome) === f.esp) && (!f.res || a.reserva === f.res)
    && (!txt || JSON.stringify([a.especie_nome, a.arma_nome, a.calibre_nome, a.orgaos_nome, a.sexo_nome]).toLowerCase().includes(txt)));
  const card = a => `<button type="button" class="hist-i hist-btn" data-f="abrirFichaAbate" data-id="${Number(a.id || 0)}" data-ts="${Number(a.ts || 0)}">
    ${a.figuras && a.figuras.emblema ? `<img class="hist-emb" src="${esc(a.figuras.emblema)}" alt="" loading="lazy" data-some>` : silhueta(a.grupo || "outro", a.especie)}<span class="hist-nome"><b>${esc(a.especie_nome || a.grupo_nome || "Animal")}</b>
      <small>${[a.sexo_nome && a.sexo_nome !== "?" ? a.sexo_nome : "", a.idade_classe || "", a.peso_kg ? num1(a.peso_kg) + " kg" : "", a.pontos_trofeu ? num1(a.pontos_trofeu) + " pts" : "", metros(a.distancia_m)].filter(x => x && x !== "–").map(esc).join(" · ")}</small>
      <small>${[a.arma_nome, a.calibre_nome, a.tiros > 1 ? `${a.tiros} tiros` : "", a.hora_jogo != null ? `${horaJogo(a.hora_jogo)} no jogo` : ""].filter(Boolean).map(esc).join(" · ")}</small></span>
      ${a.medalha_nivel ? `<span class="med-selo ${MED_CLASSE[a.medalha_nivel] || ""}">${esc(MED_NOME[a.medalha_nivel] || "")}</span>` : ""}
      <span class="hist-quando">${quando(a.ts)}${a.dia_jogo != null ? `<small>dia ${a.dia_jogo}</small>` : ""}</span></button>`;
  el.innerHTML = `${pontuacaoResumoHtml()}<div class="hist-filtros">
      <select data-m="histEsp"><option value="">Todas as espécies</option>${especies.map(e => `<option ${e === f.esp ? "selected" : ""}>${esc(e)}</option>`).join("")}</select>
      <select data-m="histRes"><option value="">Todas as reservas</option>${reservas.map(r => `<option value="${esc(r)}" ${r === f.res ? "selected" : ""}>${esc(nomeMapa(r))}</option>`).join("")}</select>
      <input placeholder="Buscar arma, órgão…" value="${esc(f.txt)}" data-m="histTxt">
      <span class="hist-n">${lista.length} de ${histAbates.length} abate${histAbates.length === 1 ? "" : "s"}</span></div>
    ${lista.length ? `<div class="hist-lista">${lista.slice(0, histVer).map(card).join("")}</div>` : `<p class="vazio">Nenhum abate com esse filtro.</p>`}
    ${lista.length > histVer ? `<button class="btn-papel hist-mais" data-f="histMais">Mostrar mais (${lista.length - histVer})</button>` : ""}`;
  const i = el.querySelector(".hist-filtros input");
  if (i && txt) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

