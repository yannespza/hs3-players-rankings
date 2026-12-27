"""O trabalho do leitor: vê se o save mudou, lê, conta o Manejo e envia. Guarda os dados dele em
%LOCALAPPDATA%\\HS3PlayersRankings e nunca escreve na pasta do jogo."""
import gc
import json
import os
import threading
import time

import abates
import envio
import leitura

VERSAO = "1.0.0"
ESPERA_S = 600
try:
    from versao import VERSAO                       # gravado na hora de montar o instalador
except ImportError:
    pass


def pasta_dados():
    p = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "HS3PlayersRankings")
    os.makedirs(p, exist_ok=True)
    return p


def ler_json(p, padrao):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return padrao


def gravar_json(p, v):
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(v, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(p + ".tmp", p)


class Servico:
    def __init__(self, pasta=None, saves=None, api=None):
        self.pasta, self.saves = pasta or pasta_dados(), saves
        self.conta = ler_json(self._p("conta.json"), {})
        self.estado = ler_json(self._p("enviado.json"), {})
        self.cfg = ler_json(self._p("ajustes.json"), {})
        self.api = api or envio.Api(versao=VERSAO)
        self.api.token = self.conta.get("token")
        self.lidos, self.situacao, self.trava, self.espera = {}, "Procurando o save do jogo…", threading.Lock(), 0

    def _p(self, n):
        return os.path.join(self.pasta, n)

    # -------------------------------------------------------- conta
    def entrar(self, apelido):
        self._guardar_conta(self.api.pedir("POST", "entrar", {"apelido": apelido, "aceite": 2}))   # 2: leu que a ficha fica à vista

    def recuperar(self, codigo):
        c = self.api.pedir("POST", "recuperar", {"codigo": codigo})
        self._guardar_conta(dict(c, recuperacao=codigo.strip().upper()))

    def _guardar_conta(self, c):
        with self.trava:
            self.conta, self.estado, self.lidos, self.espera = c, {}, {}, 0
            self.api.token = c["token"]
            gravar_json(self._p("conta.json"), c)
            gravar_json(self._p("enviado.json"), {})
            self.situacao = "Lendo o save…"

    def apagar_conta(self):
        self.api.pedir("POST", "apagar")
        with self.trava:
            self.conta, self.estado, self.api.token, self.lidos = {}, {}, None, {}
            for n in ("conta.json", "enviado.json"):
                if os.path.exists(self._p(n)):
                    os.remove(self._p(n))

    def codigo(self):
        return self.api.pedir("POST", "codigo")["codigo"]

    # -------------------------------------------------------- volta
    def volta(self):
        """Uma passada por todos os saves do PC. Chamada a cada poucos segundos."""
        if not self.conta.get("token") or self.cfg.get("pausado"):
            self.situacao = "Pausado" if self.cfg.get("pausado") else "Falta entrar no ranking"
            return
        if time.time() < self.espera:
            return
        with self.trava:
            lista = abates.achar_saves(self.saves)
            if not lista:
                self.situacao = "Não achei o save do Hunting Simulator 3 neste PC"
                return
            for p in lista:
                try:
                    mt = os.path.getmtime(p)
                    if self.lidos.get(p) == mt or not abates.quieto(p):
                        continue
                    self._um(p, mt)
                except envio.SemInternet:
                    self.situacao = "Sem internet: envio assim que voltar"
                    return
                except envio.Recusado as e:
                    self.situacao = "A conta foi trocada de PC: entre de novo com o código de recuperação" if e.status == 401 else str(e)
                    if e.status != 429 and e.status < 500:
                        self.espera = time.time() + ESPERA_S      # o site não aceitou: insistir na hora não resolve
                    return
                except OSError:
                    continue                          # o jogo está gravando: fica para a próxima volta
                finally:
                    gc.collect()                      # o save aberto ocupa ~55 MB

    def _censo(self, carreira, local):
        """O histórico do Manejo. Vale o que está no site, porque o envio pelo navegador também escreve lá; se o site ainda
        não tem, vale o deste PC."""
        try:
            reg = self.api.pedir("GET", f"minha?carreira={carreira}&rota=censo")
        except envio.Recusado as e:
            if e.status != 404:
                raise
            return local
        return reg if leitura.censo_valido(reg) and reg else local

    def _um(self, p, mt):
        ld = abates.ler_abates(p)
        if ld.erro == "gravando":
            return
        if ld.erro == "formato":
            self.situacao = "O jogo mudou o formato do save: aguarde uma versão nova do leitor"
            self.lidos[p] = mt
            return
        n = "manejo_" + ld.carreira + ".json"
        reg = self._censo(ld.carreira, ler_json(self._p(n), {}))
        ranking, prontas, validos = leitura.montar(ld, mt, reg)
        gravar_json(self._p(n), reg)
        ld.raw = None
        try:
            r = envio.sincronizar(self.api, self.estado, ld.carreira, ranking, prontas)
        finally:
            gravar_json(self._p("enviado.json"), self.estado)
        self.lidos[p] = mt
        fora = self.estado[ld.carreira]["fora"] = self.estado[ld.carreira].get("fora", 0) + r["de_outra_conta"]
        gravar_json(self._p("enviado.json"), self.estado)
        self.situacao = f"{validos - fora} abates no ranking · enviado às {time.strftime('%H:%M')}"
        if fora:
            self.situacao += f" · {fora} já estavam em outra conta"
