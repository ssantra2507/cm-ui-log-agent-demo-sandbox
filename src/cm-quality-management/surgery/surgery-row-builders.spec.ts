import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';

import { CMValidators } from 'src/cm-core/classes/validators';
import { EMPTY_DICT_ENTRY, SurgeryRowBuilders } from './surgery-row-builders';

/**
 * Row builders for the four Surgery grid form-arrays.
 *
 * The behaviours under test are the three divergences the builder file documents:
 *   1. NO dictionaryRequiredValidator on either procedure grid (legacy Surgery marks no procedure
 *      column mandatory) — a row with an empty Procedure must stay VALID.
 *   2. `ProcedureAttribution` / `InfectionAttribution` are seeded as booleans and round-tripped
 *      untouched (divergence D-4).
 *   3. `Name` is CONDITIONALLY mandatory on both staff grids — invalid only when the sibling
 *      Position holds a value.
 */
describe('SurgeryRowBuilders', () => {
  let fb: UntypedFormBuilder;
  let cv: CMValidators;
  let builders: SurgeryRowBuilders;

  const dictTerm = (OID: number, Code = 'C', Name = 'N') => ({ OID, Code, Name });

  beforeEach(() => {
    fb = new UntypedFormBuilder();
    cv = new CMValidators();
    builders = new SurgeryRowBuilders(fb, cv);
  });

  // === EMPTY_DICT_ENTRY ===
  describe('EMPTY_DICT_ENTRY', () => {
    // Verifies the shared empty-dictionary sentinel the grids reset a cleared cell to.
    it('should be a zero-OID dictionary term', () => {
      expect(EMPTY_DICT_ENTRY).toEqual({ OID: 0, Code: '', Name: '' });
    });
  });

  // === Procedures (Surgery Procedures grid) ===
  describe('Procedures', () => {
    // Verifies every control the grid contract and the save payload require exists.
    it('should build a row group with the grid-contract and payload controls', () => {
      const row = builders.Procedures(undefined, 0);

      expect(row instanceof UntypedFormGroup).toBeTrue();
      expect(Object.keys(row.controls).sort()).toEqual(
        ['FieldID', 'InfectionAttribution', 'NnisRiskFactor', 'Procedure', 'isNew'].sort()
      );
    });

    // Verifies FieldID (the grid dataKey) takes the supplied index.
    it('should set FieldID from the index argument', () => {
      expect(builders.Procedures(undefined, 3).get('FieldID').value).toBe(3);
    });

    // Verifies index 0 lands as 0, not '' — `index ?? ''` must not treat 0 as absent.
    it('should set FieldID to 0 when the index is 0', () => {
      expect(builders.Procedures(undefined, 0).get('FieldID').value).toBe(0);
    });

    // Verifies the nullish fallback when no index is supplied.
    it("should default FieldID to '' when no index is supplied", () => {
      expect(builders.Procedures().get('FieldID').value).toBe('');
    });

    // Verifies the row-lifecycle flag the add/delete button state reads.
    it('should carry the isNew flag through from data', () => {
      expect(builders.Procedures({ isNew: true }, 0).get('isNew').value).toBeTrue();
      expect(builders.Procedures({}, 0).get('isNew').value).toBe('');
    });

    // Verifies a loaded row patches its dictionary term rather than the empty sentinel.
    it('should seed Procedure from data when present', () => {
      const term = dictTerm(42, 'P42', 'Appendectomy');
      expect(builders.Procedures({ Procedure: term }, 0).get('Procedure').value).toEqual(term);
    });

    // Verifies the `|| EMPTY_DICT_ENTRY` fallback for a new/blank row.
    it('should seed Procedure with the empty dictionary entry when data has none', () => {
      expect(builders.Procedures({}, 0).get('Procedure').value).toEqual(EMPTY_DICT_ENTRY);
    });

    // Verifies the PERSISTED computed NHSN score is a real control the save payload can read (CF-018).
    it('should seed NnisRiskFactor from data and default it to an empty string', () => {
      expect(builders.Procedures({ NnisRiskFactor: '2' }, 0).get('NnisRiskFactor').value).toBe('2');
      expect(builders.Procedures({}, 0).get('NnisRiskFactor').value).toBe('');
    });

    // Verifies divergence D-4 — InfectionAttribution is a boolean, round-tripped untouched.
    it('should round-trip InfectionAttribution as a boolean defaulting to false', () => {
      expect(builders.Procedures({ InfectionAttribution: true }, 0).get('InfectionAttribution').value).toBeTrue();
      expect(builders.Procedures({}, 0).get('InfectionAttribution').value).toBeFalse();
    });

    // Verifies divergence 1 — no dictionaryRequiredValidator, so an empty Procedure stays valid.
    it('should stay valid with an empty Procedure (no mandatory procedure column in legacy)', () => {
      expect(builders.Procedures({}, 0).valid).toBeTrue();
    });
  });

  // === EncounterProcedures ===
  describe('EncounterProcedures', () => {
    // Verifies the control set — score control is NhsnScore here, not NnisRiskFactor.
    it('should build a row group with NhsnScore and ProcedureAttribution', () => {
      const row = builders.EncounterProcedures(undefined, 1);

      expect(Object.keys(row.controls).sort()).toEqual(
        ['FieldID', 'NhsnScore', 'Procedure', 'ProcedureAttribution', 'isNew'].sort()
      );
      expect(row.get('FieldID').value).toBe(1);
    });

    // Verifies the session-built lookup value round-trips, and the empty fallback.
    it('should seed Procedure from data or fall back to the empty dictionary entry', () => {
      const term = dictTerm(7, 'E7', 'Coded procedure');
      expect(builders.EncounterProcedures({ Procedure: term }, 0).get('Procedure').value).toEqual(term);
      expect(builders.EncounterProcedures({}, 0).get('Procedure').value).toEqual(EMPTY_DICT_ENTRY);
    });

    // Verifies the PERSISTED ICD9-scored NHSN control.
    it('should seed NhsnScore from data and default it to an empty string', () => {
      expect(builders.EncounterProcedures({ NhsnScore: '1' }, 0).get('NhsnScore').value).toBe('1');
      expect(builders.EncounterProcedures({}, 0).get('NhsnScore').value).toBe('');
    });

    // Verifies divergence D-4 — the Infection-Control-owned boolean is preserved, never invented.
    it('should round-trip ProcedureAttribution as a boolean defaulting to false', () => {
      expect(builders.EncounterProcedures({ ProcedureAttribution: true }, 0).get('ProcedureAttribution').value).toBeTrue();
      expect(builders.EncounterProcedures({}, 0).get('ProcedureAttribution').value).toBeFalse();
    });

    // Verifies isNew / FieldID defaults on this grid too.
    it("should default isNew and FieldID to '' when nothing is supplied", () => {
      const row = builders.EncounterProcedures();
      expect(row.get('isNew').value).toBe('');
      expect(row.get('FieldID').value).toBe('');
    });

    // Verifies divergence 1 — no mandatory procedure column.
    it('should stay valid with an empty Procedure', () => {
      expect(builders.EncounterProcedures({}, 0).valid).toBeTrue();
    });
  });

  // === SurgTeam (Other Surgical Team Members) ===
  describe('SurgTeam', () => {
    // Verifies the SurgTeam control names (Physician / PhysPosition).
    it('should build a row group with Physician and PhysPosition', () => {
      const row = builders.SurgTeam(undefined, 0);

      expect(Object.keys(row.controls).sort()).toEqual(
        ['FieldID', 'PhysPosition', 'Physician', 'isNew'].sort()
      );
    });

    // Verifies divergence 3 — a fully-empty row stays valid so new rows open freely.
    it('should stay valid when both Physician and PhysPosition are empty', () => {
      const row = builders.SurgTeam({}, 0);

      expect(row.get('Physician').valid).toBeTrue();
      expect(row.valid).toBeTrue();
    });

    // Verifies divergence 3 — Name becomes required once the sibling Position holds a value.
    // `conditionallyRequired` reads `control.parent`, which is not attached yet while fb.group()
    // is constructing the children, so the error only materializes on the next revalidation —
    // exactly what the save path does via `updateFormValidity(this.surgeryForm)`.
    it('should make Physician invalid when PhysPosition is populated but Physician is not', () => {
      const row = builders.SurgTeam({ PhysPosition: dictTerm(9, 'POS', 'Assistant') }, 0);
      row.get('Physician').updateValueAndValidity();

      expect(row.get('Physician').valid).toBeFalse();
      expect(row.get('Physician').errors).toEqual({ conditionallyRequired: true, fieldDisplayName: 'Name' });
    });

    // Verifies the construction-time state that follows from the parent-less first validation pass:
    // a row built with a Position but no Name reports no error until it is revalidated.
    it('should report no Physician error at construction time before revalidation', () => {
      const row = builders.SurgTeam({ PhysPosition: dictTerm(9, 'POS', 'Assistant') }, 0);

      expect(row.get('Physician').errors).toBeNull();
    });

    // Verifies the row becomes valid again once the Name is supplied.
    it('should be valid when both Physician and PhysPosition are populated', () => {
      const row = builders.SurgTeam(
        { Physician: dictTerm(5, 'DR', 'Doe'), PhysPosition: dictTerm(9, 'POS', 'Assistant') },
        0
      );

      expect(row.valid).toBeTrue();
    });

    // Verifies a populated Name with no Position is allowed (Position is optional in legacy).
    it('should be valid with a Physician and no PhysPosition', () => {
      const row = builders.SurgTeam({ Physician: dictTerm(5, 'DR', 'Doe') }, 0);

      expect(row.valid).toBeTrue();
    });

    // Verifies the validator re-evaluates when the sibling changes after construction.
    it('should re-evaluate Physician when PhysPosition is set after construction', () => {
      const row = builders.SurgTeam({}, 0);
      expect(row.get('Physician').valid).toBeTrue();

      row.get('PhysPosition').setValue(dictTerm(9, 'POS', 'Assistant'));
      row.get('Physician').updateValueAndValidity();

      expect(row.get('Physician').valid).toBeFalse();
    });

    // Verifies the empty sentinel fallback on both dictionary columns.
    it('should seed both dictionary columns with the empty entry when data has none', () => {
      const row = builders.SurgTeam(undefined, 0);

      expect(row.get('Physician').value).toEqual(EMPTY_DICT_ENTRY);
      expect(row.get('PhysPosition').value).toEqual(EMPTY_DICT_ENTRY);
    });
  });

  // === HospSupport (Hospital Staff) ===
  describe('HospSupport', () => {
    // Verifies the HospSupport control names (Employee / EmplPosition) — a different dictionary
    // pair from SurgTeam, which is why the shared staff grid takes control names as inputs.
    it('should build a row group with Employee and EmplPosition', () => {
      const row = builders.HospSupport(undefined, 2);

      expect(Object.keys(row.controls).sort()).toEqual(
        ['EmplPosition', 'Employee', 'FieldID', 'isNew'].sort()
      );
      expect(row.get('FieldID').value).toBe(2);
    });

    // Verifies divergence 3 on this grid — an empty row stays valid.
    it('should stay valid when both Employee and EmplPosition are empty', () => {
      expect(builders.HospSupport({}, 0).valid).toBeTrue();
    });

    // Verifies Name becomes required once Position is populated (after revalidation — see the
    // SurgTeam note on why the parent is not attached during fb.group() construction).
    it('should make Employee invalid when EmplPosition is populated but Employee is not', () => {
      const row = builders.HospSupport({ EmplPosition: dictTerm(9, 'POS', 'Tech') }, 0);
      row.get('Employee').updateValueAndValidity();

      expect(row.get('Employee').valid).toBeFalse();
      expect(row.get('Employee').errors).toEqual({ conditionallyRequired: true, fieldDisplayName: 'Name' });
    });

    // Verifies a fully-populated row is valid.
    it('should be valid when both Employee and EmplPosition are populated', () => {
      const row = builders.HospSupport(
        { Employee: dictTerm(3, 'EMP', 'Smith'), EmplPosition: dictTerm(9, 'POS', 'Tech') },
        0
      );

      expect(row.valid).toBeTrue();
    });

    // Verifies the empty sentinel fallback.
    it('should seed both dictionary columns with the empty entry when data has none', () => {
      const row = builders.HospSupport(undefined, 0);

      expect(row.get('Employee').value).toEqual(EMPTY_DICT_ENTRY);
      expect(row.get('EmplPosition').value).toEqual(EMPTY_DICT_ENTRY);
    });
  });

  // === Grid add-row bridge contract ===
  describe('grid add-row bridge', () => {
    // Verifies each form-array name resolves to a builder method of the same name — the contract
    // `pTableParam.id === form-array name === method name` the cm-app-grid bridge relies on.
    it('should expose one builder method per form-array name', () => {
      for (const name of ['Procedures', 'EncounterProcedures', 'SurgTeam', 'HospSupport']) {
        expect(typeof builders[name]).toBe('function');
        expect(builders[name]({ isNew: true }, 0) instanceof UntypedFormGroup).toBeTrue();
      }
    });
  });
});
