"""Tela do Mapa: o que o próprio jogador já descobriu, a névoa e onde foram os abates. Só ele vê.

O save guarda as descobertas pelo número (ActorHash) de cada lugar; o lugar em si vem da base fixa (base/mapa.json).
Bicho vivo não tem posição no save, então não aparece aqui."""
import base64
import json
import os
import re
import struct
import sys

NEVOA_LADO, NEVOA_SAIDA = 2048, 256
_HASH = re.compile(rb"ActorHash\x00\x0c\x00\x00\x00IntProperty\x00\x00{4}\x04\x00{4}(.{4})", re.S)
_NIVEL = re.compile(rb"/HS3DefaultMaps/Maps/[^\x00]*/([^/\x00]+)\x00")


def carregar_mapa():
    raiz = getattr(sys, "_MEIPASS", None) or os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(raiz, "base", "mapa.json"), encoding="utf-8") as f:
        return json.load(f)


def ler_descobertas(raw):
    """{nível: conjunto dos números já descobertos}"""
    i = raw.find(b"DiscoverStatusLists\x00")
    if i < 0:
        return {}
    f = raw.find(b"FogOfWarLists\x00", i)
    seg = raw[i:f if f > 0 else i + 5_000_000]
    ns = [(m.start(), m.group(1).decode("ascii", "ignore")) for m in _NIVEL.finditer(seg)]
    return {n: {struct.unpack("<i", h)[0] for h in _HASH.findall(seg[p:ns[k + 1][0] if k + 1 < len(ns) else len(seg)])}
            for k, (p, n) in enumerate(ns)}


def ler_nevoa(raw):
    """{nível: 256×256 bits (1 = já andou por ali), em base64}. No jogo são 2048×2048 pontos, 1 bit cada."""
    i, saida = raw.find(b"FogOfWarLists\x00"), {}
    if i < 0:
        return saida
    for m in re.finditer(rb"/HS3DefaultMaps/Maps/[^\x00]*/([^/\x00]+)\x00\x09\x00\x00\x00FogArray\x00", raw[i:]):
        q = raw.find(b"ByteProperty\x00", i + m.end())
        q = raw.find(struct.pack("<i", NEVOA_LADO * NEVOA_LADO), q, q + 60)
        tam = NEVOA_LADO * NEVOA_LADO // 8
        b = raw[q + 4:q + 4 + tam]
        if q < 0 or len(b) < tam:
            continue
        linha, passo = NEVOA_LADO // 8, NEVOA_LADO // NEVOA_SAIDA
        out = bytearray(NEVOA_SAIDA * NEVOA_SAIDA // 8)
        for y in range(NEVOA_SAIDA):
            ini = y * passo * linha
            soma = 0
            for k in range(passo):               # junta as 8 linhas; cada byte já são 8 pontos vizinhos
                soma |= int.from_bytes(b[ini + k * linha:ini + (k + 1) * linha], "big")
            for x, v in enumerate(soma.to_bytes(linha, "big")):
                if v:
                    out[y * NEVOA_SAIDA // 8 + x // 8] |= 128 >> (x % 8)
        saida[m.group(1).decode("ascii", "ignore")] = base64.b64encode(bytes(out)).decode()
    return saida


def tela(raw, abates, base=None):
    base = base or carregar_mapa()
    desc, nevoa, saida = ler_descobertas(raw), ler_nevoa(raw), {}
    for r, m in base.items():
        achou = desc.get(r)
        if not achou:
            continue
        abs_ = [a for a in abates if a["reserva"] == r and a["tiros_save"] and a["tiros_save"][0].get("local")]
        saida[r] = {"lugares": [p[1:] for p in m["lugares"] if p[0] in achou or p[4]],        # [x, y, categoria, sempre à vista, nome]
                    "zonas": [z[1:] for z in m["zonas"] if z[0] in achou],                      # [x, y, tipo, espécie]
                    "total_lugares": sum(1 for p in m["lugares"] if not p[4]), "total_zonas": len(m["zonas"]),
                    "achou_lugares": sum(1 for p in m["lugares"] if not p[4] and p[0] in achou),
                    "sem_par": len(achou - {p[0] for p in m["lugares"]} - {z[0] for z in m["zonas"]}),
                    "nevoa": nevoa.get(r),
                    "abates": [[a["tiros_save"][0]["local"][0] // 100, a["tiros_save"][0]["local"][1] // 100, a["especie"], a["medalha_nivel"], a["pontos_trofeu"],
                                a["ts"], a["id"]] for a in abs_]}
    return saida
