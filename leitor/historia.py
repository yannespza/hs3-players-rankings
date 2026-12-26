"""Linha do tempo, Jornal da reserva e Coleção, trazidos do Painel do Caçador. Aqui tudo sai do save, com a data real."""
import zlib
from collections import Counter

NOME_MED = {1: "bronze", 2: "prata", 3: "ouro", 4: "platina"}
RESERVAS = {"Colorado_BlockOut": "Colorado", "Texas_a": "Texas"}
SEXO = {0: "macho", 1: "fêmea"}


def _num(v, casas=1):
    s = f"{v:,.{casas}f}"
    if casas and s.endswith("." + "0" * casas):
        s = s[:-casas - 1]
    return s.replace(",", "X").replace(".", ",").replace("X", ".")


def _min(t):
    return t[:1].lower() + t[1:]


def _frase(a):
    t = f"{a['especie_nome']} {SEXO.get(a['sexo'], '')}".strip()
    if a.get("distancia_m"):
        t += f" a {_num(a['distancia_m'], 0)} m"
    if a.get("hora_jogo") is not None:
        h = int(a["hora_jogo"])
        t += f", às {h}h{int(round((a['hora_jogo'] - h) * 60)) % 60:02d}"
    if a.get("pontos_trofeu"):
        t += f" · {_num(a['pontos_trofeu'])} pts" + (f" ({NOME_MED[a['medalha_nivel']]})" if a.get("medalha_nivel") else "")
    if a["tiros"] == 1 and a["vital"]:
        t += " · um tiro só"
    return t


# ---------------------------------------------------------------------------- linha do tempo
def linha(abates):
    """`abates` já completados pela classe Telas, sem o do tutorial."""
    marcos, esp, med, res, plat, melhor, longe = [], set(), set(), set(), set(), {}, 300
    ab = sorted((a for a in abates if a["ts"]), key=lambda a: a["ts"])
    for i, a in enumerate(ab, 1):
        nome, onde, n, p = a["especie_nome"], RESERVAS[a["reserva"]], a["medalha_nivel"], a["pontos_trofeu"] or 0
        txt = _frase(a) + f", no {onde}."

        def poe(tipo, titulo):
            marcos.append({"ts": a["ts"], "tipo": tipo, "titulo": titulo, "texto": txt, "tag": a["especie"], "id": a["id"], "medalha": NOME_MED.get(n)})
        if i == 1:
            poe("inicio", "Primeiro abate da carreira")
        if onde not in res:
            res.add(onde)
            if i > 1:
                poe("reserva", f"Primeira caçada no {onde}")
        if a["especie"] not in esp:
            esp.add(a["especie"])
            if i > 1:
                poe("especie", f"Primeiro abate de {_min(nome)} no {onde}")
        if n in (3, 4) and n not in med:
            poe("medalha", "Primeiro ouro da carreira" if n == 3 else "Primeira platina da carreira")
        elif n == 4 and a["especie"] not in plat:
            poe("medalha", f"Primeira platina de {_min(nome)} no {onde}")
        elif n in (3, 4) and melhor.get(a["especie"], 0) and p > melhor[a["especie"]]:
            poe("recorde", f"Recorde de {_min(nome)} no {onde}")
        if n:
            med.add(n)
        if n == 4:
            plat.add(a["especie"])
        melhor[a["especie"]] = max(p, melhor.get(a["especie"], 0))
        if a.get("pelagem"):
            poe("pelagem", f"Pelagem rara ({a['pelagem'].lower()}): {_min(nome)}")
        if (a.get("distancia_m") or 0) > longe:
            longe = a["distancia_m"]
            poe("recorde", f"Tiro mais longo: {_num(longe, 0)} m")
        if i % 50 == 0:
            poe("conta", f"Abate nº {i} da carreira")
    return {"marcos": marcos, "abates": len(ab)}


# ---------------------------------------------------------------------------- jornal
def _escolha(chave, opcoes):
    """A mesma edição sai sempre com a mesma frase."""
    return opcoes[zlib.crc32(chave.encode()) % len(opcoes)]


def _anos(v):
    v = [round(x / 365) for x in v if x]
    if not v:
        return ""
    a, b = min(v), max(v)
    return f", com {a} {'ano' if a == 1 else 'anos'}" if a == b else f", de {a} a {b} anos"


def _lista(ev, nome, idade=False):
    c = Counter(nome(e["especie"]) for e in ev).most_common()
    itens = [f"{n}: {q}" + (_anos([max(e.get("idade") or 0, e.get("vida_max") or 0) for e in ev if nome(e["especie"]) == n]) if idade else "") for n, q in c[:6]]
    return itens + ([f"e mais {sum(q for _n, q in c[6:])} de outras espécies"] if len(c) > 6 else [])


