"""Do save lido para o que o site recebe. É o mesmo caminho para o envio pelo site (navegador) e para o leitor instalado."""
import manejo
import telas

RESERVAS = ("Colorado_BlockOut", "Texas_a")
_base = None


def censo_valido(reg):
    """O histórico do Manejo tem a forma certa? (vem do site ou de um arquivo que a pessoa escolheu)"""
    return isinstance(reg, dict) and all(k in RESERVAS and isinstance(r, dict) and isinstance(r.get("fotos"), list)
                                         and isinstance(r.get("eventos"), list) for k, r in reg.items())


def montar(ld, mtime, reg):
    """(ranking, telas, quantos abates valem). `reg` é o histórico do Manejo: é atualizado aqui e volta dentro das telas, como "censo"."""
    global _base
    _base = _base or telas.carregar_base()
    pops = {}
    try:
        pops = manejo.populacoes(ld.raw, mtime)
        manejo.registrar(reg, pops, ld.abates)
    except Exception as e:                            # a contagem do Manejo nunca segura o envio dos abates
        print("manejo:", repr(e))
    t = telas.Telas(ld.abates, _base)
    prontas = telas.limpo(t.todas() | t.da_reserva(ld.raw, reg, pops))
    prontas["censo"] = telas.limpo(reg)
    return telas.limpo(t.para_ranking()), prontas, len(t.validos())
