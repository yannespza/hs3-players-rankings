"""Ligar PC e celular num navegador de verdade: QR code lido da tela, conta criada no celular e código digitado no PC, troca de conta.
Precisa do site em 8123 com um banco vazio, do opencv e de HS3_SAVE_TESTE:  python3 testes/aparelhos_e2e.py [pasta das fotos]"""
import os
import sys

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

S, SAVE = "http://127.0.0.1:8123", os.environ["HS3_SAVE_TESTE"]
FOTOS = sys.argv[1] if len(sys.argv) > 1 else None
erros = []


def ler_qr(g):
    im = cv2.imdecode(np.frombuffer(g.locator(".conta-qr").screenshot(), np.uint8), cv2.IMREAD_COLOR)
    return cv2.QRCodeDetector().detectAndDecode(im)[0]


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"))

    def aparelho(cel, url="/"):
        c = b.new_context(locale="pt-BR", **({"viewport": {"width": 384, "height": 808}, "is_mobile": True, "has_touch": True, "device_scale_factor": 2} if cel else {"viewport": {"width": 1366, "height": 900}}))
        g = c.new_page()
        g.on("pageerror", lambda e: erros.append(str(e)))
        g.goto(S + url)
        g.wait_for_selector("[data-ajuda=como]")
        return g

    def foto(g, n):
        if FOTOS:
            g.wait_for_timeout(300)
            g.screenshot(path=os.path.join(FOTOS, f"lig_{n}.png"))

    def criar(g, nome, cel):
        g.click("#conta [data-f=entrar]")
        if cel:
            foto(g, "cel_pergunta")
            g.click("[data-f=entrarPasso][data-id=criar]")
        g.fill("#apelido", nome)
        g.check("#aceite")
        g.click("#f-criar button")
        g.wait_for_selector("#rec-cod")
        g.click("[data-f=recGuardada]")

    # 1. conta no PC, celular lê o QR code
    pc = aparelho(False)
    criar(pc, "Conta PC", False)
    pc.set_input_files("#env-arq", SAVE)
    pc.wait_for_selector(".env-feito", timeout=90_000)
    pc.click("#conta [data-f=conectarAparelho]")
    pc.wait_for_selector(".conta-qr")
    foto(pc, "pc_qr")
    link = ler_qr(pc)
    assert link.startswith(S + "/#c="), link
    cel = b.new_context(locale="pt-BR", viewport={"width": 384, "height": 808}, is_mobile=True, has_touch=True, device_scale_factor=2).new_page()
    cel.on("pageerror", lambda e: erros.append(str(e)))
    cel.goto(link)
    cel.wait_for_selector("#p-meus .cac-abas")
    assert cel.evaluate("conta.apelido") == "Conta PC" and "#" not in cel.url
    foto(cel, "cel_dentro")
    pc.wait_for_selector("#con-estado >> text=Aparelho conectado", timeout=10_000)
    foto(pc, "pc_conectado")
    pc.click(".mo-janela [data-f=moFecharModal]")
    # o mesmo celular lê outro QR da mesma conta: continua dentro, sem perguntar
    pc.click("#conta [data-f=conectarAparelho]")
    pc.wait_for_selector(".conta-qr")
    l2 = ler_qr(pc)
    cel.goto("about:blank")
    cel.goto(l2)
    cel.wait_for_selector("text=Este aparelho já está nesta conta")
    pc.click(".mo-janela [data-f=moFecharModal]")
    # nada de passo de Windows no celular
    for aba in ("ranking", "enviar"):
        cel.click(f"#abas [data-id={aba}]")
        cel.wait_for_timeout(500)
        assert "Windows + R" not in cel.inner_text("body"), aba
        assert cel.evaluate("document.documentElement.scrollWidth <= innerWidth"), aba
    foto(cel, "cel_enviar")

    # 2. conta criada no celular, código digitado no PC, save enviado pelo PC
    cel2 = aparelho(True)
    criar(cel2, "Conta Cel", True)
    cel2.wait_for_selector("text=Agora ligue o seu PC")
    foto(cel2, "cel_ligar")
    cod = cel2.inner_text(".mo-janela .conta-codigo")
    pc2 = aparelho(False)
    pc2.click("#conta [data-f=entrar]")
    foto(pc2, "pc_entrar")
    pc2.fill("#cod", cod)
    pc2.click("#f-entrar button")
    pc2.wait_for_selector("#env-escolher")
    cel2.wait_for_selector("#con-estado >> text=Agora envie o save pelo PC", timeout=10_000)
    cel2.click(".mo-janela [data-f=moFecharModal]")
    foto(cel2, "cel_falta")
    cel2.click("#abas [data-id=meus]")
    cel2.wait_for_selector("#p-meus >> text=Falta enviar o save pelo PC")
    foto(cel2, "cel_vazio")
    cel2.click("#p-meus [data-f=verSeChegou]")
    cel2.wait_for_selector("text=Ainda não chegou nada novo do PC")
    pc2.set_input_files("#env-arq", SAVE)
    pc2.wait_for_selector(".env-feito", timeout=90_000)
    cel2.wait_for_selector("#p-meus .cac-abas", timeout=40_000)      # a tela vazia se enche sozinha

    # 3. aparelho de outra conta lê o QR: pergunta antes; voltar não troca, confirmar troca
    pc.click("#conta [data-f=conectarAparelho]")
    pc.wait_for_selector(".conta-qr")
    l3 = ler_qr(pc)
    cel2.goto("about:blank")
    cel2.goto(l3)
    cel2.wait_for_selector("#cf-sim")
    foto(cel2, "cel_trocar")
    assert cel2.evaluate("conta.apelido") == "Conta Cel"
    cel2.click("#cf-sim")
    cel2.wait_for_selector("#conta b:text-is('Conta PC')", state="attached")
    # código usado ou inventado
    cel3 = aparelho(True)
    cel3.goto("about:blank")
    cel3.goto(l3)
    cel3.wait_for_selector("text=Código errado ou vencido")
    # trocou só depois: o PC continua na conta dele
    pc.reload()
    pc.wait_for_selector("#conta >> text=Conta PC")
    b.close()
print("ligação PC e celular: ok. Erros do navegador:", erros)
sys.exit(1 if erros else 0)
