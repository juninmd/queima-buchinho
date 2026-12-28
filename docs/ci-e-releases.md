# CI e releases

Os workflows em `.github/workflows/` seguem o padrão do `juninmd/base-actions@main`:
actions internas sempre por `@main` (nunca SHA); actions de terceiros fixadas por SHA completo
de 40 caracteres com a tag comentada; `permissions:` explícito no topo (menor privilégio);
`timeout-minutes` nos jobs com runner; e `concurrency` com `cancel-in-progress: true` nos
workflows disparados por `pull_request`.

| Workflow | Gatilho | O que faz |
|---|---|---|
| `validate.yml` | `pull_request`, `push` (`main`/`master`) | `reusable-validate.yml@main`: build, lint, testes, audit e segredos do intervalo do PR. |
| `security.yml` | `push` (`main`/`master`), `workflow_dispatch` | `reusable-security-scan.yml@main`: Gitleaks (ruleset central) + TruffleHog no histórico git. |
| `sast.yml` | `push` (`main`/`master`), `workflow_dispatch` | `reusable-sast.yml@main`: TruffleHog, Trivy, Semgrep e zizmor no filesystem atual (`fail-semgrep: false` no primeiro ciclo). |
| `comments-scan.yml` | `issue_comment`, `issues`, `pull_request_review`, `pull_request_review_comment`, `workflow_dispatch` | `reusable-comments-scan.yml@main`: procura segredos em issues, PRs, comentários e reviews; sem `schedule`/cron próprio. |
| `pwa.yml` | `pull_request`/`push` com mudanças em `dashboard/**` | lint, testes, build do PWA e checagem de manifest/service worker. |
| `lembretes.yml` | `pull_request` em `lembretes/**`, `workflow_dispatch` | typecheck, testes e builds desktop/Android do app Tauri. |
| `android.yml` | `pull_request`/`push` em `dashboard/android/**` | build do APK debug e upload como artefato. |
| `android-debug-preview.yml` | `workflow_dispatch`, `push` em `claude/**` mexendo no workflow | APK debug publicado na pré-release `apk-preview`. |
| `android-release.yml` | tags `v*`, release publicada, `workflow_dispatch` | APK assinado anexado à release. |
| `docker-build.yml`, `deploy.yml` | PR / `push` em `main`/`master` | build sem push em PR; build e push da imagem para o GHCR no deploy. |
| `release-drafter.yml` | `push` em `main`/`master`, PR | rascunho de release e autolabel. |
| `lembretes-release.yml` | `push` em `master` com mudanças em `lembretes/**`, `workflow_dispatch` | tag/release dos instaladores e APK do app de lembretes. |

O `comments-scan.yml` não tem cron semanal: a varredura roda nos eventos de
comentários/issues/reviews e sob demanda (`workflow_dispatch`). PRs cujos checks não iniciam
por billing/spending limit são mesclados pelo bot central do `base-actions`; aplique a label
`do-not-merge` para impedir o auto-merge. O root `bun run test` não roda em workflow; rode
localmente conforme acima.

## APK Android em releases

Ao criar uma tag `v*` (ou publicar uma release), `.github/workflows/android-release.yml` gera o APK assinado e anexa à release.
Segredos: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (opcional `ANDROID_KEY_PASSWORD`, `GOOGLE_SERVICES_JSON`). Variáveis de repo (Settings → Secrets and variables → Actions → Variables): `APP_API_URL` (obrigatória na release, https), `APP_GITHUB_CLIENT_ID` e `APP_GITHUB_ALLOWED_USER` (parâmetros do login GitHub embutidos no app; não são segredos). O app recusa servidor com OAuth App ou usuário diferentes.

### URL da API embutida no APK

A URL da sua API não fica no código: os workflows `android.yml`, `android-debug-preview.yml` e `android-release.yml` leem a variável do GitHub `APP_API_URL` e a injetam no build como `VITE_API_URL`.

1. No GitHub: **Settings → Secrets and variables → Actions → aba Variables → New repository variable**.
2. Nome `APP_API_URL`, valor a URL https da API (ex.: `https://queima-api.seudominio.com`), sem barra final.
3. Gere o APK de novo (tag `v*` ou **Run workflow**); o app já abre apontando para ela.

Sem a variável, o app pergunta a URL na primeira abertura (em dev local use `VITE_API_URL` em `dashboard/.env`).
