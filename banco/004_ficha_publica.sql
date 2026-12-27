-- A ficha completa (tiro, vento, horário do jogo) só aparece para os outros se a pessoa aceitou o texto que diz isso.
-- Quem entrou com o texto antigo começa com ela fechada e pode abrir no site.
alter table pr_jogadores add column ficha_publica boolean not null default false;
update pr_jogadores set ficha_publica = true where admin;
