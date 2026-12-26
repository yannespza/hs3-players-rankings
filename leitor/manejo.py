"""Contagem do Manejo: quantos animais vivem na reserva, quantos morreram de velhice e quantos nasceram.

O save só mostra quem está vivo agora. Mortes e nascimentos saem da comparação entre um save e o seguinte, então
contam desde a instalação do leitor."""
from nucleo import ano_jogo, censo, populacao


def populacoes(raw, mtime):
    """{reserva: {"animais", "bandos", "mtime", "ano"}} do save já descomprimido."""
    cos, saida = populacao._cosmeticos(raw), {}
    for reserva, bloco in populacao._blocos_ecosim(raw):
        r = populacao._ler_bloco(bloco)
        if not r or r == "formato":
            continue
        animais, bandos = r
        extra, ano, dic = cos.get(reserva) or {}, populacao.ano_do_bloco(bloco), {}
        for a in animais:
            if populacao.pequeno_fora_do_save(a.get("especie")):
                continue
            a.update(extra.get(a["id"]) or {})
            a["idade_salva"] = a["idade_dias"]
            if ano:
                a["idade_dias"] += ano["extra"]
            dic[a["id"]] = a
        saida[reserva] = {"animais": dic, "bandos": bandos, "mtime": mtime, "ano": ano}
    return saida


def registrar(reg, pops, abates):
    """Compara com o save anterior e soma nos totais. Devolve quantos eventos novos entraram."""
    n = 0
    for reserva, pop in pops.items():
        if not pop["ano"] or not pop["animais"]:
            continue
        agora = pop["ano"]["agora"]
        r = reg.setdefault(reserva, {"fotos": [], "eventos": []})
        if r.get("agora") and agora < r["agora"]:
            r["ultimo"], r["ultimo_ts"] = None, None        # o jogador voltou um save antigo: recomeça sem inventar mortes
        ids = {a["id"] for a in abates if a["reserva"] == reserva}
        dia = ano_jogo.numero_dia(agora)
        ev = censo.registrar(reg, reserva, pop, dia, ids)
        r["agora"] = agora
        r.setdefault("desde", pop["mtime"])
        for e in ev:
            tipo = "novos" if e["tipo"] == "novo" else "abatidos" if e["causa"] == "abate" else "velhice"
            t = r.setdefault("totais", {}).setdefault(e["especie"], {"novos": 0, "abatidos": 0, "velhice": 0})
            t[tipo] += 1
        n += len(ev)
    return n


# ---------------------------------------------------------------------------- tela
MORTOS_NA_TELA = 200


def _media(v, casas=4):
    v = [x for x in v if isinstance(x, (int, float))]
    return round(sum(v) / len(v), casas) if v else None


def tela(reg, pops, abates, nome):
    """A tela de Manejo: por reserva, o ano dos bichos, os totais e cada espécie com os animais um a um. Sem posição."""
    populacao.calibrar(abates)
    return {"reservas": {r: _reserva(reg.get(r) or {}, p, [a for a in abates if a["reserva"] == r], nome) for r, p in sorted(pops.items())
                         if p["animais"]}}


