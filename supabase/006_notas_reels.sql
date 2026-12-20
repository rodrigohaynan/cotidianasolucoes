-- Notas oficiais e reels (dez/2026): assinatura e local/data da nota na arte.
-- Rodar depois da 005_midia_semanas.sql.
alter table public.crm_noticias add column if not exists assinatura text;
alter table public.crm_noticias add column if not exists local_data text;
alter table public.crm_artes_marcas add column if not exists cidade text;
-- Visual variado, imagem de fundo, lugar do logo, roteiro de vídeo e tipo de cliente
alter table public.crm_noticias add column if not exists fundo text;
alter table public.crm_noticias add column if not exists escurece numeric;
alter table public.crm_noticias add column if not exists variacao text;
alter table public.crm_noticias add column if not exists logo_pos text;
alter table public.crm_noticias add column if not exists roteiro text;
alter table public.crm_artes_marcas add column if not exists segmento text;
alter table public.crm_artes_marcas add column if not exists logo_pos text;
alter table public.crm_artes_marcas add column if not exists visuais text;
