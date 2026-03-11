---
description: "Use when creating or modifying authentication middleware, authorization logic, or auth utility files"
applyTo: "**/middleware*,**/auth/**,**/lib/auth*"
---

# Auth & Middleware Standards

## Authentication Flow
- Verify the auth token on every protected request before any business logic runs.
- Extract user identity and tenant context from the verified token.
- Attach user and tenant info to the request context for downstream handlers.
- Return 401 immediately if the token is missing, expired, or invalid.

## Token Handling
- Store tokens in `httpOnly`, `secure`, `sameSite=strict` cookies — never in localStorage.
- Implement token refresh before expiration — users should not be logged out unexpectedly.
- Validate token signature and expiration on every request — never trust client-side claims alone.

## Authorization
- Check permissions AFTER authentication — authorization requires a known identity.
- Use the project's permission model (RBAC, ABAC, or custom) consistently.
- Fail closed — if a permission check errors, deny access.
- Never derive permissions from the URL or client-provided role claims.

## Tenant Isolation
- Middleware must set the tenant context from the authenticated session.
- Never accept tenant ID from request headers, query params, or body — derive from the authenticated user's membership.
- Verify the user has an active membership in the requested tenant/workspace.

## Security Rules
- Rate-limit authentication endpoints (login, register, password reset).
- Log authentication events (login, logout, failed attempts) with IP and user agent.
- Never log passwords, tokens, or secrets — even in debug mode.
- Invalidate all sessions on password change.
