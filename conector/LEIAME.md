# Conector de WhatsApp por QR

Liga números de WhatsApp lendo o QR (como o WhatsApp Web) e repassa as conversas para o painel
(`/admin/#/atendimento`). Vários números ao mesmo tempo: o da Cotidiana e o de cada cliente.

**Atenção:** não é a ligação oficial da Meta. O WhatsApp pode bloquear números que usam esse tipo de ligação,
principalmente com envio em massa. Use para responder quem chamou.

## Precisa ficar ligado 24 h
Rode num computador sempre ligado ou num servidor (VPS). Não roda na hospedagem do site.

1. Node 20 ou mais novo.
2. `cp .env.exemplo .env` e preencha `CONECTOR_CHAVE` (senha longa) e `SITE_URL`.
3. `npm install` e `npm start` (ou `docker build -t conector . && docker run -d --restart=always -p 3000:3000 -v $PWD/dados:/dados --env-file .env conector`).
4. Deixe o endereço acessível por HTTPS (ex.: `https://conector.seudominio.com.br`).
5. Na hospedagem do site, crie `CONECTOR_URL` (esse endereço) e `CONECTOR_CHAVE` (a mesma senha).
6. No painel: Atendimento > Números (QR) > Gerar QR, e leia com o celular.

A pasta `dados/` guarda o login de cada número. Não apague e não envie para o GitHub.
