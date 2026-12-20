# Conector de WhatsApp por QR (grátis)

Liga números de WhatsApp lendo o QR (como o WhatsApp Web) e repassa as conversas para o painel
(`/admin/#/atendimento`). Vários números ao mesmo tempo: o da Cotidiana e o de cada cliente.

**Atenção:** não é a ligação oficial da Meta. O WhatsApp pode bloquear números que usam esse tipo de ligação,
principalmente com envio em massa. Use para responder quem chamou.

## Rodar num computador de vocês (sem custo)
O computador precisa ficar ligado e com internet enquanto quiserem o atendimento pelo painel
(configure para **não dormir**). Não precisa mexer no roteador: o conector abre sozinho um túnel grátis.

1. Instale o **Node.js LTS** (nodejs.org) e o **cloudflared**.
   - Windows: abra o PowerShell e rode `winget install --id Cloudflare.cloudflared`
   - Mac: `brew install cloudflared`
2. Copie esta pasta `conector` para o computador.
3. Copie `.env.exemplo` para `.env` e preencha `CONECTOR_CHAVE` (senha longa, 16+ caracteres) e `SITE_URL`
   (endereço onde o painel está publicado).
4. Na hospedagem do site crie a variável `CONECTOR_CHAVE` com a **mesma** senha.
5. Dê dois cliques em `iniciar.bat` (Windows) ou rode `./iniciar.sh` (Mac/Linux). Deixe a janela aberta.
6. No painel: Atendimento > Números (QR) > Gerar QR, e leia com o celular (WhatsApp > Aparelhos conectados).

Se o computador desligar, o painel avisa (e o Telegram também, se estiver ligado). Ao ligar de novo, rode o
`iniciar` e os números voltam sozinhos, sem ler o QR outra vez.

O túnel grátis da Cloudflare não tem garantia de funcionamento. Se um dia quiserem algo mais firme, dá para
usar um endereço fixo (`TUNEL=nao` e `CONECTOR_URL` na hospedagem).

A pasta `dados/` guarda o login de cada número. Não apague e não envie para o GitHub.

## Avisos no Telegram (grátis)
1. No Telegram, fale com **@BotFather**, mande `/newbot` e copie o token.
2. Mande `/start` para o robô criado (ou adicione o robô num grupo da equipe e mande uma mensagem lá).
3. Abra `https://api.telegram.org/bot<TOKEN>/getUpdates` e copie o número de `"chat":{"id": ...}`.
4. Na hospedagem do site crie `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` (vários separados por vírgula).
5. No painel: Atendimento > Integrações e alertas > Testar aviso no Telegram.

O robô avisa: número desconectado, conector parado, acesso vencido, mensagens que falharam e clientes
esperando resposta há mais de 30 minutos (`ESPERA_MINUTOS` muda esse tempo). Não repete o mesmo aviso
a cada hora e avisa quando o problema foi resolvido.
