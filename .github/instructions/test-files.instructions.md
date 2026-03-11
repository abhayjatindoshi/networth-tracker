---
description: "Use when creating or modifying test files"
applyTo: "**/*.test.*,**/*.spec.*,**/__tests__/**"
---

# Test Standards

## Structure
- Follow Arrange → Act → Assert pattern.
- One logical assertion per test (multiple `expect` calls are fine if they verify the same behavior).
- Test names describe the behavior: `should return 404 when task does not exist`.

## Independence
- Tests must not depend on execution order or shared mutable state.
- Each test sets up its own data and tears it down if needed.
- Use `beforeEach` for common setup, not shared variables mutated across tests.

## Mocking
- Mock external services (APIs, databases, email, file system) — never make real network calls in unit tests.
- Prefer dependency injection over module-level mocking when possible.
- Reset mocks between tests to prevent leakage.

## Multi-Tenancy Testing
- Always test tenant isolation: create data for Tenant A, query as Tenant B, verify it returns nothing.
- Test that API endpoints reject cross-tenant access attempts.
- Use at least 2 different tenant IDs in integration tests.

## Coverage
- Test the happy path first, then edge cases, then error cases.
- Focus coverage on business logic and data access — not on framework boilerplate.
- Every public function/method should have at least one test.

## Async Testing
- Always `await` async operations — never leave floating promises.
- Set reasonable timeouts for integration tests.
- Clean up timers, intervals, and subscriptions in teardown.
