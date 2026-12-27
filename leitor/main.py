"""HS3 Player's Rankings – leitor. Uma janela pequena e um ícone perto do relógio."""
import os
import queue
import sys
import threading
import time
import tkinter as tk
import traceback
import urllib.request
import json
import webbrowser
from tkinter import messagebox, ttk

import envio
import servico

NOME = "HS3 Player's Rankings"
REPO = "yannespza/hs3-players-rankings"
FUNDO, PAPEL, TINTA, FRACO, BOTAO = "#2c1b11", "#efe2c4", "#33210f", "#6b5434", "#8c4a1f"
CHAVE_INICIO = r"Software\Microsoft\Windows\CurrentVersion\Run"

O_QUE_LE = """Este programa fica instalado no seu PC, fora da pasta do jogo. Ele só abre o arquivo do save para ler: não muda o save, não instala nada no jogo e não mexe no jogo aberto."""
O_QUE_VAI = """Fica à vista de todos no ranking: o seu apelido e o seu melhor abate de cada espécie, com a ficha completa (pontos, medalha, peso, arma, cada tiro, distância, órgãos, vento, horário do jogo e data). Você pode fechar a ficha no site.

Só você vê: a lista completa dos seus abates, o lugar deles no mapa, o manejo e o jornal da sua reserva.

Nunca sai do seu PC: o arquivo do save, o seu nome e número da Steam."""


def recurso(n):
    return os.path.join(getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__))), n)


def ja_aberto():
    """Só uma cópia por vez."""
    if os.name != "nt":
        return False
    import ctypes
    global _mutex
    _mutex = ctypes.windll.kernel32.CreateMutexW(None, False, "HS3PlayersRankings")
    return ctypes.windll.kernel32.GetLastError() == 183


def iniciar_com_windows(ligar=None):
    """None = só pergunta como está. A chave pode não existir num Windows novo: isso não é erro."""
    if os.name != "nt":
        return False
    import winreg
    raiz, nome = winreg.HKEY_CURRENT_USER, "HS3PlayersRankings"
    try:
        if ligar is True:
            with winreg.CreateKeyEx(raiz, CHAVE_INICIO, 0, winreg.KEY_SET_VALUE) as k:
                winreg.SetValueEx(k, nome, 0, winreg.REG_SZ, f'"{sys.executable}" --quieto')
        elif ligar is False:
            with winreg.OpenKey(raiz, CHAVE_INICIO, 0, winreg.KEY_SET_VALUE) as k:
                winreg.DeleteValue(k, nome)
    except OSError:
        pass
    try:
        with winreg.OpenKey(raiz, CHAVE_INICIO, 0, winreg.KEY_READ) as k:
            winreg.QueryValueEx(k, nome)
            return True
    except OSError:
        return False


def versao_nova():
    """O número da versão nova, ou None."""
    try:
        with urllib.request.urlopen(urllib.request.Request(f"https://api.github.com/repos/{REPO}/releases/latest",
                                                           headers={"User-Agent": "HS3PlayersRankings"}), timeout=20) as r:
            v = json.load(r)["tag_name"].lstrip("v")
        num = lambda s: [int(x) for x in s.split(".")]
        return v if num(v) > num(servico.VERSAO) else None
    except Exception:
        return None


