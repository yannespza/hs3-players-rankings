"""Formulário do desafio num navegador de verdade: espécie filtra arma, arma filtra espécie, e o desafio criado só tem combinação que o jogo aceita.
Precisa do site em 8123 com um banco vazio:  python3 testes/desafio_e2e.py [pasta das fotos]"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

S, FOTOS, erros = "http://127.0.0.1:8123", sys.argv[1] if len(sys.argv) > 1 else None, []
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MUN = json.load(open(os.path.join(RAIZ, "public", "base", "armas.json"), encoding="utf-8"))
P = "Animals.Types."


def serve(a, t):
    return any(m == w or m.startswith(w + ".") for w in MUN["armas"][a] for m in MUN["especies"][t])


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"))
    g = b.new_context(locale="pt-BR", viewport={"width": 384, "height": 808}, is_mobile=True, has_touch=True, device_scale_factor=2).new_page()
    g.on("pageerror", lambda e: erros.append(str(e)))
    g.goto(S)
    g.wait_for_selector("[data-ajuda=como]")
    g.click("#conta [data-f=entrar]")
    g.click("[data-f=entrarPasso][data-id=criar]")
    g.fill("#apelido", "Desafiante")
    g.check("#aceite")
    g.click("#f-criar button")
    g.wait_for_selector("#rec-cod")
    g.click("[data-f=recGuardada]")
    g.click(".mo-janela [data-f=moFecharModal]")            # conta nova no celular oferece ligar ao PC
    g.click("[data-f=ir][data-id=desafios]")
    g.click("[data-f=desafioNovo]")
    g.wait_for_selector("#f-desafio")

    def lista(n):
        return [v for v in g.eval_on_selector_all(f"#f-desafio [name={n}] option", "l => l.map(o => o.value)") if v]

    def foto(n):
        if FOTOS:
            g.locator("#f-desafio").scroll_into_view_if_needed()
            g.wait_for_timeout(300)
            g.screenshot(path=os.path.join(FOTOS, f"des_{n}.png"))

    assert len(lista("especie")) == 36 and len(lista("arma")) == 100
    foto("vazio")
    # espécie primeiro: em cada uma das 36, só as armas que servem
    for t in MUN["especies"]:
        g.select_option("[name=especie]", t)
        assert set(lista("arma")) == {a for a in MUN["armas"] if serve(a, t)}, t
        assert len(lista("especie")) == 36, t
    g.select_option("[name=especie]", P + "Elk")
    foto("especie")
    g.click("[data-limpa=especie]")
    assert len(lista("arma")) == 100 and g.input_value("[name=especie]") == ""
    # arma primeiro: em cada uma das 100, só as espécies que ela pode caçar
    for a in MUN["armas"]:
        g.select_option("[name=arma]", a)
        assert set(lista("especie")) == {t for t in MUN["especies"] if serve(a, t)}, a
    g.select_option("[name=arma]", "ID_Haenel_CR308")
    foto("arma")
    # as duas escolhidas: a escolha fica, e soltar uma devolve a lista toda dela
    g.select_option("[name=especie]", P + "Elk")
    assert g.input_value("[name=arma]") == "ID_Haenel_CR308" and g.input_value("[name=especie]") == P + "Elk"
    assert ".308 Win" in g.inner_text("#des-dica")
    foto("duas")
    g.click("[data-limpa=arma]")
    assert g.input_value("[name=especie]") == P + "Elk" and g.input_value("[name=arma]") == "" and len(lista("especie")) == 36
    # sem espécie não lança
    g.click("[data-limpa=especie]")
    g.click("#f-desafio button.btn:not([data-limpa])")
    assert g.locator("#f-desafio").count() == 1
    g.select_option("[name=arma]", "ID_Haenel_CR308")
    g.select_option("[name=especie]", P + "Elk")
    g.click("#f-desafio button.btn:not([data-limpa])")
    g.wait_for_selector("text=Desafio lançado")
    # o servidor também recusa a combinação errada
    r = g.evaluate("t => api('POST','desafio',{especie:t,arma:'ID_Haenel_CR308',metrica:'pontos',dias:7}).then(()=>'passou',e=>e.message)", P + "Bird.Quail")
    assert r == "Essa arma não serve para essa espécie.", r
    assert g.evaluate("document.documentElement.scrollWidth <= innerWidth")
    b.close()
assert not erros, erros
print("ok: 36 espécies, 100 armas")
