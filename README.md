<div align="center">

<img src=".github/assets/icon.svg" alt="Ícone do Queima Buchinho: uma chama verde sobre fundo escuro" width="96" height="96" />

# Queima Buchinho

**Bot de Telegram e app instalável que cuidam da sua ficha de treino, água, refeições e hábitos.**<br/>
A ficha sai às 06:00, os lembretes conferem o dia antes de cobrar, e a Mika (IA) pega no seu pé com carinho.

[![Validate](https://img.shields.io/github/actions/workflow/status/juninmd/queima-buchinho/validate.yml?branch=master&style=flat-square&label=validate)](https://github.com/juninmd/queima-buchinho/actions/workflows/validate.yml)
[![Bun](https://img.shields.io/badge/runtime-Bun-f7df1e?style=flat-square&logo=bun&logoColor=black)](https://bun.sh/)
[![TypeScript](https://img.shields.io/badge/linguagem-TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-2ea44f?style=flat-square)](package.json)

[Tour](#tour) · [Recursos](#recursos) · [Como funciona](#como-funciona) · [Instalação](#instalação) · [Desenvolvimento](#desenvolvimento) · [Documentação](#documentação)

<img src=".github/assets/screenshots/home.png" alt="Três telas do app: Hoje com água e análise da Mika, Treino no tema escuro com descanso cronometrado, e Progresso com os números da semana" width="860" />

</div>

## Por que existe

- **A ficha não depende da IA.** O treino sai de um catálogo curado. Se o LLM estiver fora, a ficha das 06:00 sai do mesmo jeito, só sem a provocação.
- **O lembrete confere antes de cobrar.** Água só quando está abaixo do ritmo do dia; refeição só se ainda não foi marcada.
- **Pouca mensagem.** De manhã, um card só; à noite, tudo no fechamento das 21:30.

O Telegram funciona sozinho. O app é opcional e grava no mesmo banco.

## Tour

| | |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/screenshots/hoje-dark.png" /><img src=".github/assets/screenshots/hoje.png" alt="Tela Hoje: anel de hábitos, sequência, peso, análise da Mika e água com botões de 200, 300 e 500 ml" width="380" /></picture><br/>**Hoje**: hábitos, sequência, peso e água em um toque, ou digitando `bebi 500ml`. | <picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/screenshots/treino-dark.png" /><img src=".github/assets/screenshots/treino.png" alt="Tela Treino: bi-set com exercícios numerados, séries marcáveis, carga atual e descanso cronometrado" width="380" /></picture><br/>**Treino**: séries, carga por exercício, recorde e descanso cronometrado. |
| <picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/screenshots/progresso-dark.png" /><img src=".github/assets/screenshots/progresso.png" alt="Tela Progresso: treinos, água, hábitos e peso em 7 dias, com gráfico da evolução do peso" width="380" /></picture><br/>**Progresso**: 7 ou 30 dias de treino, água, peso, sono e hábitos. | <img src=".github/assets/screenshots/mika.png" alt="Conversa com a Mika, que responde com sarcasmo a quem está com preguiça de fazer cárdio" width="380" /><br/>**Mika**: conversa, áudio, memes e GIFs, com os mesmos comandos do Telegram. |
| <img src=".github/assets/screenshots/habitos.png" alt="Tela Hábitos: lista por categoria com quatro itens marcados" width="380" /><br/>**Hábitos e cardápio**: marcar a refeição já cala o lembrete dela. | <img src=".github/assets/screenshots/telegram-painel.png" alt="Painel do dia enviado no Telegram: nota 8.5, hábitos, água, treino, cárdio e gráfico de 7 dias" width="380" /><br/>**Painel do dia**: imagem que chega no Telegram com o fechamento das 21:30. |

Capturas do app e do painel reais, com dados de exemplo.

## Recursos

- 🏋️ **[Ficha de treino](docs/ficha-de-treino.md)** de segunda a sábado, com foto do aparelho, séries, carga e cárdio, em ciclos de 4 semanas com deload.
- 🏆 **Evolução de carga**: cada ajuste entra no histórico; o app mostra a curva e avisa o recorde.
- 💧 **Água, refeições e hábitos** por botão, comando ou frase curta (`pesei 82,5`), com desfazer.
- 😴 **Sono em horas**, calculado de "Fui dormir" e "Acordei".
- ⚙️ **Metas e janela do dia**: fora do horário que você acorda e dorme, nada de lembrete. `/pausar` congela a sequência.
- 🎬 **[Mika em vídeo](src/features/mika-video/README.md)** no fechamento, com voz e boca sincronizada; se o render falhar, vai só a voz.
- 📱 **[App para Android, iOS e desktop](docs/pwa/README.md)**: abre sem internet, guarda os registros e sincroniza depois.

## Como funciona

```mermaid
flowchart LR
  TG["Telegram"] <-->|"polling ou webhook"| IDX["src/index.ts"]
  IDX -->|"06:00, seg a sáb"| FIC["src/features/ficha/"]
  IDX -->|"agenda (node-cron)"| SCH["src/services/scheduler.service.ts"]
  SCH -->|"21:30"| VID["src/features/mika-video/"]
  IDX -->|"conversa"| MIKA["src/services/mika.service.ts"]
  MIKA --> LLM[("LiteLLM ou Ollama")]
  APP["App (dashboard/)"] -->|"Bearer"| API["src/api/"]
  API --> SVC["src/services/"]
  FIC --> SVC
  SCH --> SVC
  SVC --> PG[("PostgreSQL")]
  SVC --> RD[("Redis, opcional")]
  API --> PUSH["src/features/push/"]
  PUSH -->|"Web Push ou FCM"| APP
```

O bot serve o app na mesma porta da API. Sem `DASHBOARD_TOKEN` nem login do GitHub configurado, a API fica desligada.

## Instalação

Você precisa de um token do [@BotFather](https://t.me/BotFather) e de Docker com Compose.

```bash
git clone https://github.com/juninmd/queima-buchinho.git
cd queima-buchinho
cp .env.example .env          # preencha TELEGRAM_BOT_TOKEN, CHAT_ID e USER_ID
docker compose up --build     # PostgreSQL, Redis e o bot (cria as tabelas na partida)
```

No Telegram, mande `/start` para o bot. Para abrir o app, defina `DASHBOARD_TOKEN` no `.env` e use a porta 8081 (HTTPS para instalar no celular).

> [!NOTE]
> Sem `LITELLM_BASE_URL` e `LITELLM_API_KEY`, tudo funciona menos as respostas da Mika. Todas as variáveis estão em [Configuração](docs/configuracao.md).

## Comandos

| Comando | Faz |
|---|---|
| `/menu` | menu do dia, com hábitos e água |
| `/ficha` | ficha de treino de hoje |
| `/peso 78,5` | registra o peso (também `/altura`, `/passos`, `/gordura`, `/musculo`) |
| `/relatorio`, `/semana` | resumo do dia e da semana |
| `/pausar 3`, `/voltar` | pausa os lembretes por dias e retoma |

A lista completa está em [Comandos do bot](docs/comandos.md).

## Desenvolvimento

```bash
bun install --frozen-lockfile        # dependências, pelo bun.lock
bun run migrate                      # cria as tabelas no DATABASE_URL
bun run dev                          # bot com hot reload
bun run lint                         # typecheck (tsc --noEmit)
bun run test                         # testes (Jest)

cd dashboard
bun install --frozen-lockfile        # dependências do app
bun run dev                          # app em http://localhost:5173
bun run lint && bun run test         # typecheck e Vitest
bun run build                        # app em dashboard/dist, servido pelo bot
```

Commits seguem [Conventional Commits](https://www.conventionalcommits.org/pt-br/). As regras de código e o mapa do projeto estão no [AGENTS.md](AGENTS.md).

## Documentação

| Documento | O que tem |
|---|---|
| [Configuração](docs/configuracao.md) | variáveis de ambiente, modos de execução e agenda |
| [Comandos do bot](docs/comandos.md) | todos os comandos e o registro por frase |
| [Ficha de treino](docs/ficha-de-treino.md) | divisão da semana, ciclo e tabelas |
| [App](docs/pwa/README.md) e [app nativo](docs/pwa/NATIVE.md) | telas, push, instalação e build |
| [API do app](docs/pwa/API.md) | rotas, autenticação e erros |
| [CI e releases](docs/ci-e-releases.md) | workflows, APK e segredos de build |
| [App de lembretes](lembretes/README.md) | app Tauri separado, para desktop e Android |

## Limitações conhecidas

- É feito para uma pessoa: o app sempre mostra o dono configurado em `USER_ID`.
- Memes, GIFs, sons e voz dependem de Giphy, MyInstants e Edge TTS.
- O vídeo da Mika precisa de Chromium, ffmpeg e do modelo VRM.
- Os horários são fixos no fuso de Brasília; a janela de Ajustes só silencia lembretes.

## Segurança

Tokens e senhas ficam só no `.env`, fora do git. Para reportar uma falha, veja o [SECURITY.md](SECURITY.md).

## Licença

MIT, conforme o [`package.json`](package.json). As fotos dos exercícios vêm do [free-exercise-db](https://github.com/yuhonas/free-exercise-db), em domínio público.
