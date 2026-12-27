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
    def janela(self, conta, nova=None, escala=None):
        s = types.SimpleNamespace(conta=conta, cfg={}, situacao="473 abates no ranking · enviado às 21:02 · 12 já estavam em outra conta")
        j = main.Janela(servico_=s, so_janela=True, escala=escala)
        self.addCleanup(j.r.destroy)
        j.nova = nova
        j.desenhar()
        j.r.update()
        return j

    def cabe(self, j, nome):
        precisa, tem, tela = j.r.winfo_reqheight(), j.r.winfo_height(), j.r.winfo_screenheight()
        print(nome, "precisa", precisa, "tem", tem, "tela", tela, "apertado", j.aperto)
        self.assertLessEqual(precisa, tem)
        self.assertLessEqual(tem, tela - 90)        # sobra lugar para o título da janela e a barra do Windows
        for w in j.corpo.winfo_children():           # todo botão e texto aparece inteiro
            self.assertLessEqual(w.winfo_rooty() + w.winfo_height(), j.corpo.winfo_rooty() + j.corpo.winfo_height(), w)

    CONTA = {"token": "x", "apelido": "Um Apelido Bem Comprido!", "recuperacao": "ABCD-EFGH-JKLM-NPQR"}

    def test_entrada_mostra_o_botao_de_entrar(self):
        self.cabe(self.janela({}), "entrada")

    def test_conta_com_aviso_de_versao_nova(self):
        self.cabe(self.janela(self.CONTA, nova="9.9.9"), "conta")

    def test_letras_do_windows_em_125_numa_tela_baixa(self):
        self.cabe(self.janela({}, escala=1.25), "entrada 125%")
        self.cabe(self.janela(self.CONTA, nova="9.9.9", escala=1.25), "conta 125%")


@unittest.skipUnless(main and os.name == "nt", "só no Windows")
class AbrirComOWindows(unittest.TestCase):
    def test_liga_desliga_e_nao_quebra_sem_a_chave(self):
        antes = main.iniciar_com_windows()
        self.addCleanup(main.iniciar_com_windows, antes)
        self.assertIs(main.iniciar_com_windows(True), True)
        self.assertIs(main.iniciar_com_windows(False), False)
        self.assertIs(main.iniciar_com_windows(False), False)      # desligar duas vezes


if __name__ == "__main__":
    unittest.main()
