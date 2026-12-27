"""Entrada usada pelo site. O navegador roda este código para ler o save que a pessoa escolheu: o arquivo não sai do
computador dela, só o resultado (o mesmo que o leitor instalado envia)."""
import gc
import gzip
import json
import os

import abates
import leitura

SAIDA = "/saida"
_ld = None


def abrir(caminho):
    """1º passo: que save é este? Devolve JSON com {"carreira", "abates"} ou {"erro": "gravando" | "formato"}."""
    global _ld
    _ld = None
    gc.collect()
    ld = abates.ler_abates(caminho)
    if ld.erro:
        return json.dumps({"erro": ld.erro})
    _ld = ld
    return json.dumps({"carreira": ld.carreira, "abates": len(ld.abates)})


def montar(mtime, censo=None):
    """2º passo, já com o histórico do Manejo guardado no site (texto JSON ou None). Grava cada tela comprimida em /saida
    e devolve JSON com o ranking, os nomes das telas e avisos."""
    global _ld
    ld, _ld, reg, avisos = _ld, None, {}, []
    if censo:
        try:
            reg = json.loads(censo)
        except ValueError:
            reg = None
        if not leitura.censo_valido(reg):
            reg = {}
            avisos.append("censo")
    ranking, telas, validos = leitura.montar(ld, mtime, reg)
    os.makedirs(SAIDA, exist_ok=True)
    for rota, dados in telas.items():
        b = json.dumps(dados, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
        with open(f"{SAIDA}/{rota}.gz", "wb") as f:
            f.write(gzip.compress(b, 6, mtime=0))
    carreira = ld.carreira
    del ld
    gc.collect()
    return json.dumps({"carreira": carreira, "ranking": ranking, "telas": sorted(telas), "validos": validos, "avisos": avisos}, allow_nan=False)
