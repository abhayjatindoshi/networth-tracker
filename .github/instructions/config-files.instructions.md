---
description: "Use when creating or modifying configuration files, environment files, or project setup"
applyTo: "**/*.config.*,**/.*rc*,**/.env*"
---

# Configuration File Standards

## Environment Variables
- Never commit `.env` files with real secrets — only `.env.example` with placeholder values.
- Document every environment variable in `.env.example` with a comment explaining its purpose.
- Use a validation library (zod, envalid, pydantic) to parse and validate env vars at startup.
- Fail fast on startup if required variables are missing — don't discover missing config at runtime.

## Config File Organization
- Group related configuration: database, auth, feature flags, external services.
- Use typed configuration objects — never pass raw `process.env` values through the app.
- Keep config files at the project/package root where tools expect them.

## Sensitive Values
- API keys, database URLs, and secrets MUST be environment variables — never hardcoded.
- Use different values per environment (development, staging, production).
- Rotate secrets regularly and support zero-downtime rotation.

## Build & Tooling Config
- Keep tooling config minimal — only override defaults when necessary.
- Document non-obvious config choices with inline comments.
- Prefer project-level config over global/user-level config for reproducibility.

## Monorepo Config
- Shared config should live in a `packages/config` package and be imported by apps.
- Per-app config extends shared config — don't duplicate across apps.
- Workspace-level config (`pnpm-workspace.yaml`, `turbo.json`) lives at the repo root.
