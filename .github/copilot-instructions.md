# Project Guidelines

## Architecture

This is a **monorepo** for a SaaS web application. The codebase is organized into independent packages and apps:

```
packages/    ← Shared libraries (ui, auth, db, api-client, shared-types, config, utils)
apps/        ← Applications (web, api, admin)
infra/       ← Infrastructure as code, Docker, CI/CD
specs/       ← SpecKit feature specifications
scripts/     ← Worktree management and automation
```

### Dependency Rules

- **Apps depend on packages** — `apps/web` imports from `@myapp/ui`, `@myapp/auth`, etc.
- **Packages NEVER depend on apps** — no package imports from `apps/`.
- **No lateral app imports** — `apps/web` never imports from `apps/api`.
- **Packages may depend on other packages** — `@myapp/auth` may import from `@myapp/shared-types`.
- **Always import by package name** (e.g., `@myapp/ui`), never by relative paths across package boundaries.

### Service Pattern

Separate concerns into layers:

```
Route/Controller → Service → Repository/Data Access → Database
```

- Routes handle HTTP concerns (parsing, status codes, response format).
- Services contain business logic and orchestration.
- Repositories handle data access and queries.
- Never put business logic in routes or data access in services.

## Code Style

- **TypeScript** in strict mode (`"strict": true`) for all packages and apps.
- Explicit return types on exported functions.
- Prefer `interface` over `type` for object shapes that will be extended.
- Use `const` by default, `let` when reassignment is needed, never `var`.
- Prefer named exports over default exports.
- File names: `kebab-case.ts` for modules, `PascalCase.tsx` for components.

## Multi-Tenancy

- All data queries MUST be scoped by tenant/workspace identifier.
- Never expose data from one tenant to another.
- Tenant context should be established in middleware, not in every query manually.
- Verify tenant access at the API layer before any data operation.

## Security

- Never hardcode secrets, API keys, tokens, or passwords in source code.
- Use environment variables for all sensitive configuration.
- Validate and sanitize all user input at system boundaries.
- Use parameterized queries — never concatenate user input into queries.
- Authentication tokens: `httpOnly`, `secure`, `sameSite=strict`.
- Always fail closed — deny by default if a permission check errors.

## Error Handling

- Use a consistent error response format across all API endpoints.
- Never expose internal error details (stack traces, DB errors) to clients.
- Log errors with a request ID for tracing.
- Catch errors at the boundary (route handler), not deep in business logic.

## Git & Worktrees

- **Atomic commits** — each commit is a single logical change.
- **Descriptive commit messages** — `feat:`, `fix:`, `refactor:`, `test:`, `chore:` prefixes.
- When working in a **git worktree**, only modify files within your assigned scope (package, module, or page). Never reach into other worktrees or unrelated directories.
- Push branches regularly to prevent work loss.

## SpecKit Integration

- Feature specifications live in `specs/` following SpecKit conventions.
- Always read `spec.md`, `plan.md`, and `tasks.md` before implementing a feature.
- Mark tasks complete in `tasks.md` as you finish them.
- Follow the execution schedule — respect dependency ordering between sub-specs.

## Testing

- Every public function should have at least one test.
- Tests live adjacent to source files (`*.test.ts`) or in a `__tests__/` directory.
- Tests must be independent — no shared mutable state between tests.
- Mock external services, never make real network calls in unit tests.

## Documentation

- Every package has a `README.md` with setup instructions and usage examples.
- API endpoints are self-documenting via typed request/response schemas.
- Do not add JSDoc comments to obvious code — only document non-obvious decisions.
