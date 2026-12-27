"use strict";
// Visuais trazidos do Painel do Caçador. Cada aparelho guarda o seu.
const VISUAIS = [["rancho", T`Rancho`, T`Creme e café, botões em relevo.`, "#ece4cc", "#3a2316"],
  ["cabana", T`Cabana à noite`, T`Madeira escura e latão. Descansa a vista à noite.`, "#23170f", "#d9a73a"],
  ["caderno", T`Caderno de campo`, T`Papel pautado e máquina de escrever.`, "#f4efdf", "#2f4b6e"],
  ["tatico", T`Tático`, T`Verde-oliva e laranja, números de painel.`, "#20261c", "#e0762a"],
  ["parque", T`Placa de parque`, T`Madeira entalhada, amarelo e verde-floresta.`, "#2f4a2c", "#f0c33c"]];
function visualAtual() { const v = guarda.ler("hs3pr_visual"); return VISUAIS.some(x => x[0] === v) ? v : "rancho"; }
function aplicarVisual(nome) {
  const b = document.body;
  VISUAIS.forEach(v => b.classList.remove("v-" + v[0]));
  b.classList.toggle("v-org", nome !== "rancho");
  document.getElementById("visual-css")?.remove();
  // nesses visuais a linha de destaque é a de baixo (no app, o nome da reserva)
  const t = document.querySelectorAll(".marca-app h1"), n = ["HS3 Player's Rankings", "Hunting Simulator 3"];
  if (["cabana", "tatico"].includes(nome) || (nome === "parque" && innerWidth <= 820)) n.reverse();
  t.forEach((h, i) => { h.textContent = n[i]; });
  if (nome === "rancho") return;
  b.classList.add("v-" + nome);
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.id = "visual-css"; l.href = `/visuais/${nome}.css`;
  document.head.insertBefore(l, document.getElementById("css-site"));
}
function abrirVisuais() {
  const atual = visualAtual();
  moModal(`<header class="mo-jan-topo"><div><h3>${T`Visual do site`}</h3><small>${T`Troca na hora. Cada aparelho guarda o seu.`}</small></div>
      <button class="mo-x" data-f="moFecharModal" aria-label="${T`Fechar`}">✕</button></header>
    <div class="mo-jan-corpo"><div class="vis-grade">${VISUAIS.map(([id, n, d, f, t]) => `<button class="vis-card ${id === atual ? "ativo" : ""}" data-f="escolherVisual" data-id="${id}">
      <span class="vis-amostra" style="background:${f};color:${t}">Aa</span><b>${n}${id === atual ? " ✔" : ""}</b><small>${d}</small></button>`).join("")}</div></div>`);
}
function escolherVisual(id) { guarda.pôr("hs3pr_visual", id); aplicarVisual(id); abrirVisuais(); }
aplicarVisual(visualAtual());
