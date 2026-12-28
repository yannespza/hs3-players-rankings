-- quantas platinas cada caçador tem em cada espécie (o ranking pontua só a melhor, mas mostra o total)
create index pr_abates_platinas on pr_abates (jogador, especie, reserva) where medalha = 4;
