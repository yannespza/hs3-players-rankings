"""Monta a base fixa do jogo (nomes, medalhas e imagens) a partir do que o Painel do Caçador já exportou.

    python ferramentas/exportar_base.py <pasta HS3Discovery>

Gera leitor/base/base.json (vai dentro do leitor), public/base/base.json (o site) e public/jogo/*.webp.
Só copia o que está escolhido aqui: nada de configuração, chave ou caminho do PC de quem exportou."""
import json
import os
import re
import sys

from PIL import Image, ImageChops, ImageFilter

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "leitor"))
from nucleo import especies  # noqa: E402

NIVEIS = ("Bronze", "Silver", "Gold", "Platinum")


def web(nome):
    """item_DA_X_StoreItem.png → nome seguro para endereço, sem acento."""
    n = os.path.splitext(nome)[0].replace("é", "e")
    return re.sub(r"[^A-Za-z0-9_-]", "_", n) + ".webp"


def icone(origem, destino, lado):
    with Image.open(origem) as im:
        im = im.convert("RGBA")
        caixa = im.getchannel("A").point(lambda a: 255 if a > 12 else 0).getbbox()
        if caixa:
            im = im.crop(caixa)
        im.thumbnail((lado, lado), Image.LANCZOS)
        im.save(destino, "WEBP", quality=84, method=6)


