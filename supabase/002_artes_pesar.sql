-- Robô de artes de pesar (dez/2026): marcas dos clientes e artes geradas.
-- Rodar no banco quando o painel sair do MODO TESTE (depois da 001_crm_base.sql).

create table if not exists public.crm_artes_marcas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  sigla text,
  cor1 text default '#0f2d52',
  cor2 text default '#c9a227',
  estilo text default 'sobrio',
  simbolo text default 'ramo',
  faixa boolean not null default false,
  logo text,               -- imagem em data URL (PNG reduzido)
  logo_fundo text,
  titulo text,
  abertura text,
  final text,
  rodape text,
  hashtags text,
  palavras text,           -- palavras que identificam o cliente na mensagem
  numeros jsonb not null default '[]'::jsonb,  -- WhatsApp de quem manda as notas
  aprovador text,
  padrao boolean not null default false,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.crm_artes (
  id uuid primary key default gen_random_uuid(),
  marca_id uuid references public.crm_artes_marcas(id) on delete set null,
  marca_nome text,
  nome text not null,
  status text not null default 'rascunho' check (status in ('rascunho','aguardando','aprovada','postada','recusada')),
  origem text not null default 'painel',
  dados jsonb not null default '{}'::jsonb,
  mensagem text,
  legenda text,
  estilo text,
  simbolo text,
  faixa boolean not null default false,
  foto text,
  ajuste jsonb,
  miniatura text,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['crm_artes_marcas','crm_artes']
  loop
    execute format('drop trigger if exists %1$s_tocar on public.%1$s', t);
    execute format('create trigger %1$s_tocar before update on public.%1$s for each row execute function public.crm_tocar()', t);
    execute format('alter table public.%s enable row level security', t);
    execute format('revoke all on public.%s from anon', t);
    execute format('drop policy if exists equipe_tudo on public.%s', t);
    execute format('create policy equipe_tudo on public.%s for all to authenticated using (public.crm_e_membro()) with check (public.crm_e_membro())', t);
  end loop;
end $$;

create index if not exists crm_artes_criado_idx on public.crm_artes(criado_em desc);
