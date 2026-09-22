import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';

/**
 * Row builders for the four grid form-arrays on the Surgery form.
 *
 * One builder per grid, keyed by the form-array name so `cm-app-grid`'s add-row bridge can look it
 * up: `pTableParam.id === form-array name === method name here` (grid contract). Every row group
 * carries the two controls the shared grid requires:
 *   - `FieldID` — the grid `dataKey` (`value.FieldID`)
 *   - `isNew`   — row lifecycle flag driving the add/delete button state
 *
 * Shape mirrors `src/cm-infection-control/infection-ctrl/infection-ctrl-row-builders.ts`, with three
 * deliberate divergences from that sibling:
 *   1. NO `dictionaryRequiredValidator()` on either procedure grid — legacy Surgery marks no
 *      procedure column mandatory (`Surgery.resx`); Infection Control does, and inheriting it would
 *      invent a rule (`common-validator-pattern.md` §0).
 *   2. `ProcedureAttribution` / `InfectionAttribution` are seeded as `boolean` (`?? false`, not
 *      `?? ''`) and are NEVER written by this screen — no column is rendered and nothing calls
 *      `setValue` on them, so a save echoes back exactly what the GET returned (divergence D-4).
 *      Legacy Surgery's `CellOIDValue(2, e.Row) = MidasObj.CurrentUser.OID` stamp is discarded by
 *      the CheckBox-column marshaller (`MGrid.vb:4053` reads `BooleanValue`), so it persists
 *      nothing. The field belongs to Infection Control.
 *   3. `Name` is CONDITIONALLY mandatory on the staff grids — it is required only when the sibling
 *      Position column holds a value (`conditionallyRequired([<Position>], 'Name')`). A row with
 *      neither field set stays valid so new rows open freely; a row with a Position but no Name
 *      blocks the save (gated on `submittedInvalid`, per common-validator-pattern.md).
 */
export const EMPTY_DICT_ENTRY = { OID: 0, Code: '', Name: '' };

export class SurgeryRowBuilders {
  constructor(private fb: UntypedFormBuilder, private cv: CMValidators) {}

  /** General tab — Surgery Procedures grid (`Surgery.Procedures`).
   *  `NnisRiskFactor` is the computed-and-PERSISTED NHSN score (scored with `IsICD9: false`); it is
   *  a real control precisely because the save payload reads it (CF-018) — never display-only.
   */
  public Procedures(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Procedure: [data?.Procedure || EMPTY_DICT_ENTRY],
      NnisRiskFactor: [data?.NnisRiskFactor ?? ''],
      // round-tripped untouched — see divergence D-4 in the class comment
      InfectionAttribution: [data?.InfectionAttribution ?? false],
    });
  }

  /** General tab — Encounter Procedures grid (`Surgery.EncounterProcedures`).
   *  `Procedure` draws from the session-scoped lookup built by `SurgBuildProcedureDictLU`, not a
   *  static term set. `NhsnScore` is the computed-and-PERSISTED score (scored with `IsICD9: true`).
   */
  public EncounterProcedures(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Procedure: [data?.Procedure || EMPTY_DICT_ENTRY],
      NhsnScore: [data?.NhsnScore ?? ''],
      // round-tripped untouched — see divergence D-4 in the class comment
      ProcedureAttribution: [data?.ProcedureAttribution ?? false],
    });
  }

  /** Staff tab — Other Surgical Team Members grid (`Surgery.SurgTeam`; legacy "Assistant Surgeons"). */
  public SurgTeam(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      // Name required only when the sibling Position is populated (conditionally mandatory).
      Physician: [data?.Physician || EMPTY_DICT_ENTRY, this.cv.conditionallyRequired(['PhysPosition'], 'Name')],
      PhysPosition: [data?.PhysPosition || EMPTY_DICT_ENTRY],
    });
  }

  /** Staff tab — Hospital Staff grid (`Surgery.HospSupport`; legacy "Hospital Support").
   *  `Employee` draws from term set `Employees_7` — a different dictionary from `SurgTeam`'s
   *  `Physician` (`Providers_1`), which is why the shared staff-grid child takes control names as inputs.
   */
  public HospSupport(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      // Name required only when the sibling Position is populated (conditionally mandatory).
      Employee: [data?.Employee || EMPTY_DICT_ENTRY, this.cv.conditionallyRequired(['EmplPosition'], 'Name')],
      EmplPosition: [data?.EmplPosition || EMPTY_DICT_ENTRY],
    });
  }
}
