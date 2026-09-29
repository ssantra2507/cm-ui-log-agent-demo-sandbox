import { FormBuilder, UntypedFormArray } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  buildEmployeeHealthRow,
  duplicateEmployeeHealthRow,
  employeeHealthRowMenuItems,
  personInterviewedRequired,
  withRowId,
} from './employee-health-row-builders';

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

      // The date-range rule is a GROUP-level validator, so it is lost if the row is ever rebuilt
      // without its second fb.group() argument — a common casualty of moving a grid between tabs.
      it('should flag an End Date that falls before the Start Date (group-level range rule)', () => {
        const row = buildEmployeeHealthRow('Risks', fb, cv);
        row.get('DateRiskStarts').setValue('06/15/2025');
        row.get('DateRiskEnds').setValue('06/01/2025');
        expect(row.invalid).toBeTrue();
      });

      it('should accept an End Date on or after the Start Date', () => {
        const row = buildEmployeeHealthRow('Risks', fb, cv);
        row.get('DateRiskStarts').setValue('06/01/2025');
        row.get('DateRiskEnds').setValue('06/15/2025');
        expect(row.valid).toBeTrue();
      });
    });

    describe('StdDxTests', () => {
      it('should create the 4 test fields, AnatomicSite/Comments detail fields, and a Files array', () => {
        const row = buildEmployeeHealthRow('StdDxTests', fb, cv);
        [
          'Test',
          'DateOfTest',
          'FinalResult',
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

      // The tab-consolidation redesign cut this grid from 6 to 4 Figma-confirmed columns. ResultDate and
      // FollowUpAction are dropped from the Angular model deliberately (the WebAPI DTO still carries them,
      // so a save simply stops sending them). Asserted negatively because re-adding a control here would
      // silently resurrect a column the design removed, and the positive shape spec above would still pass.
      it('should NOT create the dropped ResultDate / FollowUpAction controls', () => {
        const row = buildEmployeeHealthRow('StdDxTests', fb, cv);
        expect(row.get('ResultDate')).toBeNull();
        expect(row.get('FollowUpAction')).toBeNull();
      });

      // Guards the save payload shape: getRawValue() is what the save mapper reads, so the dropped fields
      // must be absent from the emitted value, not merely disabled.
      it('should emit exactly the 4 test columns plus the detail fields and Files in getRawValue', () => {
        const row = buildEmployeeHealthRow('StdDxTests', fb, cv);
        expect(Object.keys(row.getRawValue()).sort()).toEqual(
          ['AnatomicSite', 'Comments', 'DateOfTest', 'Files', 'FinalResult', 'FollowUpDate', 'Test'].sort()
        );
      });

      // FollowUpDate keeps its date-syntax validator after the column reduction (ResultDate carried one
      // too and was removed — this confirms the surviving follow-up date still validates).
      it('should flag an invalid FollowUpDate via the date-syntax validator', () => {
        const row = buildEmployeeHealthRow('StdDxTests', fb, cv);
        row.get('FollowUpDate').setValue('00001');
        expect(row.get('FollowUpDate').valid).toBeFalse();
      });

      // Regression guard for the redesign's field drop: CommunicableExposures legitimately keeps both
      // ResultDate and FollowUpAction, so a careless "remove these everywhere" edit would break it.
      it('should leave CommunicableExposures ResultDate / FollowUpAction untouched', () => {
        const row = buildEmployeeHealthRow('CommunicableExposures', fb, cv);
        expect(row.get('ResultDate')).toBeTruthy();
        expect(row.get('FollowUpAction')).toBeTruthy();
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

      // Group-level range rule, same exposure as Risks above.
      it('should flag a To Date that falls before the From Date (group-level range rule)', () => {
        const row = buildEmployeeHealthRow('EnvironmentalExposures', fb, cv);
        row.get('DateFrom').setValue('06/15/2025');
        row.get('DateTo').setValue('06/01/2025');
        expect(row.invalid).toBeTrue();
      });

      it('should accept a To Date on or after the From Date', () => {
        const row = buildEmployeeHealthRow('EnvironmentalExposures', fb, cv);
        row.get('DateFrom').setValue('06/01/2025');
        row.get('DateTo').setValue('06/15/2025');
        expect(row.valid).toBeTrue();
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

  // Every Employee Health grid's duplicateRow() routes through here, so these are the shared
  // guarantees the per-tab duplicate specs rely on rather than each re-asserting them.
  describe('duplicateEmployeeHealthRow', () => {
    it('should copy every field value onto a new, independent group instance', () => {
      const original = buildEmployeeHealthRow('Immunizations', fb, cv);
      original.get('LotNo').setValue('LOT-42');
      original.get('DateOfImmunization').setValue('06/01/2025');

      const clone = duplicateEmployeeHealthRow(fb, original);

      expect(clone).not.toBe(original);
      expect(clone.get('LotNo').value).toEqual('LOT-42');
      expect(clone.get('DateOfImmunization').value).toEqual('06/01/2025');
    });

    it('should not share control instances with the original (editing the clone leaves the source alone)', () => {
      const original = buildEmployeeHealthRow('Immunizations', fb, cv);
      original.get('LotNo').setValue('LOT-42');

      const clone = duplicateEmployeeHealthRow(fb, original);
      clone.get('LotNo').setValue('LOT-99');

      expect(original.get('LotNo').value).toEqual('LOT-42');
    });

    it('should preserve field-level validators on the clone', () => {
      const original = buildEmployeeHealthRow('Immunizations', fb, cv);

      const clone = duplicateEmployeeHealthRow(fb, original);
      clone.get('DateOfImmunization').setValue('00001');

      expect(clone.get('DateOfImmunization').valid).toBeFalse();
    });

    // A duplicated Interviews row must still enforce the conditional Person Interviewed rule; the
    // group validator lives on the row group, not on any single control.
    it('should preserve the group-level validator on the clone', () => {
      const original = buildEmployeeHealthRow('Interviews', fb, cv);
      original.get('DateOfInterview').setValue('06/01/2025');

      const clone = duplicateEmployeeHealthRow(fb, original);

      expect(clone.errors).toEqual({ personInterviewedRequired: true });
    });

    // Deliberately NOT stamped here: `_rowId` is an expandable-grid concern, and this helper also
    // serves the plain grids (Medications/Allergies/PastHistory/Visits/Risks/Followup/
    // EnvironmentalExposures) whose rows never carry one. The expandable grid wraps its own clone in
    // withRowId() (`eh-expandable-grid.component.ts` duplicateRow), which is where that is asserted.
    it('should leave the clone unstamped, deferring _rowId to the expandable-grid caller', () => {
      const original = buildEmployeeHealthRow('Injuries', fb, cv);

      const clone = duplicateEmployeeHealthRow(fb, original);

      expect((clone as unknown as { _rowId?: number })._rowId).toBeUndefined();
    });

    it('should clone the nested Files array rather than aliasing it', () => {
      const original = buildEmployeeHealthRow('Injuries', fb, cv);
      (original.get('Files') as UntypedFormArray).push(fb.control({ File: { OID: 7, Code: '', Name: 'a.pdf' } }));

      const clone = duplicateEmployeeHealthRow(fb, original);
      const clonedFiles = clone.get('Files') as UntypedFormArray;

      expect(clonedFiles.length).toEqual(1);
      expect(clonedFiles).not.toBe(original.get('Files') as UntypedFormArray);
    });
  });

  // The row-action menu keys are the contract between the template's sympl-quick-menu and each tab's
  // onRowMenuSelected switch — a renamed key silently turns the menu item into a no-op.
  describe('employeeHealthRowMenuItems', () => {
    it('should expose exactly the Duplicate and Delete row actions', () => {
      expect(employeeHealthRowMenuItems.map((item) => item.key)).toEqual(['Duplicate', 'Delete']);
    });

    it('should give every row action visible text', () => {
      employeeHealthRowMenuItems.forEach((item) => expect(item.text).toBeTruthy());
    });
  });
});
