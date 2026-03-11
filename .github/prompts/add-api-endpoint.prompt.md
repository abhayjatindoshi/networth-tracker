---
description: "Scaffold a new API endpoint with route, service, validation, and test"
agent: "agent"
tools: ["read", "edit", "search", "execute"]
---

# Add API Endpoint

Create a new API endpoint following the project's architecture patterns.

## Gather Context

1. Read the project structure to detect the API framework (Next.js API routes, Express, NestJS, FastAPI, etc.).
2. Check existing endpoints for naming and organization patterns.
3. Identify the validation library in use (zod, class-validator, joi, etc.).

## What I Need From You

- **Resource name** (e.g., "tasks", "workspaces", "members")
- **HTTP method** (GET, POST, PATCH, DELETE)
- **Brief description** of what it does

## Implementation Steps

1. **Validation schema** — define input validation for request body/params.
2. **Service function** — business logic, separated from HTTP concerns.
3. **Route handler** — parse request, call service, format response.
4. **Test file** — at least one test for the happy path and one for error handling.

## Checklist Before Done

- [ ] Input validation at the route boundary
- [ ] Consistent response format (`{ data }` / `{ error }`)
- [ ] Correct HTTP status codes
- [ ] Tenant-scoped data access
- [ ] Auth check on protected routes
- [ ] At least 2 tests (happy path + error case)
