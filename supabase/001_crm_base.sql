-- CRM interno da Cotidiana (painel /admin)
-- Todas as tabelas começam com crm_ para ficarem separadas do resto do projeto.
-- Regra de acesso: só quem está em crm_equipe E entrou com 2FA (aal2) lê ou grava.

create table if not exists public.crm_equipe (
  email text primary key,
  nome text not null,
  cor text default '#0fc0ac',
  papel text not null default 'membro' check (papel in ('admin','membro')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create or replace function public.crm_e_membro()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((auth.jwt()->>'aal') = 'aal2', false)
     and exists (
       select 1 from public.crm_equipe e
       join auth.users u on lower(u.email) = lower(e.email)
       where e.ativo and u.id = auth.uid() and u.email_confirmed_at is not null
     );
$$;

create or replace function public.crm_tocar() returns trigger language plpgsql set search_path = public as $$
begin
  -- recalcular só o score não conta como "mexeu no cliente"
  if (to_jsonb(new) - 'score' - 'atualizado_em') = (to_jsonb(old) - 'score' - 'atualizado_em') then
    new.atualizado_em = old.atualizado_em;
  else
    new.atualizado_em = now();
  end if;
  return new;
end $$;

-- Clientes e leads
create table if not exists public.crm_clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  empresa text,
  segmento text,
  cidade text,
  uf text,
  bairro text,
  telefone text,
  email text,
  site text,
  instagram text,
  origem text,
  status text not null default 'lead' check (status in ('lead','contato','proposta','fechado','perdido')),
  valor_estimado numeric(12,2),
  responsavel text references public.crm_equipe(email) on update cascade on delete set null,
  score int check (score between 0 and 100),
  lat double precision,
  lng double precision,
  observacoes text,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Agenda (compromissos com hora)
create table if not exists public.crm_agenda (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descricao text,
  inicio timestamptz not null,
  fim timestamptz,
  local text,
  tipo text default 'reuniao' check (tipo in ('reuniao','visita','ligacao','entrega','interno','outro')),
  responsavel text references public.crm_equipe(email) on update cascade on delete set null,
  cliente_id uuid references public.crm_clientes(id) on delete set null,
  concluido boolean not null default false,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Organização diária (tarefas por pessoa e dia)
create table if not exists public.crm_tarefas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  detalhe text,
  dia date not null default current_date,
  responsavel text references public.crm_equipe(email) on update cascade on delete set null,
  prioridade text not null default 'media' check (prioridade in ('alta','media','baixa')),
  feito boolean not null default false,
  cliente_id uuid references public.crm_clientes(id) on delete set null,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Caixa (entradas, saídas e despesas)
create table if not exists public.crm_caixa (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('entrada','saida')),
  categoria text,
  descricao text not null,
  valor numeric(12,2) not null check (valor >= 0),
  data date not null default current_date,
  pago boolean not null default true,
  forma text,
  cliente_id uuid references public.crm_clientes(id) on delete set null,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Contratos fechados
create table if not exists public.crm_contratos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.crm_clientes(id) on delete set null,
  titulo text not null,
  servico text,
  valor_total numeric(12,2),
  mensalidade numeric(12,2),
  inicio date,
  fim date,
  status text not null default 'ativo' check (status in ('rascunho','enviado','ativo','encerrado','cancelado')),
  link_documento text,
  observacoes text,
  responsavel text references public.crm_equipe(email) on update cascade on delete set null,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Modelos de contrato (texto com {{campos}})
create table if not exists public.crm_modelos_contrato (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  categoria text,
  corpo text not null,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Mensagens prontas
create table if not exists public.crm_mensagens (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  canal text default 'whatsapp' check (canal in ('whatsapp','whatsapp_oficial','instagram','instagram_comentario','instagram_story','email','outro')),
  categoria text,
  tipo text not null default 'mensagem' check (tipo in ('mensagem','resposta_auto','sequencia')),
  etapa text,
  status text not null default 'ativo' check (status in ('ativo','rascunho','pausado')),
  cliente_id uuid references public.crm_clientes(id) on delete set null,
  gatilho text,
  palavras_chave text,
  resposta_publica text,
  modelo_nome text,
  modelo_categoria text,
  midia_url text,
  botoes jsonb not null default '[]'::jsonb,
  passos jsonb not null default '[]'::jsonb,
  texto text not null,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Plataformas e redes sociais que administramos
create table if not exists public.crm_plataformas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text default 'rede_social' check (tipo in ('rede_social','site','sistema','anuncios','outro')),
  url text,
  cliente_id uuid references public.crm_clientes(id) on delete set null,
  responsavel text references public.crm_equipe(email) on update cascade on delete set null,
  status text not null default 'ativo' check (status in ('ativo','pausado','encerrado')),
  proxima_acao text,
  proxima_data date,
  observacoes text,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Cofre de senhas: o servidor só guarda texto cifrado (AES-GCM no navegador).
-- A chave do cofre nunca sai do navegador; sem ela ninguém lê, nem quem administra o banco.
create table if not exists public.crm_cofre_config (
  id int primary key default 1 check (id = 1),
  sal text not null,
  iteracoes int not null,
  verificador_iv text not null,
  verificador text not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.crm_cofre (
  id uuid primary key default gen_random_uuid(),
  rotulo text not null,          -- nome visível (ex.: "Instagram Cotidiana"), sem segredo
  categoria text,
  iv text not null,
  cifrado text not null,          -- JSON {usuario, senha, url, notas, totp} cifrado
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Leads achados pelo robô de captação (antes de virar cliente)
create table if not exists public.crm_captacao (
  id uuid primary key default gen_random_uuid(),
  fonte text not null default 'openstreetmap',
  fonte_id text,
  nome text not null,
  segmento text,
  cidade text,
  uf text,
  endereco text,
  telefone text,
  site text,
  lat double precision,
  lng double precision,
  score int,
  motivo_score text,
  importado boolean not null default false,
  descartado boolean not null default false,
  bairro text,
  email text,
  instagram text,
  cnpj text,
  porte text,
  capital_social numeric,
  cnae text,
  situacao text,
  observacao text,
  enriquecido boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (fonte, fonte_id)
);
create index if not exists crm_captacao_cidade on public.crm_captacao (uf, cidade);

-- Projetos da Cotidiana (próprios e oferecidos/feitos para clientes)
create table if not exists public.crm_projetos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  origem text not null default 'proprio' check (origem in ('proprio','oferecido','cliente')),
  cliente_nome text,
  cliente_id uuid references public.crm_clientes(id) on delete set null,
  status text not null default 'desenvolvimento',
  servico text,
  categoria text,
  area text,
  responsavel text,
  url text,
  resultado text,
  descricao text,
  destaque boolean not null default false,
  observacoes text,
  criado_por text default (auth.jwt()->>'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Panorama de mercado por cidade e segmento (importado de levantamentos/planilhas; dados agregados)
create table if not exists public.crm_mercado (
  id uuid primary key default gen_random_uuid(),
  cidade text not null,
  uf text not null,
  segmento text not null,
  potencial text,
  ativas int,
  novas_12m int,
  ideia_oferta text,
  mei int, me int, epp int, demais int,
  idade_media numeric,
  bairro_principal text,
  criado_em timestamptz not null default now()
);
create index if not exists crm_mercado_cidade on public.crm_mercado (uf, cidade);

-- Gatilhos, RLS e políticas
do $$
declare t text;
begin
  foreach t in array array['crm_clientes','crm_agenda','crm_tarefas','crm_caixa','crm_contratos','crm_modelos_contrato','crm_mensagens','crm_plataformas','crm_cofre','crm_projetos']
  loop
    execute format('drop trigger if exists %1$s_tocar on public.%1$s', t);
    execute format('create trigger %1$s_tocar before update on public.%1$s for each row execute function public.crm_tocar()', t);
  end loop;

  foreach t in array array['crm_equipe','crm_clientes','crm_agenda','crm_tarefas','crm_caixa','crm_contratos','crm_modelos_contrato','crm_mensagens','crm_plataformas','crm_cofre_config','crm_cofre','crm_captacao','crm_mercado','crm_projetos']
  loop
    execute format('alter table public.%s enable row level security', t);
    execute format('revoke all on public.%s from anon', t);
    execute format('drop policy if exists equipe_tudo on public.%s', t);
    if t = 'crm_equipe' then
      -- equipe só pode ser lida pelo painel; mudanças na equipe só pelo banco
      execute format('create policy equipe_tudo on public.%s for select to authenticated using (public.crm_e_membro())', t);
    else
      execute format('create policy equipe_tudo on public.%s for all to authenticated using (public.crm_e_membro()) with check (public.crm_e_membro())', t);
    end if;
  end loop;
end $$;

revoke execute on function public.crm_e_membro() from public, anon;
grant execute on function public.crm_e_membro() to authenticated;

create index if not exists crm_clientes_status_idx on public.crm_clientes(status);
create index if not exists crm_agenda_inicio_idx on public.crm_agenda(inicio);
create index if not exists crm_tarefas_dia_idx on public.crm_tarefas(dia, responsavel);
create index if not exists crm_caixa_data_idx on public.crm_caixa(data);
