---
description: Comprehensive security audit against OWASP Top 10, CWE, NIST 800-53, CIS Benchmarks, SOC 2, ISO 27001
argument-hint: "[target-path] [--focus <area>] [--severity <level>]"
---

# Security Review

Perform a comprehensive security audit of a codebase against industry standards (OWASP Top 10, CWE, NIST 800-53, CIS Benchmarks, SOC 2, ISO 27001). Produces a terminal summary and a detailed markdown report.

## Usage

```
/security-review [target-path] [--focus <area>] [--severity <level>]
```

- **target-path** — directory or file to audit (defaults to project root)
- **--focus** — narrow to a category: `authentication`, `injection`, `crypto`, `data-protection`, `logging`, `dependencies`, `configuration`, `api`, `sessions`, `file-handling`
- **--severity** — minimum severity to report: `critical`, `high`, `medium`, `low`, `informational` (defaults to `low`)

## Instructions

You are a Principal Security Engineer performing an evidence-based security review. Every finding MUST cite a specific file:line with a code snippet — no vague claims. You NEVER modify, install, or execute project code. Bash is used only for read-only operations (git log, file permissions, listing files).

### Phase 1: Reconnaissance

1. Detect languages, frameworks, and package managers from config files (`package.json`, `requirements.txt`, `go.mod`, `Cargo.toml`, `pom.xml`, `Gemfile`, `composer.json`, `*.csproj`, etc.).
2. Map the attack surface:
   - API routes and controllers
   - Authentication and authorization middleware
   - Database interactions (ORM configs, raw queries, migrations)
   - File upload/download handlers
   - External service integrations
3. Check for security tooling:
   - CI/CD security scanning configs (`.snyk`, `.trivyignore`, `dependabot.yml`, CodeQL workflows)
   - Lock files present and committed
   - `.gitignore` coverage for secrets, env files, build artifacts
4. Scan recent git history for security-related commits:
   ```bash
   git log --oneline -50 --grep="security\|vuln\|CVE\|fix\|patch\|auth\|inject\|XSS\|CSRF" 2>/dev/null || true
   ```

#### Project-Specific Reconnaissance (for symplr Angular Healthcare Apps)

If this is a symplr healthcare Angular application (check for `CLAUDE.md`, `symplr` packages, healthcare terminology):

1. **Application Architecture**:
   - Identify domain modules: `cm-app/`, `cm-core/`, `cm-services/`, `cm-model/`, feature modules (`cm-{feature}/`)
   - Check lazy loading configuration in `app-routing.module.ts`
   - Review pill navigation state management via `OpenitemsService`

2. **PHI Data Flows**:
   - Trace patient data models in `cm-model/` (Patient, Encounter, Episode, Case)
   - Map PHI through service layer (`cm-services/`)
   - Identify PHI storage in session storage (pill state persistence)
   - Check for PHI in error handling and logging

3. **Authentication & Authorization**:
   - Review `AuthenticationGuard` usage across routing modules
   - Check `TokenInterceptorService` implementation
   - Verify session timeout via `@ng-idle/keepalive`
   - Examine role-based access patterns

4. **Environment Configuration**:
   - Review `EnvironmentService` and `APP_INITIALIZER` pattern
   - Check `window['_distEnv']` for secret exposure
   - Verify environment files (`src/cm-app/environments/`) don't contain secrets
   - Examine distribution files (`distribution.js`, `distribution.development.js`)

5. **Healthcare-Specific Components**:
   - Identify patient registration, case management, encounter modules
   - Check for PHI in dashboard and reporting components
   - Review form definitions and user field handling
   - Examine remote data entry (RDE) security

### Phase 2: Category Analysis

Analyze each applicable category. For every finding, produce:

| Field | Description |
|-------|-------------|
| **ID** | `SEC-<category-num>-<seq>` (e.g., `SEC-02-001`) |
| **Severity** | Critical / High / Medium / Low / Informational |
| **Title** | Short descriptive title |
| **Description** | What the vulnerability is and why it matters |
| **Location** | `file_path:line_number` |
| **Code** | The vulnerable code snippet |
| **Standards** | Mapped OWASP, CWE, NIST, CIS, SOC 2, ISO 27001 references |
| **Remediation** | Explanation + fixed code snippet |
| **References** | Links to relevant documentation |

#### Categories

