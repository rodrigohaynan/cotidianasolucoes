-- Padrão de agência (20/12/2026): linha de apoio e 2ª foto (colagem) nas notícias/posts.
alter table if exists crm_noticias add column if not exists apoio text;
alter table if exists crm_noticias add column if not exists imagem2 text;