def silhueta(origem, destino):
    """O ícone de espécie do jogo é um escudo com o bicho em branco: fica só o bicho, para o site pintar."""
    with Image.open(origem) as im:
        im = im.convert("RGBA")
        escudo = im.getchannel("A").point(lambda a: 255 if a > 128 else 0)
        dentro = escudo.filter(ImageFilter.MinFilter(19))
        luz = Image.composite(im.convert("RGB"), Image.new("RGB", im.size), im.getchannel("A")).convert("L")
        alfa = ImageChops.multiply(luz.point(lambda v: max(0, min(255, (v - 60) * 255 // 140))), dentro)
        caixa = alfa.point(lambda a: 255 if a > 20 else 0).getbbox()
        out = Image.new("RGBA", im.size, (255, 255, 255, 0))
        out.putalpha(alfa)
        (out.crop(caixa) if caixa else out).save(destino, "WEBP", quality=84, method=6)


def exportar_armas(pasta, esp):
    """Que munição o jogo aceita em cada espécie e que munição cada arma usa: public/base/armas.json (filtros do desafio).
    A arma guarda só o começo quando aceita a família toda ("Shell.12G" vale para "Shell.12G.Slug")."""
    p, ler = "Inventory.Ammo.", lambda n: json.load(open(os.path.join(pasta, n), encoding="utf-8"))
    corta = lambda l: [x[len(p):] for x in l or [] if x.startswith(p)]
    cat = ler("catalogo_v2.json")
    dados = {
        "especies": {x["animal"]: corta(x["compativeis"]) for x in ler("calibres.json") if esp.get(x["animal"], {}).get("reservas")},
        "armas": {i["item"].split(":")[-1]: corta(i.get("compat")) for i in cat if str(i.get("tipo")).startswith("Inventory.Weapon")},
        "municoes": {corta(i["compat"])[0]: i["nome"] for i in cat if str(i.get("tipo")).endswith("Attachments.Ammo") and corta(i.get("compat"))}}
    with open(os.path.join(RAIZ, "public", "base", "armas.json"), "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
    return dados


CATEGORIAS = {"Campsite": ("acampamento", "Acampamento"), "HuntingStructure": ("estrutura", "Estrutura de caça"), "Lodge": ("servico", "Sede de caça"),
              "TravelPoint": ("servico", "Ponto de viagem"), "Butcher": ("agente", "Açougueiro"), "Ranger": ("agente", "Guarda-florestal"),
              "SportsShooter": ("agente", "Atirador esportivo"), "DogHandler": ("agente", "Adestrador de cães")}
LUGARES = {"GasStation": "Posto de gasolina", "AbandonedChurch": "Igreja abandonada", "AbandonedHouse": "Casa abandonada", "AbandonedMine": "Mina abandonada",
           "Cabin": "Cabana", "CampGround": "Área de camping", "ChurchRuins": "Ruínas da igreja", "Farm": "Fazenda", "FortRuins": "Ruínas do forte",
           "GhostTown": "Cidade fantasma", "Observatory": "Observatório", "OilRigs": "Poços de petróleo", "RadioTower": "Torre de rádio",
           "RockFormation": "Formação rochosa", "SmallShed": "Galpão", "SolarFarm": "Usina solar", "TollBooth": "Pedágio", "WaterfallAndBridge": "Cachoeira e ponte",
           "AbandonedCabin": "Cabana abandonada", "CollapsedTunnel": "Túnel desmoronado", "Dam": "Represa", "FishingHuts": "Cabanas de pesca", "Fort": "Forte",
           "WaterMill": "Moinho d'água", "WindTurbines": "Turbinas eólicas"}


def lugar(tipo):
    """DA_TX_GasStation_01_MapIconData → ("lugar", "Posto de gasolina"). None: ícone que não é lugar (cão, pino, serviço da sede)."""
    n = re.sub(r"_?\d+$", "", re.sub(r"^DA_(TX_|CO_)?|_MapIconData$", "", tipo))
    if n in CATEGORIAS:
        return CATEGORIAS[n]
    if n.startswith("Watchtower"):
        return "torre", "Torre de observação"
    return ("lugar", LUGARES[n]) if n in LUGARES else None


def exportar_mapas(pasta):
    """Lugares e zonas de cada reserva (metros) e a imagem do mapa em dois tamanhos."""
    Image.MAX_IMAGE_PIXELS = None
    saida, fora, icone_de = {}, set(), {}                       # um ícone por tipo de lugar
    destino = os.path.join(RAIZ, "public", "mapas")
    os.makedirs(destino, exist_ok=True)
    for r in ("Colorado_BlockOut", "Texas_a"):
        ler = lambda n: json.load(open(os.path.join(pasta, f"{n}_{r}.json"), encoding="utf-8"))
        lug = []
        for p in sorted(ler("pois"), key=lambda p: p["tipo"]):
            t = lugar(p["tipo"])
            if t:
                lug.append([p["hash"], round(p["x"] / 100), round(p["y"] / 100), t[0], int(t[0] in ("agente", "servico")), t[1], icone_de.setdefault(t[1], p["tipo"])])
            else:
                fora.add(p["tipo"])
        saida[r] = {"lado": round(ler("mapa")["tamanho_mundo"] / 100), "lugares": lug,
                    "zonas": [[z["hash"], round(z["x"] / 100), round(z["y"] / 100), z["tipo"], z["especie"]] for z in ler("zonas")]}
        with Image.open(os.path.join(pasta, f"mapa_{r}.png")) as im:
            im = im.convert("RGB")
            for lado in (4096, 2048):
                if os.path.exists(os.path.join(destino, f"{r}_{lado}.webp")):
                    continue
                im.resize((lado, lado), Image.LANCZOS).save(os.path.join(destino, f"{r}_{lado}.webp"), "WEBP", quality=72, method=4)
    print("ícones fora do mapa:", sorted(fora))
    return saida


def main(pasta):
    with open(os.path.join(pasta, "jogo_dados.json"), encoding="utf-8") as f:
        jd = json.load(f)
    img = os.path.join(pasta, "img")
    tem = set(os.listdir(img))
    saida = os.path.join(RAIZ, "public", "jogo")
    os.makedirs(saida, exist_ok=True)

    def usar(nome, lado=220):
        if not nome or nome not in tem:
            return None
        if not os.path.exists(os.path.join(saida, web(nome))):
            icone(os.path.join(img, nome), os.path.join(saida, web(nome)), lado)
        return web(nome)

    titulos = {a["tag"]: a.get("titulo") or a.get("nome") for a in jd["animais"] if a.get("tag")}
    especies.TITULOS_JOGO.update({k: v for k, v in titulos.items() if v})
    emblemas = {a["tag"]: a.get("imagem") for a in jd["animais"] if a.get("tag")}
    esp = {}
    for e in jd["especies"]:
        tag, med = e.get("tag"), e.get("medalhas") or {}
        if not tag or not med:
            continue
        mapas = " ".join(li.get("mapa") or "" for li in e.get("licencas") or [])
        reservas = [r for chave, r in (("Colorado", "Colorado_BlockOut"), ("Texas", "Texas_a")) if chave in mapas]
        faixas = lambda m: [round(m.get("Animals.Scoring.Medal." + n) or 0, 1) for n in NIVEIS]
        g, gn = especies.grupo_de(tag)
        esp[tag] = {"nome": especies.nome_especie(tag), "grupo": g, "grupo_nome": gn, "reservas": reservas,
                    "macho": faixas(med), "femea": faixas(e.get("medalhas_femea") or med),
                    "max": e.get("medalha_max"), "max_femea": e.get("medalha_max_femea") or e.get("medalha_max"),
                    "emblema": usar(emblemas.get(tag)), "grande": e.get("tipo_caca") in ("Animals.HuntType.Big", "Animals.HuntType.Predators")}
    itens = {}
    for c in jd["itens"]:
        t = c.get("tipo") or ""
        if t.startswith("Inventory.Weapon") or t.endswith("Attachments.Ammo"):
            chave = (c.get("item") or "").split(":")[-1] or c["id"]
            itens[chave] = itens[c["id"]] = {"nome": c.get("nome"), "img": usar(c.get("icone"), 320)}
    tags = {}
    for t in jd["icones_tag"]:
        n = t.get("imagem")
        if t["tag"].startswith(("Animals.Types", "Animals.Organs")) and n in tem:
            tags[t["tag"]] = usar(n, 128)
            if t["tag"].startswith("Animals.Types") and not os.path.exists(os.path.join(saida, "sil_" + web(n))):
                silhueta(os.path.join(img, n), os.path.join(saida, "sil_" + web(n)))
    medalhas = {f"{tipo}.{n}": usar(f"medalha_{tipo}_{n}.png", 160) for tipo in ("Animal", "Hunt") for n in NIVEIS}
    mapa = {n[len("mapicon_"):-4]: usar(n, 96) for n in tem if n.startswith("mapicon_")}
    m = exportar_mapas(pasta)
    with open(os.path.join(RAIZ, "leitor", "base", "mapa.json"), "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
    lados = {r: x["lado"] for r, x in m.items()}
    base = {"lados": lados, "especies": esp, "itens": itens, "tags": tags, "medalhas": medalhas, "mapa": mapa}
    for d in ("leitor", "public"):
        os.makedirs(os.path.join(RAIZ, d, "base"), exist_ok=True)
        with open(os.path.join(RAIZ, d, "base", "base.json"), "w", encoding="utf-8") as f:
            json.dump(base, f, ensure_ascii=False, separators=(",", ":"))
    exportar_armas(pasta, esp)
    print(len(esp), "espécies,", len(itens), "itens,", len(os.listdir(saida)), "imagens")


if __name__ == "__main__":
    main(sys.argv[1])
