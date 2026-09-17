# Prototype → Angular — Calibration Notes

> **Read by `prototype-to-angular` during the resolution cascade.** This file
> accumulates learned React-shape → Angular-pattern mappings discovered during
> calibration runs (see the skill's Calibration phase). Each entry raises
> confidence and reduces what the approval gate has to surface, moving accuracy
> from ~75% toward ~85%+ over time.
>
> Append a row whenever a calibration diff reveals a mapping the cascade got
> wrong or resolved with low confidence. Keep entries specific to *this* repo.

## Learned mappings

| React shape (tag / prop / class / field-name cue) | Correct Angular target | Source Signal | Confidence after learning | Notes |
|----------------------------------------------------|------------------------|---------------|---------------------------|-------|
| _(seed — replace with real findings)_ `<input type="date">` or placeholder `MM/DD/YYYY` | `<cm-date formControlName="…">` | Codebase | HIGH | Never Alloy date picker |
| _(seed)_ `<table>` with `.map()` rows | `<p-table class="color-table">` in `<div class="common-grid">` | Codebase | HIGH | Never native `<table>` |
| _(seed)_ `<input type="checkbox">` | `<input type="checkbox" class="form-check-input">` in `<label class="form-check">` | Codebase | HIGH | Never `<sympl-check-box>` |

## Alloy component lookup

Resolve Alloy tags/props against the installed manifest, **not** the MCP:
`node_modules/@symplr-ux/alloy-components/docs/docs.json` (`components` array).
Rank choices by real in-app usage:
`grep -rhoE "<sympl-[a-z0-9-]+" src --include=*.html | sed 's/<//' | sort | uniq -c | sort -rn`.

## Known gaps / manual-pass items

Things a React prototype cannot convey, so the skill should stub and flag rather
than guess:

- Validation rules and error messaging (not in prototype)
- API/service wiring (out of scope by default — handlers stay stubbed)
- Complex interactions: drag-drop, custom charts, virtualised scroll
- Pixel-exact spacing — use `--sympl-spacing-*`, expect a manual visual pass

## Calibration log

| Date | Prototype used | Existing Angular equivalent | Misses folded in |
|------|----------------|-----------------------------|------------------|
| _(none yet)_ | | | |
