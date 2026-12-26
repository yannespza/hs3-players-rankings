"""Monta as telas do site a partir dos abates do save, no mesmo formato que o Painel do Caçador usa.
Só contas: não abre arquivo do jogo nem fala com a internet."""
import json
import math
import os
import re
import sys
import time

import historia
import manejo
import mapa
from nucleo.populacao import CLASSES

NIVEL = {1: "bronze", 2: "prata", 3: "ouro", 4: "platina"}
NIVEL_NOME = {1: "Bronze", 2: "Prata", 3: "Ouro", 4: "Platina"}
NIVEL_JOGO = {1: "Bronze", 2: "Silver", 3: "Gold", 4: "Platinum"}
ORGAOS = [("heart", "Coração"), ("lung", "Pulmão"), ("brain", "Cérebro"), ("spin", "Coluna"), ("neck", "Pescoço"), ("liver", "Fígado"),
          ("kidney", "Rim"), ("stomach", "Estômago"), ("intestin", "Intestino"), ("bowel", "Intestino"), ("artery", "Artéria"),
          ("aorta", "Artéria"), ("bone", "Osso"), ("muscle", "Músculo"), ("flesh", "Carne"), ("rib", "Costelas"), ("leg", "Perna"),
          ("head", "Cabeça"), ("jaw", "Mandíbula"), ("guts", "Vísceras"), ("skull", "Crânio")]
VITAIS = ("heart", "lung", "brain", "spin", "artery", "aorta")
ITENS_CACA = {
    "Age": ("Idade do animal", "25 para adulto jovem ou mais velho; jovem (1 ano) não pontua."),
    "License": ("Licença", "25 com a licença da espécie; sem licença, zero."),
    "Movement": ("Animal parado", "10 só com o bicho parado na hora do tiro; andando ou correndo, zero."),
    "Caliber": ("Calibre certo", "20 com calibre indicado para a espécie; fora disso, zero."),
    "TimeOfSuffering": ("Sofrimento", "30 se cai em até uns 4 s; 20 até 10 s; 10 até 30 s; 5 até 40 s; zero se demora mais."),
    "NeededShots": ("Um tiro só", "30 com 1 tiro; 20 com 2; 10 com 3; zero com 4 ou mais."),
    "ShotPlacement": ("Local do tiro", "30 no coração; 20 no pulmão ou na artéria; 10 em coluna, cérebro, fígado, estômago ou tripas; zero só em carne e osso."),
}
ITENS_ANIMAL = {"Weight": "Peso", "Horn.Score": "Chifres", "Antler.Score": "Galhada", "Tusk.Score": "Presas"}
FAIXAS_NOTA = [(0.9, 4), (0.75, 3), (0.5, 2), (0.0, 1)]
MUNICAO_LOJA = [(r"^B_Pellet_(\d+G)_Bird_Medium$", "D_Ammo_BirdshotMedium_{0}_StoreItem"), (r"^B_Pellet_(\d+G)_Bird$", "D_Ammo_Birdshot_{0}_StoreItem"),
                (r"^B_(?:Pellet_)?(\d+G)_?Buck.*$", "D_Ammo_Buckshot_{0}_StoreItem"), (r"^B_(?:Pellet_|Slug_)?(\d+G)_?Slug$", "D_Ammo_Slug_{0}_StoreItem"),
                (r"^B_Slug_(\d+G).*$", "D_Ammo_Slug_{0}_StoreItem"), (r"^B_(Arrow|Bolt)_(\w+)$", "D_{0}_{1}_StoreItem"),
                (r"^B_Ammo_(.+)$", "D_Ammo_{0}_StoreItem")]


def carregar_base():
    raiz = getattr(sys, "_MEIPASS", None) or os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(raiz, "base", "base.json"), encoding="utf-8") as f:
        return json.load(f)


def nome_orgao(tag):
    t = (tag or "").lower()
    return next((n for k, n in ORGAOS if k in t), (tag or "").split(".")[-1])


def vital(orgaos):
    return any(any(v in (o or "").lower() for v in VITAIS) for o in orgaos)


def item_municao(b):
    return next((mod.format(*m.groups()) for rx, mod in MUNICAO_LOJA for m in [re.match(rx, str(b or ""))] if m), None)


