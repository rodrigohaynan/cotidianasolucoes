# Cotidiana Soluções — portfólio (cotidianasolucoes.com.br)

Site estático (sem build), publicado pelo Netlify a cada push na branch `main`.

## Estrutura
- `index.html` — página única: abertura, faixa de nomes, filme por rolagem, projetos, serviços, processo, contato.
- `css/estilo.css` — visual escuro, celular primeiro. Cores: marinho `#03233f`, fundo `#050d18`, azul `#2f7fd0`, turquesa `#0fc0ac`. Fontes: Montserrat (títulos) e DM Sans (texto).
- `js/projetos.js` — **dados dos projetos** (nome, tipo de serviço, resultado, funções, telas). Editar aqui para incluir/mudar projetos.
- `js/app.js` — cards, filtros, modal de detalhes (`#projeto-<id>`), filme por rolagem, formulário e animações GSAP.
- `js/som.js` — som ambiente opcional (desligado por padrão).
- `img/` — telas em WebP: `<img>-d.webp` (computador, 1100×693) e `<img>-m.webp` (celular, 390×844).
- `video/quadros/` + `video/quadros.json` — quadros do filme por rolagem. Hoje são **provisórios** (`"provisorio": true`).
- `scripts/gerar_quadros_placeholder.py` — gera os quadros provisórios (Newhous rolando no notebook e no celular, a partir de `capturas/newhous-*-inteira.png`). `foco_x` no `quadros.json` marca onde estão os aparelhos no quadro.
- `capturas/` — rotina do GitHub Actions que tira prints (computador e celular) e registra erros do console. Não é publicada no site.
- Robô de artes de pesar (`/admin/#/midia/pesar`): `admin/js/pesar/extrai.js` (lê a mensagem por regras, sem custo), `admin/js/pesar/arte.js` (desenha feed 1080×1350 e story 1080×1920 em canvas), `admin/fontes/` (fontes usadas nas artes, também no servidor).
- Robô de posts do WhatsApp (`/admin/#/midia/robo`): entende pedidos em texto livre ("gui, cria um post do novo convênio...", "nota de repúdio sobre...", "faleceu...") em `admin/js/robo/pedido.js`, monta arte + legenda em `admin/js/robo/gera.js` usando os modelos da Mídia (ASPRA usa `MODELOS_ASPRA`). No servidor: `netlify/functions/whatsapp-robo.mjs` (webhook da API oficial do WhatsApp, `/api/whatsapp-robo`, com `@napi-rs/canvas`), `netlify/functions/robo-painel.mjs` (painel busca a fila, envia marcas e manda o post aprovado ao cliente; senha `PAINEL_CHAVE`) e `netlify/robo/nucleo.mjs`. Fila e marcas do robô ficam no armazenamento da hospedagem (`@netlify/blobs`); `netlify/robo/marcas.json` é só o padrão inicial. Modo por cliente (`modo_robo`): fila, devolver ou ambos. `supabase/004_robo_whatsapp.sql`.
- Atendimento (`/admin/#/atendimento`, `admin/js/modulos/atendimento.js`): conversas do WhatsApp de todos os números (Cotidiana e clientes), resposta pelo painel com sugestões (`admin/js/robo/sugere.js`, por regras), números por QR, alertas das integrações e respostas automáticas. Sem a senha do robô mostra conversas fictícias (demonstração). Servidor: conversas em `conversa/<conta>/<tel>` no armazenamento da hospedagem (`netlify/robo/nucleo.mjs`), `/api/robo-painel` (ações conversas, responder, saude, respostas, numero_*), `/api/conector-entrada` (recebe do conector) e `netlify/functions/saude-rotina.mjs` (confere tudo de hora em hora).
- Conector por QR (`conector/`, NÃO é publicado no site): app Node separado (biblioteca Baileys) que liga números lendo o QR e repassa mensagens. Rodrigo escolheu QR não oficial (20/12/2026) sabendo do risco de bloqueio. Rodrigo quer tudo grátis (20/12): roda num computador da equipe com `iniciar.bat`, túnel grátis `cloudflared` (o conector avisa o endereço ao site em `conector/endereco`; sem CONECTOR_URL). Ver `conector/LEIAME.md`. Avisos no Telegram (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`) pela rotina de hora em hora: problemas novos/resolvidos e clientes sem resposta. Conta da conversa = `qr-<id do número>`; sem prefixo = API oficial.
- Área Mídia = **Cotidiana Media Studio** (`/admin/#/midia/<seção>`, `admin/js/modulos/midia.js`). Seções: Central de mídia (`central`, `midia-central.js`), Calendário editorial (`semana`), Estúdio de criação (`noticias` e `pesar`), Biblioteca de modelos (`padrao`), Central de aprovação (`aprovacao`, `midia-aprovacao.js`: lista/cards/Kanban), Publicações (`publicacoes`, `midia-publicacoes.js`), Biblioteca de marcas (`marcas`), Automações (`robo`), Desempenho (`analise`). `#/midia/fila` redireciona para `aprovacao`. Botão "Criar conteúdo" em todas as seções.
- Fluxo único (Fase 1, dez/2026): `admin/js/midia/fluxo.js` (regras) + `admin/js/midia/fluxo-ui.js` (telas). Tabelas `crm_midia_conteudos` (código MD-0001, 9 estados, responsável, prazo, prioridade, canais, `rev` = trava de concorrência), `crm_midia_versoes` (V1, V2…; a aprovada fica preservada), `crm_midia_eventos` (histórico/comentários), `crm_midia_publicacoes` (só conta publicado com link ou ID; sem duplicadas). Migração `supabase/009_media_studio_fluxo.sql` (NÃO aplicada). As tabelas antigas (crm_noticias, crm_artes, crm_midia_semanas) continuam; `carregaTudo()` cria o cadastro de cada registro antigo e o status antigo acompanha o estado novo. Editores chamam `aposSalvar()` depois de salvar: arte/legenda mudou = versão nova; se estava aprovada volta para revisão. Regras: lote só de um cliente, ajuste exige observação, pesar/comunicado aprovam um a um com confirmação humana, erro de consulta aparece como erro (nunca lista vazia). No modo teste as imagens das versões ficam no IndexedDB.
- Padrão da marca (modelo `marca` em `admin/js/noticias/arte.js`): fundo na cor principal, ondas com filete dourado, brasão no topo, chamada em caixa alta, destaque grande, selo do parceiro, botão e assinatura (`slogan` da marca). Modelos exclusivos da ASPRA-MS em `MODELOS_ASPRA` (`modelos.js`), conferidos no Instagram @aspra.ms (verde `#0b5a2f`, dourado `#f5cf5c`, "ASPRA somos todos nós."). Marcas carregadas por `admin/js/noticias/marcas.js`.
- Semana de mídias (`/admin/#/midia/semana`, `admin/js/modulos/semana.js`): para qualquer cliente, monta seg a sáb com story e capa de Reels (arte estática, não conta como Reels produzido), 1 opção por peça (12 peças; "Gerar outra opção" cria até 3, com outro layout). Layouts em rodízio (`ESTILOS_RODIZIO` em `calendario.js`): o mesmo tipo nunca repete layout em 2 dias seguidos. "Revisar" abre a arte grande e só marca como revisada pelo botão "Revisada, próxima". Sem botão falso na arte (chamada vai na legenda). Linha editorial, datas comemorativas e lembretes em `admin/js/midia/calendario.js` (clientes de segurança pública ganham as datas da PM-MS e do CBMMS); arte 9:16 em `admin/js/midia/semana-arte.js`; no editor da opção dá para arrastar foto, logo e textos direto na arte, mudar tamanho, zoom e quanto a foto escurece (opção guarda `ajusteFoto`, `escurece`, `camadas`; camadas são desenhadas por `camada()` em `noticias/arte.js` e ficam em `canvas._camadas`); filtros da foto, bordas e enfeites (selo, faixa, balão, texto livre...) em `admin/js/midia/enfeites.js` (opção guarda `filtro`, `borda`, `enfeites`). Na prévia/localhost a ASPRA vai por padrão para a prévia de teste dela com presidente simulado (`TESTE_ASPRA` em `ponte.js`); a oficial só recebe depois de publicar o PR 2 da aspra-plataforma. Se a plataforma não responde em 25 s, aparece um aviso no painel. envio para a tela de aprovação da plataforma do cliente por `admin/js/midia/ponte.js` (janela + postMessage, sem senha guardada; ou pacote .json). A ASPRA-MS recebe em `aspra-plataforma` (`src/crm/PacoteCotidiana.tsx`). Avisa e cobra no WhatsApp quem aprova quando a peça de hoje/amanhã não foi liberada. Tabela `crm_midia_semanas` (`supabase/005_midia_semanas.sql`).
- Notícias e posts (painel `/admin/#/midia/noticias`): título > texto > tags > imagem; sugere a arte de feed (`admin/js/noticias/arte.js`, 1080×1350 ou 1080×1080, com logo/cores das marcas do robô de pesar) e a legenda (`admin/js/noticias/legenda.js`: até 2.200 caracteres e 5 hashtags, regra do Instagram desde dez/2025). Tabela `crm_noticias` (`supabase/003_noticias.sql`).
- `obrigado.html`, `404.html`, `netlify.toml` (bloqueia `/capturas`, `/scripts` e este arquivo no site).

## Diretrizes (pedido do Rodrigo, dez/2026)
1. Visual de agência premium: moderno, escuro, elegante, boa tipografia, bastante espaço, 100% responsivo (celular primeiro).
2. Portfólio: cada projeto em card com imagem, nome, tipo de serviço e resultado; ao clicar abre modal com detalhes.
3. Movimento com GSAP + ScrollTrigger (grátis, via CDN jsDelivr, versão fixa): textos e cards aparecem ao rolar; hover nos cards com zoom leve e brilho; seção de "scroll de vídeo" (quadros num canvas controlados pela rolagem).
4. Desempenho: imagens WebP com lazy loading e tamanho definido; no celular metade dos quadros do filme e sem efeitos de profundidade; respeitar `prefers-reduced-motion` (sem animação, filme estático).
5. Contato: WhatsApp pelo link oficial `https://wa.me/5567998782528` e formulário simples (Netlify Forms, plano gratuito).
6. Não contratar nem instalar nada pago sem autorização do Rodrigo.
7. Preservar o que já funciona (contatos, miniatura de compartilhamento, filtros, dados dos projetos, rotina de capturas).
8. Testar no computador e no celular antes de concluir e corrigir erros do console.
9. Não citar nomes de ferramentas/fornecedores (Netlify, Neon, Supabase, Mercado Pago...) nos textos do site: descrever a função.
10. Não usar dados reais de pessoas nas telas (usar versões de demonstração ou nomes fictícios).
11. Ordem dos projetos: em destaque (`destaque:true`, cards grandes no topo, pedido do Rodrigo em 01/01/2027) ficam, nesta ordem, Plataforma ASPRA-MS, Parceria Rural, Newhous e CRM Imobiliário (corretor Rodrigo Amaral; manter o nome "CRM Imobiliário"). Depois IMOVON, ASPRA Jurídico e as demais plataformas, as ferramentas menores (FollowClean, EcoFuel, Calc Beer) e, sempre por último, os jogos (categoria `Jogos`, também o último filtro, e fora da faixa de nomes), para manter o ar de seriedade da empresa; não citar jogos na abertura nem nos serviços. Na abertura, notebook e celular mostram sempre o MESMO sistema (hoje, Plataforma ASPRA-MS). Ao incluir projeto, atualizar o total em `index.html` ("projetos no portfólio"). Ao trocar telas ou quadros, mudar `V` em `js/app.js` e o `?v=` das imagens da abertura. Lista de Presentes e MeuCFTV ficam fora do site (pedido do Rodrigo).
12. Fluidez: evitar `backdrop-filter`/desfoques grandes ao rolar; o filme desenha só quando visível e em resolução limitada.

## Contatos (usar exatamente)
WhatsApp (67) 99878-2528 · cotidianasolucoes@gmail.com · Instagram @cotidianasolucoes

## Como trocar o filme provisório por um vídeo
1. Grave/exporte o vídeo (ideal 6–10 s, 16:9).
2. Gere os quadros em WebP (ffmpeg grátis):
   `ffmpeg -i video.mp4 -vf "fps=8,scale=1280:-2" -c:v libwebp -quality 72 video/quadros/q_%04d.webp`
3. Em `video/quadros.json`, ajuste `"total"` para o número de arquivos gerados e mude `"provisorio"` para `false`.
4. Mantenha o total entre 40 e 90 quadros (cada um ~20–40 KB) para não pesar no celular.

## Música
- `audio/trilha.mp3` é uma trilha ORIGINAL de impacto (estilo trailer), gerada por `scripts/gerar_trilha.py` — sem direitos de terceiros. Toca só quando o visitante liga o botão de música (carrega só nesse momento).
- Para trocar: substitua `audio/trilha.mp3` por um MP3 com licença de uso comprovada (não baixar do YouTube). Com `var TRILHA = ''` em `js/som.js`, volta a trilha suave gerada no navegador.

## Testes
- Local (no ambiente do Claude): `python3 /home/claude/tools/teste.py <pasta> /tmp/t 1366 860` e `... 390 844`.
- Produção: alterar `capturas/urls.txt` dispara o GitHub Actions; ele salva prints e `*-console.txt` em `capturas/`.

## Regras de trabalho e padrão visual da Mídia (Rodrigo, 20/12/2026)
- Antes de mexer: branch nova e backup (ex.: `backup/midia-antes-padrao-agencia`). Preservar o que funciona.
- Só soluções grátis (nada de serviço, assinatura ou API paga). WhatsApp e Instagram só por integração oficial.
- Testar cada mudança no computador e no celular. Ao final, mostrar antes/depois (Story, Reels, Feed) e a lista do que mudou.
- Padrão de agência (`admin/js/noticias/agencia.js`, modelos `tela-cheia`, `recorte`, `tipografico`, `colagem`, `comunicado`, `sorteio`; pesar continua em `pesar/arte.js`):
  1. Foto real sempre que houver, primeiro do banco de imagens do cliente; sem foto, layout tipográfico em fundo sólido (`modeloSemFoto`).
  2. Proibido imagem de IA de pessoas, policiais, bombeiros ou cenas, e degradê genérico com linhas douradas diagonais como fundo padrão.
  3. Sem botões falsos na arte: chamada para ação só na legenda.
  4. Máximo 25 palavras na arte (título até 6 palavras + 1 linha de apoio). `conferePadrao` avisa no editor.
  5. Letra mínima 42px em 1080×1920; maiúsculas só no título.
  6. Dourado sólido (ASPRA `#c9a44c`), sem brilho/relevo/3D. No máximo 2 fontes (Oswald no título, DM Sans no texto).
  7. Logo pequeno no canto.
  8. Zona segura 9:16: 250px no topo e 340px na base; guia liga/desliga no editor.
  9. Mais espaço vazio. A semana alterna modelos, nunca 2 dias seguidos iguais.
- Modelos antigos continuam disponíveis como "Clássico: …" (não apagar).

## Padrão fixo de cada cliente (Rodrigo, 28/12/2026)
- "Sempre um padrão fixo, sem modificar cada hora as logos": de um post para outro só mudam o TEXTO e a FOTO. Código em `admin/js/noticias/padrao-fixo.js` (`travado`, `aplicaPadrao`, `desenhaAssinatura`, `layoutDoTipo`). Vale no Estúdio, na Semana, nas notas de pesar e no robô do servidor.
- Esfumaçado faz parte do padrão (pedido em 28/12): a foto se dissolve na cor da marca (`esfuma` em `agencia.js`). O grau é escolhido por quem monta a arte (0 a 1, `fumaca`, padrão 0.5; `grauFumaca` em `padrao-fixo.js`) em Notícias e posts e no editor da Semana, e pode ficar guardado no cliente ("Usar sempre neste cliente"). O que nunca muda é a letra e a logo.
- Grade única das artes com foto (Rodrigo, 28/12: "muda muito"): `GRADE` em `padrao-fixo.js` fixa altura da foto (mesmo enquadramento), tamanho do título, filetes e fim do texto para todos os modelos e telas. Recorte = tela cheia no padrão fixo. Não criar medidas próprias por modelo.
- Faixas horizontais com transparência regulável (`transp_texto`, `transp_logo`, 0 a 1, por peça e por cliente); atrás vai o reflexo desfocado da foto e `escurecePara` garante a leitura. Todos os ajustes ficam no painel único `admin/js/midia/ajustes-ui.js`, igual em Notícias e na Semana.
- Lugar da logo (Rodrigo, 28/12): padrão é na faixa de assinatura; a equipe pode arrastar na arte ou escolher topo/rodapé e tamanho (`logoLivre` com `fx:1`, `lugarLogo`) e guardar no cliente por formato (`marca.logo_lugar`).
- Rodapé do story compacto (`BASE_STORY`): ele achou o anterior gigante. Título e texto ficam acima dos 340 px cobertos; só a assinatura entra nessa área.
- Logo oficial sempre do mesmo arquivo. Nunca redesenhar, recolorir ou gerar logo por IA. Logo de letra escura ganha placa branca atrás (`logo_fundo: 'branco'`), o arquivo não muda.
- Cada tipo de post tem sempre o mesmo layout (`layoutDoTipo`); a Semana continua alternando os layouts dentro do mesmo padrão.
- Clássicos, posição do logo, visual, bordas e enfeites só aparecem se a equipe liberar o cliente em Biblioteca de marcas (`padrao_livre`, migração 010, NÃO aplicada).
- Peça da Semana já revisada antes disso fica como foi aprovada (`o.antigo`).
