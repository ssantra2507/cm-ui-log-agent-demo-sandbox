# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

**symplrcm** v11.3.0 is an Angular 21 enterprise healthcare care management application with a domain-driven modular architecture. Features include case management, patient registration, risk management, worklists, dashboards, quality management, remote data entry (RDE), and focus studies. The application uses lazy-loaded feature modules, hash-based routing for IIS deployment, and the Symplr Alloy design system.

**Browser Support**: Chrome >61, Edge >79, Firefox >60, iOS >11

## Angular 21 Development Standards

When implementing features or refactoring code, **always use Angular 21 capabilities and patterns**:

**Component Patterns**:
- **Every new component MUST be `standalone: true`** — no exceptions. This is enforced even when the component lives inside an existing NgModule: do **not** add new components to an NgModule's `declarations`. Instead import the standalone component into the module's (or another standalone component's) `imports`. Existing `standalone: false` components are legacy and are migrated separately; never create new ones.
- **Subscription cleanup: use `takeUntilDestroyed()`** (from `@angular/core/rxjs-interop`), **not `SubSink`**, in all new components. Pipe every subscription through `takeUntilDestroyed()` (pass a captured `DestroyRef` when subscribing outside an injection context) so teardown is automatic and no manual `ngOnDestroy`/`SubSink.unsubscribe()` is needed. `SubSink` is legacy — do not introduce it in new code.
- Prefer signal-based reactive primitives (`signal()`, `computed()`, `effect()`) over RxJS where appropriate
- Use `@if`, `@for`, `@switch`, `@empty` control flow syntax instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Leverage `@defer` with triggers (`on viewport`, `on idle`, `on interaction`, `on hover`, `on timer`) for lazy loading
- Use `@placeholder`, `@loading`, `@error` blocks with `@defer` for comprehensive loading states
- Use `input()` and `output()` functions for component inputs/outputs where beneficial
- Use `model()` for two-way binding signals (replaces `[(ngModel)]` pattern)
- Implement `viewChild()`, `viewChildren()`, `contentChild()`, `contentChildren()` for queries
- Use `linkedSignal()` for derived writable signals
- Leverage `resource()` for declarative async data loading with automatic dependency tracking

**Change Detection**:
- Use `OnPush` change detection strategy by default
- Leverage signal-based state management for automatic dependency tracking
- Use `ChangeDetectionScheduler` for fine-grained control when needed
- Apply `untracked()` to prevent unnecessary effect re-runs
- Use `afterRender()` and `afterNextRender()` lifecycle hooks for DOM operations
- Implement zoneless change detection with `provideExperimentalZonelessChangeDetection()`

**Dependency Injection**:
- Use `inject()` function in class constructors, functions, and field initializers
- Leverage the new `providers` array in standalone components
- Use `provideXxx()` functions for configuration (e.g., `provideRouter`, `provideHttpClient`)
- Implement `runInInjectionContext()` for dynamic injection
- Use `DestroyRef` instead of `OnDestroy` lifecycle hook
- Leverage injection tokens with `InjectionToken` for type-safe DI

**Signals & Reactivity**:
- Use `signal()` for mutable reactive state
- Use `computed()` for derived read-only state with automatic memoization
- Use `effect()` for side effects (logging, sync to localStorage, analytics)
- Use `linkedSignal()` for writable signals derived from other signals
- Use `toSignal()` to convert Observables to signals (with `requireSync` option)
- Use `toObservable()` to convert signals to Observables
- Apply `untracked()` to read signal values without creating dependencies
- Use `signal.update()` for state transformations based on previous value
- Use `signal.set()` for direct value replacement

**Forms**:
- Continue using Reactive Forms with typed form controls (`FormControl<T>`)
- Use `FormRecord` for dynamic form structures with unknown keys
- Leverage `nonNullable` option in `FormBuilder` for better type safety
- Use `events` observable on `FormControl` for granular form events
- Implement custom form controls with `ControlValueAccessor`

**Routing**:
- Use functional guards (`canActivateFn`, `canDeactivateFn`, `canMatchFn`) instead of class-based
- Use functional resolvers (`ResolveFn`) instead of class-based resolvers
- Leverage standalone component routing with `loadComponent`
- Use `withComponentInputBinding()` for automatic route parameter binding to component inputs
- Use `withViewTransitions()` for smooth page transitions
- Use `Router.navigate()` with `bindToComponentInputs` option
- Implement `redirectTo` as a function for dynamic redirects

**HTTP & Data Loading**:
- Use `provideHttpClient()` with functional interceptors (`withInterceptors()`)
- Use functional interceptors (`HttpInterceptorFn`) instead of class-based
- Leverage `resource()` for declarative async data fetching with signals
- Use `withFetch()` to use native Fetch API instead of XMLHttpRequest
- Implement request/response interceptors with signal-based state

**Directives & Pipes**:
- Create standalone directives with `hostDirectives` composition
- Use `host` object for host bindings and listeners (alternative to `@HostBinding`/`@HostListener`)
- Implement signal-based custom pipes with `transform()` using signals
- Use built-in pipes with signals (e.g., `{{ mySignal() | date }}`)

**Testing**:
- Use `TestBed.configureTestingModule()` with standalone components
- Use `fixture.componentRef.setInput()` for testing input signals
- Subscribe to `output()` signals in tests using `.subscribe()`
- Test signal state with direct getter calls (e.g., `component.mySignal()`)
- Use `fakeAsync` and `tick()` with effects for async testing

**Performance Optimization**:
- Use `@defer` blocks for below-the-fold content, modals, and heavy components
- Implement `@defer (on viewport)` for infinite scroll and lazy image loading
- Use `@defer (on idle)` for non-critical features
- Use `@defer (on interaction)` for user-triggered features
- Leverage NgOptimizedImage directive (`ngSrc`, `fill`, `priority`) for images
- Use `trackBy` functions in `@for` loops for efficient list rendering
- Implement incremental hydration patterns for SSR
- Use `isPlatformBrowser()` to skip SSR for browser-only code

**Interoperability**:
- Gradually migrate from NgModules to standalone while maintaining compatibility
- Use `importProvidersFrom()` to import NgModule providers in standalone bootstrapping
- Use `toSignal()` and `toObservable()` to bridge RxJS and signals
- Maintain existing patterns where full migration isn't practical yet
- Use `bootstrapApplication()` for standalone app bootstrapping

**Build & Configuration**:
- Use application builder (default in Angular 21) for faster builds
- Configure `angular.json` with `@angular/build` instead of `@angular-devkit/build-angular`
- Leverage esbuild-based builds for improved performance
- Use `ng analytics` for build analytics and optimization insights

## MCP Server Setup

All MCP servers are configured in `.mcp.json` at the repo root and shared via
git. After pulling the repo, developers only need to set environment variables
for servers that require authentication.

### MCP Servers

| Server | Purpose | Auth Required |
|--------|---------|---------------|
| `azure-devops` | Read/update ADO work items and bugs | `ADO_TOKEN` env var |
| `plugin_figma_figma` | Read Figma designs (figma-to-angular skill) | `FIGMA_ACCESS_TOKEN` env var |
| `symplr-alloy` | Alloy design system component docs | None — runs via `npx` |

### Required Environment Variables

Set these in your shell profile (`.bashrc` / `.zshrc`) or Windows Environment
Variables:

```bash
# Azure DevOps Personal Access Token
# Generate at: https://dev.azure.com/symplr → User Settings → Personal Access Tokens
# Required scopes: Work Items (Read & Write)
export ADO_TOKEN=your_ado_pat_here

# Figma Personal Access Token
# Generate at: Figma → Account Settings → Personal Access Tokens
export FIGMA_ACCESS_TOKEN=your_figma_pat_here
```

> `symplr-alloy` requires no token — it runs via `npx @symplr-ux/alloy-mcp`
> automatically when Claude Code starts.

### Available Skills

| Skill | Command | MCP Servers Used |
|-------|---------|-----------------|
| Figma → Angular | `/figma-to-angular <figma-url>` | `plugin_figma_figma` + `symplr-alloy` |
| Implement user story | `/implement-it <ado-id>` | All three |
| Fix ADO bug | `/bug-fix-skill <ado-id>` | `azure-devops` |
| Raise PR | `/pr-raise` | `azure-devops` |

Skill files live in `.claude/skills/` — no extra install needed beyond the env
vars above.

---

## Azure DevOps Integration

This project integrates Azure DevOps (ADO) with Claude Code via MCP server for streamlined bug fixing.

### Available Claude Commands

**Get Bug Information:**
```
Claude, get my active ADO bugs
Claude, get ADO bug 1481589
Claude, search ADO for bugs with "authentication"
Claude, search ADO for bugs in Resolved state
```

**Update Bug Status:**
```
Claude, update ADO bug 1481589 to Resolved
Claude, update ADO bug 1481589 to Resolved with comment "Fixed and tested"
Claude, add comment to ADO bug 1481589: "Investigation in progress"
```

**Bug Fix Workflow:**
```
Claude, create branch for bug 1481589
Claude, analyze bug 1481589 and propose a fix
Claude, implement the fix
Claude, create PR for this bug fix
```

See [ADO_WORKFLOW.md](ADO_WORKFLOW.md) for complete workflow documentation.

### Branch and Commit Patterns

- **Branch**: `AB#1481589-description` or `bug-1481589-description`
- **Commit**: `AB#1481589 Your message` (git hooks auto-inject from branch)
- **PR Title**: Must reference `AB#1481589`

### Git Hooks

- `commit-msg`: Validates AB# reference in commits
- `prepare-commit-msg`: Auto-injects AB# from branch name

Hooks location: `.git/hooks/`

## Architecture & Patterns

### Module Structure
Domain-driven modules organized by business capability:
- `cm-app/` - Application shell and routing
- `cm-core/` - Shared components, controls, guards, modals, directives, pipes, layout (shared page chrome)
- `cm-services/` - Centralized domain services (exported via `public-api.ts`)
- `cm-model/` - Shared TypeScript models and types
- `cm-{feature}/` - 15+ lazy-loaded feature modules (case-management, dashboard, encounter, quality-management, registration, risk-mgmt, worklist, pt-explorer, rde, focus, form-definition, etc.)

### Key Architectural Patterns

**Lazy Loading**: Feature modules load on-demand via `loadChildren`/`loadComponent` in [app-routing.module.ts](src/cm-app/app/app-routing.module.ts)

**Service Layer**: Domain-organized services in `cm-services/` (app, core, encounter, qm, registration, risk-mgmt, worklist, user-field-definition)

**State Management**: Service-based with RxJS BehaviorSubjects/Subjects. No Redux/NgRx. For subscription cleanup in **new** components use `takeUntilDestroyed()` (`@angular/core/rxjs-interop`), not `SubSink` (legacy — see Angular 21 Development Standards → Component Patterns).

**Pill Navigation & State Management**:
- **Pills** represent open modules/forms displayed in the footer, allowing multi-tab-like navigation between different features
- Managed by `OpenitemsService` which tracks all open pills in session storage
- Each pill has a unique `componentKey` (format: `{FunctionCode}|{PatientOID}|{EncounterOID}|{EpisodeOID}`)
- Base classes for pill management:
  - `OpenComponent` (src/cm-core/classes/opencomponent.ts) - Basic pill lifecycle
  - `ModuleComponent` (src/cm-core/classes/modulecomponent.ts) - Extended for form modules
- **State Persistence**: When switching away from a pill:
  - `saveDataToSessionStorage()` saves form data, tab selection, validation state, isDirty flag
  - `getDataToStore()` (override per module) returns custom data structure
  - Stored in session storage keyed by `footerItemIndex`
- **State Restoration**: When returning to a pill:
  - `getOrInitializePill()` checks for existing state
  - `getStoredData()` retrieves saved state
  - `assignDataFromStorage()` (override per module) restores component state
- **Tab Selection Persistence**: Active tab tracked via `activeTabHeading` and restored on pill reactivation
- **Pill Close Events**: `pillCloseEvent` subscription triggers cleanup via `cancelForm()` flow
- **Dirty State Tracking**: `isDirty` flag prevents data loss with unsaved changes warning

**HTTP Interceptors**:
- `TokenInterceptorService` - Adds auth tokens
- `LoaderInterceptor` - Manages spinner state

**Routing**: Hash-based (`useHash: true`), `onSameUrlNavigation: 'reload'`, `runGuardsAndResolvers: 'pathParamsChange'`

**Error Handling**: `GlobalErrorHandler` catches unhandled errors, uses `stacktrace-js` for enhanced traces

**UI Framework**: Symplr Alloy design system (`@symplr-ux/alloy-*`), ng-bootstrap, ngx-bootstrap, PrimeNG, DevExtreme, ngx-formly

**Build**: esbuild application builder. (`@angular-builders/custom-webpack` and its `webpack.config.js` moment-locale plugin were removed in the Angular 22 upgrade; they were never wired into `angular.json`, so the plugin had no effect.)

### Build Configurations
- `production` - Full optimization, no source maps
- `ngdev` - Development, no optimization
- `ngchrome` - Chrome debugging with source maps
- `ngtest` - QA/test environment
- `nglocal` - Local development with optimizations

## Stack Best Practices

**Module Imports**: Import `CmCoreModule` in feature modules for shared controls, modals, guards, directives

**Service Injection**: Use `providedIn: 'root'` for singleton services

**Forms**: Use ngx-formly for dynamic forms, Reactive Forms for static forms. Custom controls in `cm-core/controls/`

**Authentication**: Protect routes with `AuthenticationGuard`. Session timeout managed via `@ng-idle/keepalive`

**Locking**: Use `LockingService` for concurrent editing protection

**Modals**: Use `ngx-bootstrap` `BsModalService`. See examples in `cm-core/modal/`

**In-Module Tab Navigation**: Modules use ngx-bootstrap pill-style tabs (`<tabset type="pills">`) for form sections:
- **Tab State Tracking**:
  - `onTabSelect(event)` handler updates `activeTabHeading` with current tab
  - `selectedTab` persisted to session storage for restoration
  - `getActiveTabIndex()` returns current tab index from tabset
- **Programmatic Tab Control**:
  - `selectTab(tabId: number)` navigates to specific tab by index
  - `removeTab(tabHeader: string)` removes unauthorized tabs
  - Invalid form saves auto-navigate to first invalid tab via `processInvalidSave()`
- **Validation Integration**:
  - `invalidTabAndFields` Map tracks errors per tab
  - `isTabValid(tab: string)` checks tab validation status
  - Invalid tabs marked with `midastab-invalid` CSS class
  - Tab reference mapping defined in `getTabReferences()` for field-to-tab lookup
- **Tab Lifecycle**:
  - Spell checking refreshed on tab select
  - User fields lazy-load when tab first selected (`deferRenderUntilSelected`)
  - Tab selection restored in `ngAfterViewInit()` via `selectTab(0)` or `setActiveTab()`

**Testing**:
- Unit: Jasmine/Karma, run in Chrome Headless
- E2E: WebdriverIO with Page Object Model in `test/ui-test/`
- For local dev, uncomment local settings in [karma.conf.js:62-66](karma.conf.js#L62-L66)

**Linting**: ESLint enforces Angular style guide, prefer arrow functions, no `any` type, import ordering. Templates also linted.

## Anti-Patterns

- **Never manually edit** generated API code in `projects/cm-midas-api/` - regenerate via `build.bat`
- **Don't skip** `CmCoreModule` imports when using shared controls/modals in feature modules
- **Avoid** forgetting `AuthenticationGuard` on protected routes
- **Don't use** global state management libraries (Redux/NgRx) - use RxJS service pattern
- **Never create** a new `standalone: false` component, and never add a new component to an NgModule's `declarations` — new components are always `standalone: true` and go in `imports` (even inside existing modules)
- **Don't use** `SubSink` in new components — clean up subscriptions with `takeUntilDestroyed()` (`@angular/core/rxjs-interop`). `SubSink` remains only in legacy components
- **Don't ignore** 30MB bundle size budget - monitor with `npm run build-stats`
- **Avoid** skipping timestamp injection in production builds - use `dev-build`, `qa-build`, or `prod-build` scripts

## Data Models

**Shared Models**: Located in `src/cm-model/` directory (e.g., `case-management.ts`, `core.ts`, `concurrent-review.ts`)

**API Client**: Auto-generated TypeScript models/services in `projects/cm-midas-api/` from Swagger/OpenAPI spec via `swagger-codegen-cli-3.0.36.jar`. Regenerate with:
```bash
cd projects/cm-midas-api && ./build.bat
```

**File Patterns**:
- Feature Module: `src/cm-{feature}/cm-{feature}.module.ts`
- Feature Routing: `src/cm-{feature}/cm-{feature}-routing.module.ts`
- Service: `src/cm-services/{domain}/{name}.service.ts`
- Model: `src/cm-model/{name}.ts`
- Component: `src/cm-{feature}/{component}/{component}.component.ts`
- Control: `src/cm-core/controls/{name}/{name}.component.ts`
- Modal: `src/cm-core/modal/{name}/{name}.component.ts`
- Shared page chrome: `src/cm-core/layout/{name}/{name}.component.ts`

**Shared form chrome**: new form modules use the standalone `cm-form-header` / `cm-form-footer`
(`src/cm-core/layout/`) instead of copying a `cm-app-header`/`cm-app-footer` pair into the feature
folder — six such copies exist (`cm-case-management/*`, `cm-dashboard`) and are being retired.
`cm-core` must never import from `cm-app` or a feature module, so tools that live there
(`cm-app-generate-documents`, `app-hcm-careport-launch`) are **projected** into the header's
`[toolsStart]`/`[toolsMain]`/`[toolsEnd]`/`[titleAfter]` slots, not imported.

## Security & Configuration

**Runtime Environment**: Uses `APP_INITIALIZER` pattern via `EnvironmentService`:
1. Static files in `src/cm-app/environments/` contain minimal config
2. `EnvironmentService` loads runtime config on app init
3. Config injected via `window['_distEnv']` object (see [app.module.ts:114](src/cm-app/app/app.module.ts#L114))
4. Distribution files override per environment: `distribution.js`, `distribution.development.js`, `distribution.local.js`

**Authentication**:
- `AuthenticationGuard` protects routes
- `TokenInterceptorService` adds auth tokens to HTTP requests
- Session timeout via `@ng-idle/keepalive`

**Guards**: `AuthenticationGuard`, `CanDeactivateGuard` in `cm-core/guards/`

## Commands & Scripts

### Development
```bash
npm start                    # Default dev server
npm run ngdevserve          # Dev configuration
npm run ngchromeserve       # Chrome debugging
npm run nglocalserve        # Local configuration
npm run ipadserve           # iPad testing (port 4000)
```

### Build
```bash
npm run build               # Default build
npm run ngdevbuild          # Dev build
npm run nglocalbuild        # Local build
npm run ngtestbuild         # QA build
npm run ngprodbuild         # Production build
npm run dev-build           # Dev + timestamp injection
npm run qa-build            # QA + npm install + timestamp
npm run prod-build          # Prod + npm install + timestamp
```

**Note**: `*-build` scripts run `timestamp.js` to update environment files before building.

### Testing
```bash
npm test                    # Run tests with coverage
npm run unit-test           # Run once without watch
npm run increase-heapmemory # Run with 4GB heap
```

Coverage reports: `coverage/caremnagement/`

**`--include` is relative to `sourceRoot`** (`angular.json`'s `projects.cm-app.sourceRoot`, currently `"src/cm-app"`), not the repo root — a file under `cm-core`/`cm-services`/`cm-form-definition`/`cm-model` needs a `../` prefix, e.g. `--include='../cm-core/layout/listing-page/listing-page.component.spec.ts'`. Multiple files need one `--include` flag per file (repeated flags merge into an array) — a `**/*.spec.ts` glob returns 0 matches here, use exact paths.

**Code-coverage % is silently broken for everything outside `cm-app`.** `codeCoverage: true` scopes istanbul instrumentation to `sourceRoot`, and every non-`cm-app` file (which is most of the codebase) sits at a sibling path, not inside it — so `ng test --code-coverage` always reports coverage against `cm-app/test.ts` only (`100%` on some tiny N/N), regardless of `--include`. Pass/fail counts from the same run are accurate; only the % is wrong.

To get a *real* coverage % for specific files (diagnostic only — don't leave this in place):
1. In `angular.json`, temporarily set `projects.cm-app.sourceRoot` to `"src"` (widens instrumentation to the whole tree).
2. Also add `"cli": { "cache": { "enabled": false } }` — `.angular/cache` keys its compiled bundle to the old `sourceRoot`, so without this the very next run silently reuses the stale instrumentation and still reports only `cm-app/test.ts`.
3. Re-run scoped to the files you actually want (`--include` per file, paths now **without** the `../` prefix since `sourceRoot` is now `src`) + `--code-coverage`. **Don't run the full suite this way** — instrumenting the entire codebase at once OOMs (`JavaScript heap out of memory`), even with `increase-heapmemory`'s 8GB. Scoping to ~15 files' worth of specs (~1000 tests) works fine.
4. Pull per-file numbers from `coverage/caremnagement/lcov.info` (`SF:`/`LF:`/`LH:`/`BRF:`/`BRH:`/`FNF:`/`FNH:` per file) — the printed terminal summary is aggregate-only.
5. Revert both `angular.json` edits immediately after (`git diff angular.json` should come back clean) — this is a one-off snapshot, not something to leave changed, since widening `sourceRoot` permanently is a shared build-config decision that needs its own sign-off (bundle/asset path implications untested).

**E2E Tests**: WebdriverIO suite in `test/ui-test/` - see [README](test/ui-test/README.md)

### Quality
```bash
npm run lint                # ESLint on TS and HTML
npm run code-analysis       # jscpd duplication detection
npm run build-stats         # Webpack bundle analyzer
```

### API Regeneration
```bash
cd projects/cm-midas-api && ./build.bat
```
