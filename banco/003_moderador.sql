-- o dono do site modera. A data impede que outra pessoa ganhe isso se o apelido mudar de mãos.
update pr_jogadores set admin = true where lower(apelido) = 'yannes_zola' and criado < '2026-12-27T00:00:00Z';
