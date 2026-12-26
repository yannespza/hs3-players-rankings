"""python -m unittest discover -s leitor/testes -t leitor
Os testes com save de verdade só rodam com HS3_SAVE_TESTE apontando para uma CÓPIA do arquivo."""
import os
import tempfile
import unittest
from collections import Counter

import abates

SAVE = os.environ.get("HS3_SAVE_TESTE")


class SemSave(unittest.TestCase):
    def test_arquivo_cortado_nao_vira_lista_vazia(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "saveslot_0.sav")
            with open(p, "wb") as f:
                f.write(b"HS3S" + b"\0" * 60)
            self.assertEqual(abates.ler_abates(p).erro, "gravando")

    def test_arquivo_que_sumiu(self):
        self.assertEqual(abates.ler_abates("/nao/existe.sav").erro, "gravando")

    def test_acha_os_saves_e_ignora_o_resto(self):
        with tempfile.TemporaryDirectory() as d:
            os.mkdir(os.path.join(d, "steam1"))
            for n in ("saveslot_0.sav", "saveslotinfo.sav", "gamesettings.sav"):
                open(os.path.join(d, "steam1", n), "wb").close()
            self.assertEqual([os.path.basename(x) for x in abates.achar_saves(d)], ["saveslot_0.sav"])
        self.assertEqual(abates.achar_saves("/nao/existe"), [])


@unittest.skipUnless(SAVE, "sem HS3_SAVE_TESTE")
class ComSave(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.antes = (os.path.getsize(SAVE), os.path.getmtime(SAVE))
        cls.l = abates.ler_abates(SAVE)

    def test_todos_os_abates_completos(self):
        a = self.l.abates
        self.assertIsNone(self.l.erro)
        self.assertGreater(len(a), 0)
        self.assertEqual(len({x["identificador"] for x in a}), len(a))
        for x in a:
            self.assertTrue(x["feito_em"] and x["arma"] and x["distancia_m"] and x["tiros_save"] and x["pontuacao_bruta"], x["id"])

    def test_id_repetido_nao_troca_os_tiros(self):
        rep = [i for i, n in Counter(x["id"] for x in self.l.abates).items() if n > 1]
        for i in rep:
            g = [x for x in self.l.abates if x["id"] == i]
            self.assertEqual(len({x["tiros_save"][0]["local"][0] for x in g}), len(g))

    def test_nada_da_steam_sai(self):
        txt = repr(self.l.abates)
        self.assertNotIn("7656119", txt)
        self.assertNotIn("Nickname", txt)

    def test_nao_mexe_no_arquivo(self):
        self.assertEqual((os.path.getsize(SAVE), os.path.getmtime(SAVE)), self.antes)


if __name__ == "__main__":
    unittest.main()
