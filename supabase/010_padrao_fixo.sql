-- Padrão fixo por cliente (28/12/2026): false/nulo = travado (só texto e foto mudam); true = equipe liberou.
alter table if exists crm_artes_marcas add column if not exists padrao_livre boolean not null default false;
