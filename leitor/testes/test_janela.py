"""A janela do leitor mostra tudo sem cortar. Só roda onde há tela (no Windows, ao montar o instalador)."""
import os
import types
import unittest

try:
    import main
except Exception:                       # sem tkinter neste computador
    main = None


@unittest.skipUnless(main and os.name == "nt", "só no Windows")
class Cabe(unittest.TestCase):
    def janela(self, conta, nova=None):
        s = types.SimpleNamespace(conta=conta, cfg={}, situacao="473 abates no ranking · enviado às 21:02 · 12 já estavam em outra conta")
        j = main.Janela(servico_=s, so_janela=True)
        self.addCleanup(j.r.destroy)
        j.nova = nova
        j.desenhar()
        j.r.update()
        return j

    def cabe(self, j, nome):
        precisa, tem = j.r.winfo_reqheight(), j.r.winfo_height()
        print(nome, "precisa", precisa, "tem", tem, "tela", j.r.winfo_screenheight())
        self.assertLessEqual(precisa, tem)
        self.assertLessEqual(precisa, 680)          # cabe num notebook com tela de 768 de altura

    def test_entrada_mostra_o_botao_de_entrar(self):
        j = self.janela({})
        self.cabe(j, "entrada")
        for b in j.corpo.winfo_children():
            self.assertLessEqual(b.winfo_rooty() + b.winfo_height(), j.corpo.winfo_rooty() + j.corpo.winfo_height(), b)

    def test_conta_com_aviso_de_versao_nova(self):
        self.cabe(self.janela({"token": "x", "apelido": "Um Apelido Bem Comprido!", "recuperacao": "ABCD-EFGH-JKLM-NPQR"}, nova="9.9.9"), "conta")


if __name__ == "__main__":
    unittest.main()
