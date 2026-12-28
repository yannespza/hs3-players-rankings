"use strict";
const $ = (id) => document.getElementById(id);
const fmt = (n) => (n === null || n === undefined) ? "–" : Number(n).toLocaleString(LOC);
// 19/12 22h59 (usuário: "A idade também está em dias e não anos"): a idade do bicho vem em dias de vida (365 = 1 ano;
// na virada do ano dos bichos todos ganham 365). Mostra em anos e meses.
function idadeAnos(dias) {
  if (dias == null || isNaN(dias)) return "";
  const nDias = n => n === 1 ? T`1 dia` : T`${n} dias`, nMeses = n => n === 1 ? T`1 mês` : T`${n} meses`, nAnos = n => n === 1 ? T`1 ano` : T`${n} anos`;
  if (dias < 30) return nDias(Math.round(dias));
  if (dias < 365) { const m = Math.max(1, Math.round(dias / 30.4)); return m >= 12 ? nAnos(1) : nMeses(m); }
  let a = Math.floor(dias / 365), m = Math.round((dias % 365) / 30.4);
  if (m >= 12) { a += 1; m = 0; }
  return m ? T`${nAnos(a)} e ${nMeses(m)}` : nAnos(a);
}
const pct = (n) => (n === null || n === undefined) ? "–" : Math.round(n * 100) + "%";
const metros = (n) => (n === null || n === undefined) ? "–" : (n >= 1000 ? (n / 1000).toLocaleString(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " km" : Math.round(n) + " m");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const nomeMapa = m => { const t = (m || "").toLowerCase(); return t.includes("texas") ? "Texas" : t.includes("colorado") ? "Colorado" : t.includes("hub") || !m ? "Tutorial" : m; };
// em inglês o mês vai por extenso: 12/11 é dezembro para uns e novembro para outros
const DATA = idioma === "en" ? { day: "numeric", month: "short", year: "numeric" } : { day: "2-digit", month: "2-digit", year: "numeric" };
const quandoIso = s => s ? new Date(s).toLocaleDateString(LOC, DATA) : "";
const quando = ts => ts ? quandoIso(ts * 1000) : "";
const quandoHora = s => new Date(s).toLocaleString(LOC, { day: "2-digit", month: idioma === "en" ? "short" : "2-digit", hour: "2-digit", minute: "2-digit" });
const diaMes = s => new Date(s).toLocaleDateString(LOC, { day: "2-digit", month: idioma === "en" ? "short" : "2-digit" });

// janela e aviso curto
// celular ou tablet: o jogo e o save estão em outro aparelho
const noCelular = matchMedia("(pointer: coarse)").matches;
function moFecharModal() { document.querySelectorAll(".mo-modal").forEach(m => m.remove()); }
function moModal(html) {
  moFecharModal();
  const m = document.createElement("div");
  m.className = "mo-modal";
  m.innerHTML = `<div class="mo-janela" role="dialog" aria-modal="true">${html}</div>`;
  m.addEventListener("click", e => { if (e.target === m) moFecharModal(); });
  document.body.appendChild(m);
  return m;
}
document.addEventListener("keydown", e => { if (e.key === "Escape") moFecharModal(); });
function moAviso(txt, tipo) {
  const t = document.createElement("div");
  t.className = "mo-toast " + (tipo || "");
  t.setAttribute("role", "status");
  t.textContent = txt;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("sai"), 3200);
  setTimeout(() => t.remove(), 3800);
}
// guarda do navegador: pode estar desligada
const guarda = { ler(k) { try { return localStorage.getItem(k); } catch { return null; } },
  pôr(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sem guarda */ } } };
// imagem que não veio some em vez de aparecer quebrada; na medalha entra o selo desenhado
document.addEventListener("error", e => {
  const i = e.target;
  if (!(i instanceof HTMLImageElement) || i.dataset.some === undefined) return;
  if (i.dataset.some === "selo" && i.nextElementSibling) i.nextElementSibling.hidden = false;
  i.remove();
}, true);
