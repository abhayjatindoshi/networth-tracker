# tasks.md — Net Worth Tracker v1

## Legend
- [ ] = Not started
- [x] = Complete
- **Blocked by:** = Cannot start until dependency is done
- **Package/App:** = Where the code lives

---

## S0: Project Scaffolding

- [x] **T0.1** — Initialize pnpm workspace with `pnpm-workspace.yaml`
  - Package: root
- [x] **T0.2** — Add `turbo.json` with build/lint/test/typecheck pipelines
  - Package: root
- [x] **T0.3** — Create root `tsconfig.json` (strict mode base)
  - Package: root
- [x] **T0.4** — Create root `.env.example` with all required env vars
  - Package: root
- [x] **T0.5** — Scaffold empty package stubs: `packages/shared-types`, `packages/config`, `packages/utils`, `packages/db`, `packages/auth`, `packages/email`, `packages/ui`, `packages/api-client`
  - Package: packages/*
- [x] **T0.6** — Scaffold `apps/web` (Next.js 15 App Router) with Tailwind CSS v4
  - App: apps/web
- [x] **T0.7** — Scaffold `apps/api` (Hono) with dev server config
  - App: apps/api
- [x] **T0.8** — Create `docker-compose.yml` with PostgreSQL + Inngest dev server
  - Package: infra/
- [ ] **T0.9** — Verify `pnpm build` and `pnpm dev` work across all packages/apps
  - Package: root

---

## S1: Auth & User Management
**Blocked by:** S0

- [x] **T1.1** — Define user and session Drizzle schemas in `packages/db`
  - Package: packages/db
- [x] **T1.2** — Create initial database migration (users, sessions, oauth_accounts tables)
  - Package: packages/db
- [x] **T1.3** — Configure Auth.js v5 in `packages/auth` with Google + Microsoft OAuth providers and Drizzle adapter
  - Package: packages/auth
- [x] **T1.4** — Create session validation helper (`getCurrentUser`, `requireAuth`) in `packages/auth`
  - Package: packages/auth
- [x] **T1.5** — Add auth middleware to Hono in `apps/api` (validate session, attach user context)
  - App: apps/api
- [x] **T1.6** — Create auth API routes in `apps/api`: `GET /auth/signin`, `GET /auth/callback`, `POST /auth/signout`
  - App: apps/api
- [x] **T1.7** — Build sign-in page in `apps/web` with Google & Microsoft OAuth buttons
  - App: apps/web
- [x] **T1.8** — Implement auth redirect logic: unauthenticated → sign-in, authenticated → dashboard
  - App: apps/web
- [x] **T1.9** — Add first-login hook: auto-create default household on initial sign-up *(wired in S2 — creates "Personal" household and processes pending invitations)*
  - App: apps/api
  - **Blocked by:** T1.6, T2.1
- [x] **T1.10** — Write tests for auth flows (sign-in, session validation, sign-out)
  - Package: packages/auth, apps/api

---

## S2: Household Model
**Blocked by:** S1

- [x] **T2.1** — Define households and household_members Drizzle schemas in `packages/db`
  - Package: packages/db
- [x] **T2.2** — Create migration for households and household_members tables
  - Package: packages/db
- [x] **T2.3** — Create household repository: `create`, `findByUserId`, `findById`, `addMember`, `removeMember`, `updateRole`
  - Package: packages/db
- [x] **T2.4** — Add `activeHouseholdId` to session schema; create middleware to resolve + validate active household on every request
  - Package: packages/auth, apps/api
- [x] **T2.5** — Create household API routes: `POST /households`, `GET /households`, `PATCH /households/:id`, `DELETE /households/:id`
  - App: apps/api
- [x] **T2.6** — Create household membership API routes: `POST /households/:id/members` (invite), `DELETE /households/:id/members/:userId`, `PATCH /households/:id/members/:userId` (role), `POST /households/:id/transfer-ownership`
  - App: apps/api
- [x] **T2.7** — Create `POST /households/:id/switch` route to change active household in session
  - App: apps/api
- [x] **T2.8** — Build household switcher UI component (dropdown in header/sidebar)
  - App: apps/web
  - Package: packages/ui
- [x] **T2.9** — Build household settings page: rename, view members, invite, remove, transfer ownership
  - App: apps/web
- [x] **T2.10** — Build invitation acceptance flow (invited user receives link, accepts/declines)
  - App: apps/api, apps/web
- [x] **T2.11** — Write tests for household CRUD, membership management, tenant isolation
  - Package: packages/db, apps/api

---

## S3: Email Connection
**Blocked by:** S1

- [x] **T3.1** — Define email_connections Drizzle schema in `packages/db`
  - Package: packages/db
- [x] **T3.2** — Create migration for email_connections table
  - Package: packages/db
- [x] **T3.3** — Implement token encryption/decryption utility (AES-256-GCM) in `packages/utils`
  - Package: packages/utils
- [x] **T3.4** — Create Gmail OAuth adapter in `packages/email`: generate auth URL, exchange code, refresh token
  - Package: packages/email
- [x] **T3.5** — Create Outlook/Microsoft Graph OAuth adapter in `packages/email`: generate auth URL, exchange code, refresh token
  - Package: packages/email
- [x] **T3.6** — Create email connection repository: `create`, `findByHousehold`, `updateTokens`, `updateStatus`
  - Package: packages/db
- [x] **T3.7** — Create email connection API routes: `GET /email/connect?provider=`, `GET /email/callback`, `GET /email/connections`, `DELETE /email/connections/:id`
  - App: apps/api
- [x] **T3.8** — Build "Connect Email" UI in `apps/web`: provider selection, connection status list, disconnect button
  - App: apps/web
- [x] **T3.9** — Implement token refresh Inngest cron job (`email/refresh-tokens`, every 30 min)
  - App: apps/api
- [x] **T3.10** — Implement connection health check Inngest cron job (`email/disconnect-check`, daily)
  - App: apps/api
- [x] **T3.11** — Write tests for OAuth flows, token encryption, connection lifecycle
  - Package: packages/email, apps/api

---

## S4: Email Parsing Engine
**Blocked by:** S3

- [x] **T4.1** — Create Gmail email fetcher in `packages/email`: list messages, get message body, filter by date
  - Package: packages/email
- [x] **T4.2** — Create Outlook email fetcher in `packages/email`: list messages, get message body, filter by date
  - Package: packages/email
- [x] **T4.3** — Implement email body sanitizer: strip HTML to plain text, remove images/attachments, truncate to 4K tokens
  - Package: packages/email
- [x] **T4.4** — Define Zod extraction schema in `packages/shared-types` for LLM structured output (account data, balances, transactions, metadata)
  - Package: packages/shared-types
- [x] **T4.5** — Implement LLM-based email classifier: bank email vs. non-bank (GPT-4o-mini)
  - Package: packages/email
- [x] **T4.6** — Implement LLM-based financial data extractor using OpenAI Structured Outputs with Zod schema
  - Package: packages/email
- [x] **T4.7** — Define email_sync_log Drizzle schema and migration
  - Package: packages/db
- [x] **T4.8** — Create Inngest step function: `email/new-messages` (fetch → classify → extract → store pipeline)
  - App: apps/api
- [x] **T4.9** — Create Inngest cron function: `email/sync` (every 15 min, trigger sync for all active connections)
  - App: apps/api
- [x] **T4.10** — Set up Gmail Pub/Sub push notification webhook in `apps/api`
  - App: apps/api
- [x] **T4.11** — Set up Outlook webhook subscription in `apps/api`
  - App: apps/api
- [x] **T4.12** — Implement "manual re-scan" API route: `POST /email/connections/:id/sync`
  - App: apps/api
- [x] **T4.13** — Surface unprocessed email count to user (emails that couldn't be parsed)
  - App: apps/api, apps/web
- [x] **T4.14** — Write tests for email fetching, sanitization, LLM extraction, deduplication
  - Package: packages/email, apps/api

---

## S5: Account & Transaction Model
**Blocked by:** S2, S4

- [x] **T5.1** — Define financial_accounts, balance_snapshots, and transactions Drizzle schemas in `packages/db`
  - Package: packages/db
- [x] **T5.2** — Create migration for financial tables
  - Package: packages/db
- [x] **T5.3** — Create financial account repository: `upsert`, `findByHousehold`, `update`, `archive`
  - Package: packages/db
- [x] **T5.4** — Create transaction repository: `insertBatch` (with dedup), `findByAccount` (paginated, filtered)
  - Package: packages/db
- [x] **T5.5** — Create balance snapshot repository: `insert`, `findByAccountAndDateRange`, `findLatestByHousehold`
  - Package: packages/db
- [x] **T5.6** — Implement daily balance snapshot Inngest cron job (`balance/snapshot`, daily 00:00 UTC)
  - App: apps/api
- [x] **T5.7** — Create account API routes: `GET /accounts`, `GET /accounts/:id`, `PATCH /accounts/:id`, `POST /accounts/:id/archive`
  - App: apps/api
- [x] **T5.8** — Create transaction API routes: `GET /accounts/:id/transactions` (paginated, filterable)
  - App: apps/api
- [x] **T5.9** — Build account list page in `apps/web`: grouped by category, balance, last updated, edit/archive actions
  - App: apps/web
- [x] **T5.10** — Build account detail page in `apps/web`: account info + transaction history with pagination and filters
  - App: apps/web
- [x] **T5.11** — Write tests for account upsert/dedup, transaction dedup, snapshot logic, tenant isolation
  - Package: packages/db, apps/api

---

## S6: Dashboard & Visualization
**Blocked by:** S5

- [x] **T6.1** — Create net worth calculation service: sum assets - liabilities for a household, with breakdowns by category
  - App: apps/api
- [x] **T6.2** — Create dashboard API routes: `GET /dashboard/summary` (net worth, asset/liability totals, account count), `GET /dashboard/trend` (balance history for chart)
  - App: apps/api
- [x] **T6.3** — Build dashboard layout page in `apps/web`
  - App: apps/web
- [x] **T6.4** — Build net worth hero card component: total net worth, change since last period
  - App: apps/web, packages/ui
- [x] **T6.5** — Build net worth trend line chart with time range selector (1M, 3M, 6M, 1Y, All)
  - App: apps/web, packages/ui
- [x] **T6.6** — Build asset/liability breakdown chart (pie or bar)
  - App: apps/web, packages/ui
- [x] **T6.7** — Build assets & liabilities summary panels with subtotals and account lists
  - App: apps/web
- [x] **T6.8** — Build empty state for new users (no accounts yet — prompt to connect email)
  - App: apps/web
- [x] **T6.9** — Wire dashboard to household context (data changes when household switches)
  - App: apps/web
- [x] **T6.10** — Write tests for net worth calculation, dashboard API responses
  - App: apps/api

---

## Execution Schedule

### Wave 1 (No dependencies)
- **S0: Scaffolding** — T0.1 through T0.9

### Wave 2 (After S0)
- **S1: Auth** — T1.1 through T1.10

### Wave 3 (After S1 — parallel tracks)
- **S2: Household** — T2.1 through T2.11 ← Track A
- **S3: Email Connection** — T3.1 through T3.11 ← Track B (parallel with S2)

### Wave 4 (After S3)
- **S4: Email Parsing** — T4.1 through T4.14

### Wave 5 (After S2 + S4)
- **S5: Accounts** — T5.1 through T5.11

### Wave 6 (After S5)
- **S6: Dashboard** — T6.1 through T6.10

```
Wave 1: S0 ─────────────────────────────────┐
Wave 2: S1 ──────────────────────────────────┤
Wave 3: S2 (Track A) ──┐                    │
        S3 (Track B) ──┤  ← parallel        │
Wave 4: S4 ────────────┤                    │
Wave 5: S5 ────────────┤                    │
Wave 6: S6 ────────────┘                    │
```

**Total tasks: 65**
