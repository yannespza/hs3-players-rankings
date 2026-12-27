"use strict";
// Nomes, medalhas e imagens fixas do jogo (base/base.json) e as silhuetas pintadas pelo visual.
let BASE = { especies: {}, itens: {}, tags: {}, medalhas: {}, mapa: {} };
const baseChegou = fetch("/base/base.json").then(r => r.json()).then(b => { BASE = b; });
const GRUPO_TAG = { cervo: "Animals.Types.Deer.WhiteTail.Colorado", alce: "Animals.Types.Elk", pato: "Animals.Types.Bird.Duck.Black", coelho: "Animals.Types.Rabbit.CottonTail.Colorado" };
function iconeTag(tag) {
  const t = BASE.tags;
  if (!tag) return null;
  let p = tag;
  while (p.split(".").length > 2) { if (t[p]) return t[p]; p = p.slice(0, p.lastIndexOf(".")); }
  const k = Object.keys(t).filter(x => x.startsWith(tag + ".")).sort((a, b) => a.length - b.length)[0];
  return k ? t[k] : null;
}
const _ic = (u, cls) => cls.includes("ic-jogo") ? `<i class="${cls}" style="--ic:url('${u}')" aria-hidden="true"></i>` : `<img class="${cls}" src="${u}" alt="" data-some>`;
const imgTag = (tag, alt = "", cls = "ic-jogo") => { const a = iconeTag(tag); return a ? _ic("/jogo/" + a, cls) : alt; };
const orgaoTag = t => !t ? "" : t.startsWith("Animals.Organs.") ? t : "Animals.Organs." + t.split(".").pop();
function silhueta(grupo, especie) {
  const a = iconeTag(especie) || iconeTag(GRUPO_TAG[grupo]) || iconeTag(GRUPO_TAG.cervo);
  return a ? `<i class="sil-img" style="--sil:url('/jogo/sil_${a}')"></i>` : "";
}
const silCel = (tag, grupo, cls = "") => `<span class="sil-cel ${cls}">${silhueta(grupo || "outro", tag)}</span>`;
const MED_NOMES = { bronze: "Bronze", prata: "Prata", ouro: "Ouro", platina: "Platina" };
const MED_N = { 1: "bronze", 2: "prata", 3: "ouro", 4: "platina" };
const medSelo = m => MED_NOMES[m] ? `<span class="med-selo ${m}">${MED_NOMES[m]}</span>` : "";
const SELO_RARA = `<span class="selo-rara" title="Pelagem rara">rara</span>`;
const nomeEspecie = tag => (BASE.especies[tag] || {}).nome || String(tag || "").split(".").pop();
const nomeArma = id => (BASE.itens[id] || {}).nome || String(id || "").replace(/^ID_|_C$/g, "").replaceAll("_", " ");
const ORGAOS_N = { Heart: "coração", Lungs: "pulmão", Artery: "artéria", Brain: "cérebro", Spine: "coluna", Liver: "fígado", Stomach: "estômago", Guts: "vísceras", Neck: "pescoço", Skull: "crânio" };
