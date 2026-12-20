-- Notícias e posts (dez/2026): título > texto > tags > imagem, com sugestão de arte de feed e legenda.
-- Rodar no banco quando o painel sair do MODO TESTE (depois da 001 e da 002).

alter table public.crm_artes_marcas add column if not exists hashtags_noticias text;

create table if not exists public.crm_noticias (
  id uuid primary key default gen_random_uuid(),
  marca_id uuid references public.crm_artes_marcas(id) on delete set null,
  marca_nome text,
  titulo text not null,
  texto text,
  tags jsonb not null default '[]'::jsonb,
  imagem text,            -- imagem em data URL (JPEG reduzido)
  ajuste jsonb,
  modelo text default 'foto' check (modelo in ('foto','faixa','texto')),
  formato text default 'feed' check (formato in ('feed','quadrado')),
  chapeu text,
  cta text,
  modelo_post text,       -- id do modelo de Posts padrão (vazio = notícia)
  legenda text check (legenda is null or char_length(legenda) <= 2200),
  status text not null default 'rascunho' check (status in ('rascunho','aguardando','aprovada','postada','recusada')),
  miniatura text,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

drop trigger if exists crm_noticias_tocar on public.crm_noticias;
create trigger crm_noticias_tocar before update on public.crm_noticias for each row execute function public.crm_tocar();
alter table public.crm_noticias enable row level security;
revoke all on public.crm_noticias from anon;
drop policy if exists equipe_tudo on public.crm_noticias;
create policy equipe_tudo on public.crm_noticias for all to authenticated using (public.crm_e_membro()) with check (public.crm_e_membro());
create index if not exists crm_noticias_criado_idx on public.crm_noticias(criado_em desc);

-- Padrão da marca (dez/2026): assinatura dos posts e campos da arte institucional
alter table public.crm_artes_marcas add column if not exists slogan text;
alter table public.crm_noticias add column if not exists titulo_arte text;
alter table public.crm_noticias add column if not exists destaque text;
alter table public.crm_noticias add column if not exists botao text;
alter table public.crm_noticias add column if not exists moldura text;
alter table public.crm_noticias add column if not exists parceiro text;  -- logo do parceiro (data URL)
alter table public.crm_noticias drop constraint if exists crm_noticias_modelo_check;
alter table public.crm_noticias add constraint crm_noticias_modelo_check check (modelo in ('marca','foto','faixa','texto'));