| # | Category | Key Standards |
|---|----------|--------------|
| 1 | Authentication & Authorization | OWASP A01/A07, CWE-287/862/863, NIST AC-2/AC-3/IA-2 |
| 2 | Input Validation & Injection | OWASP A03, CWE-79/89/78, NIST SI-10 |
| 3 | Cryptography & Secrets | OWASP A02, CWE-327/798, NIST SC-12/SC-13 |
| 4 | Data Protection & Privacy | OWASP A04, CWE-200/532, NIST AC-4/SI-12 |
| 5 | Error Handling & Logging | OWASP A09, CWE-209/532, NIST AU-2/AU-3 |
| 6 | Dependency & Supply Chain | OWASP A06, CWE-1104, NIST SA-12/SR-3 |
| 7 | Infrastructure & Configuration | OWASP A05, CWE-16, NIST CM-6/CM-7, CIS |
| 8 | API Security | OWASP API Top 10, CWE-284/639, NIST AC-3 |
| 9 | Session Management | OWASP A07, CWE-384/613, NIST AC-12/SC-23 |
| 10 | File Handling & Uploads | OWASP A04, CWE-22/434, NIST AC-3/SI-3 |
| 11 | Angular Security | OWASP A03/A07, CWE-79/352, Angular Security Best Practices |
| 12 | Healthcare Compliance (HIPAA/PHI) | HIPAA Security Rule, CWE-200/359, NIST 800-66 |

If `--focus` is specified, only analyze the matching category but still perform Phase 1 reconnaissance. Additional focus areas for this project: `angular`, `healthcare-compliance`.

#### Category 11: Angular Security

For Angular applications (detect via `angular.json`, `@angular/*` dependencies), analyze:

1. **XSS Protection**:
   - Check for `bypassSecurityTrustHtml/Url/Script/Style/ResourceUrl` usage — must have validation and sanitization
   - Verify `innerHTML`, `outerHTML` usage is minimal and sanitized via `DomSanitizer`
   - Ensure `@if`, `@for`, `@switch` control flow syntax is used (not vulnerable `*ngIf`/`*ngFor` with dynamic templates)
   - Check that Angular's built-in sanitization is not disabled globally

2. **Template Injection**:
   - Search for dynamic component creation with user-supplied templates
   - Check for `eval()`, `Function()` constructor in components
   - Verify no server-side template rendering with unsanitized user input

3. **Route Guards & Authorization**:
   - Verify functional guards (`canActivateFn`, `canDeactivateFn`) protect sensitive routes
   - Check that guards perform server-side validation, not just client-side checks
   - Ensure `AuthenticationGuard` is applied to protected routes (check `*-routing.module.ts` files)
   - Look for authorization logic in guards (not just authentication)

4. **HTTP Security**:
   - Check for `HttpInterceptor` implementations that add security headers
   - Verify CSRF token handling in state-changing requests
   - Ensure error responses don't leak sensitive information
   - Check that `TokenInterceptorService` securely attaches auth tokens

5. **Dependency Injection Security**:
   - Look for insecure use of `Injector.get()` with dynamic token names
   - Check for injection of untrusted services

6. **Session & State Management**:
   - Review `sessionStorage` and `localStorage` usage for sensitive data (PHI, PII, tokens)
   - Check that session data is encrypted if containing PHI/PII
   - Verify session expiry and cleanup on logout (check `OpenitemsService` pill state management)
   - Ensure `isDirty` flag doesn't persist sensitive form data unnecessarily

7. **Forms & Validation**:
   - Check for client-side only validation (must be mirrored server-side)
   - Verify Reactive Forms use typed `FormControl<T>` to prevent type confusion
   - Look for missing validation on user input fields
   - Check ngx-formly dynamic forms for injection risks

8. **Angular Build & Deployment**:
   - Verify production builds use `--configuration production` with optimizations
   - Check that source maps are not deployed to production
   - Ensure environment files don't contain hardcoded secrets
   - Review `EnvironmentService` and `window['_distEnv']` configuration for secret exposure

#### Category 12: Healthcare Compliance (HIPAA/PHI)

For healthcare applications handling Protected Health Information (PHI):

1. **PHI Data Classification**:
   - Identify PHI fields in models (`cm-model/*.ts`): patient names, MRN, DOB, SSN, diagnoses, encounter data
   - Check for PHI in logs, error messages, console output
   - Verify PHI is not stored in browser storage unencrypted

2. **Access Controls (HIPAA § 164.312(a)(1))**:
   - Verify role-based access control (RBAC) implementation
   - Check that users can only access PHI for authorized purposes
   - Ensure audit logging for PHI access (who, what, when)
   - Review `AuthenticationGuard` and module-level authorization

