# plan.md — Net Worth Tracker v1

## Technology Stack

| Decision | Choice | Rationale |
|---|---|---|
| Frontend | **Next.js 15 (App Router)** | SSR, RSC, streaming. Mature React meta-framework with excellent TypeScript support. |
| Backend API | **Hono** | Lightweight, TypeScript-native. Decoupled from Next.js for long-running processes and background jobs. |
| Database | **PostgreSQL + Drizzle ORM** | Relational data, strong multi-tenancy support. Drizzle: no binary engine, SQL-like syntax, superior TS inference. |
| Email Parsing | **LLM — OpenAI GPT-4o-mini** | Bank emails vary wildly. Structured Outputs mode with Zod schemas guarantees type safety. ~$0.002/email. |
| Background Jobs | **Inngest** | Event-driven step functions, retries, concurrency, cron. No Redis. Runs as sidecar to Hono. |
| Auth | **Auth.js v5 (@auth/core + @auth/drizzle-adapter)** | Google + Microsoft OAuth OOTB. Framework-agnostic core. DB sessions via Drizzle adapter. |
| Charts | **Recharts (via shadcn/ui)** | shadcn/ui includes chart primitives built on Recharts. No extra dependency. |
| UI Components | **shadcn/ui + Tailwind CSS v4** | Accessible Radix-based primitives. Copy-paste ownership. Tailwind for utility-first styling. |
| Deployment | **Docker + Railway** | Docker Compose locally. Railway for production (managed PG, monorepo-aware). Portable. |
| Email APIs | **Gmail API + Microsoft Graph API** | Official APIs with OAuth 2.0. Support push notifications (Gmail Pub/Sub, Outlook webhooks). |
| Package Manager | **pnpm** | Workspace protocol, strict isolation, disk-efficient. Best monorepo package manager. |
| Monorepo | **Turborepo** | Task runner with smart caching. Simple config for build/lint/test/typecheck pipelines. |

## Monorepo Structure

```
├── apps/
│   ├── web/          ← Next.js 15 (App Router) — dashboard UI
│   └── api/          ← Hono — REST API + Inngest handler
├── packages/
│   ├── ui/           ← shadcn/ui components, Tailwind config
│   ├── auth/         ← @auth/core wrapper, OAuth config, session helpers
│   ├── db/           ← Drizzle schema, migrations, client, repositories
│   ├── api-client/   ← Typed fetch client for apps/api
│   ├── shared-types/ ← Zod schemas, TypeScript interfaces shared across apps
│   ├── email/        ← Email provider adapters (Gmail, Outlook), LLM parsing
│   ├── config/       ← Shared env validation (Zod), feature flags
│   └── utils/        ← Shared utilities (formatting, date helpers, crypto)
├── infra/
│   ├── docker/       ← Dockerfiles for each app
│   └── docker-compose.yml
├── specs/
├── scripts/
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

### Package Dependency Graph

```
apps/web ──→ @myapp/ui, @myapp/auth, @myapp/api-client, @myapp/shared-types, @myapp/config
apps/api ──→ @myapp/auth, @myapp/db, @myapp/email, @myapp/shared-types, @myapp/config
packages/auth ──→ @myapp/db, @myapp/shared-types
packages/email ──→ @myapp/shared-types
packages/db ──→ @myapp/shared-types
packages/ui ──→ (standalone)
packages/api-client ──→ @myapp/shared-types
```

## Architecture: Email Connection Flow

### OAuth Connection (User → Email Provider)

1. User clicks "Connect Gmail" / "Connect Outlook" on dashboard
2. Frontend calls `apps/api`: `GET /api/email/connect?provider=gmail`
3. API generates OAuth 2.0 authorization URL:
   - Gmail: scope = `https://www.googleapis.com/auth/gmail.readonly`
   - Outlook: scope = `Mail.Read offline_access`
   - `state` = signed JWT containing `{ userId, householdId, provider }`
   - `redirect_uri` = `https://api.example.com/api/email/callback`
4. User authorizes on provider consent screen
5. Provider redirects to callback with authorization code
6. API exchanges code for `access_token` + `refresh_token`
7. Tokens encrypted with AES-256-GCM using per-tenant key envelope
8. Stored in `email_connections` table
9. API redirects user back to dashboard with success status

### Token Refresh Strategy

- Before every email fetch, check `token_expires_at`
- If within 5-minute window, refresh proactively
- On refresh failure (revoked): mark connection `status = 'disconnected'`, prompt user to re-authorize
- Tokens are **always encrypted at rest** — never stored in plaintext

## Architecture: Email Parsing Pipeline

### Trigger Mechanisms

1. **Push (preferred):** Gmail Pub/Sub → webhook → Inngest event
2. **Push (preferred):** Outlook webhook → API → Inngest event
3. **Cron (fallback):** Inngest cron every 15 minutes per active connection

