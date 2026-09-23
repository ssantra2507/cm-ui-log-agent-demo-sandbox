---
name: no-height-arithmetic-in-pdm-fragments
description: Never size a PDM tab's content with calc() against the viewport or turn on PrimeNG virtual scroll there; make the shared content area the single scroller instead
metadata:
  type: feedback
---

In `grc-cm-ui-angular`'s Patient Data Management tabs, **do not give a fragment a computed height and do
not enable PrimeNG `[scrollable]`/`scrollHeight="flex"`/`[virtualScroll]`**. Both were tried on the Record
Delete split pane and both shipped visible defects:

- `height: calc(100dvh - 26rem)` overflowed the bounded page frame and painted over the footer
  (`cm-form-footer` is forced `position: static` on this shell), so the Delete button became unclickable.
  Retuning the subtrahend is *the same defect with a new value* — the user said so explicitly.
- `scrollHeight="flex"` resolves against a definite-height ancestor. A PDM tab has none, so the viewport
  computed to zero and the grid rendered **no rows from a correct payload**. A green build and a correct
  API response both looked fine.

**The working shape:** one scroll container at the top — `.patient-data-management-content-area` with
`min-height: 0; overflow-y: auto` (copy `.system-security-content`) — and **every wrapper below it
`flex: 0 0 auto`**, never `0 1 auto`. The two differ only when free space goes negative, which is exactly
the new scrolling case: one shrinkable link absorbs the overflow, a pane sprouts its own small scrollbar,
and the page-edge scrollbar never appears. `min-height: 0` on the scroller is equally load-bearing —
without it the box refuses to shrink and the fix silently does nothing.

**Why:** `pt-explorer.component.scss` *does* use `calc(100vh - …)`, and copying it is the trap — Patient
Explorer owns its own full-screen shell and knows its chrome. A tab fragment does not. Its `p-table`s are
also both plain (`pt-explorer.component.html:81` and `:132`); check the reference before adding a scroll
flag, not after.

Also: a `min-height` on two elements meant to match does **not** equalise them — it is a floor, and the
one with taller content grows past it. Use a definite shared height. And PrimeNG's `p-highlight` colour
comes from the theme, so a reference rule that only sets geometry (`background-size`, `width`) gives you
an invisible selection when copied.

See [[live-verification-needs-credentials]] — every one of these was found by the user in the running app,
not by the build. See [[verification-traps-false-greens]].