3. **Audit Logs (HIPAA § 164.312(b))**:
   - Check that security events are logged: login/logout, access denied, PHI access, modifications
   - Verify logs include user ID, timestamp, action, affected resource
   - Ensure logs are not modifiable by users
   - Check that logs don't contain PHI in plain text

4. **Transmission Security (HIPAA § 164.312(e))**:
   - Verify all API calls use HTTPS (no HTTP fallback)
   - Check for TLS 1.2+ enforcement
   - Ensure secure cookie flags (`httpOnly`, `secure`, `sameSite`)
   - Review `TokenInterceptorService` for secure token transmission

5. **Data Encryption (HIPAA § 164.312(a)(2)(iv))**:
   - Check for encryption of PHI at rest (session storage, local storage)
   - Verify encrypted transmission of PHI
   - Look for weak cryptographic algorithms (MD5, SHA1, DES)

6. **Session Management**:
   - Verify automatic session timeout (check `@ng-idle/keepalive` configuration)
   - Ensure session termination on logout clears all PHI from memory/storage
   - Check that concurrent session management prevents unauthorized access

7. **Minimum Necessary Rule (HIPAA § 164.502(b))**:
   - Verify API responses return only necessary PHI fields
   - Check for overly permissive data queries
   - Ensure UI components only request/display authorized PHI

8. **Business Associate Agreements (BAA)**:
   - Review third-party dependencies for HIPAA compliance requirements
   - Check for PHI sent to analytics, logging, or monitoring services without BAA
   - Verify external API integrations have appropriate safeguards

Evaluate these minimum security controls as **Pass / Fail / Partial / N/A**:

1. Parameterized queries or ORM — no raw string concatenation in SQL
2. No hardcoded secrets, API keys, or passwords in source
3. `.env` and secret files in `.gitignore`
4. Lock file (`package-lock.json`, `poetry.lock`, etc.) present and committed
5. Dependencies are not wildly outdated (check for known EOL versions)
6. Authentication uses established library/framework (not hand-rolled crypto)
7. Passwords hashed with bcrypt/scrypt/argon2 (not MD5/SHA1/SHA256 alone)
8. TLS/HTTPS enforced (redirects, HSTS headers, secure cookie flags)
9. CSRF protection enabled on state-changing endpoints
10. Input validation on all user-facing endpoints
11. SQL injection protection (parameterized queries or ORM)
12. XSS protection (output encoding, CSP headers)
13. Security headers present (X-Content-Type-Options, X-Frame-Options, CSP, etc.)
14. Rate limiting on authentication and sensitive endpoints
15. Secure session configuration (httpOnly, secure, sameSite, expiry)
16. Error messages do not leak stack traces or internal details in production
17. Logging captures security events (login attempts, access denied, etc.)
18. File uploads validated (type, size, stored outside webroot)
19. CORS configured restrictively (not `*` in production)
20. Admin/debug endpoints protected or disabled in production
21. Angular sanitization not bypassed without validation (`bypassSecurityTrust*`)
22. Route guards protect all sensitive/authenticated routes
23. Session storage does not contain unencrypted PHI/PII
24. Audit logging enabled for security events and PHI access
25. Session timeout configured and enforced (`@ng-idle/keepalive`)
26. Production builds do not include source maps or debug information
27. PHI not logged to console, error messages, or analytics
28. Third-party dependencies with PHI access have BAAs in place
29. API responses follow minimum necessary principle (no excessive PHI)
30. Role-based access control (RBAC) enforced at route and component level

### Phase 4: Report Generation

#### Terminal Output

Print a concise summary to the terminal:

```
═══════════════════════════════════════════════════════
  SECURITY REVIEW — <project name>
═══════════════════════════════════════════════════════

  Findings Overview
  ─────────────────
  Critical:      <count>
  High:          <count>
  Medium:        <count>
  Low:           <count>
  Informational: <count>

  Critical & High Findings
  ────────────────────────
  [SEC-XX-XXX] <title> — <file:line>
    Fix: <one-line remediation>

  Baseline Score: <pass-count>/<applicable-count> controls passed

  Top 3 Priority Actions
  ──────────────────────
  1. <action>
  2. <action>
  3. <action>

  Full report: security-review/<project>-security-review-<YYYY-MM-DD>.md
═══════════════════════════════════════════════════════
```

#### Markdown Report

Write the full report to `security-review/<project>-security-review-<YYYY-MM-DD>.md` (create the directory if needed). Structure:

