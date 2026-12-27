"""Fala com o site. Só manda o que mudou; sem internet, tenta de novo na próxima volta sem repetir nada."""
import gzip
import hashlib
import json
import urllib.error
import urllib.request

SITE = "https://hs3-players-rankings.vercel.app"


class SemInternet(Exception):
    pass


class Recusado(Exception):
    def __init__(self, status, msg):
        super().__init__(msg)
        self.status = status


class Api:
    def __init__(self, token=None, site=SITE, versao="0"):
        self.token, self.site, self.versao = token, site, versao

    def pedir(self, metodo, rota, corpo=None, bruto=None):
        dados = bruto if bruto is not None else json.dumps(corpo or {}).encode() if metodo == "POST" else None
        h = {"User-Agent": "HS3PlayersRankings/" + self.versao,
             "Content-Type": "application/octet-stream" if bruto is not None else "application/json"}
        if self.token:
            h["Authorization"] = "Bearer " + self.token
        try:
            with urllib.request.urlopen(urllib.request.Request(f"{self.site}/api/{rota}", data=dados, headers=h, method=metodo), timeout=40) as r:
                b = r.read()
                if r.headers.get("Content-Encoding") == "gzip":       # as telas voltam comprimidas, como foram
                    b = gzip.decompress(b)
                return json.loads(b or b"{}")
        except urllib.error.HTTPError as e:
            try:
                msg = json.loads(e.read()).get("erro")
            except Exception:
                msg = None
            raise Recusado(e.code, msg or f"O site recusou ({e.code}).") from None
        except (OSError, ValueError) as e:
            raise SemInternet(str(e)) from None


def sincronizar(api, estado, carreira, ranking, telas):
    """Manda os abates que faltam e as telas que mudaram. `estado` (gravado pelo chamador) só marca o que o site aceitou."""
    e = estado.setdefault(carreira, {})
    enviados = set(e.get("abates") or [])
    faltam = [a for a in ranking if a["identificador"] not in enviados]
    r = {"novos": 0, "recusados": 0, "de_outra_conta": 0, "telas": 0}
    for i in range(0, len(faltam), 200):
        lote = faltam[i:i + 200]
        x = api.pedir("POST", "abates", {"carreira": carreira, "lista": lote, "versao": api.versao})
        for k in ("novos", "recusados", "de_outra_conta"):
            r[k] += x.get(k) or 0
        enviados |= {a["identificador"] for a in lote}
        e["abates"] = sorted(enviados)
    marcas = e.setdefault("telas", {})
    for rota, dados in telas.items():
        b = json.dumps(dados, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
        m = hashlib.sha256(b).hexdigest()[:16]
        if marcas.get(rota) != m:
            api.pedir("POST", f"tela?carreira={carreira}&rota={rota}", bruto=gzip.compress(b, 9, mtime=0))
            marcas[rota] = m
            r["telas"] += 1
    return r
