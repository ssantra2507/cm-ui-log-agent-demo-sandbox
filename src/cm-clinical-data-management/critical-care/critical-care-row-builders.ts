import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { CriticalCareMonitors, CriticalCareSupports } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';

/**
 * Row builders for the two Critical Care grid form arrays (Support Systems, Monitors).
 *
 * There are deliberately NO builders for `Consultants` / `AdmissionReasons` — those two collections are
 * rendered by `cm-dictionarymultr`, which builds its own rows from its `templateItem` input (D-10).
 *
 * `isNew` is REQUIRED on every row and is NOT a model field. cm-app-grid reads it UNGUARDED
 * (`grid.component.ts` does `formGroup.get('isNew').value !== true`), so a row missing the control
 * throws. `FieldID` is the grid's `dataKey` for expand/collapse tracking. Both are stripped before the
 * POST (`clearEmptyArrays(..., ['isNew','FieldID'])`).
 *
 * Date-pair ordering uses the CONTROL-level `notAfterOtherDateValidator` / `notBeforeOtherDateValidator`
 * pairing, not a group-level validator: `startNotAfterEndValidator` does not exist in this branch's
 * `validators.ts`, and the control-level pairing is the mechanism this grid family already ships
 * (avoidable-denied.component.ts:400-411) with matching messages in `Utilities.validationError`
 * (`dateAfterEvent` / `dateBeforeEvent`). Because a control-level validator only re-runs when its OWN
 * control changes, the sibling is force-revalidated in the tab's date-change handler — otherwise the
 * stale half of the pair keeps a resolved error on screen.
 */

/** Empty dictionary sentinel — legacy's "no selection" is OID 0, which is why the mandatory
 * dictionary columns use dictionaryRequiredValidator() rather than Validators.required. */
const emptyDictTerm = () => ({ OID: 0, Code: '', Name: '' });

/** buildSupportRow — a row of the Support Systems grid (CriticalCare_Supports).
 *
 * Mandatory columns: `Support` + `SupportStartDate` are legacy grid `IsMandatory = True`
 * (CriticalCare.resx grdSupports.ColumnProperties, enforced by CheckMandatoryColumns,
 * CriticalCare.vb:1294). `SupportEndDate` is required by the DESIGN's asterisk (D-9, user-directed
 * 2026-08-13) — legacy has it optional.
 *
 * `SupportTotalDays` is built `disabled: true` (legacy MakeControlReadOnly) but IS persisted
 * (ServerClasses.vb:950) — getRawValue() serialises disabled controls, so recomputeSupportDays() must
 * setValue it or it posts '' forever (CF-018). Per D-9 it carries NO blocking validator: it is
 * unsatisfiable by the user by construction.
 */
export const buildSupportRow = (
  fb: UntypedFormBuilder,
  cv: CMValidators,
  row?: CriticalCareSupports,
  fieldId: number = 0
): UntypedFormGroup => {
  return fb.group({
    FieldID: [fieldId],
    Support: [row?.Support ?? emptyDictTerm(), [cv.dictionaryRequiredValidator()]],
    SupportStartDate: [
      row?.SupportStartDate ?? '',
      [
        Validators.required,
        cv.dateSyntaxValidator('Start Date'),
        cv.notAfterOtherDateValidator('SupportEndDate', 'End Date', 'Start Date'),
      ],
    ],
    SupportEndDate: [
      row?.SupportEndDate ?? '',
      [
        // D-9: design-required. Legacy has End Date optional.
        Validators.required,
        cv.dateSyntaxValidator('End Date'),
        cv.notBeforeOtherDateValidator('SupportStartDate', 'Start Date', 'End Date'),
      ],
    ],
    SupportTotalDays: [{ value: row?.SupportTotalDays ?? '', disabled: true }],
    isNew: [row ? false : true],
  });
};

/** buildMonitorRow — a row of the Monitors grid (CriticalCare_Monitors). Structurally identical to
 * buildSupportRow with Monitor* control names; the legacy validation handler is literally shared
 * (`Handles grdSupports.BeforeColUpdate, grdMonitors.BeforeColUpdate`, CriticalCare.vb:1423).
 * `MonitorTotalDays` is persisted at ServerClasses.vb:942 — same CF-018 obligation. */
