---
description: "Use when creating or modifying database schemas, migrations, or seed files"
applyTo: "**/prisma/**,**/schema.prisma,**/migrations/**,**/drizzle/**,**/models/**"
---

# Database Standards

## Schema Design
- Every model/table gets: `id` (primary key), `createdAt`, `updatedAt` timestamps.
- Use UUIDs or CUIDs for primary keys — never auto-increment integers exposed externally.
- Add a `tenantId` or `workspaceId` column to every tenant-scoped table.
- Define explicit foreign key relationships — never rely on implicit joins.
- Add database indexes on: foreign keys, frequently queried columns, unique constraints.

## Migrations
- Every migration must be reversible — include both up and down operations.
- One logical change per migration file.
- Never modify a migration that has already been applied — create a new one.
- Migration names should describe the change: `add-status-to-tasks`, `create-workspace-members`.

## Naming Conventions
- Tables: `snake_case` plural (e.g., `workspace_members`).
- Columns: `snake_case` (e.g., `created_at`, `tenant_id`).
- Indexes: `idx_{table}_{columns}` (e.g., `idx_tasks_tenant_id`).
- Foreign keys: `fk_{table}_{referenced_table}` or ORM convention.

## Seed Data
- Seeds must be idempotent — safe to run multiple times.
- Use upsert or check-before-insert patterns.
- Include realistic test data for development.
- Never seed production credentials or real user data.

## Query Safety
- Always use parameterized queries — never concatenate user input into SQL.
- Scope all data queries by tenant ID.
- Use transactions for operations that modify multiple tables.
- Add row-level security policies where the database supports them.