class Telas:
    def __init__(self, abates, base=None):
        self.base = base or carregar_base()
        self.abates = [self._completar(a) for a in abates if a.get("especie")]
        self._tons = {}
        for a in self.abates:
            if a.get("pelo_bruto"):
                self._tons.setdefault(a["especie"], []).append(a["pelo_bruto"]["sat"])
        rec = self._recordes()
        for a in self.abates:
            a["pelo"] = self._tom(a)
            a["recorde_especie"] = rec.get((a["especie_nome"], a["reserva"]))
            a.pop("pelo_bruto", None)
            a.pop("pontuacao_bruta", None)

    # ---------------------------------------------------------------- cada abate
    def _img(self, nome):
        return f"/jogo/{nome}" if nome else None

    def _item(self, chave):
        return self.base["itens"].get(chave or "") or {}

    def _municao(self, b):
        it = self._item(item_municao(b))
        nome = it.get("nome") or re.sub(r"^B_(Ammo_|Pellet_)?", "", str(b or "")).replace("_", " ") or None
        return nome, self._img(it.get("img"))

    def nivel(self, a):
        """1 bronze … 4 platina, pela tabela do jogo (a fêmea tem a dela)."""
        e = self.base["especies"].get(a["especie"])
        p = a.get("pontos_trofeu")
        if not e or not p:
            return None
        faixas = e["femea" if a.get("sexo") == 1 else "macho"]
        return next((n for n in (4, 3, 2, 1) if p >= faixas[n - 1] and (faixas[n - 1] > 0 or n == 1)), None)

    def _completar(self, a):
        a = dict(a)
        e = self.base["especies"].get(a["especie"]) or {}
        p = a.get("pontuacao_bruta") or {}
        a["especie_nome"] = e.get("nome") or a["especie"].split(".")[-1]
        a["grupo"], a["grupo_nome"] = e.get("grupo") or "outro", e.get("grupo_nome")
        k = a.get("faixa_idade")
        a["idade_classe"] = CLASSES[k] if isinstance(k, int) and 0 <= k < len(CLASSES) else None
        a["pontos_trofeu"] = round(sum(v for _n, v in p.get("animal") or []), 1) or None
        a["medalha_nivel"] = self.nivel(a)
        caca = [{"item": n, "nome": ITENS_CACA.get(n, (n, ""))[0], "dica": ITENS_CACA.get(n, (n, ""))[1], "pts": v, "max": m}
                for n, v, m in p.get("caca") or []]
        pts = {i["item"]: i["pts"] for i in caca}
        a["licenca"] = pts.get("License", 1) > 0
        a["calibre_compativel"] = pts["Caliber"] > 0 if "Caliber" in pts else None
        total, mx = round(sum(i["pts"] for i in caca), 1), round(sum(i["max"] for i in caca), 1)
        a["pontuacao"] = {"animal": [{"item": n, "nome": ITENS_ANIMAL.get(n, n), "pts": v} for n, v in p.get("animal") or []],
                          "caca": caca, "total": total, "max": mx, "creditos": p.get("creditos"), "xp": p.get("xp")}
        tiros = []
        for i, t in enumerate(a.get("tiros_save") or []):
            t = dict(t, n=i + 1)
            t["arma_nome"] = self._item(t.get("arma")).get("nome") or re.sub(r"^ID_|_C$", "", str(t.get("arma") or "")).replace("_", " ") or None
            t["img_arma"] = self._img(self._item(t.get("arma")).get("img"))
            t["calibre_nome"], t["img_municao"] = self._municao(t.get("municao"))
            dano, etiqueta = {}, {}
            for tag, v in sorted(t.pop("orgaos", None) or [], key=lambda o: -o[1]):
                n = nome_orgao(tag)
                dano[n] = dano.get(n, 0) + (v or 0)
                etiqueta.setdefault(n, tag)
            t["orgaos_nome"] = list(dano)
            t["orgaos_dano"] = sorted(([n, round(v), etiqueta[n]] for n, v in dano.items() if v), key=lambda x: -x[1])
            t.pop("estado_cod", None)
            tiros.append(t)
        a["tiros_save"] = tiros
        a["vital"] = vital([o[2] for t in tiros for o in t["orgaos_dano"]])
        if tiros:
            a["arma_nome"], a["calibre_nome"] = tiros[0]["arma_nome"], tiros[0]["calibre_nome"]
        nv = a["medalha_nivel"]
        nota = next((n for ini, n in FAIXAS_NOTA if mx and total / mx >= ini - 1e-6), None)
        faixas = e.get("femea" if a.get("sexo") == 1 else "macho") or []
        a["figuras"] = {
            "emblema": self._img(e.get("emblema")),
            "medalhas": {"lista": [[NIVEL_NOME[i + 1], v] for i, v in enumerate(faixas)],
                         "max": e.get("max_femea" if a.get("sexo") == 1 else "max")} if faixas else None,
            "med_trofeu": self._img(self.base["medalhas"].get("Animal." + NIVEL_JOGO[nv])) if nv else None,
            "med_caca": self._img(self.base["medalhas"].get("Hunt." + NIVEL_JOGO[nota])) if nota else None,
            "med_caca_nome": NIVEL_NOME.get(nota)}
        return a

    def _tom(self, a):
        p, vals = a.get("pelo_bruto"), self._tons.get(a["especie"]) or []
        if not p or len(vals) < 5:
            return None
        pos = sum(1 for v in vals if v < p["sat"]) / len(vals)
        return {"tom": "mais vivo que o normal" if pos >= 0.8 else "mais apagado que o normal" if pos <= 0.2 else "comum"}

    def _recordes(self):
        r = {}
        for a in self.validos():
            if not a["pontos_trofeu"]:
                continue
            x = r.setdefault((a["especie_nome"], a["reserva"]), {"pontos": 0, "n": 0})
            x["n"] += 1
            if a["pontos_trofeu"] > x["pontos"]:
                x.update(pontos=a["pontos_trofeu"], id=a["id"], ts=a["ts"], peso_kg=a["peso_kg"])
        return r

    def validos(self):
        """Os que contam para recorde e ranking: feitos numa reserva (o veado do tutorial fica de fora)."""
        return [a for a in self.abates if a["reserva"] and not a["do_tutorial"]]

    # ---------------------------------------------------------------- telas
    def t_abates(self):
        return sorted(self.abates, key=lambda a: -(a["ts"] or 0))

    def t_pontuacao(self):
        tot = {}
        for a in self.abates:
            for i in a["pontuacao"]["caca"]:
                t = tot.setdefault(i["item"], [0, 0, 0, 0])
                t[0] += i["pts"]
                t[1] += i["max"]
                t[2] += 1
                t[3] += i["pts"] < i["max"]
        itens = [{"item": n, "nome": ITENS_CACA.get(n, (n, ""))[0], "dica": ITENS_CACA.get(n, (n, ""))[1], "media": round(t[0] / t[2], 1),
                  "max": round(t[1] / t[2], 1), "abates": t[2], "perdeu": t[3], "perda": round((t[1] - t[0]) / t[2], 1)} for n, t in tot.items()]
        return {"abates": len(self.abates), "itens": sorted(itens, key=lambda i: -i["perda"])}

    def t_recordes(self):
        esp = {}
        for a in self.validos():
            r = esp.setdefault((a["especie_nome"], a["reserva"]), {"especie": a["especie_nome"], "tag": a["especie"], "grupo": a["grupo"],
                               "reserva": a["reserva"], "abates": 0, "pontos": None, "peso": None, "medalha": None, "platina_ts": None})
            r["abates"] += 1
            if (a["pontos_trofeu"] or 0) > (r["pontos"] or 0):
                r.update(pontos=a["pontos_trofeu"], pontos_ts=a["ts"], medalha=NIVEL.get(a["medalha_nivel"]), id=a["id"])
            if (a["peso_kg"] or 0) > (r["peso"] or 0):
                r.update(peso=round(a["peso_kg"], 1), peso_ts=a["ts"])
            if a["medalha_nivel"] == 4 and (not r["platina_ts"] or a["ts"] < r["platina_ts"]):
                r["platina_ts"] = a["ts"]
        return {"recordes": sorted(esp.values(), key=lambda r: (-(r["pontos"] or 0), r["especie"])), "armas": self._armas(),
                "recordes_tiro": self._recordes_tiro()}

    def _armas(self):
        por = {}
        for a in self.validos():
            if a.get("arma"):
                por.setdefault(a["arma"], []).append(a)
        saida = []
        for ab in por.values():
            d = [a["distancia_m"] for a in ab if a.get("distancia_m")]
            n = len(ab)
            saida.append({"arma": ab[0]["arma_nome"], "img": ab[0]["tiros_save"][0]["img_arma"], "abates": n,
                          "dist_media": round(sum(d) / len(d)) if d else None, "dist_max": round(max(d)) if d else None,
                          "um_tiro_pct": round(100 * sum(a["tiros"] == 1 for a in ab) / n), "vital_pct": round(100 * sum(a["vital"] for a in ab) / n),
                          "especies": len({a["especie_nome"] for a in ab})})
        saida.sort(key=lambda e: -e["abates"])
        firmes = [e for e in saida if e["abates"] >= 5]
        if firmes:
            max(firmes, key=lambda e: (e["vital_pct"], e["um_tiro_pct"], e["abates"]))["confianca"] = True
        return saida

    def _recordes_tiro(self):
        rec = {"energia": None, "atravessou": None, "limpo": None, "longe": None}

        def melhor(k, a, valor, **extra):
            if valor and valor > (rec[k] or {}).get("valor", 0):
                rec[k] = {"valor": valor, "especie": a["especie_nome"], "tag": a["especie"], "grupo": a["grupo"], "reserva": a["reserva"],
                          "ts": a["ts"], "id": a["id"], **extra}
        for a in self.validos():
            for t in a["tiros_save"]:
                if not t.get("bagos"):
                    melhor("energia", a, t.get("energia_j"), dist=t.get("distancia_m"))
                if t.get("atravessou"):
                    melhor("atravessou", a, t.get("distancia_m"), energia=t.get("energia_j"))
            melhor("longe", a, a.get("distancia_m"))
            if a["tiros"] == 1 and a["vital"]:
                melhor("limpo", a, a.get("distancia_m"))
        return rec

    def t_resumo(self, agora=None):
        agora = agora or time.time()

        def nums(ab):
            med = [a["medalha_nivel"] for a in ab]
            d = [a["distancia_m"] for a in ab if a.get("distancia_m")]
            m = max(ab, key=lambda a: a["pontos_trofeu"] or 0, default=None)
            n = len(ab)
            return {"abates": n, "especies": len({a["especie_nome"] for a in ab}), "platinas": med.count(4), "ouros": med.count(3),
                    "pratas": med.count(2), "bronzes": med.count(1), "tiro_max": round(max(d)) if d else None,
                    "um_tiro_pct": round(100 * sum(a["tiros"] == 1 for a in ab) / n) if n else None,
                    "raras": sum(a["lendario"] for a in ab), "creditos": sum(a["pontuacao"]["creditos"] or 0 for a in ab),
                    "melhor": {"id": m["id"], "ts": m["ts"], "especie": m["especie_nome"], "tag": m["especie"], "grupo": m["grupo"],
                               "pontos": m["pontos_trofeu"], "medalha": NIVEL.get(m["medalha_nivel"])} if m and m["pontos_trofeu"] else None}
        ab = self.validos()
        return {"geral": nums(ab), "semana": nums([a for a in ab if (a["ts"] or 0) >= agora - 7 * 86400]),
                "por_reserva": {r: nums([a for a in ab if a["reserva"] == r]) for r in sorted({a["reserva"] for a in ab})},
                "desde": min((a["ts"] for a in ab if a["ts"]), default=None)}

    def t_trofeus(self):
        """Os empalhados e os de ouro para cima."""
        ab = [a for a in self.validos() if a["empalhado"] or (a["medalha_nivel"] or 0) >= 3 or a["lendario"]]
        return [{k: a[k] for k in ("id", "ts", "especie", "especie_nome", "grupo", "sexo_nome", "reserva", "peso_kg", "pontos_trofeu",
                                   "medalha_nivel", "empalhado", "lendario", "arma_nome", "distancia_m")}
                | {"emblema": a["figuras"]["emblema"]} for a in sorted(ab, key=lambda a: (-(a["medalha_nivel"] or 0), -(a["pontos_trofeu"] or 0)))]

    def nome(self, tag):
        return (self.base["especies"].get(tag) or {}).get("nome") or tag.split(".")[-1]

    def da_reserva(self, raw, reg, pops):
        """Manejo, Mapa, Linha do tempo, Jornal e Coleção. Uma que falhe não segura as outras."""
        v, saida = self.validos(), {}
        for rota, f in (("manejo", lambda: manejo.tela(reg, pops, v, self.nome)), ("mapa", lambda: mapa.tela(raw, v)),
                        ("linha", lambda: historia.linha(v)), ("jornal", lambda: historia.jornal(v, reg, self.nome)),
                        ("colecao", lambda: historia.colecao(v, self.base))):
            try:
                saida[rota] = f()
            except Exception as e:
                print(rota, repr(e))
        return saida

    def todas(self):
        return {"abates": self.t_abates(), "pontuacao": self.t_pontuacao(), "recordes": self.t_recordes(), "resumo": self.t_resumo(),
                "trofeus": self.t_trofeus()}

    # ---------------------------------------------------------------- o que vai para o ranking (público)
    def para_ranking(self):
        """Campo a campo. Sem posição no mapa, sem id do animal, sem nada da Steam."""
        return [{"identificador": a["identificador"], "feito_em": a["feito_em"], "especie": a["especie"], "reserva": a["reserva"],
                 "sexo": a["sexo"], "pontos": a["pontos_trofeu"], "peso_kg": round(a["peso_kg"], 2) if a["peso_kg"] else None,
                 "arma": a["arma"], "municao": a["municao"], "distancia_m": a["distancia_m"], "tiros": a["tiros"],
                 "orgaos": sorted({o[2].split(".")[2] for t in a["tiros_save"] for o in t["orgaos_dano"] if o[2].count(".") >= 2}),
                 "licenca": a["licenca"], "calibre_ok": a["calibre_compativel"] is not False}
                for a in self.validos() if a["pontos_trofeu"] and a["feito_em"]]


def limpo(v):
    """Números que o JSON não aceita (NaN, infinito) viram vazio."""
    if isinstance(v, float) and not math.isfinite(v):
        return None
    if isinstance(v, dict):
        return {k: limpo(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [limpo(x) for x in v]
    return v
