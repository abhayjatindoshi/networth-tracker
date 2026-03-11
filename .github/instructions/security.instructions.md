---
description: "Security checklist and hardening rules — invoke with @security when reviewing code for vulnerabilities"
---

# Security Standards

Apply these rules to ALL code in the project. This file is invoked on-demand for security reviews and audits.

## OWASP Top 10 Checklist

### 1. Broken Access Control
- Every API endpoint verifies authentication AND authorization.
- Tenant-scoped data is always filtered by tenant ID from the session — never from user input.
- Deny by default — require explicit grants for access.

### 2. Cryptographic Failures
- Never store passwords in plaintext — use bcrypt, scrypt, or argon2.
- Use TLS for all network communication.
- Never log sensitive data (passwords, tokens, PII).

### 3. Injection
- Use parameterized queries for all database operations.
- Sanitize HTML output to prevent XSS — use framework auto-escaping.
- Validate and sanitize file names, paths, and URLs from user input.
- Never pass user input to shell commands, eval, or template engines without sanitization.

### 4. Insecure Design
- Implement rate limiting on authentication and sensitive endpoints.
- Use CSRF tokens for state-changing requests from browsers.
- Enforce password complexity requirements.

### 5. Security Misconfiguration
- Remove default credentials and sample data before deployment.
- Disable directory listing, debug modes, and verbose errors in production.
- Set proper CORS origins — never use `*` in production.

### 6. Vulnerable Components
- Keep dependencies updated — run audit checks regularly.
- Pin dependency versions in lock files.
- Review changelogs before major version bumps.

### 7. Authentication Failures
- Implement account lockout after repeated failed attempts.
- Use secure session management (httpOnly, secure, sameSite cookies).
- Invalidate sessions on password change and logout.

### 8. Data Integrity Failures
- Verify signatures on JWTs and webhooks.
- Use integrity checks (checksums, SRI) for external resources.
- Validate all data at system boundaries before processing.

### 9. Logging & Monitoring Failures
- Log authentication events, authorization failures, and input validation failures.
- Include request ID in all log entries for tracing.
- Never log secrets, tokens, or full request bodies with sensitive fields.

### 10. SSRF
- Validate and allowlist URLs before making server-side HTTP requests.
- Never allow user input to control the destination of server-side requests without validation.
- Block requests to internal network ranges (127.0.0.1, 10.x, 172.16.x, 192.168.x, metadata endpoints).
