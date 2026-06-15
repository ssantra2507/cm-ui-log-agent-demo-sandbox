---
name: "unit-test"
description: "Generate Angular unit tests for components and services targeting maximum code coverage"
---

Generate comprehensive Jasmine/Karma unit tests for Angular components and services in this project, targeting maximum code coverage.

## INPUTS

- Target file path (component `.ts` or service `.ts`)
- (optional) Specific methods/branches to cover
- (optional) Existing spec file to extend

## INSTRUCTIONS

### 1. Analyze the Target

1. Read the target file completely. Identify all:
   - Public and private methods (test private via public API or `component['privateMethod']()`)
   - Getters and setters
   - `@Input()` / `@Output()` bindings
   - RxJS subscriptions and async flows
   - Template-bound properties
   - Conditional branches (`if/else`, `switch`, ternary)
   - Error/edge paths (`catch`, null checks, empty arrays)
2. Read the existing `.spec.ts` file if present. Identify already-covered methods and gaps.
3. Read the component's HTML template to find template-driven branches (`@if`, `*ngIf`, `@for`, `*ngFor`, `[hidden]`, `[disabled]`, `(click)` handlers).

### 2. Follow Project Testing Conventions

**Framework:** Jasmine + Karma, run in Chrome Headless.

**TestBed setup pattern for Components:**
```typescript
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BehaviorSubject, of, Subject } from 'rxjs';

describe('ComponentName', () => {
  let component: ComponentName;
  let fixture: ComponentFixture<ComponentName>;

  // Mock all injected services with jasmine spies
  const serviceMock = {
    method: jasmine.createSpy('method').and.returnValue(of({})),
    observable$: new BehaviorSubject(null),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ComponentName, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: ServiceName, useValue: serviceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA], // suppress unknown element errors
    }).compileComponents();

    fixture = TestBed.createComponent(ComponentName);
    component = fixture.componentInstance;
  });
});
```

**TestBed setup pattern for Services:**
```typescript
import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController,
} from '@angular/common/http/testing';

describe('ServiceName', () => {
  let service: ServiceName;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ServiceName],
    });
    service = TestBed.inject(ServiceName);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());
});
```

**Key conventions to follow:**
- Use `jasmine.createSpy()` for mock methods, not `jest.fn()`
- Use `and.returnValue(of(...))` for Observable returns
- Use `BehaviorSubject` / `Subject` for mock observables that need `.next()`
- Use `NO_ERRORS_SCHEMA` to suppress child component errors
- Use `component['privateProp']` to access private members
- Use `spyOn(sessionStorage, 'getItem')` for session storage
- Mock `OpenitemsService` with pill lifecycle methods (`getOrInitializePill`, `pillCloseEvent`, etc.)
- Mock `NgxSpinnerService` with `show`/`hide` spies
- Import the component directly (standalone) in `imports` array, NOT in `declarations`
- Use `fixture.detectChanges()` only when you need change detection; avoid it in basic unit tests of methods

### 3. Generate Tests for Maximum Coverage

**Organize tests in `describe` blocks by category:**
```
- INITIAL STATE (default values, constructor setup)
- GETTERS / SETTERS (each getter, branch paths)
- PUBLIC METHODS (happy path + edge cases)
- PRIVATE METHODS (via public API or direct access)
- TEMPLATE INTERACTIONS (click handlers, conditionals)
- RxJS / ASYNC (subscription callbacks, pipe operators)
- SESSION STORAGE (save/restore round-trip)
- ERROR HANDLING (null inputs, missing data, catch blocks)
```

**For each method, cover:**
- Happy path with valid inputs
- Each `if/else` branch (true AND false)
- Each `switch` case + default
- Null/undefined guard clauses
- Empty array/collection paths
- Error/catch paths
- Boundary values (0, 1, max)

**For getters with fallbacks:**
```typescript
it('should return default when option is undefined', () => {
  component['options'] = {} as any;
  expect(component.someGetter).toBe('default');
});

it('should return option value when set', () => {
  component['options'] = { ...mock, someField: 'custom' } as any;
  expect(component.someGetter).toBe('custom');
});
```

**For methods that call services:**
```typescript
it('should call service method with correct params', () => {
  component.someMethod();
  expect(serviceMock.method).toHaveBeenCalledWith(expectedArgs);
});
```

**For conditional disable/enable logic:**
```typescript
it('should return true when condition met', () => {
  // setup condition
  expect(component.isDisabled('key')).toBeTrue();
});

it('should return false when condition not met', () => {
  // setup opposite
  expect(component.isDisabled('key')).toBeFalse();
});
```

### 4. Coverage Targets

- **Statements:** >= 90%
- **Branches:** >= 85%
- **Functions:** >= 90%
- **Lines:** >= 90%

Prioritize branch coverage — each `if`, `else`, ternary, and `switch` case must have a dedicated test.

**Mandatory branch-coverage rules:**
- Every `if` block must have a test where the condition is `true` AND a test where it is `false`
- Every ternary (`a ? b : c`) must be tested for both outcomes
- Every `switch` must cover each `case` plus the `default`
- Every `&&` / `||` short-circuit must be exercised on both sides (e.g. `index && index >= 0` — test with `0`, `-1`, and a positive value)
- Every null/undefined guard (`?.`, `??`, `!= null`) must be tested with the nullish value AND the truthy value
- Every early `return` guard clause must be tested to confirm it returns early

**Common pitfalls to avoid:**
- `setUser` / similar methods that reset objects at the start — do NOT pre-populate the object; set up inputs through the proper input arrays instead
- Index checks like `if (index && index >= 0)` — index `0` is **falsy**; use index `1` (or higher) for the truthy path and `0` / `null` for the falsy path
- `string.includes()` replacements — verify the exact string present in the data before asserting the replacement
- Spy return values that are consumed inside a subscription — ensure the Observable emits synchronously (use `of(...)`, not `new Subject()`) unless async testing is explicitly needed

### 5. Iterative Coverage Check

After writing the initial test suite:
1. Run the tests mentally against each method's source code
2. For every branch still uncovered, add a targeted test
3. Repeat until all four coverage metrics are met
4. If a branch is genuinely unreachable (dead code, platform guard, generated code), document it in **Remaining Gaps** with the reason

### 6. Verify

After generating tests, verify:
- No duplicate `it()` descriptions within a `describe`
- All mock services provide the methods the component actually calls
- No real HTTP calls (everything mocked)
- No `fdescribe` or `fit` left in
- Tests can run independently (no order dependency)
- Mock index/count values are never `0` when the source uses a truthy check like `if (index && ...)`
- Constructor-reset fields (e.g. `obj = {}`) are populated via input arrays, not direct assignment

## OUTPUT FORMAT

### Coverage Analysis

| Method/Getter | Branches | Covered? | Test Count |
|---------------|----------|----------|------------|
| methodName    | if/else  | Yes/No   | N          |

### Generated Tests

```typescript
// Full spec file content ready to paste
```

### Run Command

```bash
npm test -- --include=src/path/to/file.spec.ts
```

### Remaining Gaps

- List any branches that are impractical to test
  (e.g., private constructors, platform-specific code)
