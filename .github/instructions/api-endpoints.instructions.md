---
description: "Use when creating or modifying API routes, controllers, endpoints, or request handlers"
applyTo: "**/api/**,**/routes/**,**/controllers/**"
---

# API Endpoint Standards

## Input Validation
- Validate all request bodies, query params, and path params at the route boundary using the project's validation library (zod, class-validator, pydantic, etc.).
- Return 400 with specific field errors for invalid input — never silently ignore bad data.

## Response Format
- Return a consistent JSON structure for all responses.
- Success: `{ data: T }` or `{ data: T, meta: { pagination } }`.
- Error: `{ error: { message: string, code: string } }` — never expose stack traces or internal details.

## HTTP Status Codes
- `200` — success (GET, PATCH).
- `201` — created (POST that creates a resource).
- `204` — no content (DELETE).
- `400` — validation error.
- `401` — not authenticated.
- `403` — authenticated but not authorized.
- `404` — resource not found.
- `409` — conflict (duplicate, race condition).
- `500` — unexpected server error (log it, return generic message).

## Tenant Scoping
- Every data query in an API route MUST be scoped by the authenticated user's workspace/tenant ID.
- Extract tenant context from auth middleware — never accept tenant ID from request body or query params.

## Error Handling
- Wrap route handlers in try/catch (or framework equivalent).
- Log errors with request ID for tracing.
- Never let unhandled promise rejections escape.

## Authentication
- Protected routes must verify the auth token before executing any logic.
- Check authorization (permissions) after authentication.
