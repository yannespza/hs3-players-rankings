-- Partes 2 e 3: desafios, denúncias e moderação.
alter table pr_jogadores add column admin boolean not null default false;
alter table pr_abates add column codigo bigint generated always as identity;
alter table pr_abates add column oculto boolean not null default false;
create unique index pr_abates_codigo on pr_abates (codigo);
create index pr_abates_quando on pr_abates (feito_em);

create table pr_desafios (
  id text primary key,
  criador uuid references pr_jogadores on delete cascade,   -- vazio no desafio da semana
  titulo text not null,
  especie text,
  reserva text,
  sexo smallint,
  arma text,
  distancia_min integer,
  um_tiro boolean not null default false,
  orgao text,
  metrica text not null check (metrica in ('pontos', 'peso', 'distancia')),
  inicio timestamptz not null,
  fim timestamptz not null,
  semanal boolean not null default false,
  check (fim > inicio)
);
create index pr_desafios_fim on pr_desafios (fim desc);

create table pr_denuncias (
  abate bigint not null references pr_abates (codigo) on delete cascade,
  jogador uuid not null references pr_jogadores on delete cascade,
  motivo text not null,
  criado timestamptz not null default now(),
  primary key (abate, jogador)
);

-- quem foi bloqueado não volta com o mesmo save em outra conta
create table pr_carreiras_bloqueadas (carreira text primary key, quando timestamptz not null default now());

alter table pr_desafios enable row level security;
alter table pr_denuncias enable row level security;
alter table pr_carreiras_bloqueadas enable row level security;
revoke all on pr_desafios, pr_denuncias, pr_carreiras_bloqueadas from public;