export const buildMonitorRow = (
  fb: UntypedFormBuilder,
  cv: CMValidators,
  row?: CriticalCareMonitors,
  fieldId: number = 0
): UntypedFormGroup => {
  return fb.group({
    FieldID: [fieldId],
    Monitor: [row?.Monitor ?? emptyDictTerm(), [cv.dictionaryRequiredValidator()]],
    MonitorStartDate: [
      row?.MonitorStartDate ?? '',
      [
        Validators.required,
        cv.dateSyntaxValidator('Start Date'),
        cv.notAfterOtherDateValidator('MonitorEndDate', 'End Date', 'Start Date'),
      ],
    ],
    MonitorEndDate: [
      row?.MonitorEndDate ?? '',
      [
        // D-9: design-required. Legacy has End Date optional.
        Validators.required,
        cv.dateSyntaxValidator('End Date'),
        cv.notBeforeOtherDateValidator('MonitorStartDate', 'Start Date', 'End Date'),
      ],
    ],
    MonitorTotalDays: [{ value: row?.MonitorTotalDays ?? '', disabled: true }],
    isNew: [row ? false : true],
  });
};

/**
 * criticalCareDateLOS — a faithful port of legacy `DateLOS` (`Utilities/Utilities.vb:429-447`), which is
 * what BOTH computed values on this form are calculated with (`txtLOS` and the grids' `Total Days`).
 *
 * DELIBERATELY NOT `Utilities.calculateDays()`. The shared helper diverges from `DateLOS` on two inputs,
 * and both write a value legacy would have stored differently:
 *
 *   | input                   | legacy DateLOS | Utilities.calculateDays |
 *   |-------------------------|----------------|-------------------------|
 *   | same day (start = end)  | 1              | 0                       |
 *   | end BEFORE start        | 0 (clamped)    | a NEGATIVE number       |
 *
 * The same-day case is entirely legal and reachable (admitted and discharged on one day), so using the
 * shared helper would silently store `0` where every legacy record holds `1`. The inverted case is now
 * blocked by validation, but legacy clamps rather than storing a negative, so it is clamped here too.
 *
 * Day counting is done on UTC-normalised date parts rather than a raw millisecond subtraction, so a
 * daylight-saving boundary inside the range cannot turn 24h into 23h and truncate a day away. Legacy is
 * immune to that by construction (it subtracts .NET `Date` values), and this must match it.
 *
 * Returns a STRING because legacy persists both fields as `String`, and `''` — not `0`, not null — is
 * legacy's empty state (`DaysCalc` :1403, and both LOS handlers :1512 / :1532).
 */
export const criticalCareDateLOS = (start: string, end: string): string => {
  if (!start || !end) return '';
  const dtStart = new Date(start);
  const dtEnd = new Date(end);
  if (isNaN(dtStart.getTime()) || isNaN(dtEnd.getTime())) return '';
  const ONE_DAY = 1000 * 60 * 60 * 24;
  const datePart = (d: Date): number => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  let los = Math.round((datePart(dtEnd) - datePart(dtStart)) / ONE_DAY);
  if (los === 0) los = 1; // legacy: same day => LOS 1
  if (los < 0) los = 0; // legacy: end before start => 0, never negative
  return String(los);
};

/**
 * recomputeRowDays — CF-018 for a grid row. Legacy DaysCalc (CriticalCare.vb:1396-1418):
 *   Start empty            -> ''            (the row shows nothing, and '' is legacy's empty state)
 *   End empty              -> Start..TODAY  ("if no end date, assume today", :1405-1408)
 *   both populated         -> Start..End
 *
 * Called ONLY from a date-edit handler, never on load (D-14): recomputing on load would silently rewrite
 * every open-ended row's stored value on every visit, because the "assume today" branch is not stable
 * across days. `{ emitEvent: false }` keeps the write from re-entering the subscription that fired it.
 */
export const recomputeRowDays = (
  row: UntypedFormGroup,
  startControl: string,
  endControl: string,
  totalControl: string
): void => {
  const start = (row?.get(startControl)?.value as string) ?? '';
  const end = (row?.get(endControl)?.value as string) ?? '';
  // Legacy substitutes TODAY for an empty End Date on the GRIDS only (the root LOS blanks instead).
  const resolvedEnd = end || new Date().toString();
  const days = start ? criticalCareDateLOS(start, resolvedEnd) : '';
  row?.get(totalControl)?.setValue(days, { emitEvent: false });
};
