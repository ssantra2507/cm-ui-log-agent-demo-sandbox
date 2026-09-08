import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';

import { EMPTY_DICT_ENTRY, InfectionCtrlRowBuilders } from './infection-ctrl-row-builders';

/** A populated dictionary term — `dictionaryRequiredValidator` treats `OID === 0` as empty. */
const DICT = { OID: 42, Code: 'C', Name: 'Name' };

/** A value `dateSyntaxValidator` rejects. Note that a bare word like `'bad'` is NOT rejected: it
 *  matches the validator's `^[a-z]{3,9}[/ .-]?[0-9]*$` month-name shortcut (as in `jan`, `march 4`). */
const BAD_DATE = 'not-a-date';

/** A value that trips `dateSyntaxValidator`'s leading `(0{3}[0-9])` guard — the only branch that
 *  returns `fieldDisplayName` alongside `dateSyntax`; the generic tail return omits it. */
const BAD_DATE_WITH_LABEL = '0001';

describe('InfectionCtrlRowBuilders', () => {
  let fb: UntypedFormBuilder;
  let cv: CMValidators;
  let builders: InfectionCtrlRowBuilders;

  /** Every builder shares the same `FieldID` / `isNew` contract, so those branches are asserted once
   *  per builder through this table rather than duplicated in twelve describe blocks. */
  const ALL_BUILDERS: {
    name: string;
    build: (data?, index?: number) => UntypedFormGroup;
    controls: string[];
  }[] = [];

  beforeEach(() => {
    fb = new UntypedFormBuilder();
    cv = new CMValidators();
    builders = new InfectionCtrlRowBuilders(fb, cv);

    ALL_BUILDERS.length = 0;
    ALL_BUILDERS.push(
      {
        name: 'Agency',
        build: (d, i) => builders.Agency(d, i),
        controls: ['FieldID', 'isNew', 'ReportedAgency', 'ReportedDate'],
      },
      {
        name: 'PredispTreatment',
        build: (d, i) => builders.PredispTreatment(d, i),
        controls: [
          'FieldID',
          'isNew',
          'Treatment',
          'DateTreatmentStarts',
          'DateTreatmentStops',
          'TreatmentTotalDays',
        ],
      },
      {
        name: 'Procedures',
        build: (d, i) => builders.Procedures(d, i),
        controls: ['FieldID', 'isNew', 'Procedure', 'NnisRiskFactor', 'InfectionAttribution'],
      },
      {
        name: 'EncounterProcedures',
        build: (d, i) => builders.EncounterProcedures(d, i),
        controls: ['FieldID', 'isNew', 'Procedure', 'NhsnScore', 'ProcedureAttribution'],
      },
      {
        name: 'Organisms',
        build: (d, i) => builders.Organisms(d, i),
        controls: ['FieldID', 'isNew', 'Organism', 'Method', 'IsolationType', 'Results', 'Sensitivities'],
      },
      {
        name: 'Sensitivities',
        build: (d, i) => builders.Sensitivities(d, i),
        controls: ['FieldID', 'isNew', 'LabAntimicrobial', 'Sensitivity'],
      },
      {
        name: 'Antimicrobials',
        build: (d, i) => builders.Antimicrobials(d, i),
        controls: [
          'FieldID',
          'isNew',
          'Antimicrobial',
          'DateAntimicrobialStarts',
          'DateAntimicrobialStops',
          'AntimicrobialDose',
          'AntimicrobialRoute',
        ],
      },
      {
        name: 'Isolations',
        build: (d, i) => builders.Isolations(d, i),
        controls: ['FieldID', 'isNew', 'IsolationType', 'DateIsolationStarts', 'DateIsolationStops'],
      },
      {
        name: 'PreopAntimicrobials',
        build: (d, i) => builders.PreopAntimicrobials(d, i),
        controls: [
          'FieldID',
          'isNew',
          'PreopAntimicrobial',
          'PreopAntimicrobialDateGiven',
          'PreopAntimicrobialTimeGiven',
          'PreopAntimicrobialDose',
          'PreopAntimicrobialRoute',
        ],
      },
      {
        name: 'RiskFactors',
        build: (d, i) => builders.RiskFactors(d, i),
        controls: ['FieldID', 'isNew', 'Factor'],
      },
      {
        name: 'Diagnostics',
        build: (d, i) => builders.Diagnostics(d, i),
        controls: ['FieldID', 'isNew', 'Diagnostic'],
      },
      {
        name: 'Implants',
        build: (d, i) => builders.Implants(d, i),
        controls: ['FieldID', 'isNew', 'Implant'],
      }
    );
  });

  describe('EMPTY_DICT_ENTRY', () => {
    it('should expose an OID of zero so dictionaryRequiredValidator flags it as empty', () => {
      expect(EMPTY_DICT_ENTRY).toEqual({ OID: 0, Code: '', Name: '' });
    });
  });

  describe('construction', () => {
    it('should create the builder collection', () => {
      expect(builders).toBeTruthy();
    });
  });

  describe('shared row contract', () => {
    it('should build a form group for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build())
          .withContext(name)
          .toBeInstanceOf(UntypedFormGroup);
      });
    });

    it('should expose exactly the expected controls for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build, controls }) => {
        expect(Object.keys(build().controls).sort())
          .withContext(name)
          .toEqual([...controls].sort());
      });
    });

    it('should set FieldID from the supplied index for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build(undefined, 7).get('FieldID').value)
          .withContext(name)
          .toBe(7);
      });
    });

    it('should set FieldID to zero when the index is zero for every builder', () => {
      // `index ?? ''` — 0 is falsy but not nullish, so it must survive as 0, not become ''.
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build(undefined, 0).get('FieldID').value)
          .withContext(name)
          .toBe(0);
      });
    });

    it('should default FieldID to an empty string when the index is omitted for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build().get('FieldID').value)
          .withContext(name)
          .toBe('');
      });
    });

    it('should default FieldID to an empty string when the index is null for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build(undefined, null).get('FieldID').value)
          .withContext(name)
          .toBe('');
      });
    });

    it('should default isNew to an empty string when data is omitted for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build().get('isNew').value)
          .withContext(name)
          .toBe('');
      });
    });

    it('should default isNew to an empty string when data omits isNew for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build({}).get('isNew').value)
          .withContext(name)
          .toBe('');
      });
    });

    it('should carry isNew true from data for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build({ isNew: true }).get('isNew').value)
          .withContext(name)
          .toBeTrue();
      });
    });

    it('should carry isNew false from data for every builder', () => {
      // `data?.isNew ?? ''` — false is not nullish, so it must survive as false, not become ''.
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(build({ isNew: false }).get('isNew').value)
          .withContext(name)
          .toBeFalse();
      });
    });

    it('should tolerate a null data argument for every builder', () => {
      ALL_BUILDERS.forEach(({ name, build }) => {
        expect(() => build(null))
          .withContext(name)
          .not.toThrow();
      });
    });
  });

  describe('Agency', () => {
    it('should default ReportedAgency to the empty dictionary entry', () => {
      expect(builders.Agency().get('ReportedAgency').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should use the supplied ReportedAgency', () => {
      expect(builders.Agency({ ReportedAgency: DICT }).get('ReportedAgency').value).toEqual(DICT);
    });

    it('should fall back to the empty dictionary entry when ReportedAgency is null', () => {
      expect(builders.Agency({ ReportedAgency: null }).get('ReportedAgency').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should be invalid when ReportedAgency is the empty dictionary entry', () => {
      expect(builders.Agency().get('ReportedAgency').hasError('required')).toBeTrue();
    });

    it('should be valid when ReportedAgency has a non-zero OID', () => {
      expect(builders.Agency({ ReportedAgency: DICT }).get('ReportedAgency').valid).toBeTrue();
    });

    it('should default ReportedDate to an empty string', () => {
      expect(builders.Agency().get('ReportedDate').value).toBe('');
    });

    it('should use the supplied ReportedDate', () => {
      expect(builders.Agency({ ReportedDate: '01/15/2026' }).get('ReportedDate').value).toBe('01/15/2026');
    });

    it('should accept a valid ReportedDate', () => {
      expect(builders.Agency({ ReportedDate: '01/15/2026' }).get('ReportedDate').valid).toBeTrue();
    });

    it('should reject a malformed ReportedDate', () => {
      const row = builders.Agency({ ReportedDate: BAD_DATE });

      expect(row.get('ReportedDate').hasError('dateSyntax')).toBeTrue();
    });

    it('should report Reported date as the ReportedDate display name', () => {
      const row = builders.Agency({ ReportedDate: BAD_DATE_WITH_LABEL });

      expect(row.get('ReportedDate').errors.fieldDisplayName).toBe('Reported date');
    });

    it('should accept a month-name shortcut in ReportedDate', () => {
      expect(builders.Agency({ ReportedDate: 'jan 15' }).get('ReportedDate').valid).toBeTrue();
    });

    it('should treat an empty ReportedDate as valid', () => {
      expect(builders.Agency().get('ReportedDate').valid).toBeTrue();
    });
  });

  describe('PredispTreatment', () => {
    it('should default Treatment to the empty dictionary entry', () => {
      expect(builders.PredispTreatment().get('Treatment').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should use the supplied Treatment', () => {
      expect(builders.PredispTreatment({ Treatment: DICT }).get('Treatment').value).toEqual(DICT);
    });

    it('should require Treatment', () => {
      expect(builders.PredispTreatment().get('Treatment').hasError('required')).toBeTrue();
    });

    it('should default both treatment dates to an empty string', () => {
      const row = builders.PredispTreatment();

      expect(row.get('DateTreatmentStarts').value).toBe('');
      expect(row.get('DateTreatmentStops').value).toBe('');
    });

    it('should use the supplied treatment dates', () => {
      const row = builders.PredispTreatment({
        DateTreatmentStarts: '01/10/2026',
        DateTreatmentStops: '01/15/2026',
      });

      expect(row.get('DateTreatmentStarts').value).toBe('01/10/2026');
      expect(row.get('DateTreatmentStops').value).toBe('01/15/2026');
    });

    it('should reject a malformed DateTreatmentStarts', () => {
      const row = builders.PredispTreatment({ DateTreatmentStarts: BAD_DATE });

      expect(row.get('DateTreatmentStarts').hasError('dateSyntax')).toBeTrue();
    });

    it('should report Start date as the DateTreatmentStarts display name', () => {
      const row = builders.PredispTreatment({ DateTreatmentStarts: BAD_DATE_WITH_LABEL });

      expect(row.get('DateTreatmentStarts').errors.fieldDisplayName).toBe('Start date');
    });

    it('should accept a stop date after the start date', () => {
      const row = builders.PredispTreatment({
        DateTreatmentStarts: '01/10/2026',
        DateTreatmentStops: '01/15/2026',
      });

      row.get('DateTreatmentStops').updateValueAndValidity();

      expect(row.get('DateTreatmentStops').valid).toBeTrue();
    });

    it('should accept a stop date equal to the start date', () => {
      const row = builders.PredispTreatment({
        DateTreatmentStarts: '01/10/2026',
        DateTreatmentStops: '01/10/2026',
      });

      row.get('DateTreatmentStops').updateValueAndValidity();

      expect(row.get('DateTreatmentStops').valid).toBeTrue();
    });

    it('should reject a stop date before the start date', () => {
      const row = builders.PredispTreatment({
        DateTreatmentStarts: '01/15/2026',
        DateTreatmentStops: '01/10/2026',
      });

      row.get('DateTreatmentStops').updateValueAndValidity();

      expect(row.get('DateTreatmentStops').hasError('dateBeforeEvent')).toBeTrue();
    });

    it('should label the out-of-order stop date against the start date', () => {
      const row = builders.PredispTreatment({
        DateTreatmentStarts: '01/15/2026',
        DateTreatmentStops: '01/10/2026',
      });

      row.get('DateTreatmentStops').updateValueAndValidity();

      expect(row.get('DateTreatmentStops').errors.dateBeforeEvent).toBe('start date');
      expect(row.get('DateTreatmentStops').errors.fieldDisplayName).toBe('End date');
    });

    it('should not flag the date order until the row is re-validated', () => {
      // `notBeforeOtherDateValidator` reads `control.parent`, which is still undefined while
      // `fb.group` constructs each control, so a freshly built out-of-order row starts clean and only
      // errors once the control re-validates (on edit, or via an explicit updateValueAndValidity).
      const row = builders.PredispTreatment({
        DateTreatmentStarts: '01/15/2026',
        DateTreatmentStops: '01/10/2026',
      });

      expect(row.get('DateTreatmentStops').errors).toBeNull();

      row.get('DateTreatmentStops').updateValueAndValidity();

      expect(row.get('DateTreatmentStops').hasError('dateBeforeEvent')).toBeTrue();
    });

    it('should re-validate the stop date off the live start date value', () => {
      const row = builders.PredispTreatment({
        DateTreatmentStarts: '01/10/2026',
        DateTreatmentStops: '01/12/2026',
      });

      row.get('DateTreatmentStops').updateValueAndValidity();

      expect(row.get('DateTreatmentStops').valid).toBeTrue();

      row.get('DateTreatmentStarts').setValue('01/20/2026');
      row.get('DateTreatmentStops').updateValueAndValidity();

      expect(row.get('DateTreatmentStops').hasError('dateBeforeEvent')).toBeTrue();
    });

    it('should treat an empty stop date as valid regardless of the start date', () => {
      const row = builders.PredispTreatment({ DateTreatmentStarts: '01/15/2026' });

      row.get('DateTreatmentStops').updateValueAndValidity();

      expect(row.get('DateTreatmentStops').valid).toBeTrue();
    });

    it('should default TreatmentTotalDays to an empty string', () => {
      expect(builders.PredispTreatment().get('TreatmentTotalDays').value).toBe('');
    });

    it('should keep a TreatmentTotalDays of zero', () => {
      // `?? ''` rather than `|| ''` — 0 is a meaningful day count.
      expect(builders.PredispTreatment({ TreatmentTotalDays: 0 }).get('TreatmentTotalDays').value).toBe(0);
    });

    it('should use the supplied TreatmentTotalDays', () => {
      expect(builders.PredispTreatment({ TreatmentTotalDays: 14 }).get('TreatmentTotalDays').value).toBe(14);
    });
  });

  describe('Procedures', () => {
    it('should default Procedure to the empty dictionary entry', () => {
      expect(builders.Procedures().get('Procedure').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should use the supplied Procedure', () => {
      expect(builders.Procedures({ Procedure: DICT }).get('Procedure').value).toEqual(DICT);
    });

    it('should not require Procedure', () => {
      // Legacy grdProcedures ships EmptyRowsIgnore = True — an empty Procedure must never block Save;
      // cleanUpForm()'s dropEmptyProcedureRows() drops the row before it is posted instead.
      expect(builders.Procedures().get('Procedure').hasError('required')).toBeFalse();
    });

    it('should be valid with an empty Procedure', () => {
      expect(builders.Procedures().get('Procedure').valid).toBeTrue();
      expect(builders.Procedures().valid).toBeTrue();
    });

    it('should default NnisRiskFactor to an empty string', () => {
      expect(builders.Procedures().get('NnisRiskFactor').value).toBe('');
    });

    it('should keep an NnisRiskFactor of zero', () => {
      expect(builders.Procedures({ NnisRiskFactor: 0 }).get('NnisRiskFactor').value).toBe(0);
    });

    it('should use the supplied NnisRiskFactor', () => {
      expect(builders.Procedures({ NnisRiskFactor: 3 }).get('NnisRiskFactor').value).toBe(3);
    });

    it('should default InfectionAttribution to false', () => {
      expect(builders.Procedures().get('InfectionAttribution').value).toBeFalse();
    });

    it('should keep an InfectionAttribution of false', () => {
      expect(builders.Procedures({ InfectionAttribution: false }).get('InfectionAttribution').value).toBeFalse();
    });

    it('should use the supplied InfectionAttribution', () => {
      expect(builders.Procedures({ InfectionAttribution: true }).get('InfectionAttribution').value).toBeTrue();
    });

    it('should not validate NnisRiskFactor or InfectionAttribution', () => {
      const row = builders.Procedures({ Procedure: DICT });

      expect(row.valid).toBeTrue();
    });
  });

  describe('EncounterProcedures', () => {
    it('should default Procedure to the empty dictionary entry', () => {
      expect(builders.EncounterProcedures().get('Procedure').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should not require Procedure', () => {
      // Same EmptyRowsIgnore shape as Procedures above — see infection-ctrl-row-builders.ts.
      expect(builders.EncounterProcedures().get('Procedure').hasError('required')).toBeFalse();
    });

    it('should be valid with an empty Procedure', () => {
      expect(builders.EncounterProcedures().get('Procedure').valid).toBeTrue();
      expect(builders.EncounterProcedures().valid).toBeTrue();
    });

    it('should use the supplied Procedure', () => {
      expect(builders.EncounterProcedures({ Procedure: DICT }).get('Procedure').value).toEqual(DICT);
    });

    it('should default NhsnScore to an empty string', () => {
      expect(builders.EncounterProcedures().get('NhsnScore').value).toBe('');
    });

    it('should keep an NhsnScore of zero', () => {
      expect(builders.EncounterProcedures({ NhsnScore: 0 }).get('NhsnScore').value).toBe(0);
    });

    it('should use the supplied NhsnScore', () => {
      expect(builders.EncounterProcedures({ NhsnScore: 2 }).get('NhsnScore').value).toBe(2);
    });

    it('should default ProcedureAttribution to false', () => {
      expect(builders.EncounterProcedures().get('ProcedureAttribution').value).toBeFalse();
    });

    it('should keep a ProcedureAttribution of false', () => {
      expect(
        builders.EncounterProcedures({ ProcedureAttribution: false }).get('ProcedureAttribution').value
      ).toBeFalse();
    });

    it('should use the supplied ProcedureAttribution', () => {
      expect(builders.EncounterProcedures({ ProcedureAttribution: true }).get('ProcedureAttribution').value).toBeTrue();
    });
  });

  describe('Organisms', () => {
    it('should default every dictionary column to the empty dictionary entry', () => {
      const row = builders.Organisms();

      expect(row.get('Organism').value).toEqual(EMPTY_DICT_ENTRY);
      expect(row.get('Method').value).toEqual(EMPTY_DICT_ENTRY);
      expect(row.get('IsolationType').value).toEqual(EMPTY_DICT_ENTRY);
      expect(row.get('Results').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should use the supplied dictionary columns', () => {
      const row = builders.Organisms({
        Organism: DICT,
        Method: DICT,
        IsolationType: DICT,
        Results: DICT,
      });

      expect(row.get('Organism').value).toEqual(DICT);
      expect(row.get('Method').value).toEqual(DICT);
      expect(row.get('IsolationType').value).toEqual(DICT);
      expect(row.get('Results').value).toEqual(DICT);
    });

    it('should require Organism', () => {
      // Organism is the master grid's mandatory column. `organisms.component.ts`'s own
      // buildOrganismGroup() already required it; this parallel builder — used when importing from the
      // Microbiology Results tab (InfectionCtrlComponent.addOrganismFromMicroResult()) — was missing
      // the validator, so an imported row could never be flagged invalid if its Organism was cleared.
      expect(builders.Organisms().get('Organism').hasError('required')).toBeTrue();
    });

    it('should be valid when Organism has a non-zero OID', () => {
      expect(builders.Organisms({ Organism: DICT }).get('Organism').valid).toBeTrue();
    });

    it('should leave the whole row valid once Organism is populated', () => {
      // Organism is the row's only validated control; the remaining dictionary columns are optional.
      expect(builders.Organisms({ Organism: DICT }).valid).toBeTrue();
    });

    it('should build Sensitivities as an empty form array', () => {
      const sensitivities = builders.Organisms().get('Sensitivities');

      expect(sensitivities).toBeInstanceOf(UntypedFormArray);
      expect((sensitivities as UntypedFormArray).length).toBe(0);
    });

    it('should seed Sensitivities from data', () => {
      // A row pushed directly onto the live FormArray (addOrganismFromMicroResult) has no other chance
      // to carry its Lab Antimicrobial/Sensitivity rows across — InfectionCtrl.vb:3457-3468 copies these
      // onto the organism at the same time it is added, so the builder must seed them here too.
      const row = builders.Organisms({ Sensitivities: [{ LabAntimicrobial: DICT }] });

      const sensitivities = row.get('Sensitivities') as UntypedFormArray;
      expect(sensitivities.length).toBe(1);
      expect(sensitivities.at(0).get('LabAntimicrobial').value).toEqual(DICT);
    });

    it('should give each row its own Sensitivities array', () => {
      const first = builders.Organisms();
      const second = builders.Organisms();

      expect(first.get('Sensitivities')).not.toBe(second.get('Sensitivities'));
    });

    it('should treat Results as a dictionary link rather than free text', () => {
      const row = builders.Organisms({ Results: { OID: 99, Code: '', Name: '' } });

      expect(row.get('Results').value.OID).toBe(99);
      expect(row.get('Results').valid).toBeTrue();
    });
  });

  describe('Sensitivities', () => {
    it('should default LabAntimicrobial to the empty dictionary entry', () => {
      expect(builders.Sensitivities().get('LabAntimicrobial').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should require LabAntimicrobial', () => {
      expect(builders.Sensitivities().get('LabAntimicrobial').hasError('required')).toBeTrue();
    });

    it('should use the supplied LabAntimicrobial', () => {
      expect(builders.Sensitivities({ LabAntimicrobial: DICT }).get('LabAntimicrobial').value).toEqual(DICT);
    });

    it('should default Sensitivity to the empty dictionary entry', () => {
      expect(builders.Sensitivities().get('Sensitivity').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should not require Sensitivity', () => {
      expect(builders.Sensitivities({ LabAntimicrobial: DICT }).valid).toBeTrue();
    });

    it('should use the supplied Sensitivity', () => {
      expect(builders.Sensitivities({ Sensitivity: DICT }).get('Sensitivity').value).toEqual(DICT);
    });
  });

  describe('Antimicrobials', () => {
    it('should default Antimicrobial to the empty dictionary entry', () => {
      expect(builders.Antimicrobials().get('Antimicrobial').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should require Antimicrobial', () => {
      expect(builders.Antimicrobials().get('Antimicrobial').hasError('required')).toBeTrue();
    });

    it('should use the supplied Antimicrobial', () => {
      expect(builders.Antimicrobials({ Antimicrobial: DICT }).get('Antimicrobial').value).toEqual(DICT);
    });

    it('should reject a malformed DateAntimicrobialStarts', () => {
      const row = builders.Antimicrobials({ DateAntimicrobialStarts: BAD_DATE });

      expect(row.get('DateAntimicrobialStarts').hasError('dateSyntax')).toBeTrue();
    });

    it('should report Start Date as the DateAntimicrobialStarts display name', () => {
      const row = builders.Antimicrobials({ DateAntimicrobialStarts: BAD_DATE_WITH_LABEL });

      expect(row.get('DateAntimicrobialStarts').errors.fieldDisplayName).toBe('Start Date');
    });

    it('should accept a stop date after the start date', () => {
      const row = builders.Antimicrobials({
        DateAntimicrobialStarts: '01/10/2026',
        DateAntimicrobialStops: '01/15/2026',
      });

      row.get('DateAntimicrobialStops').updateValueAndValidity();

      expect(row.get('DateAntimicrobialStops').valid).toBeTrue();
    });

    it('should reject a stop date before the start date', () => {
      const row = builders.Antimicrobials({
        DateAntimicrobialStarts: '01/15/2026',
        DateAntimicrobialStops: '01/10/2026',
      });

      row.get('DateAntimicrobialStops').updateValueAndValidity();

      expect(row.get('DateAntimicrobialStops').hasError('dateBeforeEvent')).toBeTrue();
    });

    it('should label the out-of-order antimicrobial stop date', () => {
      const row = builders.Antimicrobials({
        DateAntimicrobialStarts: '01/15/2026',
        DateAntimicrobialStops: '01/10/2026',
      });

      row.get('DateAntimicrobialStops').updateValueAndValidity();

      expect(row.get('DateAntimicrobialStops').errors.dateBeforeEvent).toBe('Start Date');
      expect(row.get('DateAntimicrobialStops').errors.fieldDisplayName).toBe('Stop Date');
    });

    it('should reject a malformed DateAntimicrobialStops', () => {
      const row = builders.Antimicrobials({ DateAntimicrobialStops: BAD_DATE });

      expect(row.get('DateAntimicrobialStops').hasError('dateSyntax')).toBeTrue();
    });

    it('should default AntimicrobialDose to an empty string', () => {
      expect(builders.Antimicrobials().get('AntimicrobialDose').value).toBe('');
    });

    it('should use the supplied AntimicrobialDose', () => {
      expect(builders.Antimicrobials({ AntimicrobialDose: '500 mg' }).get('AntimicrobialDose').value).toBe('500 mg');
    });

    it('should accept an AntimicrobialDose of exactly 80 characters', () => {
      const row = builders.Antimicrobials({ AntimicrobialDose: 'a'.repeat(80) });

      expect(row.get('AntimicrobialDose').valid).toBeTrue();
    });

    it('should reject an AntimicrobialDose longer than 80 characters', () => {
      const row = builders.Antimicrobials({ AntimicrobialDose: 'a'.repeat(81) });

      expect(row.get('AntimicrobialDose').hasError('maxlength')).toBeTrue();
    });

    it('should reject cache-invalid characters in AntimicrobialDose', () => {
      const row = builders.Antimicrobials({ AntimicrobialDose: '500^mg' });

      expect(row.get('AntimicrobialDose').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should accept a clean AntimicrobialDose', () => {
      const row = builders.Antimicrobials({ AntimicrobialDose: '500 mg' });

      expect(row.get('AntimicrobialDose').valid).toBeTrue();
    });

    it('should default AntimicrobialRoute to the empty dictionary entry', () => {
      expect(builders.Antimicrobials().get('AntimicrobialRoute').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should not require AntimicrobialRoute', () => {
      expect(builders.Antimicrobials({ Antimicrobial: DICT }).valid).toBeTrue();
    });

    it('should use the supplied AntimicrobialRoute', () => {
      expect(builders.Antimicrobials({ AntimicrobialRoute: DICT }).get('AntimicrobialRoute').value).toEqual(DICT);
    });
  });

  describe('Isolations', () => {
    it('should default IsolationType to the empty dictionary entry', () => {
      expect(builders.Isolations().get('IsolationType').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should require IsolationType', () => {
      expect(builders.Isolations().get('IsolationType').hasError('required')).toBeTrue();
    });

    it('should use the supplied IsolationType', () => {
      expect(builders.Isolations({ IsolationType: DICT }).get('IsolationType').value).toEqual(DICT);
    });

    it('should reject a malformed DateIsolationStarts', () => {
      const row = builders.Isolations({ DateIsolationStarts: BAD_DATE });

      expect(row.get('DateIsolationStarts').hasError('dateSyntax')).toBeTrue();
    });

    it('should accept a stop date after the start date', () => {
      const row = builders.Isolations({
        DateIsolationStarts: '01/10/2026',
        DateIsolationStops: '01/15/2026',
      });

      row.get('DateIsolationStops').updateValueAndValidity();

      expect(row.get('DateIsolationStops').valid).toBeTrue();
    });

    it('should reject a stop date before the start date', () => {
      const row = builders.Isolations({
        DateIsolationStarts: '01/15/2026',
        DateIsolationStops: '01/10/2026',
      });

      row.get('DateIsolationStops').updateValueAndValidity();

      expect(row.get('DateIsolationStops').hasError('dateBeforeEvent')).toBeTrue();
    });

    it('should label the out-of-order isolation stop date', () => {
      const row = builders.Isolations({
        DateIsolationStarts: '01/15/2026',
        DateIsolationStops: '01/10/2026',
      });

      row.get('DateIsolationStops').updateValueAndValidity();

      expect(row.get('DateIsolationStops').errors.dateBeforeEvent).toBe('Start Date');
      expect(row.get('DateIsolationStops').errors.fieldDisplayName).toBe('Stop Date');
    });

    it('should treat both isolation dates as valid when empty', () => {
      const row = builders.Isolations({ IsolationType: DICT });

      expect(row.valid).toBeTrue();
    });
  });

  describe('PreopAntimicrobials', () => {
    it('should default PreopAntimicrobial to the empty dictionary entry', () => {
      expect(builders.PreopAntimicrobials().get('PreopAntimicrobial').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should require PreopAntimicrobial', () => {
      expect(builders.PreopAntimicrobials().get('PreopAntimicrobial').hasError('required')).toBeTrue();
    });

    it('should use the supplied PreopAntimicrobial', () => {
      expect(builders.PreopAntimicrobials({ PreopAntimicrobial: DICT }).get('PreopAntimicrobial').value).toEqual(DICT);
    });

    it('should default PreopAntimicrobialDateGiven to an empty string', () => {
      expect(builders.PreopAntimicrobials().get('PreopAntimicrobialDateGiven').value).toBe('');
    });

    it('should accept a valid PreopAntimicrobialDateGiven', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialDateGiven: '01/15/2026' });

      expect(row.get('PreopAntimicrobialDateGiven').valid).toBeTrue();
    });

    it('should reject a malformed PreopAntimicrobialDateGiven', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialDateGiven: BAD_DATE });

      expect(row.get('PreopAntimicrobialDateGiven').hasError('dateSyntax')).toBeTrue();
    });

    it('should report Date Given as the PreopAntimicrobialDateGiven display name', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialDateGiven: BAD_DATE_WITH_LABEL });

      expect(row.get('PreopAntimicrobialDateGiven').errors.fieldDisplayName).toBe('Date Given');
    });

    it('should accept a valid PreopAntimicrobialTimeGiven', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialTimeGiven: '10:30 AM' });

      expect(row.get('PreopAntimicrobialTimeGiven').valid).toBeTrue();
    });

    it('should reject a malformed PreopAntimicrobialTimeGiven', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialTimeGiven: '99:99 XX' });

      expect(row.get('PreopAntimicrobialTimeGiven').hasError('invalidTime')).toBeTrue();
    });

    it('should treat an empty PreopAntimicrobialTimeGiven as valid', () => {
      expect(builders.PreopAntimicrobials().get('PreopAntimicrobialTimeGiven').valid).toBeTrue();
    });

    it('should default PreopAntimicrobialDose to an empty string', () => {
      expect(builders.PreopAntimicrobials().get('PreopAntimicrobialDose').value).toBe('');
    });

    it('should accept a PreopAntimicrobialDose of exactly 80 characters', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialDose: 'a'.repeat(80) });

      expect(row.get('PreopAntimicrobialDose').valid).toBeTrue();
    });

    it('should reject a PreopAntimicrobialDose longer than 80 characters', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialDose: 'a'.repeat(81) });

      expect(row.get('PreopAntimicrobialDose').hasError('maxlength')).toBeTrue();
    });

    it('should reject cache-invalid characters in PreopAntimicrobialDose', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialDose: '1g~' });

      expect(row.get('PreopAntimicrobialDose').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should default PreopAntimicrobialRoute to the empty dictionary entry', () => {
      expect(builders.PreopAntimicrobials().get('PreopAntimicrobialRoute').value).toEqual(EMPTY_DICT_ENTRY);
    });

    it('should not require PreopAntimicrobialRoute', () => {
      expect(builders.PreopAntimicrobials({ PreopAntimicrobial: DICT }).valid).toBeTrue();
    });

    it('should use the supplied PreopAntimicrobialRoute', () => {
      const row = builders.PreopAntimicrobials({ PreopAntimicrobialRoute: DICT });

      expect(row.get('PreopAntimicrobialRoute').value).toEqual(DICT);
    });
  });

  describe('single-column collections', () => {
    const SINGLE_COLUMN: { name: string; control: string; build: (data?, index?: number) => UntypedFormGroup }[] = [];

    beforeEach(() => {
      SINGLE_COLUMN.length = 0;
      SINGLE_COLUMN.push(
        { name: 'RiskFactors', control: 'Factor', build: (d, i) => builders.RiskFactors(d, i) },
        { name: 'Diagnostics', control: 'Diagnostic', build: (d, i) => builders.Diagnostics(d, i) },
        { name: 'Implants', control: 'Implant', build: (d, i) => builders.Implants(d, i) }
      );
    });

    it('should default the dictionary column to the empty dictionary entry', () => {
      SINGLE_COLUMN.forEach(({ name, control, build }) => {
        expect(build().get(control).value)
          .withContext(name)
          .toEqual(EMPTY_DICT_ENTRY);
      });
    });

    it('should use the supplied dictionary value', () => {
      SINGLE_COLUMN.forEach(({ name, control, build }) => {
        expect(build({ [control]: DICT }).get(control).value)
          .withContext(name)
          .toEqual(DICT);
      });
    });

    it('should fall back to the empty dictionary entry when the value is null', () => {
      SINGLE_COLUMN.forEach(({ name, control, build }) => {
        expect(build({ [control]: null }).get(control).value)
          .withContext(name)
          .toEqual(EMPTY_DICT_ENTRY);
      });
    });

    it('should leave the row valid when the dictionary column is empty', () => {
      // None of the three single-column collections carries dictionaryRequiredValidator.
      SINGLE_COLUMN.forEach(({ name, build }) => {
        expect(build().valid)
          .withContext(name)
          .toBeTrue();
      });
    });
  });

  describe('without validators', () => {
    // The builders spell every CMValidators call as `this.cv?.x()`, but that optional chaining is not
    // actually survivable: it yields `undefined` inside the validator array and Angular's
    // `composeValidators` then throws on `undefined.validate`. A null `cv` is therefore unsupported —
    // asserted here so the guard is not mistaken for a working fallback.
    it('should throw when constructed without CMValidators', () => {
      const noValidators = new InfectionCtrlRowBuilders(fb, null as unknown as CMValidators);

      expect(() => noValidators.Agency()).toThrow();
    });

    it('should build the unvalidated collections even without CMValidators', () => {
      const noValidators = new InfectionCtrlRowBuilders(fb, null as unknown as CMValidators);

      // Organisms is excluded: it gained a dictionaryRequiredValidator on `Organism`, so it now
      // throws under a null `cv` like every other validated builder.
      expect(noValidators.RiskFactors().get('Factor').value).toEqual(EMPTY_DICT_ENTRY);
      expect(noValidators.Diagnostics().get('Diagnostic').value).toEqual(EMPTY_DICT_ENTRY);
      expect(noValidators.Implants().get('Implant').value).toEqual(EMPTY_DICT_ENTRY);
    });
  });
});
