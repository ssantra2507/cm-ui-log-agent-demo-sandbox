# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

**symplrcm** v11.3.0 is an Angular 21 enterprise healthcare care management application with a domain-driven modular architecture. Features include case management, patient registration, risk management, worklists, dashboards, quality management, remote data entry (RDE), and focus studies. The application uses lazy-loaded feature modules, hash-based routing for IIS deployment, and the Symplr Alloy design system.

**Browser Support**: Chrome >61, Edge >79, Firefox >60, iOS >11

## Angular 21 Development Standards

When implementing features or refactoring code, **always use Angular 21 capabilities and patterns**:

**Component Patterns**:
- Use standalone components by default (`standalone: true`)
- Prefer signal-based reactive primitives (`signal()`, `computed()`, `effect()`) over RxJS where appropriate
- Use `@if`, `@for`, `@switch` control flow syntax instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Leverage `@defer` for lazy loading and performance optimization
- Use `input()` and `output()` functions for component inputs/outputs where beneficial

**Change Detection**:
- Use `OnPush` change detection strategy by default
- Leverage signal-based state management for automatic dependency tracking
- Utilize `ChangeDetectionScheduler` for fine-grained control when needed

**Dependency Injection**:
- Use `inject()` function in class constructors and functions
- Leverage the new `providers` array in standalone components
- Use `provideXxx()` functions for configuration

**Forms**:
- Continue using Reactive Forms with typed form controls
- Integrate signals with forms via `toSignal()` and `toObservable()` utilities
- Use `FormRecord` for dynamic form structures

**Routing**:
- Use functional guards (`canActivateFn`, `canDeactivateFn`) instead of class-based guards
- Leverage standalone component routing with `loadComponent`
- Use `withComponentInputBinding()` for automatic route parameter binding

**Interoperability**:
- Gradually migrate from NgModules to standalone while maintaining compatibility
- Use `toSignal()` and `toObservable()` to bridge RxJS and signals
- Maintain existing patterns where full migration isn't practical yet

**Performance**:
- Use `@defer` blocks for below-the-fold content and modals
- Implement incremental hydration patterns
- Leverage built-in image optimization directives

## Architecture & Patterns

### Module Structure
Domain-driven modules organized by business capability:
- `cm-app/` - Application shell and routing
- `cm-core/` - Shared components, controls, guards, modals, directives, pipes
- `cm-services/` - Centralized domain services (exported via `public-api.ts`)
- `cm-model/` - Shared TypeScript models and types
- `cm-{feature}/` - 15+ lazy-loaded feature modules (case-management, dashboard, encounter, quality-management, registration, risk-mgmt, worklist, pt-explorer, rde, focus, form-definition, etc.)

### Key Architectural Patterns

**Lazy Loading**: Feature modules load on-demand via `loadChildren`/`loadComponent` in [app-routing.module.ts](src/cm-app/app/app-routing.module.ts)

**Service Layer**: Domain-organized services in `cm-services/` (app, core, encounter, qm, registration, risk-mgmt, worklist, user-field-definition)

**State Management**: Service-based with RxJS BehaviorSubjects/Subjects. Use `SubSink` for subscription cleanup. No Redux/NgRx.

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

**Custom Webpack**: Moment.js locale optimization (en-us only) via `@angular-builders/custom-webpack`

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
- **Avoid** forgetting `SubSink` for subscription cleanup in components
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
