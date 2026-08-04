---
name: angular-verification-traps
description: Why a green ng build proves little in grc-cm-ui-angular, and the four silent traps that survived it during 7.7-QM-Neonatal
metadata:
  type: project
---

A green Angular build is the **floor, not a check** in this repo, and four specific traps pass it silently.

**Why:** `tsconfig.json` sets `strict: false`, `strictTemplates: false`, `fullTemplateTypeCheck: false`,
`strictInjectionParameters: false`. A template that references a component member which does not exist
**compiles with no error**. During execution of `engg-tasks/7.7-QM-Neonatal.md`, seven defects were found
*after* the first green build; two were silent data-loss / security-shaped.

**How to apply:** after `npm run ngdevbuild` succeeds, still do these by hand:
1. **Audit every template member reference** against the component class (33 of them on Neonatal). The build will not do it for you.
2. **`isInquiryMode` is only ever assigned inside `ModuleComponent.setInquiryMode()`.** `beforeOnInit()` does not set it, and on a **pill restore** `loadTheData()` (hence `setInquiryMode()`) does not re-run at all. A form that never calls it renders fully editable in its `*I` inquiry function; a form that calls it only on load loses read-only on restore. Re-apply in `assignDataFromStorage()`.
3. **`[disabled]` on a `formControlName` element is inert** — Angular's setter body is only a `console.warn`. Disabling must go through the `FormControl` (`theForm.disable()`); Alloy's `ValueAccessor.setDisabledState` honours that.
4. **`CommonPropertiesService` in the `ModuleComponent` `super(...)` tail is `@Optional()`** — passing `null` makes `cptCopyright$` `undefined` and silently drops the footer CPT notice. Forward the real service.

Repo-wide `npm run lint` is **not** a usable pass/fail gate (pre-existing violations everywhere) — run
`npx eslint` on the changed files only.

Two more environment facts that bite every task here: the WebAPI **`.sln` cannot build** (pre-existing WiX v3.11
gap in `MSIBuildSetup\CMMessageConsumerSetup.wixproj` — build the `.csproj` instead), and
**`projects/cm-midas-api` cannot be regenerated** (`./build.bat` needs `java` on PATH plus a live WebAPI serving
`/swagger/v1/swagger.json`). When it can't be regenerated, put the HTTP calls in the `src/cm-services/**` wrapper
with a hand-written `*.types.ts` mirroring the generated call shape — never hand-edit the generated folder, never
fake a generated service, and flag it as a gap to delete after the next regeneration.
