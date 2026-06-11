# Security Guidelines for GRC Care Management Angular Application

**Version**: Angular 21.2.1
**Last Updated**: March 25, 2026
**Document Purpose**: Security best practices and guidelines for developers working on the GRC Care Management application

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Authentication & Authorization](#authentication--authorization)
3. [XSS Prevention](#xss-prevention)
4. [CSRF Protection](#csrf-protection)
5. [Input Validation & Sanitization](#input-validation--sanitization)
6. [HTTP Security](#http-security)
7. [Secrets & Configuration Management](#secrets--configuration-management)
8. [Session Management](#session-management)
9. [Error Handling & Logging](#error-handling--logging)
10. [Angular 21+ Features to Use](#angular-21-features-to-use)
11. [Security Checklist](#security-checklist)
12. [Code Review Guidelines](#code-review-guidelines)

---

## Executive Summary

The GRC Care Management application has been upgraded to **Angular 21.2.1**, which provides enhanced security features and modern best practices. This document outlines security guidelines based on current implementations and recommends patterns for future development.

### Current Security Posture

**Strengths**:
- ✅ Comprehensive authentication guard implementation
- ✅ Session timeout with idle detection
- ✅ Token-based API security via HTTP interceptors
- ✅ Role-based access control (RBAC)
- ✅ Comprehensive audit logging
- ✅ Global error handling with security awareness

**Areas for Improvement**:
- ⚠️ Token storage in localStorage/sessionStorage (consider HttpOnly cookies)
- ⚠️ Explicit CSRF token configuration needed
- ⚠️ Content Security Policy (CSP) headers not configured
- ⚠️ Use of sanitization bypass methods requires audit

---

## Authentication & Authorization

### Current Implementation

**Location**: `src/cm-core/guards/authentication.guard.ts`, `src/cm-services/core/authentication.service.ts`

The application implements robust authentication with:
- Route guards preventing unauthorized access
- Session idle timeout (ng-idle)
- Keep-alive mechanism (120-second intervals)
- Multi-mode authentication (SSO, SAML, Active Directory)
- Cross-tab logout synchronization

### Guidelines for Future Development

#### 1. Route Protection

**DO** - Always protect authenticated routes with guards:

```typescript
const routes: Routes = [
  {
    path: 'protected-feature',
    component: FeatureComponent,
    canActivate: [AuthenticationGuard]
  }
];
```

**DON'T** - Never rely on UI hiding alone for security:

```typescript
// ❌ BAD - Security through obscurity
<div *ngIf="isAuthenticated">Protected Content</div>

// ✅ GOOD - Protected at route level with guard
```

#### 2. Function-Level Security

**DO** - Use FeatureAccessGuard for granular permissions:

```typescript
const routes: Routes = [
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    data: { authFunction: 'ADMIN_ACCESS' }
  }
];
```

#### 3. Service-Level Security

**DO** - Validate permissions in services before sensitive operations:

```typescript
export class DataService {
  deleteRecord(id: string): Observable<void> {
    if (!this.authService.hasFunction('DELETE_RECORDS')) {
      return throwError(() => new Error('Insufficient permissions'));
    }
    return this.http.delete(`/api/records/${id}`);
  }
}
```

#### 4. Angular 21+ Feature: Functional Guards

**PREFER** - Use functional guards (Angular 21 best practice):

```typescript
// ✅ Modern Angular 21 approach
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthenticationService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/login']);
};

// Usage
const routes: Routes = [
  {
    path: 'protected',
    component: ProtectedComponent,
    canActivate: [authGuard]
  }
];
```

**Benefits**:
- Tree-shakable (better bundle size)
- Easier to test
- More functional programming approach
- Better TypeScript inference

---

## XSS Prevention

### Current Implementation

**Location**: `src/cm-core/pipes/safehtml.pipe.ts`, `src/cm-core/pipes/safeUrl.pipe.ts`

The application uses Angular's DomSanitizer but has sanitization bypass methods that require careful review.

### Guidelines for Future Development

#### 1. Default Angular Security

**DO** - Trust Angular's built-in XSS protection:

```typescript
// ✅ SAFE - Angular automatically sanitizes
<div [innerHTML]="userContent"></div>
```

Angular automatically sanitizes:
- HTML in property bindings
- URLs in `href` and `src`
- CSS in `style` bindings
- Resource URLs

#### 2. Avoid Bypass Methods

**DON'T** - Use `bypassSecurityTrust*` methods unless absolutely necessary:

```typescript
// ❌ DANGEROUS - Opens XSS vulnerability
sanitizeHtml(html: string): SafeHtml {
  return this.sanitizer.bypassSecurityTrustHtml(html);
}
```

**DO** - Use bypass only for verified server-generated content:

```typescript
// ✅ ACCEPTABLE - Only for trusted backend HTML
sanitizeServerHtml(trustedServerHtml: string): SafeHtml {
  // Ensure this HTML comes from your secure backend API
  // NEVER use with user-provided content
  return this.sanitizer.bypassSecurityTrustHtml(trustedServerHtml);
}
```

#### 3. Audit Current Bypass Usage

**ACTION REQUIRED**: Review all uses of:
- `bypassSecurityTrustHtml()` in `src/cm-core/pipes/safehtml.pipe.ts`
- `bypassSecurityTrustResourceUrl()` in `src/cm-core/pipes/safeUrl.pipe.ts`

Ensure they only process:
- Server-generated content from trusted APIs
- Content that has been sanitized server-side
- Static content from your own application

#### 4. Angular 21+ Feature: Enhanced Sanitization

**PREFER** - Use Angular 21's enhanced security context:

```typescript
import { SecurityContext } from '@angular/core';

export class SafeContentComponent {
  constructor(private sanitizer: DomSanitizer) {}

  sanitizeUserInput(input: string): string {
    // ✅ Explicit sanitization with context
    return this.sanitizer.sanitize(SecurityContext.HTML, input) || '';
  }
}
```

#### 5. Content Security Policy (CSP)

**DO** - Implement CSP headers in web.config:

```xml
<!-- Add to web.config or configure on server -->
<httpProtocol>
  <customHeaders>
    <add name="Content-Security-Policy"
         value="default-src 'self';
                script-src 'self';
                style-src 'self' 'unsafe-inline';
                img-src 'self' data:;
                font-src 'self';
                connect-src 'self' https://api.yourdomain.com" />
  </customHeaders>
</httpProtocol>
```

---

## CSRF Protection

### Current Implementation

**Status**: Relies on Angular's default XSRF protection (HttpClientModule)

### Guidelines for Future Development

#### 1. Ensure Backend Cooperation

**DO** - Verify backend sets XSRF cookie:

Backend should set cookie named one of:
- `XSRF-TOKEN` (Angular default)
- `X-XSRF-TOKEN`

Angular automatically:
- Reads the cookie
- Sends token in `X-XSRF-TOKEN` header

#### 2. Custom Token Configuration (if needed)

**DO** - Configure custom XSRF token names if backend differs:

```typescript
// In app.config.ts or app.module.ts
import { provideHttpClient, withXsrfConfiguration } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withXsrfConfiguration({
        cookieName: 'CUSTOM-XSRF-TOKEN',
        headerName: 'X-CUSTOM-XSRF-TOKEN'
      })
    )
  ]
};
```

#### 3. Exclude Safe Methods

**DO** - Ensure XSRF tokens only sent for state-changing methods:

Angular automatically excludes:
- GET (read-only)
- HEAD (metadata only)
- OPTIONS (preflight)

XSRF protection applies to:
- POST
- PUT
- PATCH
- DELETE

#### 4. SameSite Cookie Attribute

**DO** - Ensure backend sets SameSite attribute:

```http
Set-Cookie: XSRF-TOKEN=abc123; SameSite=Strict; Secure; HttpOnly=false
```

- `SameSite=Strict` or `SameSite=Lax` prevents CSRF
- `Secure` ensures HTTPS-only transmission
- `HttpOnly=false` allows JavaScript to read (required for XSRF tokens)

---

## Input Validation & Sanitization

### Current Implementation

**Location**: `src/cm-app/app/login/login.component.ts`, `src/cm-app/app/changepassword/changepassword.component.ts`

Forms use reactive forms with basic required validators.

### Guidelines for Future Development

#### 1. Angular 21+ Reactive Forms

**PREFER** - Use strongly-typed reactive forms:

```typescript
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

export class UserFormComponent {
  userForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    age: [null, [Validators.required, Validators.min(18), Validators.max(120)]]
  });

  constructor(private fb: FormBuilder) {}
}
```

#### 2. Custom Validators

**DO** - Create reusable custom validators:

```typescript
export class CustomValidators {
  static noSpecialChars(control: AbstractControl): ValidationErrors | null {
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(control.value);
    return hasSpecialChar ? { specialChars: true } : null;
  }

  static strongPassword(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;

    const hasNumber = /[0-9]/.test(value);
    const hasUpper = /[A-Z]/.test(value);
    const hasLower = /[a-z]/.test(value);
    const hasSpecial = /[!@#$%^&*]/.test(value);
    const isLongEnough = value.length >= 8;

    const valid = hasNumber && hasUpper && hasLower && hasSpecial && isLongEnough;
    return valid ? null : { weakPassword: true };
  }
}

// Usage
passwordControl = new FormControl('', [
  Validators.required,
  CustomValidators.strongPassword
]);
```

#### 3. Server-Side Validation

**DO** - Always validate on the server:

```typescript
// ✅ Client validation for UX, server validation for security
submitForm(): void {
  if (this.form.valid) {
    this.api.submit(this.form.value).subscribe({
      error: (err) => {
        // Handle server validation errors
        if (err.status === 400) {
          this.showValidationErrors(err.error);
        }
      }
    });
  }
}
```

**Remember**: Client-side validation can be bypassed. Always validate server-side.

#### 4. Angular 21+ Signal-Based Forms (Future)

**FUTURE** - Monitor Angular's signal-based forms:

```typescript
// Emerging pattern in Angular 21+
import { signal } from '@angular/core';

export class ModernFormComponent {
  email = signal('');
  emailError = computed(() => {
    const value = this.email();
    if (!value) return 'Email required';
    if (!value.includes('@')) return 'Invalid email';
    return null;
  });
}
```

---

## HTTP Security

### Current Implementation

**Location**: `src/cm-services/core/token-interceptor.service.ts`

Token interceptor adds Bearer token to all API requests.

### Guidelines for Future Development

#### 1. Angular 21+ Functional Interceptors

**PREFER** - Use functional interceptors (modern approach):

```typescript
// ✅ Modern Angular 21 approach
import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authToken = inject(AuthService).getToken();

  if (authToken) {
    const authReq = req.clone({
      headers: req.headers.set('Authorization', `Bearer ${authToken}`)
    });
    return next(authReq);
  }

  return next(req);
};

// In app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([authInterceptor])
    )
  ]
};
```

**Benefits**:
- Tree-shakable
- Functional programming style
- Better dependency injection
- Easier testing

#### 2. Error Handling Interceptor

**DO** - Centralize HTTP error handling:

```typescript
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const authService = inject(AuthService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        authService.logout('Unauthorized');
        router.navigate(['/login']);
      } else if (error.status === 403) {
        router.navigate(['/forbidden']);
      } else if (error.status >= 500) {
        // Log to error service
        inject(ErrorLoggingService).logError(error);
      }
      return throwError(() => error);
    })
  );
};
```

#### 3. Secure Headers

**DO** - Add security headers to requests:

```typescript
export const securityHeadersInterceptor: HttpInterceptorFn = (req, next) => {
  const secureReq = req.clone({
    headers: req.headers
      .set('X-Content-Type-Options', 'nosniff')
      .set('X-Frame-Options', 'DENY')
      .set('X-XSS-Protection', '1; mode=block')
  });
  return next(secureReq);
};
```

#### 4. HTTPS Enforcement

**DO** - Enforce HTTPS in production:

```typescript
// In environment.prod.ts
export const environment = {
  production: true,
  apiUrl: 'https://api.yourdomain.com', // Always HTTPS
  forceHttps: true
};

// In interceptor
export const httpsInterceptor: HttpInterceptorFn = (req, next) => {
  if (environment.production && req.url.startsWith('http://')) {
    throw new Error('HTTP not allowed in production');
  }
  return next(req);
};
```

#### 5. Request/Response Logging (Development Only)

**DO** - Log HTTP traffic in development:

```typescript
export const loggingInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.production) {
    console.log('HTTP Request:', req.method, req.url);
  }

  return next(req).pipe(
    tap(event => {
      if (!environment.production && event instanceof HttpResponse) {
        console.log('HTTP Response:', event.status, event.url);
      }
    })
  );
};
```

**DON'T** - Log sensitive data in production.

---

## Secrets & Configuration Management

### Current Implementation

**Location**: `src/cm-services/core/environment.service.ts`

Environment configuration loaded from backend API at runtime.

### Guidelines for Future Development

#### 1. Environment Variables

**DO** - Use environment files for configuration:

```typescript
// environment.ts (development)
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000',
  logLevel: 'debug'
};

// environment.prod.ts (production)
export const environment = {
  production: true,
  apiUrl: 'https://api.production.com',
  logLevel: 'error'
};
```

#### 2. Never Commit Secrets

**DON'T** - Store secrets in code:

```typescript
// ❌ NEVER DO THIS
const API_KEY = 'sk_live_abc123secretkey';
const DATABASE_PASSWORD = 'mypassword123';
```

**DO** - Load secrets from secure backend:

```typescript
// ✅ Load from secure backend
export class ConfigService {
  private config$ = this.http.get<AppConfig>('/api/config');

  getApiKey(): Observable<string> {
    return this.config$.pipe(map(c => c.apiKey));
  }
}
```

#### 3. Runtime Configuration

**DO** - Use APP_INITIALIZER for runtime config (current pattern):

```typescript
export function initializeApp(envService: EnvironmentService): () => Promise<any> {
  return () => envService.loadEnvironment();
}

// In app.config.ts
providers: [
  {
    provide: APP_INITIALIZER,
    useFactory: initializeApp,
    deps: [EnvironmentService],
    multi: true
  }
]
```

#### 4. Configuration Type Safety

**DO** - Define typed configuration interfaces:

```typescript
export interface AppConfig {
  apiUrl: string;
  environment: 'development' | 'staging' | 'production';
  features: {
    enableNewFeature: boolean;
    maxUploadSize: number;
  };
  security: {
    sessionTimeout: number;
    idleWarningTime: number;
  };
}
```

---

## Session Management

### Current Implementation

**Location**: `src/cm-services/core/session-storage.service.ts`, `src/cm-services/core/authentication.service.ts`

Robust session management with idle detection and keep-alive.

### Guidelines for Future Development

#### 1. Token Storage Best Practices

**CURRENT**: Tokens stored in sessionStorage

**CONSIDER**: HttpOnly cookies for better security

```typescript
// ❌ Current approach - JavaScript accessible
sessionStorage.setItem('apiToken', token);

// ✅ Better approach - HttpOnly cookie (server-side)
// Server sets: Set-Cookie: auth_token=xyz; HttpOnly; Secure; SameSite=Strict
// JavaScript cannot access, automatic inclusion in requests
```

**Trade-offs**:
- sessionStorage: Easier to implement, vulnerable to XSS
- HttpOnly cookies: More secure, requires backend coordination

#### 2. Session Timeout

**DO** - Maintain current idle timeout implementation:

```typescript
// Current implementation is good - continue using ng-idle
import { Idle, DEFAULT_INTERRUPTSOURCES } from '@ng-idle/core';

export class SessionService {
  constructor(private idle: Idle) {
    idle.setIdle(1800); // 30 minutes idle
    idle.setTimeout(60); // 60 second warning
    idle.setInterrupts(DEFAULT_INTERRUPTSOURCES);

    idle.onTimeout.subscribe(() => {
      this.logout('SessionTimeout');
    });
  }
}
```

#### 3. Keep-Alive Mechanism

**DO** - Continue using keep-alive pattern:

```typescript
// Current pattern is good
export class KeepAliveService {
  startKeepAlive(): void {
    interval(120000) // 2 minutes
      .pipe(
        takeUntil(this.destroy$),
        switchMap(() => this.http.get('/api/keep-alive'))
      )
      .subscribe({
        next: (response: any) => {
          if (response.terminate) {
            this.authService.logout('SessionExpired');
          }
        }
      });
  }
}
```

#### 4. Cross-Tab Synchronization

**DO** - Continue using storage events for cross-tab logout:

```typescript
// Current implementation in storage.service.ts is good
window.addEventListener('storage', (event) => {
  if (event.key === 'sloLogout' && event.newValue) {
    this.authService.logout('LogoutFromAnotherTab');
  }
});
```

#### 5. Secure Session Data

**DO** - Clear sensitive data on logout:

```typescript
export class AuthService {
  logout(reason: string): void {
    // Clear all storage
    sessionStorage.clear();
    localStorage.clear();

    // Clear IndexedDB if used
    this.clearIndexedDB();

    // Clear any in-memory caches
    this.clearCaches();

    // Navigate to login
    this.router.navigate(['/login']);
  }
}
```

---

## Error Handling & Logging

### Current Implementation

**Location**: `src/cm-core/classes/errorhandler.ts`, `src/cm-services/core/errorLogging.service.ts`

Comprehensive global error handler with audit logging.

### Guidelines for Future Development

#### 1. Global Error Handler

**DO** - Continue using global error handler pattern:

```typescript
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  constructor(
    private errorLogging: ErrorLoggingService,
    private authService: AuthService
  ) {}

  handleError(error: Error | HttpErrorResponse): void {
    if (error instanceof HttpErrorResponse) {
      // HTTP errors
      if (error.status === 401) {
        this.authService.logout('Unauthorized');
      } else {
        this.errorLogging.logHttpError(error);
      }
    } else {
      // Client-side errors
      this.errorLogging.logClientError(error);
    }
  }
}
```

#### 2. Secure Error Messages

**DON'T** - Expose sensitive information in errors:

```typescript
// ❌ BAD - Exposes internal details
throw new Error(`Database connection failed: ${dbPassword}`);

// ✅ GOOD - Generic user message, detailed server log
throw new Error('An error occurred. Please try again.');
this.logService.logError('DB connection failed', { host, port });
```

#### 3. Error Sanitization

**DO** - Sanitize errors before logging:

```typescript
export class ErrorLoggingService {
  logError(error: Error): void {
    const sanitizedError = {
      message: error.message,
      stack: this.sanitizeStackTrace(error.stack),
      // Remove sensitive data
      url: this.sanitizeUrl(window.location.href)
    };

    this.http.post('/api/errors', sanitizedError).subscribe();
  }

  private sanitizeUrl(url: string): string {
    // Remove query parameters that might contain tokens
    return url.split('?')[0];
  }

  private sanitizeStackTrace(stack?: string): string {
    if (!stack) return '';
    // Remove file paths that expose internal structure
    return stack.replace(/\/[^\s]+\//g, '<path>/');
  }
}
```

#### 4. Audit Logging

**DO** - Continue comprehensive audit logging:

```typescript
export class AccessLogService {
  logAccess(action: 'Create' | 'Read' | 'Modify' | 'Delete', oid: string): void {
    const logEntry = {
      action,
      oid,
      timestamp: new Date().toISOString(),
      userId: this.authService.getCurrentUserId(),
      sessionId: this.authService.getSessionId()
    };

    this.http.post('/api/audit-log', logEntry).subscribe();
  }
}
```

#### 5. Angular 21+ Error Handling

**CONSIDER** - Use Angular 21 inject in error handler:

```typescript
import { inject } from '@angular/core';

@Injectable()
export class ModernErrorHandler implements ErrorHandler {
  private errorLogging = inject(ErrorLoggingService);
  private authService = inject(AuthService);

  handleError(error: unknown): void {
    // Handle errors with injected services
  }
}
```

---

## Angular 21+ Features to Use

### 1. Standalone Components (Priority: HIGH)

**Why**: Simpler architecture, better tree-shaking, smaller bundles

```typescript
// ✅ Modern Angular 21 standalone component
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './user-form.component.html'
})
export class UserFormComponent {
  // Component logic
}
```

**Migration Strategy**:
1. Create new components as standalone
2. Gradually migrate existing components
3. Remove NgModules when all components are standalone

### 2. Signals (Priority: HIGH)

**Why**: Better performance, simpler state management, fine-grained reactivity

```typescript
import { Component, signal, computed } from '@angular/core';

@Component({
  selector: 'app-counter',
  standalone: true,
  template: `
    <div>Count: {{ count() }}</div>
    <div>Double: {{ doubled() }}</div>
    <button (click)="increment()">Increment</button>
  `
})
export class CounterComponent {
  count = signal(0);
  doubled = computed(() => this.count() * 2);

  increment(): void {
    this.count.update(c => c + 1);
  }
}
```

**Use Cases**:
- Component state
- Computed values
- Cross-component communication
- Replace simple BehaviorSubjects

### 3. Functional Guards & Interceptors (Priority: HIGH)

**Why**: Tree-shakable, testable, modern functional style

```typescript
// Functional guard
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAdmin() || inject(Router).createUrlTree(['/']);
};

// Functional interceptor
export const loggingInterceptor: HttpInterceptorFn = (req, next) => {
  console.log('Request:', req.url);
  return next(req);
};
```

### 4. inject() Function (Priority: HIGH)

**Why**: Cleaner dependency injection, works in functional context

```typescript
export function createAuthGuard(requiredRole: string): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    return auth.hasRole(requiredRole);
  };
}
```

### 5. provideHttpClient (Priority: MEDIUM)

**Why**: Modern, functional API configuration

```typescript
// In app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([authInterceptor, errorInterceptor]),
      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-TOKEN'
      })
    )
  ]
};
```

### 6. DestroyRef (Priority: MEDIUM)

**Why**: Automatic subscription cleanup, no more ngOnDestroy

```typescript
import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

export class MyComponent {
  private destroyRef = inject(DestroyRef);

  constructor() {
    this.dataService.getData()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(data => {
        // Automatically unsubscribed when component destroyed
      });
  }
}
```

### 7. Control Flow Syntax (Priority: MEDIUM)

**Why**: Better performance than *ngIf/*ngFor

```typescript
// ✅ New Angular 21 syntax
@Component({
  template: `
    @if (user) {
      <div>Welcome {{ user.name }}</div>
    } @else {
      <div>Please login</div>
    }

    @for (item of items; track item.id) {
      <div>{{ item.name }}</div>
    } @empty {
      <div>No items found</div>
    }
  `
})
```

### 8. Typed Forms (Priority: MEDIUM)

**Why**: Type safety, better IntelliSense

```typescript
interface UserForm {
  email: FormControl<string>;
  age: FormControl<number>;
}

export class UserComponent {
  form = this.fb.group<UserForm>({
    email: this.fb.control('', { nonNullable: true }),
    age: this.fb.control(0, { nonNullable: true })
  });

  // TypeScript knows the exact shape
  submit(): void {
    const email: string = this.form.value.email; // Type-safe!
  }
}
```

### 9. Required Inputs (Priority: LOW)

**Why**: Compile-time enforcement of required inputs

```typescript
@Component({
  selector: 'app-user-card'
})
export class UserCardComponent {
  @Input({ required: true }) userId!: string; // Compiler error if not provided
  @Input() optional?: string;
}
```

### 10. Self-Closing Tags (Priority: LOW)

**Why**: Cleaner templates

```html
<!-- ✅ Angular 21 supports self-closing -->
<app-user-card [userId]="123" />
<img src="avatar.jpg" />
```

---

## Security Checklist

### Before Committing Code

- [ ] No hardcoded credentials or API keys
- [ ] No console.log() statements with sensitive data
- [ ] All user inputs validated both client and server-side
- [ ] No use of `bypassSecurityTrust*` methods (or justified and reviewed)
- [ ] Authenticated routes protected with guards
- [ ] Error messages don't leak sensitive information
- [ ] No SQL/NoSQL queries built with string concatenation
- [ ] HTTPS enforced for all API calls in production
- [ ] Secrets loaded from environment or secure backend

### Before Code Review

- [ ] All new components have appropriate guards
- [ ] HTTP calls use interceptors for authentication
- [ ] Forms use reactive forms with validation
- [ ] Error handling implemented for all async operations
- [ ] Audit logging added for sensitive operations
- [ ] No localStorage use for highly sensitive data
- [ ] All external content properly sanitized
- [ ] Dependencies updated and `npm audit` clean

### Before Deployment

- [ ] CSP headers configured
- [ ] CORS properly configured on backend
- [ ] CSRF protection verified
- [ ] Session timeout tested
- [ ] Error handling tested (network failures, 401, 403, 500)
- [ ] Logout clears all sensitive data
- [ ] Security headers present in HTTP responses
- [ ] HTTPS certificate valid
- [ ] Penetration testing completed (if required)
- [ ] Security audit of dependencies (`npm audit`)

### Quarterly Security Review

- [ ] Review all `bypassSecurityTrust*` usages
- [ ] Update Angular and all dependencies
- [ ] Review and rotate API keys/secrets
- [ ] Audit user permissions and roles
- [ ] Review error logs for security incidents
- [ ] Test session timeout behavior
- [ ] Verify HTTPS enforcement
- [ ] Review CSP violations (if logged)
- [ ] Test cross-tab logout functionality
- [ ] Review audit logs for anomalies

---

## Code Review Guidelines

### Security-Focused Review Questions

#### Authentication & Authorization
- Are routes protected with appropriate guards?
- Is RBAC enforced for sensitive features?
- Are permissions checked in services, not just UI?
- Does logout properly clear all user data?

#### Input Validation
- Are all user inputs validated?
- Are validators appropriate for data type?
- Is server-side validation present?
- Are error messages user-friendly but not revealing?

#### XSS Prevention
- Is `bypassSecurityTrust*` used? Why?
- Is the content source trusted?
- Could this be done without bypassing?
- Are dynamic HTML bindings necessary?

#### Data Exposure
- Are API responses filtered for sensitive data?
- Do error messages reveal internal details?
- Are stack traces sanitized in production?
- Is PII properly protected?

#### Dependencies
- Are new dependencies necessary?
- Is the package actively maintained?
- Are there known vulnerabilities? (npm audit)
- Is the package from a trusted source?

#### HTTP Security
- Are all API calls using HTTPS?
- Are tokens properly included in requests?
- Are error responses handled securely?
- Are timeouts configured appropriately?

### Red Flags

🚩 **Immediate Review Required**:
- `bypassSecurityTrustHtml()`
- `bypassSecurityTrustScript()`
- `eval()` or `Function()` constructor
- `innerHTML =` direct assignment
- Hardcoded passwords/keys
- `localStorage.setItem('token', ...)`
- SQL string concatenation
- User input in `<script>` tags
- Disabled security features (`/* tslint:disable */`)

---

## Additional Resources

### Official Angular Security Guide
https://angular.dev/best-practices/security

### OWASP Top 10
https://owasp.org/www-project-top-ten/

### Angular Update Guide
https://update.angular.io/

### npm Security Advisories
```bash
npm audit
npm audit fix
```

### Security Tools

1. **Snyk**: Dependency vulnerability scanning
   ```bash
   npm install -g snyk
   snyk test
   ```

2. **OWASP Dependency-Check**: Identify vulnerable dependencies

3. **SonarQube**: Static code analysis for security issues

4. **ZAP (Zed Attack Proxy)**: Web application security testing

---

## Conclusion

Security is an ongoing process. This guide should be treated as a living document and updated as:
- New threats emerge
- Angular releases new versions
- New security patterns are established
- Vulnerabilities are discovered

**Key Takeaways**:
1. Trust Angular's built-in security features
2. Always validate on both client and server
3. Use Angular 21+ modern patterns (signals, standalone, functional)
4. Never bypass security unless absolutely necessary and reviewed
5. Keep dependencies updated
6. Log security events for audit trails
7. Test security features regularly

**Questions or Concerns?**
Contact the security team or raise issues in your regular security review meetings.

---

**Document Version**: 1.0
**Last Updated**: March 25, 2026
**Next Review Date**: June 25, 2026
