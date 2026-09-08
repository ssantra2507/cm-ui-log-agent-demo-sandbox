---
name: "implement-it"
description: "Turn a user story into a concrete plan, skeletons, and tests"
---

Use this template to turn a user story into a concrete plan, skeletons, and tests.

## INPUTS

- Ticket - the user story or ticket to implement
- (optional) Non-functional requirements
- (optional) Acceptance criteria
- (optional) Code - existing code context

## FIGMA INTEGRATION (MANDATORY — run before planning)

Before producing any plan, scan the ticket description, acceptance
criteria, and any attachments for a Figma URL matching:
  `https://www.figma.com/design/...`

**If a Figma URL is found:**
1. Invoke the `figma-to-angular` skill with that URL as the argument.
2. Wait for `figma-to-angular` to complete Phases 1–2b
   (design context + Figma vs code diff) before continuing.
3. Carry all decisions from `figma-to-angular` Phase 2b into this
   plan — do NOT duplicate the diff questions; reference the answers.
4. In the Step-by-step plan below, replace the generic "Frontend"
   step with the concrete file list and change set produced by
   `figma-to-angular` Phase 5.
5. Do NOT proceed past Phase 2b of `figma-to-angular` without user
   answers to all ⚠️ / ➕ / ➖ differences.

**If no Figma URL is found:**
State clearly: "No Figma link found in this story — proceeding with
code-only analysis." Then continue with the standard instructions
below.

## INSTRUCTIONS

1. Extract goals, actors, and constraints from the ticket.
2. Make explicit assumptions and edge cases.
3. Produce a step-by-step plan across affected layers:
   - Frontend — driven by figma-to-angular output when a Figma
     URL is present; otherwise derived from ticket description
   - APIs (backend services)
   - Integrations (messaging, external services)
   - Data (databases, data warehouses, ETL)
   - Authentication/authorization systems
4. Provide key code skeletons and interface contracts.
5. Define tests to add (unit, integration, e2e).
6. Include rollout, feature flag, and observability plan.
7. Keep lines ≤80 chars.

## OUTPUT FORMAT

### Story summary

- **Goal:**
- **Users:**
- **Success criteria:**

### Assumptions & constraints

- ...

### Step-by-step plan

1. ...
2. ...

### Architecture impact

- **Modules/services:**
- **Events/messaging:**
- **Schemas/migrations:**

### API & model contracts (sketch)

### Key code skeletons

- **Components/services:**
- **Workers/consumers:**
- **Repositories/queries:**

### Tests to add

- **Unit:**
- **Integration:**
- **e2e:**
- **Property/fuzz:**
- **Load:**

### Rollout & safety

- **Feature flag:**
- **Backward compatibility:**
- **Metrics/logs/traces:**
- **Runbook:**

### Risks & mitigations

- ...

### Definition of done

- ...
