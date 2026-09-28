import { FormBuilder, UntypedFormArray } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { buildEmployeeHealthRow, personInterviewedRequired, withRowId } from './employee-health-row-builders';

describe('employee-health-row-builders', () => {
  let fb: FormBuilder;
  let cv: CMValidators;

  beforeEach(() => {
    fb = new FormBuilder();
    cv = new CMValidators();
  });

  // verifies withRowId stamps a unique, non-form-control _rowId on the group instance so PrimeNG's
  // dataKey can distinguish otherwise-identical/empty expandable rows
  describe('withRowId', () => {
    it('should stamp a numeric _rowId on the group', () => {
      const group = fb.group({});
      withRowId(group);
      expect(typeof (group as unknown as { _rowId: number })._rowId).toEqual('number');
    });

    it('should stamp a different _rowId on each successive call (monotonic sequence)', () => {
      const first = withRowId(fb.group({}));
      const second = withRowId(fb.group({}));
      expect((second as unknown as { _rowId: number })._rowId).toBeGreaterThan(
        (first as unknown as { _rowId: number })._rowId
      );
    });

    it('should not register _rowId as a form control (excluded from getRawValue)', () => {
      const group = withRowId(fb.group({ Foo: [''] }));
      expect(Object.keys(group.getRawValue())).toEqual(['Foo']);
    });

    it('should return the same group instance it was given', () => {
      const group = fb.group({});
      expect(withRowId(group)).toBe(group);
    });
  });

  // verifies the conditional Person-Interviewed-required validator: required when Date OR Time
  // is entered on the row, not required when both are empty, satisfied once Person is filled in
  describe('personInterviewedRequired', () => {
    it('should return null when Date, Time, and Person are all empty', () => {
      const group = fb.group({ DateOfInterview: [''], TimeOfInterview: [''], PersonInterviewed: [''] });
      expect(personInterviewedRequired()(group)).toBeNull();
    });

    it('should flag personInterviewedRequired when Date is entered and Person is empty', () => {
      const group = fb.group({ DateOfInterview: ['01/01/2026'], TimeOfInterview: [''], PersonInterviewed: [''] });
      expect(personInterviewedRequired()(group)).toEqual({ personInterviewedRequired: true });
    });

    it('should flag personInterviewedRequired when Time is entered and Person is empty', () => {
      const group = fb.group({ DateOfInterview: [''], TimeOfInterview: ['10:00 AM'], PersonInterviewed: [''] });
      expect(personInterviewedRequired()(group)).toEqual({ personInterviewedRequired: true });
    });

    it('should return null when Date is entered and Person is also filled in', () => {
      const group = fb.group({
        DateOfInterview: ['01/01/2026'],
        TimeOfInterview: [''],
        PersonInterviewed: ['Jane Doe'],
      });
      expect(personInterviewedRequired()(group)).toBeNull();
    });

    it('should return null when neither Date nor Time is entered even if Person is empty', () => {
      const group = fb.group({ DateOfInterview: [''], TimeOfInterview: [''], PersonInterviewed: [''] });
      expect(personInterviewedRequired()(group)).toBeNull();
    });

    it('should treat missing Date/Time/Person controls as absent (no throw, returns null)', () => {
      const group = fb.group({});
      expect(personInterviewedRequired()(group)).toBeNull();
    });
  });

  // verifies buildEmployeeHealthRow's switch dispatches to the correct row shape per grid array name,
  // and falls back to an empty group for an unrecognized name (default case)
  describe('buildEmployeeHealthRow', () => {
    it('should return an empty group for an unrecognized arrayName (default case)', () => {
      const row = buildEmployeeHealthRow('SomethingUnknown', fb, cv);
      expect(Object.keys(row.controls)).toEqual([]);
    });

    describe('Medications', () => {
      it('should create a Medication dictionary control defaulted to an empty dictionary entry', () => {
        const row = buildEmployeeHealthRow('Medications', fb, cv);
        expect(row.get('Medication').value).toEqual({ OID: 0, Code: '', Name: '' });
      });

      it('should not stamp a _rowId (plain grid, not expandable)', () => {
        const row = buildEmployeeHealthRow('Medications', fb, cv);
        expect((row as unknown as { _rowId?: number })._rowId).toBeUndefined();
      });
    });

    describe('Allergies', () => {
      it('should create an Allergy dictionary control defaulted to an empty dictionary entry', () => {
        const row = buildEmployeeHealthRow('Allergies', fb, cv);
        expect(row.get('Allergy').value).toEqual({ OID: 0, Code: '', Name: '' });
      });
    });

    describe('Immunizations', () => {
      it('should create all 11 immunization fields plus a Files array', () => {
        const row = buildEmployeeHealthRow('Immunizations', fb, cv);
        [
          'Immunization',
          'DateOfImmunization',
          'FollowUpAction',
          'FollowUpDate',
          'AdministeredBy',
          'Manufacturer',
          'Route',
          'LotNo',
          'Site',
          'ExpirationDate',
          'Comments',
        ].forEach((field) => expect(row.get(field)).withContext(field).toBeTruthy());
        expect(row.get('Files') as UntypedFormArray).toBeTruthy();
      });

      it('should stamp a _rowId (expandable grid)', () => {
        const row = buildEmployeeHealthRow('Immunizations', fb, cv);
        expect((row as unknown as { _rowId?: number })._rowId).toBeDefined();
      });

      it('should flag an invalid DateOfImmunization via the date-syntax validator', () => {
        const row = buildEmployeeHealthRow('Immunizations', fb, cv);
        row.get('DateOfImmunization').setValue('not-a-date');
        expect(row.get('DateOfImmunization').valid).toBeFalse();
      });

      it('should accept a syntactically valid DateOfImmunization', () => {
        const row = buildEmployeeHealthRow('Immunizations', fb, cv);
        row.get('DateOfImmunization').setValue('01/01/2026');
        expect(row.get('DateOfImmunization').valid).toBeTrue();
      });

      it('should flag LotNo containing an invalid cache character', () => {
        const row = buildEmployeeHealthRow('Immunizations', fb, cv);
        row.get('LotNo').setValue('lot^123');
        expect(row.get('LotNo').valid).toBeFalse();
      });
    });

    describe('PastHistory', () => {
      it('should create PastHistory and Restriction dictionary controls', () => {
        const row = buildEmployeeHealthRow('PastHistory', fb, cv);
        expect(row.get('PastHistory').value).toEqual({ OID: 0, Code: '', Name: '' });
        expect(row.get('Restriction').value).toEqual({ OID: 0, Code: '', Name: '' });
      });
    });

    describe('Visits', () => {
      it('should create Visit, DateOfVisit, and Disposition controls', () => {
        const row = buildEmployeeHealthRow('Visits', fb, cv);
        expect(row.get('Visit')).toBeTruthy();
        expect(row.get('DateOfVisit')).toBeTruthy();
        expect(row.get('Disposition')).toBeTruthy();
      });

      it('should flag an invalid DateOfVisit via the date-syntax validator', () => {
        const row = buildEmployeeHealthRow('Visits', fb, cv);
        row.get('DateOfVisit').setValue('00001');
        expect(row.get('DateOfVisit').valid).toBeFalse();
      });
    });

    describe('Risks', () => {
      it('should create Risk, DateRiskStarts, and DateRiskEnds controls', () => {
        const row = buildEmployeeHealthRow('Risks', fb, cv);
        expect(row.get('Risk')).toBeTruthy();
        expect(row.get('DateRiskStarts')).toBeTruthy();
        expect(row.get('DateRiskEnds')).toBeTruthy();
      });

      it('should flag an invalid DateRiskEnds via the date-syntax validator', () => {
        const row = buildEmployeeHealthRow('Risks', fb, cv);
        row.get('DateRiskEnds').setValue('00001');
        expect(row.get('DateRiskEnds').valid).toBeFalse();
      });
    });

    describe('StdDxTests', () => {
      it('should create the 7 test fields, AnatomicSite/Comments detail fields, and a Files array', () => {
        const row = buildEmployeeHealthRow('StdDxTests', fb, cv);
        [
          'Test',
          'DateOfTest',
          'FinalResult',
          'ResultDate',
          'FollowUpAction',
          'FollowUpDate',
          'AnatomicSite',
          'Comments',
        ].forEach((field) => expect(row.get(field)).withContext(field).toBeTruthy());
        expect(row.get('Files') as UntypedFormArray).toBeTruthy();
      });

      it('should stamp a _rowId (expandable grid)', () => {
        const row = buildEmployeeHealthRow('StdDxTests', fb, cv);
        expect((row as unknown as { _rowId?: number })._rowId).toBeDefined();
      });

      it('should flag Comments containing an invalid cache character', () => {
        const row = buildEmployeeHealthRow('StdDxTests', fb, cv);
        row.get('Comments').setValue('bad~comment');
        expect(row.get('Comments').valid).toBeFalse();
      });
    });

    describe('Injuries', () => {
      it('should create the 2 legacy detail fields plus the 8 former "More"-popup fields and a Files array', () => {
        const row = buildEmployeeHealthRow('Injuries', fb, cv);
        [
          'Event',
          'EventDate',
          'AnatomicSite',
          'Comments',
          'EventNo',
          'EventLocation',
          'WitnesstoEvent',
          'ManagerNotified',
          'ManagerName',
          'NeededToLeaveWork',
          'MedicalTreatmentNecessary',
          'Location',
        ].forEach((field) => expect(row.get(field)).withContext(field).toBeTruthy());
        expect(row.get('Files') as UntypedFormArray).toBeTruthy();
      });

      it('should stamp a _rowId (expandable grid)', () => {
        const row = buildEmployeeHealthRow('Injuries', fb, cv);
        expect((row as unknown as { _rowId?: number })._rowId).toBeDefined();
      });

      it('should default the tri-state fields (WitnesstoEvent/ManagerNotified/NeededToLeaveWork/MedicalTreatmentNecessary) to empty string', () => {
        const row = buildEmployeeHealthRow('Injuries', fb, cv);
        expect(row.get('WitnesstoEvent').value).toEqual('');
        expect(row.get('ManagerNotified').value).toEqual('');
        expect(row.get('NeededToLeaveWork').value).toEqual('');
        expect(row.get('MedicalTreatmentNecessary').value).toEqual('');
      });

      it('should flag an invalid EventDate via the date-syntax validator', () => {
        const row = buildEmployeeHealthRow('Injuries', fb, cv);
        row.get('EventDate').setValue('00001');
        expect(row.get('EventDate').valid).toBeFalse();
      });
    });

    describe('CommunicableExposures', () => {
      it('should create the 5 collapsed-row fields, 8 expanded-row detail fields, and a Files array', () => {
        const row = buildEmployeeHealthRow('CommunicableExposures', fb, cv);
        [
          'Type',
          'DateOfExposure',
          'Result',
          'FollowUpAction',
          'FollowUpDate',
          'Patient',
          'Test',
          'Location',
          'TestDate',
          'ResultDate',
          'TransmissionMode',
          'TestResult',
          'Comments',
        ].forEach((field) => expect(row.get(field)).withContext(field).toBeTruthy());
        expect(row.get('Files') as UntypedFormArray).toBeTruthy();
      });

      it('should stamp a _rowId (expandable grid)', () => {
        const row = buildEmployeeHealthRow('CommunicableExposures', fb, cv);
        expect((row as unknown as { _rowId?: number })._rowId).toBeDefined();
      });

      it('should flag Patient/ID containing an invalid cache character', () => {
        const row = buildEmployeeHealthRow('CommunicableExposures', fb, cv);
        row.get('Patient').setValue('id\\123');
        expect(row.get('Patient').valid).toBeFalse();
      });
    });

    describe('EnvironmentalExposures', () => {
      it('should create Exposure, Location, DateFrom, DateTo controls, and a Files array', () => {
        const row = buildEmployeeHealthRow('EnvironmentalExposures', fb, cv);
        expect(row.get('Exposure')).toBeTruthy();
        expect(row.get('Location')).toBeTruthy();
        expect(row.get('DateFrom')).toBeTruthy();
        expect(row.get('DateTo')).toBeTruthy();
        expect(row.get('Files') as UntypedFormArray).toBeTruthy();
      });

      // Environmental Exposures is a plain grid (no dependent detail row), so unlike the other 5
      // expandable grids it must NOT be stamped with an expandable-row _rowId
      it('should not stamp a _rowId (plain grid, not expandable)', () => {
        const row = buildEmployeeHealthRow('EnvironmentalExposures', fb, cv);
        expect((row as unknown as { _rowId?: number })._rowId).toBeUndefined();
      });

      it('should flag an invalid DateTo via the date-syntax validator', () => {
        const row = buildEmployeeHealthRow('EnvironmentalExposures', fb, cv);
        row.get('DateTo').setValue('00001');
        expect(row.get('DateTo').valid).toBeFalse();
      });
    });

    describe('Followup', () => {
      it('should create Followup (maxlength 75) and DateOfFollowup controls', () => {
        const row = buildEmployeeHealthRow('Followup', fb, cv);
        expect(row.get('Followup')).toBeTruthy();
        expect(row.get('DateOfFollowup')).toBeTruthy();
      });

      it('should flag Followup text longer than 75 characters', () => {
        const row = buildEmployeeHealthRow('Followup', fb, cv);
        row.get('Followup').setValue('a'.repeat(76));
        expect(row.get('Followup').valid).toBeFalse();
      });

      it('should accept Followup text at or under 75 characters', () => {
        const row = buildEmployeeHealthRow('Followup', fb, cv);
        row.get('Followup').setValue('a'.repeat(75));
        expect(row.get('Followup').valid).toBeTrue();
      });
    });

    describe('Interviews', () => {
      it('should create DateOfInterview, TimeOfInterview, PersonInterviewed, InterviewNotes, and a Files array', () => {
        const row = buildEmployeeHealthRow('Interviews', fb, cv);
        expect(row.get('DateOfInterview')).toBeTruthy();
        expect(row.get('TimeOfInterview')).toBeTruthy();
        expect(row.get('PersonInterviewed')).toBeTruthy();
        expect(row.get('InterviewNotes')).toBeTruthy();
        expect(row.get('Files') as UntypedFormArray).toBeTruthy();
      });

      it('should stamp a _rowId (expandable grid)', () => {
        const row = buildEmployeeHealthRow('Interviews', fb, cv);
        expect((row as unknown as { _rowId?: number })._rowId).toBeDefined();
      });

      it('should flag PersonInterviewed text longer than 40 characters', () => {
        const row = buildEmployeeHealthRow('Interviews', fb, cv);
        row.get('PersonInterviewed').setValue('a'.repeat(41));
        expect(row.get('PersonInterviewed').valid).toBeFalse();
      });

      // the row-group itself (not a single control) carries the conditional personInterviewedRequired
      // validator, applied at construction time via buildInterviewRow's { validators: ... } option
      it('should apply the group-level personInterviewedRequired validator at construction time', () => {
        const row = buildEmployeeHealthRow('Interviews', fb, cv);
        row.get('DateOfInterview').setValue('01/01/2026');
        row.updateValueAndValidity();
        expect(row.errors).toEqual({ personInterviewedRequired: true });
      });

      it('should have no group-level error once Person Interviewed is filled in alongside a Date', () => {
        const row = buildEmployeeHealthRow('Interviews', fb, cv);
        row.get('DateOfInterview').setValue('01/01/2026');
        row.get('PersonInterviewed').setValue('Jane Doe');
        row.updateValueAndValidity();
        expect(row.errors).toBeNull();
      });

      it('should flag an invalid TimeOfInterview via the time validator', () => {
        const row = buildEmployeeHealthRow('Interviews', fb, cv);
        row.get('TimeOfInterview').setValue('25:99');
        expect(row.get('TimeOfInterview').invalid).toBeTrue();
      });
    });
  });
});
