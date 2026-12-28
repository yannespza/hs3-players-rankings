# HS3 Player's Rankings

Ranking dos melhores abates, desafios, manejo e mapa do Hunting Simulator 3, lidos direto do save. Sem mod.

- **Site:** https://hs3-players-rankings.vercel.app
- **Leitor para Windows:** [baixar a última versão](https://github.com/yannespza/hs3-players-rankings/releases/latest)

## O que o leitor faz

Abre o arquivo do save só para leitura, calcula os abates no seu PC e envia o resultado. Não escreve na pasta do jogo, não abre o processo do jogo e não envia o arquivo do save, o nome nem o número da Steam.

## Como participar

**Sem instalar nada (o caminho principal):** abra o [site](https://hs3-players-rankings.vercel.app), toque em "Entrar", crie a conta (só um apelido) e escolha o arquivo do save. O navegador lê o save ali mesmo e envia só os abates: o arquivo não sai do computador.

**Envio automático (opcional):** o [leitor para Windows](https://github.com/yannespza/hs3-players-rankings/releases/latest/download/HS3PlayersRankings-Setup.exe) fica aberto e envia sozinho a cada save. Ele só lê o save. Por ser um programa novo e sem assinatura paga, o Windows avisa que não o conhece e alguns antivírus desconfiam; quem não quiser isso usa o envio pelo site. Para tirar: "Desinstalar HS3 Player's Rankings" no menu Iniciar, ou o botão "Desinstalar" dentro do leitor. Não fica nada no PC.

## Ranking, competição e idiomas

- **Classes:** cada classe de caça tem o seu ranking, pelo peso do bicho adulto: Grandes (mais de 150 kg), Médios (20 a 150 kg), Pequenos (menos de 20 kg) e Aves. A divisão está em `lib/classes.js`.
- **Competição do mês:** um pódio por classe e o Caçador do mês. As regras estão na página e em `lib/competicao.js`. Dezembro de 2026 é edição de teste.
- **Idiomas:** português, espanhol e inglês. Os textos ficam no código em português, dentro de T`…`, e a tradução em `public/js/idiomas/`. O teste `testes/idiomas.test.js` reprova texto novo sem tradução. Link já no idioma: `/?lang=en` ou `/?lang=es`.

## No celular

O ranking abre direto no navegador do celular. Para ver as suas telas, clique em "Ver no celular" no site do computador e aponte a câmera para o QR code. Quem criou a conta no celular usa "Ligar o PC" e digita o código no computador.

## Pastas

| Pasta | O que tem |
|---|---|
| `leitor/` | leitura do save (Python): roda no navegador, pelo site, e no programa opcional do Windows |
| `public/` | site; `node ferramentas/pacote.mjs` junta a leitura do save e o Pyodide para o navegador |
| `api/`, `lib/` | servidor (uma Vercel Function) |
| `banco/` | tabelas do Postgres, aplicadas na publicação |
| `ferramentas/` | exportar nomes e imagens do jogo; `local.mjs` roda o site no PC |

## Testes

```
DATABASE_URL=postgresql://... npm test                       # apaga o banco indicado: use um só de teste
HS3_SAVE_TESTE=/caminho/saveslot_0.sav python -m unittest discover -s leitor/testes -t leitor
HS3_SAVE_TESTE=/caminho/saveslot_0.sav python testes/navegador_e2e.py   # envio pelo site num navegador de verdade (com o site rodando no PC)
```

Projeto de fã, sem ligação com a Nacon ou com a produtora do jogo.
