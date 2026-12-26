import json
import os
import unittest

import abates
import telas

SAVE = os.environ.get("HS3_SAVE_TESTE")


def abate(ident, pontos, ts=1_798_000_000, **m):
    a = {"identificador": ident, "id": ident, "feito_em": "2026-12-20T10:00:00+00:00", "ts": ts, "hora_jogo": 8.5, "do_tutorial": False,
         "reserva": "Colorado_BlockOut", "especie": "Animals.Types.Elk", "sexo": 0, "sexo_nome": "Macho", "peso_kg": 300.0, "idade_dias": 2000,
         "faixa_idade": 3, "genetica": .5, "potencial": .5, "lendario": False, "empalhado": False, "segundos_ate_morte": 10,
         "galhada": None, "pelo_bruto": None, "arma": "ID_X", "municao": "B_Ammo_308", "distancia_m": 120.0, "torre": False, "tiros": 1,
         "pontuacao_bruta": {"animal": [["Weight", pontos]], "caca": [["License", 25, 25], ["Caliber", 20, 20]], "creditos": 100, "xp": 50},
         "tiros_save": [{"arma": "ID_X", "municao": "B_Ammo_308", "distancia_m": 120.0, "energia_j": 3000, "atravessou": True,
                         "orgaos": [["Animals.Organs.Heart", 200]], "local": [1, 2, 3]}]}
    a.update(m)
    return a


class Regras(unittest.TestCase):
    def test_medalha_da_femea_usa_a_tabela_dela(self):
        t = telas.Telas([abate(1, 1)])
        for tag, e in t.base["especies"].items():
            for sexo, k in ((0, "macho"), (1, "femea")):
                if e[k][3]:
                    self.assertEqual(t.nivel({"especie": tag, "sexo": sexo, "pontos_trofeu": e[k][3]}), 4, tag)
                    self.assertNotEqual(t.nivel({"especie": tag, "sexo": sexo, "pontos_trofeu": e[k][3] - .1}), 4, tag)

    def test_tutorial_fora_do_ranking_e_dos_recordes(self):
        t = telas.Telas([abate(1, 100), abate(2, 400, reserva=None, do_tutorial=True)])
        self.assertEqual([x["identificador"] for x in t.para_ranking()], [1])
        self.assertEqual(t.t_recordes()["recordes"][0]["abates"], 1)
        self.assertEqual(len(t.t_abates()), 2)

    def test_ranking_nao_leva_posicao_nem_id(self):
        r = telas.Telas([abate(1, 100)]).para_ranking()[0]
        self.assertEqual(set(r), {"identificador", "feito_em", "especie", "reserva", "sexo", "pontos", "peso_kg", "arma", "municao",
                                  "distancia_m", "tiros", "orgaos", "licenca", "calibre_ok"})

    def test_especie_que_nao_existe_na_base(self):
        t = telas.Telas([abate(1, 100, especie="Animals.Types.Novo.Bicho")])
        self.assertIsNone(t.abates[0]["medalha_nivel"])
        json.dumps(t.todas())

    def test_sem_abates(self):
        json.dumps(telas.Telas([]).todas())


@unittest.skipUnless(SAVE, "sem HS3_SAVE_TESTE")
class ComSave(unittest.TestCase):
    def test_save_inteiro(self):
        t = telas.Telas(abates.ler_abates(SAVE).abates)
        txt = json.dumps(telas.limpo(t.todas()), allow_nan=False)
        self.assertNotIn("7656119", txt)
        for a in t.abates:
            self.assertTrue(a["arma_nome"] and a["calibre_nome"], a["id"])
            for x in a["tiros_save"]:
                self.assertTrue(x["img_arma"] and x["img_municao"], (x["arma"], x["municao"]))


if __name__ == "__main__":
    unittest.main()
