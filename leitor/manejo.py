"""Contagem do Manejo: quantos animais vivem na reserva, quantos morreram de velhice e quantos nasceram.

O save só mostra quem está vivo agora. Mortes e nascimentos saem da comparação entre um save e o seguinte, então
contam desde a instalação do leitor. A tela vem na Parte 2; a contagem começa já, para ninguém perder tempo."""
from nucleo import censo, populacao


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
        dia = int(agora // 86_400_000)
        ev = censo.registrar(reg, reserva, pop, dia, ids)
        r["agora"] = agora
        r.setdefault("desde", pop["mtime"])
        for e in ev:
            tipo = "novos" if e["tipo"] == "novo" else "abatidos" if e["causa"] == "abate" else "velhice"
            t = r.setdefault("totais", {}).setdefault(e["especie"], {"novos": 0, "abatidos": 0, "velhice": 0})
            t[tipo] += 1
        n += len(ev)
    return n
