---
name: "create-user-story"
description: Get work Item. Read ADO work item details, analyze existing codebase, and create user stories with business-facing ACCEPTANCE CRITERIA from FUNCTIONAL REQUIREMENTS.
---

Use this template to break a feature spec into sprint-ready user stories
that are verifiable by non-technical stakeholders (QA, POs, BAs).

## INPUTS

- Get work Item - $ARGUMENTS

## INSTRUCTIONS

### Step 1: Fetch the ADO Work Item

Use `mcp__azure-devops__ado_get_bug` or equivalent to retrieve the work
item details including FUNCTIONAL REQUIREMENTS and ACCEPTANCE CRITERIA.

### Step 2: Analyze the Existing Codebase (Internal Only)

Before writing acceptance criteria, explore the relevant parts of the
codebase to understand what already exists. This informs your stories
but **does NOT appear in the output**.

**Actions to perform internally:**
1. Identify the affected feature module(s) in `src/cm-*/`
2. Read the routing file of the affected module
3. Read existing components that relate to the feature
4. Read relevant service files for existing API calls
5. Read relevant model files for existing data structures
6. Check `projects/cm-midas-api/` for available API endpoints
7. Check if similar functionality exists elsewhere that can be reused

This analysis ensures stories are realistic and achievable, but the
technical details stay with the development team — NOT in the stories.

### Step 3: Generate User Stories

Parse the FUNCTIONAL REQUIREMENTS into vertical slices. Each story
must have **business-facing acceptance criteria** written as
Given/When/Then scenarios that a non-technical person can verify.

**RULES for Acceptance Criteria:**
- Write in plain business language — no code, no component names,
  no technical jargon
- Use Given/When/Then format exclusively
- Describe WHAT the user sees and experiences, not HOW it's built
- Each criterion must be independently verifiable by clicking through
  the application
- Do NOT mention: signals, components, services, modules, routes,
  APIs, base classes, patterns, Angular, TypeScript, or any framework
  concepts

For each user story, include:

**US{N}:**
- **Title:** [feature] - short description
- **Acceptance Criteria:** (bulleted points)
  - User should be able to...
  - When X happens, Y should...
  - The button/field/screen should...
- **Story Points:** 1/2/3/5
- **Dependencies:** Other stories or external teams (in plain terms)
- **Risk:** Business or delivery risks
- **Test Plan:** Step-by-step manual verification instructions
  that a QA tester can follow

### Step 4: Validate Stories

Before finalizing, verify:
- Each story is a vertical slice deliverable independently
- Acceptance criteria can be verified without reading code
- No technical implementation details leaked into the criteria
- Test plan uses "click here, type there, verify this" language
- Story points reflect complexity from codebase analysis

### Step 5: Create in ADO

1. Create user stories in ADO with the generated details.
2. Link user stories to the original work item.

## OUTPUT FORMAT

```
## User Stories

**US1:**
- **Title:**
- **Acceptance Criteria:**
  - Bullet point 1
  - Bullet point 2
  - Bullet point 3
- **Story Points:**
- **Dependencies:**
- **Risk:**
- **Test Plan:**

**US2:**
- ...
```
