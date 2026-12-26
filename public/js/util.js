"use strict";
const $ = (id) => document.getElementById(id);
const fmt = (n) => (n === null || n === undefined) ? "–" : Number(n).toLocaleString("pt-BR");
// 19/12 22h59 (usuário: "A idade também está em dias e não anos"): a idade do bicho vem em dias de vida (365 = 1 ano;
// na virada do ano dos bichos todos ganham 365). Mostra em anos e meses.
function idadeAnos(dias) {
  if (dias == null || isNaN(dias)) return "";
  if (dias < 30) return `${Math.round(dias)} ${Math.round(dias) === 1 ? "dia" : "dias"}`;
  if (dias < 365) { const m = Math.max(1, Math.round(dias / 30.4)); return m >= 12 ? "1 ano" : `${m} ${m === 1 ? "mês" : "meses"}`; }
  let a = Math.floor(dias / 365), m = Math.round((dias % 365) / 30.4);
  if (m >= 12) { a += 1; m = 0; }
  return `${a} ${a === 1 ? "ano" : "anos"}` + (m ? ` e ${m} ${m === 1 ? "mês" : "meses"}` : "");
}
const pct = (n) => (n === null || n === undefined) ? "–" : Math.round(n * 100) + "%";
const metros = (n) => (n === null || n === undefined) ? "–" : (n >= 1000 ? (n / 1000).toFixed(2).replace(".", ",") + " km" : Math.round(n) + " m");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const nomeMapa = m => { const t = (m || "").toLowerCase(); return t.includes("texas") ? "Texas" : t.includes("colorado") ? "Colorado" : t.includes("hub") || !m ? "Tutorial" : m; };
const quando = ts => ts ? new Date(ts * 1000).toLocaleDateString("pt-BR") : "";
const quandoIso = s => s ? new Date(s).toLocaleDateString("pt-BR") : "";

// janela e aviso curto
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
