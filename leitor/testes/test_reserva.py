import copy
import json
import os
import unittest

import abates
import historia
import manejo
import mapa
import telas
from testes.test_servico import pop
from testes.test_telas import abate

SAVE = os.environ.get("HS3_SAVE_TESTE")


class Regras(unittest.TestCase):
    def test_linha_do_tempo_tem_data_em_tudo_e_nao_repete_primeira_vez(self):
        t = telas.Telas([abate(i, 100 + i, ts=1_798_000_000 + i) for i in range(1, 61)])
        m = historia.linha(t.validos())["marcos"]
        self.assertTrue(all(x["ts"] for x in m))
        self.assertEqual(sum(x["tipo"] == "inicio" for x in m), 1)
        self.assertEqual([x["titulo"] for x in m if x["tipo"] == "conta"], ["Abate nº 50 da carreira"])

    def test_jornal_junta_por_dia_e_aguenta_vazio(self):
        t = telas.Telas([dict(abate(1, 100), dia_jogo=5), dict(abate(2, 90), dia_jogo=5), dict(abate(3, 90), dia_jogo=6), dict(abate(4, 90), dia_jogo=None)])
        d = historia.jornal(t.validos(), {}, t.nome)
        self.assertEqual([(e["dia"], e["numero"]) for e in d["edicoes"]], [(6, 2), (5, 1)])
        self.assertEqual(historia.jornal([], {}, t.nome), {"edicoes": [], "total": 0})

    def test_manejo_sem_historico_e_com(self):
        reg, p = {}, pop([1, 2, 3])
        manejo.registrar(reg, p, [])
        for a in p["Texas_a"]["animais"].values():
            a.setdefault("idade_salva", a["idade_dias"])
        r = manejo.tela(reg, p, [], str)["reservas"]["Texas_a"]
        self.assertEqual((r["totais"]["vivos"], r["totais"]["novos"], r["totais"]["velhice"]), (3, 0, 0))

    def test_importar_do_app_soma_e_continua_sem_repetir(self):
        velho = {}
        manejo.registrar(velho, pop([1, 2, 3]), [])
        manejo.registrar(velho, pop([3, 4], mtime=2.0), [{"id": 1, "reserva": "Texas_a"}])
        reg = manejo.importar_do_app(copy.deepcopy(velho))
        esperado = {"novos": 1, "abatidos": 1, "velhice": 1}
        self.assertEqual(reg["Texas_a"]["totais"]["Animals.Types.Elk"], esperado)
        manejo.registrar(reg, pop([3, 4], mtime=3.0), [])
        self.assertEqual(reg["Texas_a"]["totais"]["Animals.Types.Elk"], esperado)

    def test_save_sem_mapa(self):
        self.assertEqual((mapa.ler_descobertas(b"nada"), mapa.ler_nevoa(b"nada")), ({}, {}))
        self.assertEqual(mapa.tela(b"nada", []), {})


@unittest.skipUnless(SAVE, "sem HS3_SAVE_TESTE")
class ComSave(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ld = abates.ler_abates(SAVE)
        cls.t = telas.Telas(cls.ld.abates)
        reg, pops = {}, manejo.populacoes(cls.ld.raw, 1.0)
        manejo.registrar(reg, pops, cls.ld.abates)
        cls.d = telas.limpo(cls.t.da_reserva(cls.ld.raw, reg, pops))

    def test_as_cinco_telas_saem(self):
        self.assertEqual(sorted(self.d), ["colecao", "jornal", "linha", "manejo", "mapa"])

    def test_todo_ponto_descoberto_tem_par_na_base(self):
        d = mapa.ler_descobertas(self.ld.raw)
        for r, m in self.d["mapa"].items():
            self.assertEqual(m["sem_par"], 0, r)
            self.assertGreater(len(d[r]), len(m["zonas"]))
            self.assertLess(len(m["zonas"]), m["total_zonas"])

    def test_abates_caem_onde_o_jogador_andou(self):
        import base64
        base = mapa.carregar_mapa()
        for r, m in self.d["mapa"].items():
            b, lado, perto = base64.b64decode(m["nevoa"]), base[r]["lado"], 0
            for x, y, *_ in m["abates"]:
                px, py = int((x / lado + .5) * 256), int((y / lado + .5) * 256)
                perto += any(b[(py + dy) * 32 + (px + dx) // 8] & (128 >> ((px + dx) % 8)) for dy in range(-3, 4) for dx in range(-3, 4))
            self.assertGreater(perto / len(m["abates"]), .95, r)

    def test_nada_da_steam(self):
        self.assertNotIn("7656119", json.dumps(self.d))
        self.assertNotIn("local", json.dumps(self.t.para_ranking()))


if __name__ == "__main__":
    unittest.main()