### Pipeline Steps (Inngest Step Function)

```
Step 1: fetch-emails
  → Gmail API / Microsoft Graph API
  → Filter: from bank senders, after last_synced_at
  → Returns: { messageId, subject, from, date, htmlBody, textBody }[]

Step 2: classify-emails
  → Heuristic pre-filter + optional LLM classification
  → Filters out marketing, promotions, non-financial emails

Step 3: extract-financial-data
  → GPT-4o-mini with Structured Outputs (Zod schema)
  → Input: email body (HTML stripped to text, truncated to 4K tokens)
  → Output: {
      type: "balance_update" | "transaction_alert" | "statement",
      account_identifier, account_type, institution_name,
      balances: { current, available? },
      transactions: { date, description, amount, type }[],
      metadata: { account_number_last4, micr?, swift? }
    }

Step 4: store-data
  → Upsert accounts by (household_id, institution, account_identifier)
  → Insert balance snapshots (for trend tracking)
  → Insert transactions (deduplicated by date + amount + description hash)
  → Update email_sync_log
```

### LLM Details

- **Model:** GPT-4o-mini
- **Cost:** ~$0.002 per email (~1.5K input + 500 output tokens)
- **Safety:** Input sanitized (strip HTML, remove images/attachments, truncate)
- **Fallback:** Below-threshold confidence → flag for manual review
- **Rate limit:** Max 100 emails per sync per connection

## Architecture: Multi-Tenancy

### Enforcement — 3 Layers

```
Layer 1: API Middleware (Hono)
  → Authenticate request (validate session)
  → Resolve user's active household from session/header
  → Verify user has membership in that household
  → Attach { userId, householdId, role } to request context
  → Reject with 403 if membership not found

Layer 2: Repository Functions
  → Every query function requires householdId parameter
  → All SELECT/UPDATE/DELETE include WHERE household_id = $1
  → TypeScript signatures enforce this at compile time

Layer 3: Database Constraints
  → household_id is NOT NULL on all tenant-scoped tables
  → Foreign key → households.id
  → Composite indexes include household_id as leading column
```

### Household Switching

- Active household stored in session: `session.activeHouseholdId`
- Frontend sends `X-Household-Id` header (validated against membership on every request)
- Switching household = API call to update session + full page data refresh

### Roles

| Role | Financial Data | Members | Household Settings |
|---|---|---|---|
| Owner | Read/Write | Invite/Remove/Transfer | Full control |
| Member | Read/Write | View only | None |
| Viewer | Read only | View only | None |

## Background Jobs

| Job | Trigger | Frequency | Description |
|---|---|---|---|
| `email/sync` | Cron | Every 15 min | Fetch new emails for all active connections |
| `email/new-messages` | Webhook/Event | Real-time | Process push notification for new email |
| `email/refresh-tokens` | Cron | Every 30 min | Proactively refresh expiring OAuth tokens |
| `email/disconnect-check` | Cron | Daily | Detect revoked connections, mark as disconnected |
| `balance/snapshot` | Cron | Daily 00:00 UTC | Record daily balance snapshot for trend charts |
| `household/cleanup` | Cron | Weekly | Purge soft-deleted data past retention period |

## Database Entities

### Core Tables

```
households          { id, name, created_at, updated_at }
users               { id, email, name, avatar_url, created_at, updated_at }
household_members   { id, household_id, user_id, role, created_at }
sessions            { id, session_token, user_id, expires, active_household_id }
oauth_accounts      { id, user_id, provider, provider_account_id, tokens... }
```

### Email Tables

```
email_connections   { id, household_id, user_id, provider, email_address,
                      encrypted_access_token, encrypted_refresh_token,
                      token_expires_at, scopes, status, last_synced_at }
email_sync_log      { id, email_connection_id, household_id, status,
                      emails_fetched, emails_parsed, errors, started_at, completed_at }
```

### Financial Tables

```
financial_accounts  { id, household_id, institution_name, account_name, account_type,
                      account_identifier_hash, account_number_last4, micr, swift,
                      current_balance, available_balance, currency, is_active }
balance_snapshots   { id, household_id, financial_account_id, balance, snapshot_date }
transactions        { id, household_id, financial_account_id, date, description,
                      amount, type, dedup_hash, source_email_id }
```

### Entity Relationships

```
households 1──∞ household_members ∞──1 users
households 1──∞ email_connections
households 1──∞ financial_accounts
households 1──∞ transactions
households 1──∞ balance_snapshots
financial_accounts 1──∞ transactions
financial_accounts 1──∞ balance_snapshots
email_connections 1──∞ email_sync_log
users 1──∞ email_connections
```
