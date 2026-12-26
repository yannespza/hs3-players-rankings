"""Lê os abates do save do Hunting Simulator 3. Só leitura: o arquivo é aberto com "rb" e nunca é alterado.

O que sai daqui é uma lista escolhida campo a campo. O save guarda também o nome e o número da Steam de quem atirou:
esses dois nunca entram na lista."""
import os
import re
import time
from datetime import datetime, timedelta, timezone

from nucleo import ano_jogo, populacao, tiros_save

EPOCA = datetime(1, 1, 1, tzinfo=timezone.utc)
RESERVAS = (("Colorado", "Colorado_BlockOut"), ("Texas", "Texas_a"))
PELAGENS = {"Albino": "Albino", "Melanistic": "Melânico", "Piebald": "Malhado"}
PARADO_S = 5                      # o jogo pode gravar duas vezes seguidas: só lê com o arquivo quieto


class Leitura:
    def __init__(self, carreira=None, abates=(), raw=None, erro=None):
        self.carreira, self.abates, self.raw, self.erro = carreira, list(abates), raw, erro


def achar_saves(base=None):
    """Os saves deste PC, do mais novo para o mais velho."""
    base = base or os.path.join(os.environ.get("LOCALAPPDATA") or "", "HS3", "Saved", "SaveGames")
    achados = []
    try:
        pastas = [base] + [os.path.join(base, p) for p in os.listdir(base)]
    except OSError:
        return []
    for p in pastas:
        if os.path.isdir(p):
            achados += [os.path.join(p, n) for n in os.listdir(p) if re.fullmatch(r"saveslot_\d+\.sav", n, re.I)]
    return sorted(achados, key=os.path.getmtime, reverse=True)


def quieto(caminho, agora=None):
    return (agora or time.time()) - os.path.getmtime(caminho) >= PARADO_S


def data(ticks):
    """100 ns desde o ano 1 → datetime. None sem data."""
    return EPOCA + timedelta(microseconds=ticks // 10) if ticks else None


def reserva(area):
    return next((r for chave, r in RESERVAS if chave in str(area or "")), None)


def ler_abates(caminho):
    """Leitura(carreira, abates, raw, erro). erro: "gravando" (tentar de novo) ou "formato" (o jogo mudou o save)."""
    try:
        with open(caminho, "rb") as f:
            bruto = f.read()
        raw = populacao.descomprimir(bruto)
    except Exception:
        return Leitura(erro="gravando")
    if len(raw) < 1000:
        return Leitura(erro="gravando")
    m = re.search(rb"CreationDate\x00.{0,48}?(\d{4}\.\d{2}\.\d{2}-\d{2}\.\d{2}\.\d{2})", raw[:4_000_000], re.S)
    if not m:
        return Leitura(erro="formato")
    carreira = m.group(1).decode("ascii")
    if b"AnimalBaggingSaveData" not in raw:
        return Leitura(carreira, raw=raw, erro="formato")
    base = populacao.abates_do_save(raw)
    tiros = tiros_save.ler(raw)
    esperados = len(re.findall(rb"\x00AnimalId\x00", raw[raw.find(b"AnimalBaggingSaveData"):raw.find(b"CreatureShotSaveChunk") if
                                                         raw.find(b"CreatureShotSaveChunk") > raw.find(b"AnimalBaggingSaveData") else None]))
    if esperados and not tiros:            # há abates no arquivo, mas não deu para entender nenhum
        return Leitura(carreira, raw=raw, erro="formato")
    saida = []
    for a in base:
        t = tiros.get(a.get("identificador"))
        if not t:
            continue
        saida.append(_juntar(a, t))
    saida.sort(key=lambda a: a["ts"] or 0)
    return Leitura(carreira, saida, raw)


def _juntar(a, t):
    quando, morte = data(t.get("recolhido")), data(t.get("morte"))
    lista = t.get("tiros") or []
    p0 = lista[0] if lista else {}
    return {
        "identificador": a["identificador"], "id": a.get("id"),
        "feito_em": quando.isoformat(timespec="seconds") if quando else None, "ts": int(quando.timestamp()) if quando else None,
        "hora_jogo": round(morte.hour + morte.minute / 60, 2) if morte else None,
        "do_tutorial": "Hub" in str(a.get("area") or "") or str(a.get("especie") or "").endswith(".Hub"),
        "reserva": reserva(a.get("area")), "especie": a.get("especie"),
        "sexo": a.get("sexo"), "sexo_nome": {0: "Macho", 1: "Fêmea"}.get(a.get("sexo")),
        "peso_kg": a.get("peso_kg"), "idade_dias": a.get("idade_dias"), "faixa_idade": a.get("faixa_idade"),
        "genetica": a.get("genetica"), "potencial": a.get("potencial"), "pontuacao_bruta": a.get("pontuacao"),
        "lendario": t.get("lendario") not in ("None", "", None),
        "pelagem": PELAGENS.get(t.get("lendario")), "dia_jogo": ano_jogo.numero_dia(morte.timestamp() * 1000) if morte else None,
        "empalhado": "Animals.Taxidermized" in t["marcas"],
        "segundos_ate_morte": t.get("segundos_ate_morte"), "galhada": t.get("galhada"), "pelo_bruto": t.get("pelo"),
        "arma": p0.get("arma"), "municao": p0.get("municao"), "distancia_m": p0.get("distancia_m"),
        "torre": p0.get("torre"), "tiros": len(lista), "tiros_save": lista,
    }