class Janela:
    def __init__(self, quieto=False, servico_=None, so_janela=False, escala=None):
        self.s, self.fila, self.icone, self.fim = servico_ or servico.Servico(), queue.Queue(), None, threading.Event()
        self.acorda = threading.Event()
        self.r = tk.Tk()
        self.r.title(NOME)
        self.r.configure(bg=FUNDO)
        if escala:                         # os testes imitam o Windows com letras em 125%
            self.r.tk.call("tk", "scaling", escala * 96 / 72)
        # com as letras do Windows ampliadas, a janela e a quebra de linha crescem junto
        self.f, self.aperto = max(1.0, self.r.winfo_fpixels("1i") / 96), False
        self.r.geometry(f"{int(460 * self.f)}x{int(560 * self.f)}")
        self.r.minsize(int(420 * self.f), int(520 * self.f))
        try:
            self.r.iconbitmap(recurso("icone.ico"))
        except tk.TclError:
            pass
        self.r.protocol("WM_DELETE_WINDOW", self.esconder)
        tk.Label(self.r, text=NOME, bg=FUNDO, fg=PAPEL, font=("Georgia", 17, "bold")).pack(pady=(18, 10))
        self.corpo = tk.Frame(self.r, bg=PAPEL, padx=20, pady=16)
        self.corpo.pack(fill="both", expand=True, padx=16, pady=(0, 16))
        self.nova = None
        self.desenhar()
        if so_janela:                      # os testes só medem a janela: sem ícone, sem leitura e sem rede
            return
        self.bandeja()
        threading.Thread(target=self.trabalho, daemon=True).start()
        threading.Thread(target=self.ver_versao, daemon=True).start()
        self.r.after(400, self.bater)
        if quieto and self.s.conta.get("token"):
            self.r.withdraw()

    # ---------------------------------------------------------------- pedaços da janela
    def texto(self, t, tam=10, cor=TINTA, negrito=False, topo=0):
        w = tk.Label(self.corpo, text=t, bg=PAPEL, fg=cor, justify="left", anchor="w", wraplength=int(380 * self.f),
                     font=("Segoe UI", tam - self.aperto, "bold" if negrito else "normal"))
        w.pack(fill="x", pady=(topo // 2 if self.aperto else topo, 0))
        return w

    def botao(self, t, f, forte=True, pai=None):
        b = tk.Button(pai or self.corpo, text=t, command=f, relief="flat", cursor="hand2", padx=12, pady=3 if self.aperto else 7, font=("Segoe UI", 10, "bold"),
                      bg=BOTAO if forte else "#d8c69d", fg="#fff" if forte else TINTA, activebackground="#a4602f" if forte else "#cbb78a",
                      activeforeground="#fff" if forte else TINTA)
        b.pack(fill="x", pady=(5 if self.aperto else 8, 0))
        return b

    def desenhar(self):
        for w in self.corpo.winfo_children():
            w.destroy()
        self.sit = None
        (self.tela_conta if self.s.conta.get("token") else self.tela_entrada)()
        self.elo("Desinstalar o leitor", self.desinstalar, FRACO)
        self.ajustar()

    def ajustar(self):
        """A janela cresce até caber tudo: nenhum botão fica cortado embaixo. Em tela baixa, aperta as letras."""
        self.r.update_idletasks()
        limite = self.r.winfo_screenheight() - 90
        if self.r.winfo_reqheight() > limite and not self.aperto:
            self.aperto = True
            return self.desenhar()
        self.r.geometry(f"{int(460 * self.f)}x{min(max(int(560 * self.f), self.r.winfo_reqheight()), limite)}")

    def tela_entrada(self):
        self.texto("O que ele lê", 11, negrito=True)
        self.texto(O_QUE_LE, 9, FRACO)
        self.texto("O que vai para o site", 11, negrito=True, topo=10)
        self.texto(O_QUE_VAI, 9, FRACO)
        self.texto("Seu apelido no ranking", 10, negrito=True, topo=12)
        self.apelido = ttk.Entry(self.corpo, font=("Segoe UI", 11))
        self.apelido.pack(fill="x", pady=(4, 0))
        self.aceito = tk.BooleanVar()
        tk.Checkbutton(self.corpo, text="Li e aceito participar do ranking", variable=self.aceito, bg=PAPEL, fg=TINTA, activebackground=PAPEL,
                       selectcolor="#fff", font=("Segoe UI", 10)).pack(anchor="w", pady=(8, 0))
        self.b_entrar = self.botao("Entrar no ranking", self.entrar)
        self.botao("Já tenho conta (código de recuperação)", self.recuperar, False)

    def tela_conta(self):
        self.texto("Olá, " + self.s.conta["apelido"], 14, negrito=True)
        self.sit = self.texto(self.s.situacao, 10, FRACO, topo=4)
        self.botao("Abrir meu painel", self.abrir_site)
        self.botao("Conectar o celular", self.celular, False)
        self.b_pausa = self.botao("Voltar a enviar" if self.s.cfg.get("pausado") else "Pausar o envio", self.pausar, False)
        self.inicio = tk.BooleanVar(value=iniciar_com_windows())
        tk.Checkbutton(self.corpo, text="Abrir junto com o Windows", variable=self.inicio, command=lambda: iniciar_com_windows(self.inicio.get()),
                       bg=PAPEL, fg=TINTA, activebackground=PAPEL, selectcolor="#fff", font=("Segoe UI", 10)).pack(anchor="w", pady=(12, 0))
        self.texto("Código de recuperação", 10, negrito=True, topo=12)
        self.texto("Guarde num lugar seguro. Com ele você recupera a conta se trocar ou formatar o PC. Não mostre a ninguém.", 9, FRACO)
        linha = tk.Frame(self.corpo, bg=PAPEL)
        linha.pack(fill="x", pady=(4, 0))
        cod = ttk.Entry(linha, font=("Consolas", 11))
        cod.insert(0, "•••• •••• •••• ••••")
        cod.configure(state="readonly")
        cod.pack(side="left", fill="x", expand=True)

        def ver():
            cod.configure(state="normal")
            cod.delete(0, "end")
            cod.insert(0, self.s.conta.get("recuperacao") or "")
            cod.configure(state="readonly")
        tk.Button(linha, text="Mostrar", command=ver, relief="flat", bg="#d8c69d", fg=TINTA, padx=10).pack(side="left", padx=(6, 0))
        if self.nova:
            self.botao(f"Baixar a versão {self.nova}", lambda: webbrowser.open(f"https://github.com/{REPO}/releases/latest"))
        self.elo("Sair do ranking e apagar meus dados", self.apagar, "#8a2b16")

    def elo(self, texto, comando, cor):
        """Um atalho discreto no pé da janela."""
        tk.Button(self.corpo, text=texto, command=comando, relief="flat", bg=PAPEL, fg=cor, cursor="hand2", bd=0,
                  activebackground=PAPEL, font=("Segoe UI", 9, "underline")).pack(side="bottom", pady=(4 if self.aperto else 8, 0))

    # ---------------------------------------------------------------- ações (rede fora da janela)
    def fazer(self, f, ok=None):
        def roda():
            try:
                v = f()
                self.fila.put(lambda: ok and ok(v))
            except (envio.Recusado, envio.SemInternet) as e:
                m = str(e) if isinstance(e, envio.Recusado) else "Sem internet agora. Tente de novo daqui a pouco."
                self.fila.put(lambda: (messagebox.showwarning(NOME, m, parent=self.r), self.desenhar() if self.s.conta.get("token") else None))
        threading.Thread(target=roda, daemon=True).start()

    def entrar(self):
        n = self.apelido.get().strip()
        if not self.aceito.get():
            return messagebox.showinfo(NOME, "Marque a caixa para participar.", parent=self.r)
        if len(n) < 2:
            return messagebox.showinfo(NOME, "Escolha um apelido com pelo menos 2 letras.", parent=self.r)
        self.fazer(lambda: self.s.entrar(n), self.entrou)

    def entrou(self, _=None):
        self.acorda.set()
        self.desenhar()

    def recuperar(self):
        j = tk.Toplevel(self.r, bg=PAPEL, padx=18, pady=16)
        j.title("Recuperar a conta")
        j.transient(self.r)
        tk.Label(j, text="Digite o código de recuperação:", bg=PAPEL, fg=TINTA, font=("Segoe UI", 10)).pack(anchor="w")
        e = ttk.Entry(j, font=("Consolas", 12), width=24)
        e.pack(pady=8)
        e.focus()
        self.botao("Recuperar", lambda: (self.fazer(lambda c=e.get(): self.s.recuperar(c), self.entrou), j.destroy()), pai=j)

    def abrir_site(self):
        self.fazer(self.s.codigo, lambda c: webbrowser.open(f"{envio.SITE}/#c={c}"))

    def celular(self):
        def mostrar(c):
            messagebox.showinfo("Conectar o celular", f"No celular, abra no navegador:\n{envio.SITE.replace('https://', '')}\n\nToque em Entrar, no alto, e digite:\n\n{c}\n\n"
                                "O código vale 10 minutos e serve uma vez. O celular fica conectado por 90 dias.", parent=self.r)
        self.fazer(self.s.codigo, mostrar)

    def pausar(self):
        self.s.cfg["pausado"] = not self.s.cfg.get("pausado")
        servico.gravar_json(self.s._p("ajustes.json"), self.s.cfg)
        self.acorda.set()
        self.desenhar()

    def desinstalar(self):
        """Abre o desinstalador, que pergunta antes e fecha o leitor sozinho."""
        un = os.path.join(os.path.dirname(os.path.abspath(sys.executable)), "unins000.exe")
        if os.path.exists(un):
            os.startfile(un)
        else:
            messagebox.showinfo(NOME, "Para desinstalar, abra as Configurações do Windows, vá em Aplicativos e procure HS3 Player's Rankings.", parent=self.r)

    def apagar(self):
        if messagebox.askyesno(NOME, "Apagar a sua conta, os seus abates e a sua posição no ranking? Não dá para desfazer.\n\nO seu save não muda.",
                               icon="warning", default="no", parent=self.r):
            self.fazer(self.s.apagar_conta, lambda _: self.desenhar())

    # ---------------------------------------------------------------- vida do programa
    def trabalho(self):
        while not self.fim.is_set():
            try:
                self.s.volta()
            except Exception:
                self.s.situacao = "Algo deu errado nesta leitura. Vou tentar de novo."
                with open(self.s._p("erro.txt"), "w", encoding="utf-8") as f:
                    f.write(time.strftime("%d/%m/%Y %H:%M ") + servico.VERSAO + "\n" + traceback.format_exc())
            self.acorda.wait(15)
            self.acorda.clear()

    def ver_versao(self):
        while not self.fim.is_set():
            v = versao_nova()
            if v and v != self.nova:
                self.nova = v
                self.fila.put(self.desenhar if self.s.conta.get("token") else lambda: None)
            self.fim.wait(12 * 3600)

    def bater(self):
        while True:
            try:
                self.fila.get_nowait()()
            except queue.Empty:
                break
        if self.sit is not None and self.sit.cget("text") != self.s.situacao:
            self.sit.configure(text=self.s.situacao)
        self.r.after(400, self.bater)

    def bandeja(self):
        try:
            import pystray
            from PIL import Image
            img = Image.open(recurso("icone.png"))
        except Exception:
            return
        na_janela = lambda f: lambda *_: self.fila.put(f)
        self.icone = pystray.Icon("hs3pr", img, NOME, pystray.Menu(
            pystray.MenuItem("Mostrar", na_janela(self.mostrar), default=True),
            pystray.MenuItem("Abrir meu painel", na_janela(self.abrir_site)),
            pystray.MenuItem("Fechar", na_janela(self.sair))))
        threading.Thread(target=self.icone.run, daemon=True).start()

    def mostrar(self):
        self.r.deiconify()
        self.r.lift()

    def esconder(self):
        if not self.icone:
            return self.sair()
        self.r.withdraw()
        if not self.s.cfg.get("avisou_bandeja"):
            self.s.cfg["avisou_bandeja"] = True
            servico.gravar_json(self.s._p("ajustes.json"), self.s.cfg)
            try:
                self.icone.notify("Continuo aqui, perto do relógio, enviando os abates novos.", NOME)
            except Exception:
                pass

    def sair(self):
        self.fim.set()
        self.acorda.set()
        if self.icone:
            self.icone.stop()
        self.r.destroy()


def principal():
    if "--teste" in sys.argv:            # usado ao montar o instalador: confere se tudo foi embutido
        import telas
        print(servico.VERSAO, len(telas.carregar_base()["especies"]))
        return
    if ja_aberto():
        return
    Janela("--quieto" in sys.argv).r.mainloop()


if __name__ == "__main__":
    principal()
