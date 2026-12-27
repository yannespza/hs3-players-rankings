import copy
import os
import tempfile
import unittest

import envio
import manejo
import servico
import telas
from testes.test_telas import abate

SAVE = os.environ.get("HS3_SAVE_TESTE")


class ApiFalsa:
    versao, token = "t", None

    def __init__(self):
        self.pedidos, self.cai, self.censo = [], None, None

    def pedir(self, metodo, rota, corpo=None, bruto=None):
        if self.cai and rota.startswith(self.cai):
            raise envio.SemInternet("caiu")
        if metodo == "GET":                              # o histórico do Manejo guardado no site
            if self.censo is None:
                raise envio.Recusado(404, "nada")
            return copy.deepcopy(self.censo)
        self.pedidos.append((rota, corpo))
        return {"novos": len((corpo or {}).get("lista") or [])}


def pop(ids, agora=1_700_000_000_000, mtime=1.0):
    return {"Texas_a": {"animais": {i: {"id": i, "especie": "Animals.Types.Elk", "sexo": 0, "potencial": .5, "bando": 1, "idade_dias": 900,
                                       "vida_max": 4000} for i in ids}, "bandos": {}, "mtime": mtime, "ano": {"agora": agora, "extra": 0}}}


class Envio(unittest.TestCase):
    def test_so_manda_o_que_falta(self):
        api, est = ApiFalsa(), {}
        t = telas.Telas([abate(i, 100) for i in range(450)])
        r = envio.sincronizar(api, est, "c", t.para_ranking(), {"abates": [1]})
        self.assertEqual([len(c["lista"]) for x, c in api.pedidos if x == "abates"], [200, 200, 50])
        self.assertEqual(r["novos"], 450)
        n = len(api.pedidos)
        envio.sincronizar(api, est, "c", t.para_ranking(), {"abates": [1]})
        self.assertEqual(len(api.pedidos), n)
        envio.sincronizar(api, est, "c", t.para_ranking(), {"abates": [1, 2]})
        self.assertEqual(len(api.pedidos), n + 1)

    def test_queda_no_meio_nao_marca_como_enviado(self):
        api, est = ApiFalsa(), {}
        api.cai = "tela"
        t = telas.Telas([abate(1, 100)])
        with self.assertRaises(envio.SemInternet):
            envio.sincronizar(api, est, "c", t.para_ranking(), {"resumo": {}})
        self.assertEqual(est["c"]["abates"], [1])
        self.assertEqual(est["c"]["telas"], {})
        api.cai = None
        self.assertEqual(envio.sincronizar(api, est, "c", t.para_ranking(), {"resumo": {}})["telas"], 1)


class Manejo(unittest.TestCase):
    def test_velhice_nascimento_e_abate(self):
        reg = {}
        manejo.registrar(reg, pop([1, 2, 3]), [])
        manejo.registrar(reg, pop([3, 4], mtime=2.0), [{"id": 1, "reserva": "Texas_a"}, {"id": 2, "reserva": "Colorado_BlockOut"}])
        self.assertEqual(reg["Texas_a"]["totais"]["Animals.Types.Elk"], {"novos": 1, "abatidos": 1, "velhice": 1})
        antes = copy.deepcopy(reg)
        manejo.registrar(reg, pop([3, 4], mtime=2.0), [])
        self.assertEqual(reg, antes)

    def test_save_antigo_de_volta_nao_inventa_mortes(self):
        reg = {}
        manejo.registrar(reg, pop([1, 2, 3], agora=2_000_000_000_000), [])
        manejo.registrar(reg, pop([7, 8], agora=1_700_000_000_000, mtime=2.0), [])
        self.assertNotIn("totais", reg["Texas_a"])


class Censo(unittest.TestCase):
    def test_vale_o_historico_do_site_e_na_falta_o_deste_pc(self):
        with tempfile.TemporaryDirectory() as d:
            api = ApiFalsa()
            s = servico.Servico(d, d, api)
            local = {"Texas_a": {"fotos": [], "eventos": [], "totais": {"x": {"novos": 1}}}}
            self.assertEqual(s._censo("c", local), local)                      # o site ainda não tem
            api.censo = {"Texas_a": {"fotos": [], "eventos": [], "totais": {"x": {"novos": 9}}}}
            self.assertEqual(s._censo("c", local), api.censo)                  # o envio pelo navegador também escreve lá
            api.censo = {"lixo": 1}
            self.assertEqual(s._censo("c", local), local)
            api.cai = "minha"
            with self.assertRaises(envio.SemInternet):
                s._censo("c", local)


@unittest.skipUnless(SAVE, "sem HS3_SAVE_TESTE")
class Inteiro(unittest.TestCase):
    def test_volta_completa(self):
        with tempfile.TemporaryDirectory() as d:
            saves, dados = os.path.join(d, "s"), os.path.join(d, "d")
            os.mkdir(saves)
            os.mkdir(dados)
            alvo = os.path.join(saves, "saveslot_0.sav")
            with open(SAVE, "rb") as a, open(alvo, "wb") as b:
                b.write(a.read())
            os.utime(alvo, (1, 1))
            api = ApiFalsa()
            s = servico.Servico(dados, saves, api)
            s.volta()
            self.assertEqual(api.pedidos, [])          # sem conta não sai nada
            s.conta = {"token": "x"}
            s.volta()
            self.assertEqual(sum(len(c["lista"]) for r, c in api.pedidos if r == "abates"), len(telas.Telas(__import__("abates").ler_abates(SAVE).abates).validos()))
            n, pedidos = len(api.pedidos), list(api.pedidos)
            s.volta()
            self.assertEqual(len(api.pedidos), n)
            self.assertEqual(sorted(os.listdir(saves)), ["saveslot_0.sav"])
            self.assertEqual(os.path.getmtime(alvo), 1)
            # recusa do site: espera antes de insistir; falha do servidor: tenta já na volta seguinte
            for status, tentativas in ((400, 1), (500, 2)):
                s.lidos, s.espera, vezes = {}, 0, []

                def recusa(*a, **k):
                    vezes.append(1)
                    raise envio.Recusado(status, "não")
                s.estado, api.pedir = {}, recusa
                s.volta()
                s.volta()
                self.assertEqual(len(vezes), tentativas, status)
            self.assertIn("tela?carreira=2026.10.31-09.14.49&rota=censo", [r for r, c in pedidos])   # o histórico do Manejo também vai para o site
            m = [x for x in os.listdir(dados) if x.startswith("manejo_")]
            self.assertEqual(len(m), 1)
            reg = servico.ler_json(os.path.join(dados, m[0]), {})
            self.assertGreater(len(reg["Colorado_BlockOut"]["ultimo"]), 100)


if __name__ == "__main__":
    unittest.main()
