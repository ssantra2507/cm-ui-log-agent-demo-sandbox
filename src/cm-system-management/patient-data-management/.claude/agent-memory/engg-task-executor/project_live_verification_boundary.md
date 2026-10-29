---
name: live-verification-needs-credentials
description: Browser verification of grc-cm-ui-angular stops at a login wall; this agent has no credentials, so runtime claims must be marked unverified
metadata:
  type: project
---

`playwright-cli` can reach the Angular dev server (`http://localhost:4200`, title "Care Management") but
the first screen is a **User ID / Password sign-in**, and no credentials are available to this agent. The
WebAPI on `https://localhost:44389` also did not answer a `curl` probe even while the browser app worked.
A first `playwright-cli open` may fail with *Browser "chrome-for-testing" is not installed* —
`playwright-cli install-browser chrome-for-testing` fixes that, and is worth doing since reaching the login
screen at least proves the app is up.

**Why:** the user verifies these tabs themselves in the running app and reports what they see, so the
division of labour is: this agent proves the code compiles and the contracts match; the user proves the
behaviour. Presenting a static finding as an observed one has already caused a wrong diagnosis to be
handed back.

**How to apply:** never write "verified in the browser" without an actual snapshot. Instead, name the exact
navigation path, the record, and the expected result so the user's own pass is cheap — and mark the task
⚠️ partially done. See [[verification-traps-false-greens]] and [[pdm-record-delete-execution]].
