"""O caminho do site: o navegador abre o save e monta o envio com o mesmo código do leitor."""
import gzip
import json
import os
import tempfile
import unittest

import abates
import leitura
import navegador

SAVE = os.environ.get("HS3_SAVE_TESTE")


class SemSave(unittest.TestCase):
    def test_arquivo_que_nao_e_save_avisa_sem_quebrar(self):
        with tempfile.NamedTemporaryFile(suffix=".sav", delete=False) as f:
            f.write(b"isto nao e um save" * 200)
        self.addCleanup(os.remove, f.name)
        self.assertIn(json.loads(navegador.abrir(f.name))["erro"], ("gravando", "formato"))

    def test_historico_so_entra_se_tiver_a_forma_certa(self):
        bom = {"Texas_a": {"fotos": [], "eventos": []}}
        self.assertTrue(leitura.censo_valido(bom))
        self.assertTrue(leitura.censo_valido({}))
        for ruim in (None, [], "x", {"Outra": bom["Texas_a"]}, {"Texas_a": {"fotos": 1, "eventos": []}}, {"Texas_a": []}):
            self.assertFalse(leitura.censo_valido(ruim), ruim)


@unittest.skipUnless(SAVE, "sem HS3_SAVE_TESTE")
class ComSave(unittest.TestCase):
    def test_dois_passos_dao_o_mesmo_que_o_leitor(self):
        with tempfile.TemporaryDirectory() as d:
            navegador.SAIDA = d
            a = json.loads(navegador.abrir(SAVE))
            self.assertRegex(a["carreira"], r"^\d{4}\.\d\d\.\d\d-")
            r = json.loads(navegador.montar(123.0, "isto nao e json"))
            self.assertEqual(r["avisos"], ["censo"])
            ld = abates.ler_abates(SAVE)
            ranking, telas, validos = leitura.montar(ld, 123.0, {})
            self.assertEqual(r["ranking"], json.loads(json.dumps(ranking)))
            self.assertEqual(r["validos"], validos)
            self.assertEqual(sorted(r["telas"]), sorted(telas))
            for rota in r["telas"]:
                with open(os.path.join(d, rota + ".gz"), "rb") as f:
                    self.assertEqual(json.loads(gzip.decompress(f.read())), json.loads(json.dumps(telas[rota])), rota)
            # nada do save nem da Steam vai junto
            with open(os.path.join(d, "abates.gz"), "rb") as f:
                self.assertNotIn(b"7656119", gzip.decompress(f.read()))


if __name__ == "__main__":
    unittest.main()
