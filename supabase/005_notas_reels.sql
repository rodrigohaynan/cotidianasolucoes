-- Notas oficiais e reels (dez/2026): assinatura e local/data da nota na arte.
-- Rodar depois da 004_robo_whatsapp.sql.
alter table public.crm_noticias add column if not exists assinatura text;
alter table public.crm_noticias add column if not exists local_data text;
alter table public.crm_artes_marcas add column if not exists cidade text;
