# Auth Setup Skill

## Description
Guides the complete authentication and authorization setup for any SaaS project — from provider selection through implementation to testing.

## When to Use
- Setting up auth from scratch in a new project
- Adding new auth providers to an existing setup
- Implementing a permission/authorization system
- Migrating between auth providers

## Provider Decision Matrix

| Requirement | Recommended Provider |
|---|---|
| Quick start, hosted | Clerk, Auth0 |
| Self-hosted, full control | Keycloak, Authentik |
| Firebase ecosystem | Firebase Auth |
| Supabase ecosystem | Supabase Auth |
| Node.js, multiple providers | NextAuth (Auth.js) |
| Enterprise SSO (SAML) | Auth0, Keycloak |
| Python/Django | django-allauth |
| Passwordless/Magic link | Clerk, Stytch |

## Permission Model Decision

| Scenario | Model |
|---|---|
| Simple app, few roles | Simple roles (admin, member, viewer) |
| Complex org hierarchy | RBAC with hierarchical roles |
| Fine-grained, context-dependent | ABAC (attribute-based) |
| Multi-tenant with data isolation | RBAC + Row-level security |

## Implementation Steps

### Phase 1: Provider Setup
1. Install auth provider SDK/library.
2. Create environment variables for client ID, secret, and callback URLs.
3. Configure the provider with supported login methods.
4. Set up session storage (JWT or database sessions).

### Phase 2: Middleware
1. Create auth middleware that runs on protected routes.
2. Extract user identity from the verified token/session.
3. Attach user and tenant context to the request.
4. Return 401 for missing/invalid auth.

### Phase 3: Authorization
1. Define the permission model (roles, permissions, policies).
2. Create role/permission seed data.
3. Implement permission check middleware or utility.
4. Add authorization checks to all protected endpoints.

### Phase 4: UI Integration
1. Create login page with configured providers.
2. Create registration flow with workspace creation.
3. Add session management (refresh, logout).
4. Protect client-side routes.

### Phase 5: Testing
1. Test login/logout flow end-to-end.
2. Test token verification and expiration.
3. Test permission enforcement (authorized vs unauthorized).
4. Test tenant isolation (user A cannot access tenant B data).

## Security Non-Negotiables
- Tokens: httpOnly, secure, sameSite=strict cookies
- Passwords: bcrypt/scrypt/argon2 with cost factor ≥ 10
- Sessions: invalidate on password change
- Rate limiting: max 5 failed login attempts per minute
- Logging: log all auth events (never log passwords/tokens)
- CSRF: protect state-changing endpoints
