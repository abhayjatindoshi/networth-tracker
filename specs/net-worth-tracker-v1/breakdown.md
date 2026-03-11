# breakdown.md — Net Worth Tracker v1 Decomposition

## Rationale

This feature spans 5+ domains (auth, multi-tenancy, email OAuth, LLM parsing, financial data modeling, dashboard visualization) with 65 tasks. It is decomposed into 6 sub-specs plus a scaffolding phase.

## Sub-specs

| ID | Name | Domain(s) | Tasks | Description |
|---|---|---|---|---|
| S0 | Project Scaffolding | DevOps, Config | 9 | Monorepo init, tooling, Docker, package stubs |
| S1 | Auth & User Management | Auth, Backend, Frontend | 10 | OAuth sign-in, session management, user creation |
| S2 | Household Model | Database, Backend, Frontend | 11 | Multi-tenant household CRUD, membership, roles, switching |
| S3 | Email Connection | Backend, OAuth, Frontend | 11 | Gmail/Outlook OAuth, token management, connection lifecycle |
| S4 | Email Parsing Engine | Backend, LLM, DevOps | 14 | Fetch emails, classify, extract via LLM, store, cron/webhooks |
| S5 | Account & Transaction Model | Database, Backend, Frontend | 11 | Financial accounts, transactions, balance snapshots, UI |
| S6 | Dashboard & Visualization | Frontend, Backend | 10 | Net worth calculation, trend charts, breakdown charts |

## Dependency Graph

```
S0 (Scaffolding)
 └── S1 (Auth)
      ├── S2 (Household)  ──────────┐
      │                              ├── S5 (Accounts) ── S6 (Dashboard)
      └── S3 (Email Connection)     │
           └── S4 (Email Parsing) ──┘
```

## Parallel Opportunities

- **S2 and S3** have no dependency on each other (both depend only on S1). They can be developed in parallel by separate engineers or worktrees.
- **S4** depends only on S3, so it can start as soon as email connection is done — doesn't need to wait for S2.
- **S5** is the convergence point — needs both S2 (household model for tenant scoping) and S4 (parsed data to store).

## Worktree Allocation (recommended)

| Worktree | Sub-spec | Branch |
|---|---|---|
| main | S0 (scaffolding) | `main` |
| wt-auth | S1 | `feat/auth` |
| wt-household | S2 | `feat/household` |
| wt-email | S3 + S4 | `feat/email-pipeline` |
| wt-accounts | S5 | `feat/accounts` |
| wt-dashboard | S6 | `feat/dashboard` |

## Risk Areas

| Risk | Mitigation |
|---|---|
| LLM extraction accuracy varies by bank | Start with top 5 banks, track unprocessed rate, iterate prompts |
| Gmail/Outlook OAuth scopes may require app verification | Submit verification early; use test accounts during dev |
| Email volume could be large on initial sync | Cap at 12 months, process in batches of 100, use Inngest step concurrency |
| Token encryption key management | Use env-based master key for v1; rotate strategy in v2 |
| Household switching UX complexity | Default to single household; switcher only appears when user has 2+ |
