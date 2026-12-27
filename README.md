# HS3 Player's Rankings

Ranking dos melhores abates, desafios, manejo e mapa do Hunting Simulator 3, lidos direto do save. Sem mod.

- **Site:** https://hs3-players-rankings.vercel.app
- **Leitor para Windows:** [baixar a última versão](https://github.com/yannespza/hs3-players-rankings/releases/latest)

## O que o leitor faz

Abre o arquivo do save só para leitura, calcula os abates no seu PC e envia o resultado. Não escreve na pasta do jogo, não abre o processo do jogo e não envia o arquivo do save, o nome nem o número da Steam.

## Instalar

1. Baixe o [instalador](https://github.com/yannespza/hs3-players-rankings/releases/latest/download/HS3PlayersRankings-Setup.exe) (Windows 10 ou 11, com o jogo de PC e um save).
2. Abra o arquivo. Se o Windows avisar que não conhece o programa, clique em "Mais informações" e em "Executar assim mesmo". Ele não tem assinatura paga.
3. No leitor, escolha um apelido, marque a caixa e clique em "Entrar no ranking". Deixe o leitor aberto enquanto joga.

O instalador põe só o leitor na sua pasta de usuário. Nada é instalado no jogo.

## No celular

O ranking abre direto no navegador do celular. Para ver as suas telas, clique em "Conectar o celular" no leitor, toque em "Entrar" no site e digite o código.

## Pastas

| Pasta | O que tem |
|---|---|
| `leitor/` | programa do Windows (Python) |
| `public/` | site, sem etapa de montagem |
| `api/`, `lib/` | servidor (uma Vercel Function) |
| `banco/` | tabelas do Postgres, aplicadas na publicação |
| `ferramentas/` | exportar nomes e imagens do jogo; `local.mjs` roda o site no PC |

## Testes

```
DATABASE_URL=postgresql://... npm test                       # apaga o banco indicado: use um só de teste
HS3_SAVE_TESTE=/caminho/saveslot_0.sav python -m unittest discover -s leitor/testes -t leitor
```

Projeto de fã, sem ligação com a Nacon ou com a produtora do jogo.
