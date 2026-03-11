---
description: "Run a security review on the codebase or a specific file/feature"
agent: "agent"
tools: ["read", "search"]
---

# Security Review

Perform a security audit on the specified code using the OWASP Top 10 checklist.

## Scope

If a specific file or feature is provided, focus the review there. Otherwise, audit the entire project.

## Review Checklist

### Access Control
- [ ] Every endpoint requires authentication
- [ ] Authorization checks on all data access
- [ ] Tenant isolation enforced — no cross-tenant data leaks
- [ ] No direct object references without ownership verification

### Input Handling
- [ ] All user input validated at system boundaries
- [ ] Parameterized queries — no SQL/NoSQL injection vectors
- [ ] HTML output sanitized — no XSS vectors
- [ ] File uploads validated (type, size, name)

### Authentication
- [ ] Tokens in httpOnly secure cookies
- [ ] Sessions invalidated on password change
- [ ] Rate limiting on auth endpoints
- [ ] No sensitive data in JWTs or URLs

### Data Protection
- [ ] Passwords hashed with bcrypt/scrypt/argon2
- [ ] No secrets in source code or logs
- [ ] HTTPS enforced for all endpoints
- [ ] PII handling follows data minimization

### Infrastructure
- [ ] CORS configured with specific origins (no `*` in production)
- [ ] Security headers set (CSP, HSTS, X-Frame-Options)
- [ ] Dependencies audited for known vulnerabilities
- [ ] Environment-specific configs (no debug mode in production)

## Output Format

Report findings using severity levels:
- 🔴 **Critical** — must fix before deployment, potential data breach
- 🟡 **Warning** — should fix soon, defense-in-depth gap
- 🟢 **Info** — recommendation for improvement, not an active risk