def _reserva(r, pop, abates, nome):
    maior = populacao._maiores(pop)
    classe = lambda idade, esp: populacao.classe_idx(idade, esp, maior.get(esp))
    entrou, mortos = {}, {}
    for e in r.get("eventos") or []:
        if e["tipo"] == "novo":
            entrou[e["id"]] = int(e["ts"])
        elif e.get("causa") == "natural":
            mortos.setdefault(e["especie"], []).append(e)
    por = {e["especie"]: e for e in populacao.resumo(pop)["especies"]}
    vivos, caca = {}, {}
    for a in pop["animais"].values():
        vivos.setdefault(a["especie"], []).append(a)
    for a in abates:
        if not populacao.pequeno_fora_do_save(a["especie"]):
            caca.setdefault(a["especie"], []).append(a)
    linhas = []
    for esp in sorted(set(vivos) | set(caca) | set(mortos)):
        v, ab, mo, tot = vivos.get(esp, []), caca.get(esp, []), mortos.get(esp, []), (r.get("totais") or {}).get(esp) or {}
        s = por.get(esp) or {}
        melhor = max((a["potencial"] for a in ab if a.get("potencial") is not None), default=None)
        linhas.append({
            "tag": esp, "nome": nome(esp), "vivos_n": len(v), "machos": s.get("machos", 0), "femeas": s.get("femeas", 0), "bandos": s.get("bandos", 0),
            "classes": s.get("classes"), "raras": s.get("lendarios", 0), "pot_medio": _media([a["potencial"] for a in v]),
            "pot_max": max((a["potencial"] for a in v), default=None), "idade_media": _media([a["idade_dias"] for a in v], 0),
            "novos": tot.get("novos", 0), "velhice": tot.get("velhice", 0), "abatidos_n": len(ab),
            "pot_abatidos": _media([a.get("potencial") for a in ab]), "melhor_abatido": melhor,
            "vivos_acima": sum(1 for a in v if melhor is not None and a["potencial"] > melhor),
            # listas curtas para caber: [sexo, idade em dias, classe, potencial, rara, desde quando]
            "vivos": sorted(([a["sexo"], round(a["idade_dias"]), classe(a["idade_dias"], esp), round(a["potencial"], 3), int(bool(a.get("lendario"))),
                              entrou.get(a["id"])] for a in v), key=lambda x: -x[3]),
            "mortos": [[e["sexo"], round(max(e.get("idade") or 0, e.get("vida_max") or 0)) or None, None, round(e["pot"], 3), 0, int(e["ts"])]
                       for e in sorted(mo, key=lambda e: -e["ts"])[:MORTOS_NA_TELA]],
            "abatidos": [[a["sexo"], a["idade_dias"], a.get("faixa_idade"), a.get("potencial"), int(bool(a.get("lendario"))), a["ts"], a["id"]]
                         for a in sorted(ab, key=lambda a: -(a["ts"] or 0))],
            "serie": [[int(f["ts"]), e[3], e[5] if len(e) > 5 else None, e[0]] for f in r.get("fotos") or [] for e in [f["especies"].get(esp)] if e]})
    linhas.sort(key=lambda x: -(x["vivos_n"] + x["abatidos_n"]))
    ano = ano_jogo.info(pop["ano"])
    if ano:
        ano = {k: ano[k] for k in ("ano", "dia", "fracao", "falta_h", "falta_min_reais")}
        pv = ano_jogo.previsao_virada(pop, lambda i, e, m: populacao.classe_idx(i, e, m))
        ano["previsao"] = dict(pv, por_especie=[[nome(e), n] for e, n in pv["por_especie"][:6]]) if pv else None
    return {"desde": r.get("desde"), "ano": ano, "especies": linhas,
            "totais": {"vivos": sum(x["vivos_n"] for x in linhas), "bandos": sum(x["bandos"] for x in linhas), "novos": sum(x["novos"] for x in linhas),
                       "velhice": sum(x["velhice"] for x in linhas), "abatidos": sum(x["abatidos_n"] for x in linhas)},
            "renovacoes": [{k: g[k] for k in ("ts", "novos", "naturais", "abates", "novos_especies", "naturais_especies")}
                           for g in censo.renovacoes(r, nome)[:12]],
            "velhos": [{k: x[k] for k in ("especie", "especie_nome", "pot", "classe", "pelagem_rara", "resta_h_jogo")} for x in censo.velhice(pop, nome)[:20]]}


def importar_do_app(censo_app):
    """Traz o histórico que o Painel do Caçador guardou (censo_hs3.json). O contador de dias do app é outro: fica só a data real."""
    reg = {}
    for reserva, r in censo_app.items():
        n = {"fotos": r["fotos"], "eventos": [dict(e, dia=None) for e in r["eventos"]], "ultimo": r.get("ultimo"), "ultimo_ts": r.get("ultimo_ts"),
             "desde": r["fotos"][0]["ts"] if r["fotos"] else None, "totais": {}}
        n["fotos"] = [dict(f, dia=-len(n["fotos"]) + i) for i, f in enumerate(n["fotos"])]
        for e in n["eventos"]:
            tipo = "novos" if e["tipo"] == "novo" else "abatidos" if e["causa"] == "abate" else "velhice"
            n["totais"].setdefault(e["especie"], {"novos": 0, "abatidos": 0, "velhice": 0})[tipo] += 1
        reg[reserva] = n
    return reg
