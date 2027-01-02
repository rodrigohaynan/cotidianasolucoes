-- Mídia > Logos e imagens (dez/2026): banco de imagens boas de cada cliente (sede, equipe, produtos, eventos).
-- Rodar depois da 006_notas_reels.sql.
create table if not exists public.crm_midia_imagens (
  id uuid primary key default gen_random_uuid(),
  marca_id uuid references public.crm_artes_marcas(id) on delete cascade,
  marca_nome text,
  nome text,
  tipo text default 'foto',
  imagem text not null,                 -- imagem reduzida (1080 px) em dataURL
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now()
);
create index if not exists crm_midia_imagens_marca on public.crm_midia_imagens (marca_id, criado_em desc);
alter table public.crm_midia_imagens enable row level security;
revoke all on public.crm_midia_imagens from anon;
drop policy if exists equipe_tudo on public.crm_midia_imagens;
create policy equipe_tudo on public.crm_midia_imagens for all to authenticated using (public.crm_e_membro()) with check (public.crm_e_membro());
