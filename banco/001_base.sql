-- HS3 Player's Rankings: tabelas da Parte 1.
-- Ninguém fala direto com o banco: só as funções da Vercel, que conferem quem é. RLS ligado sem política fecha qualquer outro caminho.
create table pr_jogadores (
  id uuid primary key default gen_random_uuid(),
  apelido text not null check (char_length(apelido) between 2 and 24),
  token_hash text not null unique,
  recuperacao_hash text not null unique,
  bloqueado boolean not null default false,
  versao text,
  criado timestamptz not null default now(),
  visto timestamptz not null default now()
);
create unique index pr_jogadores_apelido on pr_jogadores (lower(apelido));

create table pr_sessoes (
  hash text primary key,
  jogador uuid not null references pr_jogadores on delete cascade,
  expira timestamptz not null
);
create index pr_sessoes_jogador on pr_sessoes (jogador);

create table pr_codigos (
  hash text primary key,
  jogador uuid not null references pr_jogadores on delete cascade,
  expira timestamptz not null
);

create table pr_abates (
  jogador uuid not null references pr_jogadores on delete cascade,
  carreira text not null,
  identificador integer not null,
  feito_em timestamptz not null,
  especie text not null,
  reserva text not null,
  sexo smallint,
  pontos numeric(7,1) not null,
  medalha smallint not null,
  peso_kg numeric(8,2),
  arma text,
  municao text,
  distancia_m numeric(7,1),
  tiros smallint not null,
  orgaos text[] not null default '{}',
  licenca boolean not null,
  calibre_ok boolean not null,
  recebido timestamptz not null default now(),
  -- o mesmo abate não vale em duas contas (save copiado de outra pessoa)
  primary key (carreira, identificador, feito_em)
);
create index pr_abates_ranking on pr_abates (especie, pontos desc);
create index pr_abates_jogador on pr_abates (jogador, carreira);

-- telas prontas de cada jogador, comprimidas como o leitor mandou
create table pr_telas (
  jogador uuid not null references pr_jogadores on delete cascade,
  carreira text not null,
  rota text not null,
  conteudo bytea not null,
  marca text not null,
  atualizado timestamptz not null default now(),
  primary key (jogador, carreira, rota)
);

create table pr_limites (
  chave text primary key,
  n integer not null,
  ate timestamptz not null
);

alter table pr_jogadores enable row level security;
alter table pr_sessoes enable row level security;
alter table pr_codigos enable row level security;
alter table pr_abates enable row level security;
alter table pr_telas enable row level security;
alter table pr_limites enable row level security;
revoke all on pr_jogadores, pr_sessoes, pr_codigos, pr_abates, pr_telas, pr_limites from public;
