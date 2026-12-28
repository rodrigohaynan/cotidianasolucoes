-- Padrão fixo por cliente (28/12/2026): false/nulo = travado (só texto e foto mudam); true = equipe liberou.
alter table if exists crm_artes_marcas add column if not exists padrao_livre boolean not null default false;
-- Grau do esfumaçado (0 a 1): o do cliente e o escolhido em cada post. Nulo = medida padrão (0.5).
alter table if exists crm_artes_marcas add column if not exists fumaca numeric;
alter table if exists crm_noticias add column if not exists fumaca numeric;
-- Lugar do logo guardado no cliente, por formato: { feed: {x,y,esc,fx}, story: {...} }. Nulo = no rodapé.
alter table if exists crm_artes_marcas add column if not exists logo_lugar jsonb;
