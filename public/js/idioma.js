"use strict";
// Idiomas: português (o do código), espanhol e inglês. T`texto ${valor}` procura a tradução pela frase em português, com {0}, {1}…
// no lugar dos valores; sem tradução, sai em português. O dicionário vem antes das telas, por isso este arquivo carrega as outras.
const IDIOMAS = { pt: ["Português (Brasil)", "pt-BR", "PT"], es: ["Español", "es", "ES"], en: ["English", "en-US", "EN"] };
const DIC = {}, FRASES = [];
const idioma = (() => {
  const ok = v => (Object.hasOwn(IDIOMAS, v || "") ? v : null);
  let g = null;
  try {
    const u = ok(new URLSearchParams(location.search).get("lang"));       // …/?lang=en: link já no idioma, para mandar a alguém
    if (u) { localStorage.setItem("hs3pr_idioma", u); history.replaceState(null, "", location.pathname + location.hash); }
    g = u || ok(localStorage.getItem("hs3pr_idioma"));
  } catch { /* sem guarda no navegador */ }
  return g || (navigator.languages || [navigator.language || "pt"]).map(l => ok(String(l).slice(0, 2).toLowerCase())).find(Boolean) || "en";
})();
const LOC = IDIOMAS[idioma][1];
const comValores = (t, v) => t.replace(/\{(\d+)\}/g, (_, i) => v[i] ?? "");
function T(s, ...v) {
  const chave = s.reduce((t, p, i) => t + (i ? `{${i - 1}}` : "") + p, "").replace(/\s+/g, " ");
  return comValores(DIC[chave] ?? chave, v);
}
/** traduz um texto inteiro que veio de fora (servidor ou save): nome de espécie, órgão, erro… */
const tr = t => (typeof t === "string" && Object.hasOwn(DIC, t) ? DIC[t] : t);
const cap = t => (t ? t[0].toUpperCase() + t.slice(1) : t);
/** nome de espécie como título; no meio da frase use trMeio */
const trEsp = t => cap(tr(t));
let porMinuscula = null;
function trMeio(t) {
  if (idioma === "pt") return t;
  porMinuscula ??= new Map(Object.keys(DIC).map(k => [k.toLowerCase(), k]));
  return tr(porMinuscula.get(String(t).toLowerCase()) ?? t);
}
const numPt = t => Number(String(t).replaceAll(".", "").replace(",", ".")).toLocaleString(LOC);

// Frases prontas do Jornal e da Linha do tempo: o save é lido em português e a frase chega montada. Aqui ela é desmontada e remontada.
const FR_ABATE = /^(.+?) (macho|fêmea)(?: a ([\d.]+) m)?(?:, às (\d+)h(\d\d))?(?: · ([\d.,]+) pts(?: \((\w+)\))?)?( · um tiro só)?(?:, no (Texas|Colorado)\.)?$/;
let frasesRx = null;
function trFrase(t) {
  if (idioma === "pt" || !t) return t;
  if (Object.hasOwn(DIC, t)) return DIC[t];
  const a = FR_ABATE.exec(t);
  if (a) {
    const [, esp, sexo, dist, h, m, pts, med, um, onde] = a;
    return `${cap(trMeio(esp))} (${tr(sexo)})${dist ? ", " + numPt(dist) + " m" : ""}${h ? `, ${h}:${m}` : ""}${pts ? ` · ${numPt(pts)} pts${med ? ` (${tr(med)})` : ""}` : ""}${um ? " · " + tr("um tiro só") : ""}${onde ? ` · ${onde}` : ""}`;
  }
  frasesRx ??= FRASES.map(k => [k, new RegExp("^" + k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d\}/g, "(.+?)") + "$")]);
  for (const [k, rx] of frasesRx) {
    const x = rx.exec(t);
    if (x) return cap(comValores(DIC[k] ?? k, x.slice(1).map(v => (/^\d[\d.,]*$/.test(v) ? numPt(v) : trMeio(v)))));
  }
  return t;
}
function trocarIdioma(id) {
  if (!Object.hasOwn(IDIOMAS, id)) return;
  try { localStorage.setItem("hs3pr_idioma", id); sessionStorage.setItem("hs3pr_aba", document.body.dataset.aba || ""); } catch { /* sem guarda */ }
  location.reload();
}

document.documentElement.lang = LOC;
(() => {
  const telas = ["util", "base", "visuais", "abates", "telas", "reserva", "ranking", "competicoes", "desafios", "envio", "app"];
  for (const s of [...(idioma === "pt" ? [] : [`idiomas/${idioma}`]), ...telas]) {
    const e = document.createElement("script");
    e.src = `/js/${s}.js`;
    e.async = false;                       // carregam juntas, rodam nesta ordem
    document.body.append(e);
  }
})();
