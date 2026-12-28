-- cada espécie tem 3 vagas: valem os 3 melhores abates de cada caçador nela
drop index pr_abates_platinas;
create index pr_abates_vagas on pr_abates (jogador, especie, medalha desc, pontos desc) where medalha > 0 and not oculto;