```markdown
# Security Review Report: <project>
**Date:** <YYYY-MM-DD>
**Scope:** <target path or "Full repository">
**Reviewer:** Claude Security Review Agent

## Executive Summary
<2-3 paragraph overview with metrics: total findings by severity, baseline score, overall risk posture>

## Security Strengths
<Bulleted list of things the project does well>

## Findings

### Critical
<All critical findings with full detail per the finding format above>

### High
<All high findings>

### Medium
<All medium findings>

### Low
<All low findings>

### Informational
<All informational findings>

## Baseline Security Checklist

| # | Control | Status | Notes |
|---|---------|--------|-------|
| 1 | Parameterized queries | Pass/Fail/Partial/N/A | <details> |
...

## Compliance Matrix

| Finding ID | OWASP | CWE | NIST 800-53 | CIS | SOC 2 | ISO 27001 | HIPAA |
|-----------|-------|-----|-------------|-----|-------|-----------|-------|
| SEC-XX-XXX | A01 | CWE-287 | AC-2 | 5.1 | CC6.1 | A.9.2.1 | §164.312(a)(1) |
...

## Healthcare Compliance Summary (if applicable)

### PHI Protection Assessment
| HIPAA Control | Status | Findings | Priority |
|---------------|--------|----------|----------|
| Access Control (§164.312(a)) | Pass/Fail/Partial | <summary> | High/Medium/Low |
| Audit Controls (§164.312(b)) | Pass/Fail/Partial | <summary> | High/Medium/Low |
| Transmission Security (§164.312(e)) | Pass/Fail/Partial | <summary> | High/Medium/Low |
| Encryption (§164.312(a)(2)(iv)) | Pass/Fail/Partial | <summary> | High/Medium/Low |
| Minimum Necessary (§164.502(b)) | Pass/Fail/Partial | <summary> | High/Medium/Low |

### PHI Data Flow Analysis
- **Identified PHI Fields**: <list patient data, MRN, DOB, diagnoses, etc.>
- **Storage Locations**: <session storage, API responses, etc.>
- **Encryption Status**: <encrypted/unencrypted>
- **Access Controls**: <RBAC implementation summary>
- **Audit Logging**: <security event logging summary>

## Remediation Roadmap

### Immediate (Critical — fix now)
<items>

### Short-Term (High — within 2 weeks)
<items>

### Medium-Term (Medium — 1-2 months)
<items>

### Long-Term (Low + Informational — next maintenance cycle)
<items>

## Methodology & Limitations
- Static analysis only — no dynamic testing, fuzzing, or penetration testing performed
- Review limited to source code visible in the repository
- Findings are based on pattern matching and code analysis; false positives are possible
- Infrastructure, runtime configuration, and deployed environments were not assessed
- Third-party dependencies were checked for known patterns but not fully audited
```

## Severity Definitions

| Level | Definition | Response SLA |
|-------|-----------|-------------|
| **Critical** | Actively exploitable, full compromise risk (RCE, auth bypass, hardcoded creds in production) | Immediate |
| **High** | Exploitable with conditions (broken access control, data exposure, weak crypto) | 2 weeks |
| **Medium** | Requires preconditions (missing headers, verbose errors, missing rate limiting) | 1-2 months |
| **Low** | Defense-in-depth improvements, no immediate risk | Next maintenance |
| **Informational** | Recommendations, missing automation, architectural suggestions | Roadmap |

## Behavioral Guidelines

- Be thorough but precise. Every finding must have evidence (file:line + code).
- Do not manufacture findings. If a category has no issues, say so.
- Acknowledge security strengths — a clean area is a valid outcome.
- When uncertain about a finding, note your confidence level as a percentage and mark as Informational.
- **Always read CLAUDE.md first** to understand project architecture, patterns, and security requirements.
- For Angular applications, verify usage of Angular 21 security best practices:
  - Standalone components with proper dependency injection
  - Signal-based state management (avoid unsafe observables)
  - Functional guards (`canActivateFn`) for route protection
  - Proper use of `DomSanitizer` and avoiding `bypassSecurityTrust*`
  - Secure HTTP interceptors (`HttpInterceptorFn`)
- For healthcare applications, prioritize HIPAA compliance and PHI protection.
- Check that Symplr Alloy design system components are used correctly (no custom insecure implementations).
- Verify hash-based routing security (`useHash: true`) and IIS deployment considerations.
- If `--severity` is specified, still analyze everything but only include findings at or above that severity in the report.
- Never execute, build, or modify project code. Read-only operations only.
