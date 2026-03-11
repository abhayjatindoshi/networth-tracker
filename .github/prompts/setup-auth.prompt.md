---
description: "Set up authentication and authorization for the project"
agent: "agent"
tools: ["read", "edit", "search", "execute"]
---

# Setup Auth

Set up authentication and authorization for the project from scratch or extend an existing setup.

## Gather Context

1. Check if an auth provider is already configured (NextAuth, Clerk, Firebase, Supabase, Passport, Keycloak).
2. Read the project's package.json and environment files for auth-related dependencies.
3. Identify the database and session storage approach.

## What I Need From You

- **Auth provider** (or "recommend one based on the stack")
- **Login methods** (email/password, Google, GitHub, SSO, magic link)
- **Permission model** (simple roles, RBAC, ABAC, or "recommend")

## Implementation Steps

1. **Install dependencies** for the chosen auth provider.
2. **Configure the provider** with environment variables and options.
3. **Create auth middleware** that verifies tokens and sets user/tenant context.
4. **Create protected route wrapper** for easy route protection.
5. **Set up permission checks** using the chosen model.
6. **Create login/logout/register** pages or API endpoints.
7. **Add auth tests** for login flow, token verification, tenant isolation.

## Checklist Before Done

- [ ] Auth provider configured and working
- [ ] Tokens stored in httpOnly secure cookies
- [ ] Middleware extracts user and tenant context
- [ ] Protected routes reject unauthenticated access
- [ ] Permission checks enforce authorization
- [ ] Failed auth returns 401/403 with correct codes
- [ ] Auth events logged (login, logout, failed attempts)
- [ ] At least 3 tests (login, protection, tenant isolation)
