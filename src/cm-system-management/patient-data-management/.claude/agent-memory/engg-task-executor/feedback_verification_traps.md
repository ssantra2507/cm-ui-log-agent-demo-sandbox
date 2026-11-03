---
name: verification-traps-false-greens
description: Four ways a verification step in these repos reports success while having verified nothing, and the form that actually works
metadata:
  type: feedback
---

Do not accept an exit code as proof a verification step ran. Four traps in these two repos:

1. **Karma `--include` globs resolve relative to `main` (`src/cm-app/test.ts`), not the repo root.** A
   repo-root-relative path produces `Executed 0 of 0 SUCCESS` with **exit code 0**. The working form is
   `npm run unit-test -- --include="../cm-system-management/<feature>/<file>.spec.ts"`. Always read the
   `Executed N of N` line, never just the exit code.
2. **`dotnet build` on the *solution* fails on WiX/`MSIBuildSetup`**, unrelated to any app change. Build
   the project instead: `dotnet build "Midas.WebAPI/Midas Web API.csproj" -v q --nologo`.
3. **Grepping an Angular build log for `ERROR` over-counts.** `npm run ngdevbuild` emits many pre-existing
   `NG8113` unused-import *warnings* in other modules whose text matches naive patterns. Trust the exit
   code plus `error TS` / `[ERROR]`, and eyeball the hits.
4. **Never author TypeScript through a bash heredoc.** Apostrophes in doc prose break shell quoting and
   the file lands truncated (`unexpected EOF`). Use the Write tool.

**Why:** each of these has already produced a "verified" claim that was false — trap 1 was caught only
because 0 tests is implausible for a file with 59 of them.

**How to apply:** before reporting any gate as green, state the observed evidence (`Executed 59 of 59`,
`0 Error(s)`), not the command that produced it. See [[live-verification-needs-credentials]] for the gate
that cannot be closed at all.
