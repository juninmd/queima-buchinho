# AGENTS.md

Queima Buchinho: Telegram bot for workouts and habits with the AI persona Mika, plus an installable app that shares its API and database. One owner per deployment (`USER_ID`).

## Commands

Bun only. `bun.lock` is authoritative; `pnpm-lock.yaml` is a leftover, do not edit either by hand.

| Where | Install | Check | Run |
|---|---|---|---|
| root (bot, API) | `bun install --frozen-lockfile` | `bun run lint && bun run test` | `bun run migrate`, `bun run dev` |
| `dashboard/` (app) | `bun install --frozen-lockfile` | `bun run lint && bun run test && bun run build` | `bun run dev` |
| `lembretes/` (Tauri) | `bun install --frozen-lockfile` | `bun run test && bun run build` | see `lembretes/README.md` |

- `lint` and `build` at the root are both `tsc --noEmit`; there is no linter.
- One test file: `bunx jest tests/api/server.test.ts`.
- No workflow runs the root Jest suite. Run it before every push.
- App without Telegram: start `DashboardApiServer` (`src/api/dashboard.server.ts`) with `DATABASE_URL`, `DASHBOARD_TOKEN` and `PWA_DIST_DIR=dashboard/dist`. Redis is optional.

## Map

- `src/index.ts`: bot startup, `BOT_MODE` and the cron agenda.
- `src/controllers/`: Telegram commands and buttons. `habits.controller.ts` receives every callback, including the `fx:` ones of the sheet.
- `src/api/`: app API; one file per area in `routes/`. Contract in `docs/pwa/API.md`, mirrored by `dashboard/src/api/contract.ts`: change the three together.
- `src/services/`: habits, metrics, workouts, scheduler, AI. Telegram and the app write through the same services.
- `src/features/<name>/`: self-contained features (ficha, push, quick-log, pause, mika-video).
- `src/scripts/migrate.ts`: idempotent schema, run on every start. Add tables there with `IF NOT EXISTS`.
- `dashboard/src/screens/`: one file per tab. UI comes from `@juninmd/sonido`; reuse its components and tokens.

## Rules

- The training sheet is deterministic (`src/features/ficha/plans.ts` and `catalog.ts`). The AI only writes Mika's line, and the sheet must go out when the LLM is down.
- Mika is sarcastic and affectionate, short and informal. Keep that voice in prompts and fallback texts.
- User-facing text in Brazilian Portuguese, with decimal comma.
- A database failure is not a zero. Never tell the user that something was saved, or missed, when the query failed.
- Dates: use `getBrasiliaDateString()` from `src/utils/time.ts`. Between 00:00 and 03:59 it still returns the previous day, on purpose.
- Aim for 150 lines per file. Older files exceed it (`scheduler.service.ts` has over 500): do not grow them, extract instead.
- Every behavior change needs a test.

## Gotchas

- An unhandled rejection ends the process (`src/index.ts`): `await` or `.catch()` every promise.
- Bot replies go to `CHAT_ID`; data belongs to `USER_ID`. In a group they differ.
- `getStatus` of habits is cached in Redis for a day; every write must delete the key.
- `.env` and `data/*` are git-ignored (except `data/workout-history.json`). Never commit or log tokens or health data.
- Tests mock `src/config/database.ts` and Telegram. Never call the real bot from a test or script.

<!-- base-actions-main-policy -->
## GitHub Actions — padrão obrigatório (@main)

- Referencie as actions internas sempre pelo branch, nunca por SHA:
  - `uses: juninmd/base-actions/<action>@main`
  - `uses: juninmd/base-actions/.github/workflows/<arquivo>.yml@main`
- Não fixe `@<sha>` em `juninmd/base-actions`: a atualização é centralizada no
  `main` e passa a valer no próximo run.
- PRs cujos checks não iniciam por billing/spending limit são mesclados pelo bot central
  `juninmd/base-actions/.github/workflows/auto-merge-billing-blocked.yml`.
  Para impedir o merge automático de um PR, aplique a label `do-not-merge`.
