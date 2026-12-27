"""Leitura automática pelo site: arrasta o save uma vez e confere se a página o relê quando o jogo grava.
Precisa de tela (xvfb-run), do site em 8123 com um banco vazio e de dois saves da mesma carreira, o antigo e o novo:
  xvfb-run -a python3 testes/automatico_e2e.py antigo.sav novo.sav /pasta/bloqueada/pelo/chrome"""
import os
import shutil
import sys
import tempfile
import time

from playwright.sync_api import sync_playwright

ANTIGO, NOVO, PASTA = sys.argv[1:4]
FOTOS = sys.argv[4] if len(sys.argv) > 4 else None
alvo, erros, envios = os.path.join(PASTA, "saveslot_0.sav"), [], []


def grava(origem, idade=0):
    """como o jogo: escreve ao lado e troca"""
    shutil.copyfile(origem, alvo + ".tmp")
    os.utime(alvo + ".tmp", (time.time() - idade,) * 2)
    os.replace(alvo + ".tmp", alvo)


with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                             headless=False, viewport={"width": 1366, "height": 900}, locale="pt-BR")
    g = c.pages[0]
    # os tempos de espera encolhem para o teste não demorar minutos
    def curto(r):
        t = r.fetch().text()
        assert "AUTO_OLHA = 20_000, AUTO_CALMA = 10_000, AUTO_ESPACO = 180_000" in t
        r.fulfill(body=t.replace("AUTO_OLHA = 20_000, AUTO_CALMA = 10_000, AUTO_ESPACO = 180_000", "AUTO_OLHA = 1_000, AUTO_CALMA = 3_000, AUTO_ESPACO = 4_000"), content_type="text/javascript")
    g.route("**/js/envio.js*", curto)
    g.on("pageerror", lambda e: erros.append(str(e)))
    g.on("request", lambda r: envios.append(r.url.split("/api/")[1].split("?")[0] + (":" + r.url.split("rota=")[1] if "rota=" in r.url else "")) if r.method == "POST" and "/api/" in r.url else None)
    g.goto("http://127.0.0.1:8123/")
    g.click("#abas [data-id=enviar]")
    g.click("#p-enviar [data-f=entrar]")
    g.fill("#apelido", "Teste auto")
    g.check("#aceite")
    g.click("#f-criar button")
    g.click(".mo-janela [data-f=moFecharModal]")
    g.wait_for_selector("text=Automático, sem instalar nada")
    cdp = c.new_cdp_session(g)

    def arrasta():
        for t in ("dragEnter", "dragOver", "drop"):
            cdp.send("Input.dispatchDragEvent", {"type": t, "x": 500, "y": 400, "data": {"items": [], "files": [alvo], "dragOperationsMask": 1}})

    grava(ANTIGO, 60)
    g.click("#abas [data-id=ranking]")                    # arrastar na página inicial também vale: vai para Enviar
    arrasta()
    g.wait_for_selector("#env-auto >> text=Leitura automática ligada", timeout=90_000)
    print("1º envio:", g.inner_text("#env-estado").split("\n")[0], len(envios), "pedidos")
    if FOTOS:
        g.locator("#env-auto").scroll_into_view_if_needed()
        g.screenshot(path=os.path.join(FOTOS, "auto_ligado.png"))
    # save igual: nada sobe
    envios.clear()
    g.wait_for_timeout(5_000)
    assert not envios, envios
    # o jogo grava com a página atrás de outra aba, e a pessoa está em outra tela do site
    g.click("#abas [data-id=ranking]")
    g2 = c.new_page()
    g2.goto("about:blank")
    g2.bring_to_front()
    grava(NOVO)
    t = time.time()
    g.wait_for_selector(".mo-toast", state="attached", timeout=90_000)
    print("jogo gravou:", g.evaluate("[...document.querySelectorAll('.mo-toast')].map(e => e.innerText).join(' | ')"), f"{time.time() - t:.0f}s", envios)
    assert "abates" in envios
    assert g.evaluate("document.body.dataset.aba") == "ranking"
    g2.close()
    # mesmo conteúdo com data nova: nenhum abate de novo
    envios.clear()
    grava(NOVO)
    g.wait_for_timeout(15_000)
    print("mesmo save regravado:", envios)
    assert "abates" not in envios
    # arquivo some por um instante e volta
    os.rename(alvo, alvo + ".fora")
    g.wait_for_timeout(2_500)
    os.rename(alvo + ".fora", alvo)
    g.wait_for_timeout(2_000)
    g.click("#abas [data-id=enviar]")
    assert "ligada" in g.inner_text("#env-auto")
    # sumiu de vez: avisa e desliga
    os.remove(alvo)
    g.wait_for_selector("#env-auto >> text=O arquivo do save sumiu", timeout=20_000)
    # liga de novo e sai da conta: para
    grava(NOVO, 60)
    arrasta()
    g.wait_for_selector("#env-auto >> text=Leitura automática ligada", timeout=90_000)
    g.click("#env-auto [data-f=autoDesligar]")
    assert g.inner_text("#env-auto") == ""
    arrasta()
    g.wait_for_selector("#env-auto >> text=Leitura automática ligada", timeout=90_000)
    g.click("#p-enviar [data-f=desconectar]")
    g.wait_for_selector("#conta [data-f=entrar]")
    assert g.evaluate("auto") is None
    envios.clear()
    grava(ANTIGO)
    g.wait_for_timeout(8_000)
    assert not envios, envios
    arrasta()                                             # sem conta: pede para entrar e não envia nada
    g.wait_for_selector("#apelido")
    assert not envios and g.url.startswith("http://127.0.0.1:8123"), envios
    c.close()
print("erros do navegador:", erros)
sys.exit(1 if erros else 0)
