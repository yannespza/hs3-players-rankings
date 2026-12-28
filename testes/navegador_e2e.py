"""Teste de ponta a ponta do envio pelo site, num navegador de verdade.
Precisa do site rodando no PC (node ferramentas/local.mjs 8123, com um banco vazio) e de um save:
  HS3_SAVE_TESTE=/caminho/saveslot_0.sav python3 testes/navegador_e2e.py [pasta para as fotos] [histórico manejo_*.json]"""
import os
import sys

from playwright.sync_api import sync_playwright

SITE, SAVE = "http://127.0.0.1:8123", os.environ["HS3_SAVE_TESTE"]
FOTOS = sys.argv[1] if len(sys.argv) > 1 else None
CENSO = sys.argv[2] if len(sys.argv) > 2 else None
erros = []


def foto(g, nome):
    if FOTOS:
        g.wait_for_timeout(400)
        g.screenshot(path=os.path.join(FOTOS, nome + ".png"))


def sobra(g):
    return g.evaluate("[...document.querySelectorAll('.painel-papel.ativo *, .mo-janela *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length")


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"))
    for tam, (w, h) in {"pc": (1366, 900), "cel": (390, 844)}.items():
        c = b.new_context(viewport={"width": w, "height": h}, locale="pt-BR", timezone_id="America/Sao_Paulo")
        c.grant_permissions(["clipboard-read", "clipboard-write"])
        g = c.new_page()
        g.on("pageerror", lambda e: erros.append(str(e)))
        # o 404 esperado é o do histórico do Manejo, que ainda não existe no primeiro envio
        g.on("console", lambda m: erros.append(m.text) if m.type == "error" and "404" not in m.text else None)
        apelido = "Teste " + tam
        g.goto(SITE + "/")
        g.click("#abas [data-id=enviar]")
        g.wait_for_selector("text=Como funciona")
        foto(g, tam + "_1_visitante")
        g.click("#p-enviar [data-f=entrar]")
        foto(g, tam + "_2_criar")
        assert sobra(g) == 0, "janela de criar conta passa da tela"
        g.fill("#apelido", apelido)
        g.check("#aceite")
        g.click("#f-criar button")
        g.wait_for_selector("#rec-cod")
        codigo = g.inner_text("#rec-cod")
        assert len(codigo) == 19, codigo
        foto(g, tam + "_3_codigo")
        g.click("[data-f=copiarRec]")
        assert g.evaluate("navigator.clipboard.readText()") == codigo
        g.click("[data-f=recGuardada]")
        g.wait_for_selector("#env-escolher")
        foto(g, tam + "_4_enviar")
        assert g.inner_text(".env-caminho") == "%LOCALAPPDATA%\\HS3\\Saved\\SaveGames", g.inner_text(".env-caminho")
        assert sobra(g) == 0, "página de envio passa da tela"
        # arquivo errado
        errado = os.path.join(os.path.dirname(SAVE), "saveslotinfo.sav")
        if os.path.exists(errado):
            g.set_input_files("#env-arq", errado)
            g.wait_for_selector(".env-erro")
            assert "saveslot_0.sav" in g.inner_text(".env-erro")
        if CENSO and tam == "pc":
            g.set_input_files("#env-censo", CENSO)
            g.wait_for_selector("text=Histórico pronto: entra no próximo envio.")
        g.set_input_files("#env-arq", SAVE)
        g.wait_for_selector(".env-feito", timeout=120_000)
        txt = g.inner_text(".env-feito")
        print(tam, txt.split("\n")[:2])
        assert "abates lidos do save" in txt
        foto(g, tam + "_5_enviado")
        # de novo: nada novo
        g.set_input_files("#env-arq", SAVE)
        g.wait_for_selector("text=Nenhum abate novo desde o último envio.", timeout=120_000)
        # as telas particulares
        g.click(".env-feito [data-id=meus]")
        g.wait_for_selector(".cac-abas")
        g.wait_for_selector("text=Carreira inteira")
        foto(g, tam + "_6_resumo")
        g.click("#abas [data-id=reserva]")
        g.wait_for_selector(".cz-tab")
        print(tam, "manejo:", " | ".join(g.inner_text("#cac-historico").split("\n")[:14])[:300])
        foto(g, tam + "_7_manejo")
        g.click(".cac-abas [data-id=mapa]")
        g.wait_for_selector("#mp-mapa.leaflet-container")
        # conta: outro aparelho e código novo
        g.click("#abas [data-id=enviar]")
        g.locator("#p-enviar [data-f=conectarAparelho]").last.click()
        g.wait_for_selector(".conta-codigo")
        curto = g.inner_text(".conta-codigo")
        g.click(".mo-janela [data-f=moFecharModal]")
        # sai e volta com o código de recuperação; depois com o código curto num navegador limpo
        g.click("[data-f=desconectar]")
        g.wait_for_selector("#conta [data-f=entrar]")
        g.click("#conta [data-f=entrar]")
        g.fill("#cod", codigo.lower())
        g.click("#f-entrar button")
        g.wait_for_selector("#conta [data-f=desconectar]")
        assert g.inner_text("#conta b") == apelido
        c2 = b.new_context(viewport={"width": w, "height": h}, locale="pt-BR")
        g2 = c2.new_page()
        g2.goto(SITE + "/")
        g2.click("#conta [data-f=entrar]")
        g2.fill("#cod", curto)
        g2.click("#f-entrar button")
        g2.wait_for_selector("#conta [data-f=desconectar]")
        g2.wait_for_selector("text=Carreira inteira")
        c2.close()
        # o ranking público mostra a pessoa
        g.wait_for_timeout(31_000)                       # o navegador guarda o ranking por 30 segundos
        g.reload()
        g.wait_for_selector(".rk-nome:has-text('Teste pc')")      # o save é o mesmo: os abates ficam com quem enviou primeiro
        assert g.locator(".rk-nome:has-text('Teste cel')").count() == 0
        foto(g, tam + "_8_ranking")
        # classes: cada cartão troca a tabela, e a escolha fica guardada
        for k in ("medios", "pequenos", "aves", "geral", "grandes"):
            g.click(f".cl-cartao[data-id={k}]")
            g.wait_for_selector(f".cl-cartao.ativo[data-id={k}]")
        # competição do mês e os três idiomas
        g.click("#abas [data-id=competicoes]")
        g.wait_for_selector("text=Quatro pódios")
        assert sobra(g) == 0, "competição passa da tela"
        foto(g, tam + "_9_competicao")
        for idi, texto in (("es", "Cuatro podios"), ("en", "Four podiums"), ("pt", "Quatro pódios")):
            g.click(".btn-idioma")
            g.click(f".idi-item[data-id={idi}]")
            g.wait_for_selector("text=" + texto)              # recarrega e volta para a mesma aba
            assert g.evaluate("document.documentElement.lang.slice(0, 2)") == idi
            foto(g, tam + "_10_" + idi)
        c.close()
    # sem escolha guardada vale o idioma do navegador; o link com ?lang= manda
    for loc, url, espera in (("en-GB", "/", "Hunters' ranking"), ("es-MX", "/", "Ranking de cazadores"), ("de-DE", "/", "Hunters' ranking"), ("pt-BR", "/?lang=es", "Ranking de cazadores")):
        c = b.new_context(locale=loc)
        g = c.new_page()
        g.goto(SITE + url)
        g.wait_for_selector("text=" + espera)
        assert "lang=" not in g.url
        c.close()
    b.close()
print("erros do navegador:", erros)
sys.exit(1 if erros else 0)
