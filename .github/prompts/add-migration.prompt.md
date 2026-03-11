---
description: "Create a new database migration with schema changes and rollback"
agent: "agent"
tools: ["read", "edit", "search", "execute"]
---

# Add Migration

Create a new database migration following the project's conventions.

## Gather Context

1. Detect the ORM/migration tool (Prisma, Drizzle, TypeORM, Knex, Django, Alembic).
2. Read the current schema to understand existing models and relationships.
3. Check existing migrations for naming patterns.

## What I Need From You

- **What's changing** (e.g., "add status column to tasks", "create workspace_members table")
- **Column details** if adding columns (name, type, nullable, default)

## Implementation Steps

1. **Schema update** — modify the schema file (if applicable).
2. **Migration file** — with both up and down operations.
3. **Seed update** — update seed data if the new schema requires it.

## Checklist Before Done

- [ ] Migration is reversible (down operation works)
- [ ] New tables have id, createdAt, updatedAt
- [ ] Tenant-scoped tables have tenantId/workspaceId column
- [ ] Indexes on foreign keys and frequently queried columns
- [ ] Seed data updated if needed
- [ ] Migration name describes the change
