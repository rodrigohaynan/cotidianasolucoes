-- Robô de posts do WhatsApp (dez/2026): de onde veio o pedido e o que fazer com os pedidos de cada cliente.
-- Rodar depois da 003_noticias.sql.
alter table public.crm_artes_marcas add column if not exists modo_robo text default 'fila' check (modo_robo in ('fila','devolver','ambos'));
alter table public.crm_noticias add column if not exists origem text default 'painel';
alter table public.crm_noticias add column if not exists whatsapp_de text;
alter table public.crm_noticias add column if not exists whatsapp_nome text;
alter table public.crm_noticias add column if not exists mensagem text;
alter table public.crm_artes add column if not exists whatsapp_de text;
alter table public.crm_artes add column if not exists whatsapp_nome text;
