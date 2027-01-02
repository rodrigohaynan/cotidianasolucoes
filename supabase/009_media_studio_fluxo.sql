-- Cotidiana Media Studio · Fase 1 (dez/2026): fluxo único de produção e aprovação.
-- Um cadastro para todo conteúdo (notícia, post, pesar, semana, pedido do WhatsApp, demanda nova),
-- com código único, 9 estados, versões (a aprovada fica preservada), histórico e registro de publicações.
-- NÃO APLICADA. Rodar só com autorização do Rodrigo, quando o painel sair do MODO TESTE (depois da 001 a 008).
-- Compatível com os dados atuais: as tabelas antigas não mudam; o painel cria o cadastro de cada registro antigo na 1ª leitura.

create sequence if not exists public.crm_midia_codigo_seq;

create table if not exists public.crm_midia_conteudos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default ('MD-' || lpad(nextval('public.crm_midia_codigo_seq')::text, 4, '0')),
  origem_tabela text check (origem_tabela in ('crm_noticias','crm_artes','crm_midia_semanas')),
  origem_id uuid,
  origem_tipo text,
  marca_id uuid references public.crm_artes_marcas(id) on delete set null,
  marca_nome text,
  titulo text not null,
  campanha text,
  formato text not null default 'post',
  estado text not null default 'solicitado' check (estado in ('solicitado','em_producao','revisao_interna','aguardando_cliente','ajustes','aprovado','agendado','publicado','cancelado')),
  prioridade text not null default 'media' check (prioridade in ('baixa','media','alta','urgente')),
  responsavel text,
  solicitante text,
  prazo date,
  data_prevista timestamptz,
  canais jsonb not null default '[]'::jsonb,
  briefing text,
  anexos jsonb not null default '[]'::jsonb,
  versao_atual int not null default 0,
  versao_aprovada int,
  entregue_em timestamptz,        -- arte entregue ao cliente (entregue NÃO é publicado)
  impressao text,                 -- impressão digital da arte+texto atual (detecta alteração depois de aprovado)
  rev int not null default 1,     -- trava de concorrência: update ... where rev = <lido>
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (origem_tabela, origem_id)
);
create index if not exists crm_midia_conteudos_estado_idx on public.crm_midia_conteudos(estado, prazo);
create index if not exists crm_midia_conteudos_marca_idx on public.crm_midia_conteudos(marca_id, criado_em desc);

create table if not exists public.crm_midia_versoes (
  id uuid primary key default gen_random_uuid(),
  conteudo_id uuid not null references public.crm_midia_conteudos(id) on delete cascade,
  numero int not null,
  titulo text,
  legenda text,
  miniatura text,                 -- Fase 1: miniatura JPEG; Fase 2 passa para o armazenamento de arquivos
  impressao text,
  nota text,
  aprovada boolean not null default false,
  aprovada_em timestamptz,
  aprovada_por text,
  autor text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  unique (conteudo_id, numero)
);
-- a versão aprovada é preservada: não pode ser alterada nem apagada
create or replace function public.crm_midia_versao_trava() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' and old.aprovada then raise exception 'Versão aprovada não pode ser apagada'; end if;
  if tg_op = 'UPDATE' and old.aprovada and (new.miniatura is distinct from old.miniatura or new.legenda is distinct from old.legenda or new.titulo is distinct from old.titulo) then
    raise exception 'Versão aprovada não pode ser alterada'; end if;
  return coalesce(new, old);
end $$;
drop trigger if exists crm_midia_versoes_trava on public.crm_midia_versoes;
create trigger crm_midia_versoes_trava before update or delete on public.crm_midia_versoes for each row execute function public.crm_midia_versao_trava();

create table if not exists public.crm_midia_eventos (
  id uuid primary key default gen_random_uuid(),
  conteudo_id uuid not null references public.crm_midia_conteudos(id) on delete cascade,
  tipo text not null,             -- criado, estado, aprovacao, ajuste, versao, comentario, publicacao
  texto text,
  de text, para text, versao int,
  autor text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now()
);
create index if not exists crm_midia_eventos_cont_idx on public.crm_midia_eventos(conteudo_id, criado_em desc);

create table if not exists public.crm_midia_publicacoes (
  id uuid primary key default gen_random_uuid(),
  conteudo_id uuid not null references public.crm_midia_conteudos(id) on delete restrict,
  marca_nome text,
  canal text not null,
  link text,
  id_externo text,
  versao int,
  forma text not null default 'manual' check (forma in ('manual','integracao')),
  publicado_em timestamptz not null default now(),
  registrado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  check (link is not null or id_externo is not null),
  unique (conteudo_id, canal)     -- evita publicação duplicada no mesmo canal
);
create unique index if not exists crm_midia_pub_link_uq on public.crm_midia_publicacoes(link) where link is not null;
create unique index if not exists crm_midia_pub_ext_uq on public.crm_midia_publicacoes(canal, id_externo) where id_externo is not null;

drop trigger if exists crm_midia_conteudos_tocar on public.crm_midia_conteudos;
create trigger crm_midia_conteudos_tocar before update on public.crm_midia_conteudos for each row execute function public.crm_tocar();

do $$ declare t text; begin
  foreach t in array array['crm_midia_conteudos','crm_midia_versoes','crm_midia_eventos','crm_midia_publicacoes'] loop
    execute format('alter table public.%s enable row level security', t);
    execute format('revoke all on public.%s from anon', t);
    execute format('drop policy if exists equipe_tudo on public.%s', t);
    execute format('create policy equipe_tudo on public.%s for all to authenticated using (public.crm_e_membro()) with check (public.crm_e_membro())', t);
  end loop;
end $$;
-- histórico e publicações não se apagam pelo painel
drop policy if exists equipe_tudo on public.crm_midia_eventos;
create policy equipe_le on public.crm_midia_eventos for select to authenticated using (public.crm_e_membro());
create policy equipe_grava on public.crm_midia_eventos for insert to authenticated with check (public.crm_e_membro());