def jornal(abates, reg, nome, limite=60):
    """Uma edição por dia do calendário de cada reserva em que houve abate ou a população mudou."""
    dias = {}
    for a in abates:
        if a["dia_jogo"]:
            dias.setdefault((a["reserva"], a["dia_jogo"]), ([], [], []))[0].append(a)
    for r, x in (reg or {}).items():
        for e in x.get("eventos") or []:
            if e.get("dia") and (e["tipo"] == "novo" or e.get("causa") == "natural"):
                dias.setdefault((r, e["dia"]), ([], [], []))[1 if e["tipo"] == "novo" else 2].append(e)
    ed, melhor = [], {}
    ordem = lambda k: (min([a["ts"] for a in dias[k][0] if a["ts"]] + [e["ts"] for e in dias[k][1] + dias[k][2]], default=0), k[1])
    for r, dia in sorted((k for k in dias if k[0] in RESERVAS), key=ordem):
        ab, novos, velhos = dias[(r, dia)]
        ab.sort(key=lambda a: a["ts"] or 0)
        if not ab and len(novos) + len(velhos) < 3:
            continue
        rec = [a for a in ab if (a["medalha_nivel"] or 0) >= 3 and (a["pontos_trofeu"] or 0) > melhor.get(a["especie"], 1e9)]
        for a in ab:
            melhor[a["especie"]] = max(melhor.get(a["especie"], 0), a["pontos_trofeu"] or 0)
        k, onde = f"{r}{dia}", RESERVAS[r]
        nota = lambda a: (a["medalha_nivel"] or 0, a["pontos_trofeu"] or 0)
        rara = [a for a in ab if a.get("pelagem")]
        top = max(rara or rec or ab, key=nota, default=None)
        sub, foto = "", None
        if top:
            n, sub, foto = _min(top["especie_nome"]), _frase(top), top["especie"]
            cor = NOME_MED.get(top["medalha_nivel"])
            if rara:
                man = _escolha(k, [f"Raridade no {onde}: {n} ({top['pelagem'].lower()})", f"Pelagem rara! {top['especie_nome']} ({top['pelagem'].lower()})"])
            elif top["medalha_nivel"] == 4:
                man = _escolha(k, [f"Platina no {onde}: {n} de {_num(top['pontos_trofeu'])} pts", f"Troféu de platina: {n}"])
            elif rec:
                man = _escolha(k, [f"Novo recorde no {onde}: {n}", f"Marca superada: {n} de {_num(top['pontos_trofeu'])} pts"])
            elif len(ab) >= 3:
                man = _escolha(k, [f"Dia cheio: {len(ab)} abates no {onde}", f"{len(ab)} abates num dia só"])
            else:
                man = f"{top['especie_nome']}: {cor} no {onde}" if cor else f"Caça do dia: {n}"
        else:
            man = f"Reserva recebe {len(novos)} animais novos" if len(novos) >= len(velhos) else f"{len(velhos)} animais morrem de velhice"
            sub = "Movimento na população lido do save."
        sec = []
        if ab:
            limpos = sum(a["tiros"] == 1 and a["vital"] for a in ab)
            sec.append({"titulo": "Caçadas do dia", "itens": [_frase(a) for a in ab[:25]] + ([f"e mais {len(ab) - 25}"] if len(ab) > 25 else []),
                        "rodape": f"{limpos} de {len(ab)} com um tiro só, em órgão vital." if len(ab) > 1 else ""})
        if velhos:
            t = max(velhos, key=lambda e: e.get("pot") or 0)
            sec.append({"titulo": "Obituário", "itens": _lista(velhos, nome, True) + [f"O mais promissor: {_min(nome(t['especie']))} {SEXO.get(t['sexo'], '')}, "
                        f"potencial de {round((t.get('pot') or 0) * 100)}%."], "rodape": "Morreram de velhice."})
        if novos:
            t = max(novos, key=lambda e: e.get("pot") or 0)
            sec.append({"titulo": "Chegadas", "itens": _lista(novos, nome) + [f"Promessa: {_min(nome(t['especie']))} {SEXO.get(t['sexo'], '')}, "
                        f"potencial de {round((t.get('pot') or 0) * 100)}%."], "rodape": f"{len(novos)} animais novos na reserva."})
        ed.append({"numero": len(ed) + 1, "reserva": r, "reserva_nome": onde, "dia": dia, "ts": ordem((r, dia))[0], "manchete": man, "sub": sub, "foto": foto,
                   "secoes": sec})
    return {"edicoes": ed[::-1][:limite], "total": len(ed)}


# ---------------------------------------------------------------------------- coleção
def colecao(abates, base):
    """Caça grande e predadores das reservas: macho e fêmea em cada medalha, mais as pelagens raras já abatidas."""
    meus, saida = {}, []
    for a in abates:
        meus.setdefault(a["especie"], []).append(a)
    for tag, e in base["especies"].items():
        if not e.get("grande") or not e["reservas"]:
            continue
        ab, cel = meus.get(tag, []), {}
        for sx, f in ((0, e["macho"]), (1, e["femea"])):
            for n in (1, 2, 3, 4):
                if n == 1 or f[n - 1] > 0:
                    m = max((a for a in ab if a["sexo"] == sx and a["medalha_nivel"] == n), key=lambda a: a["pontos_trofeu"] or 0, default=None)
                    cel[f"{sx}{n}"] = {"pts": m["pontos_trofeu"], "ts": m["ts"], "id": m["id"]} if m else None
        saida.append({"tag": tag, "nome": e["nome"], "reservas": e["reservas"], "abates": len(ab), "celulas": cel, "feitas": sum(1 for v in cel.values() if v),
                      "total": len(cel), "pelagens": sorted({a["pelagem"] for a in ab if a.get("pelagem")})})
    return sorted(saida, key=lambda x: (x["reservas"][0], x["nome"]))
