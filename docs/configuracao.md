# Configuração

## Variáveis de ambiente

Os valores ficam só no `.env`, que não vai para o git. Tokens, URLs de banco e chaves não aparecem aqui por segurança.
Variáveis de debug (`MIKA_VIDEO_DEBUG`, `MIKA_VIDEO_STILL`) ficam de fora.

| Variável | Para que serve | Obrigatória / padrão | Exemplo |
|---|---|---|---|
| `TELEGRAM_BOT_TOKEN` (ou `BOT_TOKEN`) | token do bot do Telegram | obrigatória: sem ela o bot não sobe | — |
| `CHAT_ID` ou `USER_ID` | id numérico do dono no Telegram, usado pelo dashboard | padrão `0` | — |
| `DATABASE_URL` | conexão com o PostgreSQL | obrigatória para `migrate` e para os dados | — |
| `REDIS_URL` | cache e estado temporário | opcional: sem ela o cache fica desligado | — |
| `LITELLM_BASE_URL` / `LITELLM_API_KEY` | gateway compatível com OpenAI usado pela Mika | sem elas, as respostas da Mika falham (aviso no log) | — |
| `AI_MODEL` | modelo usado pela Mika | padrão `cloud/auto` | `cloud/auto` |
| `OLLAMA_TIMEOUT_MS` | tempo máximo de uma chamada à IA, em ms | padrão `300000` | `300000` |
| `GIPHY_API_KEY` | busca de mídia no Giphy | sem ela, a busca devolve vazio | — |
| `USER_BIRTHDAY` | aniversário para a mensagem das 09:00 | opcional, `DD/MM` ou `DD/MM/AAAA` | `DD/MM/AAAA` |
| `BOT_MODE` | `listener` recebe mensagens; `checker` roda a checagem diária | padrão `listener` | `listener` |
| `WEBHOOK_URL` | URL pública do bot; se definida, usa webhook em vez de polling | opcional | — |
| `PORT` | porta do webhook | padrão `3000` | `3000` |
| `HEALTH_PORT` | porta do `/health` (também usada no HEALTHCHECK do Dockerfile) | padrão `8080` | `8080` |
| `GITHUB_CLIENT_ID` / `SESSION_SECRET` / `GITHUB_ALLOWED_USER` | Login GitHub do app (Device Flow), sessão assinada e usuário permitido (padrão `juninmd`) | sem client id, só o token interno entra | — |
| `DASHBOARD_TOKEN` | Bearer interno da API | sem ela, a API do app fica desativada | — |
| `PUBLIC_API_URL` | URL https da API embutida no QR de pareamento (`bun run pair`) | sem ela, passe a URL como argumento | `https://queima-api.exemplo.com` |
| `DASHBOARD_PORT` | porta da API e do PWA | padrão `8081` | `8081` |
| `DASHBOARD_CORS_ORIGIN` | origem(ns) liberada(s) no CORS, separadas por vírgula (o webview do app Tauri já vem liberado) | `https://queima-buchinho.antonio-code.duckdns.org` | `http://localhost:5173` para dev |
| `PWA_DIST_DIR` | pasta do build do PWA | padrão `dashboard/dist` | `dashboard/dist` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | chaves do Web Push | opcional: sem elas, o push do PWA responde `push_disabled` | — |
| `FCM_SERVICE_ACCOUNT` | credencial do Firebase para push no app nativo | opcional | — |
| `APP_URL` | link do app enviado pelo `/app` | opcional | — |
| `MIKA_VIDEO` | liga/desliga o vídeo das 21:30; `0`, `off` ou `false` desligam | padrão: ligado se houver Chromium e VRM | `off` |
| `MIKA_VRM_PATH` | modelo VRM da Mika | padrão `assets/mika/mika.vrm` | `assets/mika/mika.vrm` |
| `MIKA_VIDEO_TIMEOUT_MS` | tempo máximo do render do vídeo, em ms | padrão `1200000` (20 min) | `1200000` |
| `CHROMIUM_PATH` | executável do Chromium para o render | opcional; a imagem Docker define `/usr/bin/chromium` | `/usr/bin/chromium` |

## Modos de execução (`BOT_MODE`)

`listener` (padrão) recebe mensagens e já roda toda a agenda por dentro: não precisa de cron externo.
Os outros modos executam uma tarefa e encerram; servem para CronJob ou para testar um lembrete.

| Valor | O que faz |
|---|---|
| `listener` | bot no ar, com a agenda abaixo |
| `checker` | checagem de treino do dia |
| `reminder_good_morning` | bom dia, cardápio e menu |
| `reminder_ficha` (ou `reminder_gym`) | ficha de treino |
| `reminder_water` | lembrete de água, se estiver abaixo do ritmo |
| `reminder_food_cafe`, `_almoco`, `_cafe_tarde`, `_jantar` | lembrete da refeição, se não marcada |
| `reminder_conditional`, `reminder_habits_check` | cobrança do que falta no dia |
| `reminder_daily_report`, `reminder_daily_audit`, `reminder_close_day` | fechamento, auditoria e registro do dia sem treino |
| `reminder_birthday` | mensagem de aniversário (ignora a pausa) |

## Agenda interna

Horário de Brasília. `/pausar` silencia tudo, menos o aniversário.

| Quando | Tarefa |
|---|---|
| 06:00 | bom dia com cardápio e menu; ficha de treino (seg a sáb) |
| 08:00, 12:00, 15:30, 19:00 | refeições, se ainda não marcadas |
| 09:00, 11:00, 14:00, 17:00 | água, se estiver abaixo do ritmo |
| 09:00 | aniversário (`USER_BIRTHDAY`) |
| 12:00, 18:00 | lembrete condicional de treino |
| 20:00 | hábitos que faltam; aos domingos, também o resumo da semana |
| 21:30 | fechamento do dia, com painel e vídeo ou voz da Mika |
| 23:50 | grava "não treinou" em silêncio, se for o caso |
