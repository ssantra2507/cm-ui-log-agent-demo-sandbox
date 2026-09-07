import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';

/**
 * Row builders for every grid / collection form array on the Infection Control form.
 *
 * One builder per grid, mirroring `src/cm-case-management/avoidable-denied/avoidable-denied.component.ts`.
 * Every row group carries the two controls `cm-app-grid` requires:
 *   - `FieldID` — the grid `dataKey` (`value.FieldID`)
 *   - `isNew`   — row lifecycle flag driving the add/delete button state
 *
 * Date pair ordering is enforced with the control-level `notBeforeOtherDateValidator`, which re-validates
 * off the live sibling control value at check time — no group-level date-range validator exists in
 * `CMValidators` today, and none of the other pairs on this form need one.
 */
export const EMPTY_DICT_ENTRY = { OID: 0, Code: '', Name: '' };

export class InfectionCtrlRowBuilders {
  constructor(
    private fb: UntypedFormBuilder,
    private cv: CMValidators
  ) {}

  /** Tab 1 — Reported To Agency grid */
  public Agency(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      ReportedAgency: [data?.ReportedAgency || EMPTY_DICT_ENTRY, [this.cv?.dictionaryRequiredValidator()]],
      ReportedDate: [data?.ReportedDate || '', [this.cv?.dateSyntaxValidator('Reported date')]],
    });
  }

  /** Tab 1 — Predisposing Treatment grid */
  public PredispTreatment(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Treatment: [data?.Treatment || EMPTY_DICT_ENTRY, [this.cv?.dictionaryRequiredValidator()]],
      DateTreatmentStarts: [data?.DateTreatmentStarts || '', [this.cv?.dateSyntaxValidator('Start date')]],
      DateTreatmentStops: [
        data?.DateTreatmentStops || '',
        // sentence case: 'End date' opens the message, 'start date' sits mid-sentence
        [this.cv?.dateSyntaxValidator('End date'), this.cv?.notBeforeOtherDateValidator('DateTreatmentStarts', 'start date', 'End date')],
      ],
      TreatmentTotalDays: [data?.TreatmentTotalDays ?? ''],
    });
  }

  /** Tab 2 — Surgery Procedure grid (rows arrive from the linked surgery, or via the grid's own Add button).
   *  `Procedure` carries no required validator — legacy `grdProcedures` ships `EmptyRowsIgnore = True`, and a
   *  row with no procedure picked is never meaningful data (Attribution alone identifies nothing), so it must
   *  never block Save either way; `cleanUpForm()`'s `dropEmptyProcedureRows()` drops it before it is posted,
   *  regardless of whether Attribution was left checked. */
  public Procedures(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Procedure: [data?.Procedure || EMPTY_DICT_ENTRY],
      NnisRiskFactor: [data?.NnisRiskFactor ?? ''],
      // Boolean, not '' — sympl-check-box binds `checked` as an HTML attribute, so an empty-string
      // control value still leaves the attribute PRESENT and renders the box checked (a boolean attr
      // cares only about presence, not content). A brand-new row (isNew, no InfectionAttribution key)
      // must default to unchecked, matching legacy's grid, which seeds a new row's boolean column False.
      InfectionAttribution: [data?.InfectionAttribution ?? false],
    });
  }

  /** Tab 2 — Encounter Procedure grid. Same `EmptyRowsIgnore` shape as Procedures above — legacy
   *  `grdEncounterProcedures` carries the identical grid properties. */
  public EncounterProcedures(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Procedure: [data?.Procedure || EMPTY_DICT_ENTRY],
      NhsnScore: [data?.NhsnScore ?? ''],
      // See InfectionAttribution above — must be a real boolean, not ''.
      ProcedureAttribution: [data?.ProcedureAttribution ?? false],
    });
  }

  /** Tab 3 — Organism master grid */
  public Organisms(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Organism: [data?.Organism || EMPTY_DICT_ENTRY, [this.cv?.dictionaryRequiredValidator()]],
      Method: [data?.Method || EMPTY_DICT_ENTRY],
      IsolationType: [data?.IsolationType || EMPTY_DICT_ENTRY],
      // `Results` is a hidden dictionary link (DictTerm), not free text — it carries the OID of the
      // microbiology result row this organism was imported from. Never validate it as a string.
      Results: [data?.Results || EMPTY_DICT_ENTRY],
      // Seeded from `data.Sensitivities` (e.g. a microbiology import's Lab Antimicrobial rows,
      // InfectionCtrl.vb:3457-3468) rather than always starting empty — organisms.component.ts's own
      // populateOrganisms() rebuilds this per row from theModel the same way once the form reloads, but
      // a row pushed directly onto the live FormArray (addOrganismFromMicroResult) has no other chance
      // to carry its sensitivities across.
      Sensitivities: this.fb.array((data?.Sensitivities || []).map((s, i: number) => this.Sensitivities(s, i))),
    });
  }

  /** Tab 3 — Lab Antimicrobial / Sensitivity detail rows of the selected organism */
  public Sensitivities(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      LabAntimicrobial: [data?.LabAntimicrobial || EMPTY_DICT_ENTRY, [this.cv?.dictionaryRequiredValidator()]],
      Sensitivity: [data?.Sensitivity || EMPTY_DICT_ENTRY],
    });
  }

  /** Tab 3 — Antimicrobial grid */
  public Antimicrobials(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Antimicrobial: [data?.Antimicrobial || EMPTY_DICT_ENTRY, [this.cv?.dictionaryRequiredValidator()]],
      DateAntimicrobialStarts: [data?.DateAntimicrobialStarts || '', [this.cv?.dateSyntaxValidator('Start Date')]],
      DateAntimicrobialStops: [
        data?.DateAntimicrobialStops || '',
        [
          this.cv?.dateSyntaxValidator('Stop Date'),
          this.cv?.notBeforeOtherDateValidator('DateAntimicrobialStarts', 'Start Date', 'Stop Date'),
        ],
      ],
      AntimicrobialDose: [data?.AntimicrobialDose || '', [this.cv?.noInvalidCacheCharacters(), Validators.maxLength(80)]],
      AntimicrobialRoute: [data?.AntimicrobialRoute || EMPTY_DICT_ENTRY],
    });
  }

  /** Tab 3 — Isolation Type grid */
  public Isolations(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      IsolationType: [data?.IsolationType || EMPTY_DICT_ENTRY, [this.cv?.dictionaryRequiredValidator()]],
      DateIsolationStarts: [data?.DateIsolationStarts || '', [this.cv?.dateSyntaxValidator('Start Date')]],
      DateIsolationStops: [
        data?.DateIsolationStops || '',
        [
          this.cv?.dateSyntaxValidator('Stop Date'),
          this.cv?.notBeforeOtherDateValidator('DateIsolationStarts', 'Start Date', 'Stop Date'),
        ],
      ],
    });
  }

  /** Tab 4 — Preoperative Antimicrobial grid */
  public PreopAntimicrobials(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      PreopAntimicrobial: [data?.PreopAntimicrobial || EMPTY_DICT_ENTRY, [this.cv?.dictionaryRequiredValidator()]],
      PreopAntimicrobialDateGiven: [
        data?.PreopAntimicrobialDateGiven || '',
        [this.cv?.dateSyntaxValidator('Date Given')],
      ],
      PreopAntimicrobialTimeGiven: [data?.PreopAntimicrobialTimeGiven || '', [this.cv?.validateTime()]],
      PreopAntimicrobialDose: [
        data?.PreopAntimicrobialDose || '',
        [this.cv?.noInvalidCacheCharacters(), Validators.maxLength(80)],
      ],
      PreopAntimicrobialRoute: [data?.PreopAntimicrobialRoute || EMPTY_DICT_ENTRY],
    });
  }

  /** Tab 4 — Risk Factor collection (single dictionary column) */
  public RiskFactors(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Factor: [data?.Factor || EMPTY_DICT_ENTRY],
    });
  }

  /** Tab 4 — Diagnostic collection (single dictionary column) */
  public Diagnostics(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Diagnostic: [data?.Diagnostic || EMPTY_DICT_ENTRY],
    });
  }

  /** Tab 4 — Implant collection (single dictionary column) */
  public Implants(data?, index?: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? ''],
      Implant: [data?.Implant || EMPTY_DICT_ENTRY],
    });
  }
}
