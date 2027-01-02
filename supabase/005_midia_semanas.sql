-- Semana de mídias (dez/2026): stories e reels da semana de cada cliente, com 3 opções por peça,
-- enviados para a tela de aprovação da plataforma do cliente (ex.: ASPRA-MS > Aprovação de mídia).
-- Rodar no banco quando o painel sair do MODO TESTE (depois da 001 a 004).
create table if not exists public.crm_midia_semanas (
  id uuid primary key default gen_random_uuid(),
  marca_id uuid references public.crm_artes_marcas(id) on delete cascade,
  marca_nome text,
  semana date not null,                 -- segunda-feira da semana
  status text not null default 'rascunho' check (status in ('rascunho','enviado')),
  destino text,                         -- tela de aprovação na plataforma do cliente (https)
  aprovador_nome text,
  aprovador_whatsapp text,
  dias jsonb,                           -- 6 dias × story/reels × 3 opções (textos, horário, estilo, retorno)
  pacote_id text,
  pacotes jsonb not null default '[]'::jsonb,
  enviado_em timestamptz,
  retorno_em timestamptz,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (marca_id, semana)
);
drop trigger if exists crm_midia_semanas_tocar on public.crm_midia_semanas;
create trigger crm_midia_semanas_tocar before update on public.crm_midia_semanas for each row execute function public.crm_tocar();
alter table public.crm_midia_semanas enable row level security;
revoke all on public.crm_midia_semanas from anon;
drop policy if exists equipe_tudo on public.crm_midia_semanas;
create policy equipe_tudo on public.crm_midia_semanas for all to authenticated using (public.crm_e_membro()) with check (public.crm_e_membro());
