# Security Policy

## Supported Versions

The default branch is the supported line for security fixes.

## Reporting a Vulnerability

Do not open public issues for suspected vulnerabilities. Report privately through GitHub Security Advisories when available, or contact the repository owner directly through the GitHub profile for juninmd.

Please include:

- A concise description of the issue.
- Reproduction steps or proof of concept.
- Impacted files, endpoints, commands, or environments.
- Any secrets or credentials that may have been exposed.

## Operational Baseline

- Runtime secrets must stay out of git. Commit only examples such as .env.example or .env.template.
- Automated scans run in `.github/workflows/`: `security.yml` (Gitleaks and TruffleHog over git history), `sast.yml` (Trivy, Semgrep, zizmor), `validate.yml` (secrets in the pull request range) and `comments-scan.yml` (issues, pull requests and comments).
- The app API requires a Bearer token on every `/api/*` route and only answers allowed origins (`DASHBOARD_CORS_ORIGIN`).
