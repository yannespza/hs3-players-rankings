# HS3 Player's Rankings

Ranking dos melhores abates, desafios, manejo e mapa do Hunting Simulator 3, lidos direto do save. Sem mod.

- **Site:** https://hs3-players-rankings.vercel.app
- **Leitor para Windows:** [baixar a última versão](https://github.com/yannespza/hs3-players-rankings/releases/latest)

## O que o leitor faz

Abre o arquivo do save só para leitura, calcula os abates no seu PC e envia o resultado. Não escreve na pasta do jogo, não abre o processo do jogo e não envia o arquivo do save, o nome nem o número da Steam.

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
