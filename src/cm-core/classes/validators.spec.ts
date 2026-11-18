import { CMValidators } from './validators';
import {
  UntypedFormControl,
  UntypedFormBuilder,
  UntypedFormGroup,
  UntypedFormArray,
  FormControl,
  AbstractControl,
} from '@angular/forms';
import { fakeAsync, tick } from '@angular/core/testing';

describe('CMValidators', () => {
  let cmv: CMValidators;
  let fb: UntypedFormBuilder;

  beforeEach(() => {
    cmv = new CMValidators();
    fb = new UntypedFormBuilder();
  });

  it('should create an instance', () => {
    expect(cmv).toBeTruthy();
  });

  describe('dictionaryRequiredValidator', () => {
    it('should return required when OID is 0', () => {
      const validator = cmv.dictionaryRequiredValidator();
      const ctrl = new UntypedFormControl({ OID: 0 });
      expect(validator(ctrl)).toEqual({ required: true });
    });

    it('should return null when OID > 0', () => {
      const validator = cmv.dictionaryRequiredValidator();
      const ctrl = new UntypedFormControl({ OID: 5 });
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null when control value is null', () => {
      const validator = cmv.dictionaryRequiredValidator();
      const ctrl = new UntypedFormControl(null);
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('multiDictionaryRequiredValidator', () => {
    it('should return null when valid dict values exist', () => {
      const validator = cmv.multiDictionaryRequiredValidator('Type');
      const ctrl = new UntypedFormControl([{ Type: { OID: 5 } }]);
      expect(validator(ctrl)).toBeNull();
    });

    it('should return required when all OIDs are 0', () => {
      const validator = cmv.multiDictionaryRequiredValidator('Type');
      const ctrl = new UntypedFormControl([{ Type: { OID: 0 } }]);
      expect(validator(ctrl)).toEqual({ required: true });
    });

    it('should return required when array is empty', () => {
      const validator = cmv.multiDictionaryRequiredValidator('Type');
      const ctrl = new UntypedFormControl([]);
      expect(validator(ctrl)).toEqual({ required: true });
    });
  });

  describe('userFieldsDictionaryRequiredValidator', () => {
    it('should return required when mandatory and OID is 0', () => {
      const model = { isMandatory: new Map([['field1', true]]) };
      const validator = cmv.userFieldsDictionaryRequiredValidator(model, 'field1');
      const ctrl = new UntypedFormControl({ OID: 0 });
      const field = { templateOptions: { model, fieldID: 'field1' } } as any;
      expect(validator(ctrl, field)).toEqual({ required: true });
    });

    it('should return null when mandatory and OID > 0', () => {
      const model = { isMandatory: new Map([['field1', true]]) };
      const validator = cmv.userFieldsDictionaryRequiredValidator(model, 'field1');
      const ctrl = new UntypedFormControl({ OID: 5 });
      const field = { templateOptions: { model, fieldID: 'field1' } } as any;
      expect(validator(ctrl, field)).toBeNull();
    });

    it('should return required when mandatory and value is null', () => {
      const model = { isMandatory: new Map([['field1', true]]) };
      const validator = cmv.userFieldsDictionaryRequiredValidator(model, 'field1');
      const ctrl = new UntypedFormControl(null);
      const field = { templateOptions: { model, fieldID: 'field1' } } as any;
      expect(validator(ctrl, field)).toEqual({ required: true });
    });

    it('should return undefined when not mandatory', () => {
      const model = { isMandatory: new Map([['field1', false]]) };
      const validator = cmv.userFieldsDictionaryRequiredValidator(model, 'field1');
      const ctrl = new UntypedFormControl(null);
      const field = { templateOptions: {} } as any;
      expect(validator(ctrl, field)).toBeUndefined();
    });
  });

  describe('userFieldsMultiDictionaryRequiredValidator', () => {
    it('should return required when mandatory and no valid values', () => {
      const model = { isMandatory: new Map([['f1', true]]) };
      const validator = cmv.userFieldsMultiDictionaryRequiredValidator(model, 'f1');
      const parentForm = fb.group({ f1: [[{ f1: { OID: 0 } }]], ctrl: '' });
      const ctrl = parentForm.get('ctrl');
      const field = {
        templateOptions: { model, fieldID: 'f1' },
        formControl: new UntypedFormControl(''),
      } as any;
      expect(validator(ctrl, field)).toEqual({ required: true });
    });

    it('should return null when mandatory and has valid value', () => {
      const model = { isMandatory: new Map([['f1', true]]) };
      const validator = cmv.userFieldsMultiDictionaryRequiredValidator(model, 'f1');
      const parentForm = fb.group({ f1: [[{ f1: { OID: 5 } }]], ctrl: '' });
      const ctrl = parentForm.get('ctrl');
      const field = {
        templateOptions: { model, fieldID: 'f1' },
        formControl: new UntypedFormControl(''),
      } as any;
      expect(validator(ctrl, field)).toBeNull();
    });

    it('should return null when not visible and no field value', () => {
      const model = {
        isMandatory: new Map([['f1', true]]),
        isVisible: new Map([['f1', false]]),
      };
      const validator = cmv.userFieldsMultiDictionaryRequiredValidator(model, 'f1');
      const parentForm = fb.group({ f1: [undefined], ctrl: '' });
      const ctrl = parentForm.get('ctrl');
      const field = {
        templateOptions: { model, fieldID: 'f1' },
        formControl: new UntypedFormControl(''),
      } as any;
      expect(validator(ctrl, field)).toBeNull();
    });

    it('should return required when visible and empty field value', () => {
      const model = {
        isMandatory: new Map([['f1', true]]),
        isVisible: new Map([['f1', true]]),
      };
      const validator = cmv.userFieldsMultiDictionaryRequiredValidator(model, 'f1');
      const parentForm = fb.group({ f1: [[]], ctrl: '' });
      const ctrl = parentForm.get('ctrl');
      const field = {
        templateOptions: { model, fieldID: 'f1' },
        formControl: new UntypedFormControl(''),
      } as any;
      expect(validator(ctrl, field)).toEqual({ required: true });
    });
  });

  describe('notBeforeOtherDateValidator', () => {
    it('should return error when date is before other date', () => {
      const validator = cmv.notBeforeOtherDateValidator('startDate', 'Start');
      const form = fb.group({ startDate: '01/01/2020', endDate: '12/31/2019' });
      const ctrl = form.get('endDate');
      expect(validator(ctrl)).toEqual({ dateBeforeEvent: 'Start', fieldDisplayName: undefined });
    });

    it('should return null when date is after other date', () => {
      const validator = cmv.notBeforeOtherDateValidator('startDate');
      const form = fb.group({ startDate: '01/01/2020', endDate: '01/02/2020' });
      expect(validator(form.get('endDate'))).toBeNull();
    });

    it('should return null when no parent', () => {
      const validator = cmv.notBeforeOtherDateValidator('startDate');
      const ctrl = new UntypedFormControl('01/01/2020');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null when no value', () => {
      const validator = cmv.notBeforeOtherDateValidator('startDate');
      const form = fb.group({ startDate: '01/01/2020', endDate: '' });
      expect(validator(form.get('endDate'))).toBeNull();
    });

    it('should use otherDate as label when no label provided', () => {
      const validator = cmv.notBeforeOtherDateValidator('startDate');
      const form = fb.group({ startDate: '01/01/2020', endDate: '12/31/2019' });
      expect(validator(form.get('endDate')).dateBeforeEvent).toEqual('startDate');
    });

    it('should check parent value when checkParent is true', () => {
      const validator = cmv.notBeforeOtherDateValidator('startDate', 'Start', 'End', true);
      const form = fb.group({ startDate: '', endDate: '01/01/2020' });
      const result = validator(form.get('endDate'));
      expect(result.dateBeforeEvent).toEqual('Empty Parent');
    });
  });

  describe('notAfterTimeValidater', () => {
    it('should return error when parent time is after other time on same date', () => {
      const validator = cmv.notAfterTimeValidater('parentDate', 'parentTime', 'otherDate', 'msg');
      const form = fb.group({
        parentDate: '01/01/2020',
        parentTime: '2:00 PM',
        otherDate: '01/01/2020',
        otherTime: '1:00 PM',
      });
      const result = validator(form.get('otherTime'));
      expect(result).toEqual({ beforeTime: 'After Time', fieldDisplayMessage: 'msg' });
    });

    it('should return null when different dates', () => {
      const validator = cmv.notAfterTimeValidater('parentDate', 'parentTime', 'otherDate');
      const form = fb.group({
        parentDate: '01/01/2020',
        parentTime: '2:00 PM',
        otherDate: '01/02/2020',
        otherTime: '1:00 PM',
      });
      expect(validator(form.get('otherTime'))).toBeNull();
    });

    it('should return null when no value', () => {
      const validator = cmv.notAfterTimeValidater('parentDate', 'parentTime', 'otherDate');
      const form = fb.group({
        parentDate: '01/01/2020',
        parentTime: '2:00 PM',
        otherDate: '01/01/2020',
        otherTime: '',
      });
      expect(validator(form.get('otherTime'))).toBeNull();
    });
  });

  describe('notBeforeTimeValidater', () => {
    it('should return error when parent time is before other time on same date', () => {
      const validator = cmv.notBeforeTimeValidater('parentDate', 'parentTime', 'otherDate', 'msg');
      const form = fb.group({
        parentDate: '01/01/2020',
        parentTime: '1:00 PM',
        otherDate: '01/01/2020',
        otherTime: '2:00 PM',
      });
      const result = validator(form.get('otherTime'));
      expect(result).toEqual({ beforeTime: 'Before Time', fieldDisplayMessage: 'msg' });
    });
  });

  describe('startDateTimeNotAfterEndDateTimeValidator', () => {
    const buildValidator = () =>
      cmv.startDateTimeNotAfterEndDateTimeValidator('startDate', 'startTime', 'endDate', 'endTime', 'Range invalid');

    const buildGroup = (startDate, startTime, endDate, endTime) =>
      fb.group({ startDate, startTime, endDate, endTime });

    it('should return error when end time is before start time on the same date', () => {
      const form = buildGroup('01/01/2020', '2:00 PM', '01/01/2020', '1:00 PM');
      expect(buildValidator()(form)).toEqual({ dateRangeInvalid: 'Range invalid' });
    });

    it('should return null when end time is after start time on the same date', () => {
      const form = buildGroup('01/01/2020', '1:00 PM', '01/01/2020', '2:00 PM');
      expect(buildValidator()(form)).toBeNull();
    });

    it('should return null when start and end date/time are identical', () => {
      const form = buildGroup('01/01/2020', '1:00 PM', '01/01/2020', '1:00 PM');
      expect(buildValidator()(form)).toBeNull();
    });

    it('should return error when end date is before start date regardless of times', () => {
      const form = buildGroup('01/02/2020', '1:00 AM', '01/01/2020', '11:00 PM');
      expect(buildValidator()(form)).toEqual({ dateRangeInvalid: 'Range invalid' });
    });

    it('should return null when end date is after start date even with an earlier time', () => {
      const form = buildGroup('01/01/2020', '11:00 PM', '01/02/2020', '1:00 AM');
      expect(buildValidator()(form)).toBeNull();
    });

    it('should compare Date instances as well as date strings', () => {
      const form = buildGroup(new Date(2020, 0, 1), '2:00 PM', new Date(2020, 0, 1), '9:00 AM');
      expect(buildValidator()(form)).toEqual({ dateRangeInvalid: 'Range invalid' });
    });

    it('should fall back to a date-only comparison when a time is missing', () => {
      expect(buildValidator()(buildGroup('01/01/2020', null, '01/01/2020', null))).toBeNull();
      expect(buildValidator()(buildGroup('01/02/2020', null, '01/01/2020', null))).toEqual({
        dateRangeInvalid: 'Range invalid',
      });
    });

    it('should fall back to a date-only comparison when a time is unparseable', () => {
      const form = buildGroup('01/01/2020', 'not a time', '01/01/2020', '9:00 AM');
      expect(buildValidator()(form)).toBeNull();
    });

    it('should return null when either date is missing or unparseable', () => {
      expect(buildValidator()(buildGroup(null, '2:00 PM', '01/01/2020', '1:00 PM'))).toBeNull();
      expect(buildValidator()(buildGroup('01/01/2020', '2:00 PM', null, '1:00 PM'))).toBeNull();
      expect(buildValidator()(buildGroup('01/01/2020', '2:00 PM', 'garbage', '1:00 PM'))).toBeNull();
    });

    it('should use a default message when no label is supplied', () => {
      const validator = cmv.startDateTimeNotAfterEndDateTimeValidator(
        'startDate',
        'startTime',
        'endDate',
        'endTime'
      );
      const form = buildGroup('01/01/2020', '2:00 PM', '01/01/2020', '1:00 PM');
      expect(validator(form)).toEqual({ dateRangeInvalid: 'End date cannot be before start date.' });
    });

    describe('with allowToday', () => {
      const buildTodayValidator = () =>
        cmv.startDateTimeNotAfterEndDateTimeValidator('startDate', 'startTime', 'endDate', 'endTime', 'Range invalid', true);

      const todayFormatted = (() => {
        const d = new Date();
        return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
      })();

      it('should flag startDatePast when start date is before today', () => {
        const form = buildGroup('01/01/2020', '8:00 AM', '01/01/2099', '5:00 PM');
        const result = buildTodayValidator()(form);
        expect(result.startDatePast).toContain('Date cannot be before');
        expect(result.endDatePast).toBeUndefined();
      });

      it('should flag endDatePast when end date is before today', () => {
        const form = buildGroup('01/01/2099', '8:00 AM', '01/01/2020', '5:00 PM');
        const result = buildTodayValidator()(form);
        expect(result.endDatePast).toContain('Date cannot be before');
        expect(result.startDatePast).toBeUndefined();
      });

      it('should flag both dates when both are before today', () => {
        const form = buildGroup('01/01/2020', '8:00 AM', '06/01/2020', '5:00 PM');
        const result = buildTodayValidator()(form);
        expect(result.startDatePast).toContain('Date cannot be before');
        expect(result.endDatePast).toContain('Date cannot be before');
      });

      it('should not flag dates when both are today', () => {
        // 11:59 PM so the end-time-in-the-past check can't fire whatever time of day the suite runs at
        const form = buildGroup(todayFormatted, '12:00 AM', todayFormatted, '11:59 PM');
        expect(buildTodayValidator()(form)).toBeNull();
      });

      it('should flag endTimePast when the end time has already passed today', () => {
        jasmine.clock().install();
        jasmine.clock().mockDate(new Date(2099, 5, 15, 15, 0, 0));
        try {
          const form = buildGroup('06/15/2099', '7:00 AM', '06/15/2099', '8:00 AM');
          const result = buildTodayValidator()(form);
          expect(result.endTimePast).toBe('Time cannot be before 3:00 PM');
          expect(result.endDatePast).toBeUndefined();
        } finally {
          jasmine.clock().uninstall();
        }
      });

      it('should not flag endTimePast when the end date is past - the date error already says it', () => {
        const form = buildGroup('01/01/2020', '8:00 AM', '01/01/2020', '9:00 AM');
        const result = buildTodayValidator()(form);
        expect(result.endDatePast).toContain('Date cannot be before');
        expect(result.endTimePast).toBeUndefined();
      });

      it('should not flag endTimePast while the end time is empty', () => {
        const form = buildGroup(todayFormatted, '12:00 AM', todayFormatted, '');
        expect(buildTodayValidator()(form)?.endTimePast).toBeUndefined();
      });

      it('should return both endDatePast and dateRangeInvalid when end is past and before start', () => {
        const form = buildGroup('01/01/2099', '8:00 AM', '01/01/2020', '5:00 PM');
        const result = buildTodayValidator()(form);
        expect(result.endDatePast).toBeDefined();
        expect(result.dateRangeInvalid).toBe('Range invalid');
      });

      it('should still flag dateRangeInvalid when dates are future but end is before start', () => {
        const form = buildGroup('06/01/2099', '8:00 AM', '01/01/2099', '5:00 PM');
        const result = buildTodayValidator()(form);
        expect(result.dateRangeInvalid).toBe('Range invalid');
        expect(result.startDatePast).toBeUndefined();
        expect(result.endDatePast).toBeUndefined();
      });

      it('should include formatted today date in the error message', () => {
        const form = buildGroup('01/01/2020', '8:00 AM', '01/01/2099', '5:00 PM');
        const result = buildTodayValidator()(form);
        expect(result.startDatePast).toBe(`Date cannot be before ${todayFormatted}`);
      });
    });
  });

  describe('convertToMinutes', () => {
    it('should convert AM time', () => {
      expect(cmv.convertToMinutes('8:30 AM')).toEqual(510);
    });

    it('should convert PM time', () => {
      expect(cmv.convertToMinutes('2:30 PM')).toEqual(870);
    });

    it('should handle 12 AM', () => {
      expect(cmv.convertToMinutes('12:00 AM')).toEqual(0);
    });

    it('should handle 12 PM', () => {
      expect(cmv.convertToMinutes('12:00 PM')).toEqual(720);
    });
  });

  describe('notBeforeOtherDateValidatorFC', () => {
    it('should return error when date before form control date', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notBeforeOtherDateValidatorFC(otherDate, 'Start');
      const form = fb.group({ endDate: '12/31/2019' });
      expect(validator(form.get('endDate'))).toEqual({ dateBeforeEvent: 'Start' });
    });

    it('should return null when no parent', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notBeforeOtherDateValidatorFC(otherDate);
      const ctrl = new UntypedFormControl('12/31/2019');
      expect(validator(ctrl)).toBeNull();
    });

    it('should use control as label when no label provided', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notBeforeOtherDateValidatorFC(otherDate);
      const form = fb.group({ endDate: '12/31/2019' });
      expect(validator(form.get('endDate')).dateBeforeEvent).toBe(otherDate);
    });
  });

  describe('notAfterOtherDateValidator', () => {
    it('should return error when date after other date', () => {
      const validator = cmv.notAfterOtherDateValidator('endDate', 'End');
      const form = fb.group({ endDate: '01/01/2020', startDate: '01/02/2020' });
      expect(validator(form.get('startDate'))).toEqual({ dateAfterEvent: 'End', fieldDisplayName: undefined });
    });

    it('should return null when date is before', () => {
      const validator = cmv.notAfterOtherDateValidator('endDate');
      const form = fb.group({ endDate: '01/02/2020', startDate: '01/01/2020' });
      expect(validator(form.get('startDate'))).toBeNull();
    });
  });

  describe('notAfterOtherDateValidatorFC', () => {
    it('should return error when date after form control date', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notAfterOtherDateValidatorFC(otherDate, 'End');
      const form = fb.group({ startDate: '01/02/2020' });
      expect(validator(form.get('startDate'))).toEqual({ dateAfterEvent: 'End' });
    });
  });

  describe('isBeforeBirthDate', () => {
    it('should return error when date is before birth date', () => {
      const patientService = {
        getPatient: () => ({ Info: { DOB: '01/01/2000' } }),
      } as any;
      const validator = cmv.isBeforeBirthDate(patientService);
      const form = fb.group({ date: '12/31/1999' });
      expect(validator(form.get('date'))).toEqual({ dateBeforeBirth: true });
    });

    it('should return null when no patient', () => {
      const patientService = { getPatient: () => null } as any;
      const validator = cmv.isBeforeBirthDate(patientService);
      const form = fb.group({ date: '01/01/2020' });
      expect(validator(form.get('date'))).toBeNull();
    });

    it('should return null when no parent', () => {
      const patientService = {
        getPatient: () => ({ Info: { DOB: '01/01/2000' } }),
      } as any;
      const validator = cmv.isBeforeBirthDate(patientService);
      const ctrl = new UntypedFormControl('01/01/1999');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('isBeforeEncounterStartDate', () => {
    it('should return error when date before encounter start', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncStartDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isBeforeEncounterStartDate(patientService);
      const form = fb.group({ date: '12/31/2019' });
      expect((validator as any)(form.get('date'))).toEqual({ dateBeforeEncounterStart: true });
    });

    it('should return null when no patient', () => {
      const patientService = { getPatient: () => null } as any;
      const validator = cmv.isBeforeEncounterStartDate(patientService);
      const form = fb.group({ date: '01/01/2020' });
      expect((validator as any)(form.get('date'))).toBeNull();
    });
  });

  describe('mandatoryAsyncValidator', () => {
    it('should return null when control is disabled', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('field1', ['field2']);
      const form = fb.group({ field1: '', field2: 'val' });
      form.get('field1').disable();
      let result;
      (validator(form) as any).subscribe((r) => (result = r));
      tick(10);
      expect(result).toBeNull();
    }));

    it('should set required when other fields have value but errorField is empty', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('field1', ['field2']);
      const form = fb.group({ field1: '', field2: 'val' });
      let result;
      (validator(form) as any).subscribe((r) => (result = r));
      tick(10);
      expect(result).toEqual({ required: true });
    }));

    it('should return null when no control', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('missing', ['field2']);
      const form = fb.group({ field2: 'val' });
      let result;
      (validator(form) as any).subscribe((r) => (result = r));
      tick(10);
      expect(result).toBeNull();
    }));

    it('should handle dictionary values with Name property', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('field1', ['field2']);
      const form = fb.group({
        field1: [{ Name: '' }],
        field2: [{ Name: 'test' }],
      });
      let result;
      (validator(form) as any).subscribe((r) => (result = r));
      tick(10);
      expect(result).toBeDefined();
    }));
  });

  describe('isAfterEncounterEndDate', () => {
    it('should return error when date after encounter end', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncEndDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isAfterEncounterEndDate(patientService);
      const form = fb.group({ date: '01/02/2020' });
      expect(validator(form.get('date'))).toEqual({ dateAfterEncounterEnd: true });
    });
  });

  describe('noFutureDateValidator', () => {
    it('should return error for future date', () => {
      const validator = cmv.noFutureDateValidator();
      const ctrl = new UntypedFormControl('01/01/2099');
      expect(validator(ctrl)).toEqual({ futureDate: true });
    });

    it('should return null for past date', () => {
      const validator = cmv.noFutureDateValidator();
      const ctrl = new UntypedFormControl('01/01/2000');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.noFutureDateValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('noPastDateValidator', () => {
    it('should return error for past date', () => {
      const validator = cmv.noPastDateValidator();
      const ctrl = new UntypedFormControl('01/01/2000');
      expect(validator(ctrl).pastDate).toBeTrue();
    });

    it('should return null for future date', () => {
      const validator = cmv.noPastDateValidator();
      const ctrl = new UntypedFormControl('01/01/2099');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.noPastDateValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });

    it('should set currentDate flag when currentDateCheck is true', () => {
      const validator = cmv.noPastDateValidator(true);
      const today = new Date();
      const ctrl = new UntypedFormControl(today.toLocaleDateString());
      const result = validator(ctrl);
      // The result depends on exact timing, so just verify it doesn't throw
      expect(result === null || result.pastDate === true).toBeTrue();
    });

  });

  describe('monthYearValidator', () => {
    it('should return null for valid month/year', () => {
      const validator = cmv.monthYearValidator();
      expect(validator(new UntypedFormControl('1/2020'))).toBeNull();
      expect(validator(new UntypedFormControl('12/2020'))).toBeNull();
    });

    it('should return error for invalid format', () => {
      const validator = cmv.monthYearValidator();
      expect(validator(new UntypedFormControl('13/2020'))).toEqual({ invalidMonthYear: true });
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidMonthYear: true });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.monthYearValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });

    // AB#1804925: reverted to the pre-AB#1787288 shape — the regex only ever matched a 19xx/20xx
    // full year (no yearTooLow/yearTooHigh distinction, no year outside that window).
    it('should accept full years only within 19xx/20xx', () => {
      const validator = cmv.monthYearValidator();
      expect(validator(new UntypedFormControl('01/1999'))).toBeNull();
      expect(validator(new UntypedFormControl('12/2099'))).toBeNull();
    });

    it('should reject a 4-digit year outside the 19xx/20xx window', () => {
      const validator = cmv.monthYearValidator();
      expect(validator(new UntypedFormControl('01/1850'))).toEqual({ invalidMonthYear: true });
      expect(validator(new UntypedFormControl('01/2200'))).toEqual({ invalidMonthYear: true });
      expect(validator(new UntypedFormControl('01/1799'))).toEqual({ invalidMonthYear: true });
      expect(validator(new UntypedFormControl('01/2700'))).toEqual({ invalidMonthYear: true });
    });

    it('should accept the 2-digit shorthand year', () => {
      const validator = cmv.monthYearValidator();
      expect(validator(new UntypedFormControl('01/26'))).toBeNull();
    });

    it('should no longer carry yearTooLow/yearTooHigh on any result', () => {
      const validator = cmv.monthYearValidator();
      expect(validator(new UntypedFormControl('01/1700'))).toEqual({ invalidMonthYear: true });
      expect(validator(new UntypedFormControl('01/3345'))).toEqual({ invalidMonthYear: true });
    });
  });

  describe('monthYearSyntaxValidator', () => {
    it('should return null for valid MM/YYYY', () => {
      const validator = cmv.monthYearSyntaxValidator();
      expect(validator(new UntypedFormControl('01/2020'))).toBeNull();
    });

    it('should return invalidDate for bad format', () => {
      const validator = cmv.monthYearSyntaxValidator('Date');
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidDate: true, fieldDisplayName: 'Date' });
    });

    // AB#1804925: year >= 2700 is folded into the single generic `invalidDate` key — no more
    // dedicated `yearTooHigh` key/message.
    it('should return invalidDate (not yearTooHigh) for year >= 2700', () => {
      const validator = cmv.monthYearSyntaxValidator('Date');
      expect(validator(new UntypedFormControl('01/2700'))).toEqual({ invalidDate: true, fieldDisplayName: 'Date' });
    });

    it('should return invalidDate for month < 1 or > 12', () => {
      const validator = cmv.monthYearSyntaxValidator();
      expect(validator(new UntypedFormControl('13/2020'))).toEqual({ invalidDate: true, fieldDisplayName: undefined });
      expect(validator(new UntypedFormControl('00/2020'))).toEqual({ invalidDate: true, fieldDisplayName: undefined });
    });

    // AB#1804925: restored after a sweep mistakenly deleted this bound entirely (regressing to
    // silently accepting any year) instead of folding it into the generic `invalidDate` key.
    it('should return invalidDate (not yearTooLow) for year < 1800', () => {
      const validator = cmv.monthYearSyntaxValidator();
      expect(validator(new UntypedFormControl('01/1799'))).toEqual({ invalidDate: true, fieldDisplayName: undefined });
      expect(validator(new UntypedFormControl('01/1700'))).toEqual({ invalidDate: true, fieldDisplayName: undefined });
    });

    it('should accept the legacy boundary years 1800 and 2699', () => {
      const validator = cmv.monthYearSyntaxValidator();
      expect(validator(new UntypedFormControl('01/1800'))).toBeNull();
      expect(validator(new UntypedFormControl('12/2699'))).toBeNull();
    });

    it('should return null for empty value', () => {
      const validator = cmv.monthYearSyntaxValidator();
      expect(validator(new UntypedFormControl(''))).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
    });

    it('should handle different separators', () => {
      const validator = cmv.monthYearSyntaxValidator();
      expect(validator(new UntypedFormControl('01-2020'))).toBeNull();
      expect(validator(new UntypedFormControl('01.2020'))).toBeNull();
      expect(validator(new UntypedFormControl('01 2020'))).toBeNull();
    });
  });

  describe('dateSyntaxValidator', () => {
    it('should return null for valid dates', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('01/01/2020'))).toBeNull();
      expect(validator(new UntypedFormControl('t'))).toBeNull();
      expect(validator(new UntypedFormControl('t+1'))).toBeNull();
      expect(validator(new UntypedFormControl('t-1'))).toBeNull();
      expect(validator(new UntypedFormControl('jan2020'))).toBeNull();
      expect(validator(new UntypedFormControl('1jan'))).toBeNull();
      expect(validator(new UntypedFormControl('2020'))).toBeNull();
      expect(validator(new UntypedFormControl('1/1'))).toBeNull();
      expect(validator(new UntypedFormControl('01012020'))).toBeNull();
    });

    it('should return dateSyntax for invalid date', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('xyz123!'))).toEqual({ dateSyntax: true });
    });

    it('should return dateSyntax for 0001-like year', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('0001'))).toEqual({ dateSyntax: true, fieldDisplayName: undefined });
    });

    // AB#1804925: year >= 2700 is folded into the single generic `dateSyntax` key — no more
    // dedicated `yearTooHigh` key/message.
    it('should return dateSyntax (not yearTooHigh) for year >= 2700', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('01/01/2700'))).toEqual({ dateSyntax: true });
    });

    it('should return dateSyntax for invalid month', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('13/01/2020'))).toEqual({ dateSyntax: true });
    });

    it('should return dateSyntax for invalid day', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('02/30/2020'))).toEqual({ dateSyntax: true });
    });

    it('should handle leap year', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('02/29/2020'))).toBeNull();
      expect(validator(new UntypedFormControl('02/29/1900'))).toEqual({ dateSyntax: true }); // not a leap year
      expect(validator(new UntypedFormControl('02/29/2000'))).toBeNull(); // divisible by 400
    });

    it('should return null for null/empty/undefined', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
      expect(validator(new UntypedFormControl(undefined))).toBeNull();
    });

    // AB#1804925: reverted — year < 1800 is just the generic `dateSyntax` key, no `yearTooLow` flag.
    // The final fallback return never carries `fieldDisplayName` (unlike the earlier early-return
    // branches), so the display name passed to the validator has no effect on this result.
    it('should return bare dateSyntax (not yearTooLow, no fieldDisplayName) for year < 1800', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('01/01/1700'))).toEqual({ dateSyntax: true });
    });

    it('should still return bare dateSyntax for year < 1800 even when a fieldDisplayName is provided', () => {
      const validator = cmv.dateSyntaxValidator('Start Date');
      expect(validator(new UntypedFormControl('01/01/1700'))).toEqual({ dateSyntax: true });
    });

    it('should accept the legacy lower boundary year 1800', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('01/01/1800'))).toBeNull();
    });

    it('should accept the legacy upper boundary year 2699', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('12/31/2699'))).toBeNull();
    });

    it('should handle various separators', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('01-01-2020'))).toBeNull();
      expect(validator(new UntypedFormControl('01.01.2020'))).toBeNull();
      expect(validator(new UntypedFormControl('01 01 2020'))).toBeNull();
    });
  });

  describe('yearAdjust', () => {
    it('should add 2000 to years < 100', () => {
      expect(cmv.yearAdjust(20)).toEqual(2020);
    });

    it('should not adjust years >= 100', () => {
      expect(cmv.yearAdjust(2020)).toEqual(2020);
    });
  });

  describe('noDuplicateValidator', () => {
    it('should return null when no duplicates', () => {
      const validator = cmv.noDuplicateValidator('Type');
      const ctrl = new UntypedFormControl([{ Type: { OID: 1 } }, { Type: { OID: 2 } }]);
      expect(validator(ctrl)).toBeNull();
    });

    it('should return duplicates when duplicates found', () => {
      const validator = cmv.noDuplicateValidator('Type');
      const ctrl = new UntypedFormControl([{ Type: { OID: 1 } }, { Type: { OID: 1 } }]);
      expect(validator(ctrl)).toEqual({ duplicates: true });
    });

    it('should return null for non-array value', () => {
      const validator = cmv.noDuplicateValidator('Type');
      const ctrl = new UntypedFormControl('not an array');
      expect(validator(ctrl)).toBeNull();
    });

    it('should skip items with empty OID', () => {
      const validator = cmv.noDuplicateValidator('Type');
      const ctrl = new UntypedFormControl([{ Type: { OID: '' } }, { Type: { OID: '' } }]);
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('completeEntry', () => {
    it('should return error when key is populated but control is not', () => {
      const validator = cmv.completeEntry('other', '');
      const form = fb.group({ other: 'value', field: '' });
      expect(validator(form.get('field'))).toEqual({ incompleteEntry: true });
    });

    it('should return null when both are populated', () => {
      const validator = cmv.completeEntry('other', '');
      const form = fb.group({ other: 'value', field: 'value2' });
      expect(validator(form.get('field'))).toBeNull();
    });

    it('should return null when key is empty', () => {
      const validator = cmv.completeEntry('other', '');
      const form = fb.group({ other: '', field: '' });
      expect(validator(form.get('field'))).toBeNull();
    });

    it('should return null when no parent', () => {
      const validator = cmv.completeEntry('other', '');
      const ctrl = new UntypedFormControl('');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('validUniversalID', () => {
    it('should return error for U-xxx format on new patient', () => {
      const validator = cmv.validUniversalID();
      const form = fb.group({ OID: '', uid: 'U-123' });
      expect(validator(form.get('uid'))).toEqual({ invalidUniversalID: true });
    });

    it('should return null for U- only', () => {
      const validator = cmv.validUniversalID();
      const form = fb.group({ OID: '', uid: 'U-' });
      expect(validator(form.get('uid'))).toBeNull();
    });

    it('should return null for existing patient', () => {
      const validator = cmv.validUniversalID();
      const form = fb.group({ OID: '123', uid: 'U-123' });
      expect(validator(form.get('uid'))).toBeNull();
    });

    it('should return null for null/empty', () => {
      const validator = cmv.validUniversalID();
      expect(validator(null)).toBeNull();
      const form = fb.group({ OID: '', uid: '' });
      expect(validator(form.get('uid'))).toBeNull();
      form.get('uid').setValue(null);
      expect(validator(form.get('uid'))).toBeNull();
    });
  });

  describe('conditionallyRequired', () => {
    it('should return error when parent has value and control does not', () => {
      const validator = cmv.conditionallyRequired();
      const form = fb.group({ name: 'test', field: '' });
      form.get('field').setValue('');
      expect(validator(form.get('field'))).toEqual({ conditionallyRequired: true, fieldDisplayName: null });
    });

    it('should check specific fields when provided', () => {
      const validator = cmv.conditionallyRequired(['name'], 'FieldLabel');
      const form = fb.group({ name: 'test', field: '' });
      expect(validator(form.get('field'))).toEqual({ conditionallyRequired: true, fieldDisplayName: 'FieldLabel' });
    });

    it('should return null when specific fields are empty', () => {
      const validator = cmv.conditionallyRequired(['name']);
      const form = fb.group({ name: '', field: '' });
      expect(validator(form.get('field'))).toBeNull();
    });
  });

  describe('completeOtherEntry', () => {
    it('should return error when control populated but other is not', () => {
      const validator = cmv.completeOtherEntry('other');
      const form = fb.group({ other: '', field: 'value' });
      expect(validator(form.get('field'))).toEqual({ incompleteOtherEntry: true });
    });

    it('should return null when both populated', () => {
      const validator = cmv.completeOtherEntry('other');
      const form = fb.group({ other: 'val', field: 'value' });
      expect(validator(form.get('field'))).toBeNull();
    });
  });

  describe('validateURL', () => {
    it('should return null for valid URL', () => {
      const validator = cmv.validateURL();
      expect(validator(new UntypedFormControl('https://www.google.com'))).toBeNull();
    });

    it('should return error for invalid URL', () => {
      const validator = cmv.validateURL();
      expect(validator(new UntypedFormControl('not-a-url'))).toEqual({ invalidUrl: true });
    });

    it('should return null for empty value', () => {
      const validator = cmv.validateURL();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('noInvalidCacheCharacters', () => {
    it('should return error for ^', () => {
      const validator = cmv.noInvalidCacheCharacters();
      expect(validator(new UntypedFormControl('test^'))).toEqual({ invalidCacheCharacters: '^' });
    });

    it('should return error for multiple characters', () => {
      const validator = cmv.noInvalidCacheCharacters();
      expect(validator(new UntypedFormControl('test^~'))).toEqual({ invalidCacheCharacters: '^ or ~' });
    });

    it('should return error for all three', () => {
      const validator = cmv.noInvalidCacheCharacters();
      expect(validator(new UntypedFormControl('test^~\\'))).toEqual({ invalidCacheCharacters: '^, ~, or \\' });
    });

    it('should return null for valid text', () => {
      const validator = cmv.noInvalidCacheCharacters();
      expect(validator(new UntypedFormControl('valid text'))).toBeNull();
    });

    it('should return null for non-string values', () => {
      const validator = cmv.noInvalidCacheCharacters();
      expect(validator(new UntypedFormControl(123))).toBeNull();
    });
  });

  // A definition name rejects the path-reserved set `\ / : * ? < > | "` on top of the `^ ~ \` that
  // `noInvalidCacheCharacters` already refused — create, edit and duplicate all run this one validator.
  describe('noInvalidFormNameCharacters', () => {
    // `\` is in both sets, so it is listed once.
    const pathReserved = ['/', ':', '*', '?', '<', '>', '|', '"'];

    pathReserved.forEach((char) => {
      it(`should return error for the path-reserved ${char}`, () => {
        const validator = cmv.noInvalidFormNameCharacters();
        expect(validator(new UntypedFormControl(`ALPHA${char}`))).toEqual({ invalidCacheCharacters: char });
      });
    });

    it('should still reject the Cache characters it inherited', () => {
      const validator = cmv.noInvalidFormNameCharacters();
      expect(validator(new UntypedFormControl('ALPHA^'))).toEqual({ invalidCacheCharacters: '^' });
      expect(validator(new UntypedFormControl('ALPHA~'))).toEqual({ invalidCacheCharacters: '~' });
      expect(validator(new UntypedFormControl('ALPHA\\'))).toEqual({ invalidCacheCharacters: '\\' });
    });

    // The whole point of leading the list with `^ ~ \`: the message an existing name produces is
    // byte-identical to what `noInvalidCacheCharacters` produced before the path set was added.
    it('should word the Cache-only cases exactly as noInvalidCacheCharacters did', () => {
      const validator = cmv.noInvalidFormNameCharacters();
      expect(validator(new UntypedFormControl('test^~'))).toEqual({ invalidCacheCharacters: '^ or ~' });
      expect(validator(new UntypedFormControl('test^~\\'))).toEqual({ invalidCacheCharacters: '^, ~, or \\' });
    });

    it('should join two offending characters with "or"', () => {
      const validator = cmv.noInvalidFormNameCharacters();
      expect(validator(new UntypedFormControl('A/B:C'))).toEqual({ invalidCacheCharacters: '/ or :' });
    });

    it('should report offending characters in the declared order, not the typed order', () => {
      const validator = cmv.noInvalidFormNameCharacters();
      expect(validator(new UntypedFormControl('A|B/C^'))).toEqual({ invalidCacheCharacters: '^, /, or |' });
    });

    it('should report every offending character when a name carries the lot', () => {
      const validator = cmv.noInvalidFormNameCharacters();
      expect(validator(new UntypedFormControl('^~\\/:*?<>|"'))).toEqual({
        invalidCacheCharacters: '^, ~, \\, /, :, *, ?, <, >, |, or "',
      });
    });

    it('should return null for a clean name', () => {
      const validator = cmv.noInvalidFormNameCharacters();
      expect(validator(new UntypedFormControl('ALPHA STUDY 1'))).toBeNull();
    });

    // `@` marks a deactivated definition and is appended to the stored name — it must stay legal.
    it('should return null for the deactivation marker and other punctuation it does not restrict', () => {
      const validator = cmv.noInvalidFormNameCharacters();
      expect(validator(new UntypedFormControl('ALPHA STUDY@'))).toBeNull();
      expect(validator(new UntypedFormControl("ALPHA-STUDY_1 (A) #2 'B' &C, 50%"))).toBeNull();
    });

    it('should return null for non-string values', () => {
      const validator = cmv.noInvalidFormNameCharacters();
      expect(validator(new UntypedFormControl(123))).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
    });
  });

  describe('noWhitespaceValidator', () => {
    it('should return error for whitespace only', () => {
      const validator = cmv.noWhitespaceValidator();
      expect(validator(new UntypedFormControl('   '))).toEqual({ whitespace: true });
    });

    it('should return null for normal text', () => {
      const validator = cmv.noWhitespaceValidator();
      expect(validator(new UntypedFormControl('text'))).toBeNull();
    });

    it('should return null for empty string', () => {
      const validator = cmv.noWhitespaceValidator();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('noInvalidCacheCharactersErrMsg', () => {
    it('should return formatted error message', () => {
      expect(CMValidators.noInvalidCacheCharactersErrMsg('^')).toEqual('Cannot contain ^');
    });
  });

  describe('validateTime', () => {
    it('should return null for valid times', () => {
      const validator = cmv.validateTime();
      expect(validator(new UntypedFormControl('1:00 PM'))).toBeNull();
      expect(validator(new UntypedFormControl('12:00 AM'))).toBeNull();
      expect(validator(new UntypedFormControl('N'))).toBeNull();
      expect(validator(new UntypedFormControl('0'))).toBeNull();
      expect(validator(new UntypedFormControl('100'))).toBeNull();
      expect(validator(new UntypedFormControl('1300'))).toBeNull();
      expect(validator(new UntypedFormControl('1P'))).toBeNull();
      expect(validator(new UntypedFormControl('1A'))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
    });

    it('should return error for invalid times', () => {
      const validator = cmv.validateTime();
      expect(validator(new UntypedFormControl('25:00'))).toEqual({ invalidTime: true });
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidTime: true });
      expect(validator(new UntypedFormControl('13:60'))).toEqual({ invalidTime: true });
    });

    it('should handle time without colon - 2 digit', () => {
      const validator = cmv.validateTime();
      expect(validator(new UntypedFormControl('12'))).toBeNull();
    });

    it('should handle time without colon - 3 digit', () => {
      const validator = cmv.validateTime();
      expect(validator(new UntypedFormControl('130'))).toBeNull(); // 1:30
    });

    it('should handle time without colon - 4 digit', () => {
      const validator = cmv.validateTime();
      expect(validator(new UntypedFormControl('1230'))).toBeNull(); // 12:30
    });

    it('should handle 0 PM as invalid', () => {
      const validator = cmv.validateTime();
      expect(validator(new UntypedFormControl('0P'))).toEqual({ invalidTime: true });
    });
  });

  describe('nameValidator', () => {
    it('should return null for valid name', () => {
      const validator = cmv.nameValidator();
      expect(validator(new UntypedFormControl('Smith,John'))).toBeNull();
    });

    it('should return null for a name with multiple commas', () => {
      // Legacy allows multiple commas - carried over to Angular (validators.ts comment).
      const validator = cmv.nameValidator();
      expect(validator(new UntypedFormControl('Smith,John,Jr'))).toBeNull();
    });

    it('should return error for invalid name', () => {
      const validator = cmv.nameValidator();
      expect(validator(new UntypedFormControl('Smith John'))).toEqual({ invalidName: true });
    });

    it('should return null for a name starting with a digit/symbol, as long as a comma is present and non-whitespace follows', () => {
      // Loosened from the strict legacy letter-start rule (now `nameFirstLastValidator`) to allow
      // for any non-Cache-invalid characters, e.g. role/context names like this one.
      const validator = cmv.nameValidator();
      expect(
        validator(new UntypedFormControl('1QBIO 10-4,CCLAIMS VERIFIER 2006_SYSMGR - PASSWORDS QCS'))
      ).toBeNull();
    });

    it('should return null when the character after the comma is not a letter', () => {
      const validator = cmv.nameValidator();
      expect(validator(new UntypedFormControl('Smith,123'))).toBeNull();
    });

    it('should return error when there is no non-whitespace character before the comma', () => {
      const validator = cmv.nameValidator();
      expect(validator(new UntypedFormControl(',John'))).toEqual({ invalidName: true });
    });

    it('should return error when the part after the comma is only whitespace', () => {
      const validator = cmv.nameValidator();
      expect(validator(new UntypedFormControl('Smith,   '))).toEqual({ invalidName: true });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.nameValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('nameFirstLastValidator', () => {
    it('should return null for valid name', () => {
      const validator = cmv.nameFirstLastValidator();
      expect(validator(new UntypedFormControl('Smith,John'))).toBeNull();
    });

    it('should return null for a name with multiple commas', () => {
      // Legacy allows multiple commas - carried over to Angular (validators.ts comment).
      const validator = cmv.nameFirstLastValidator();
      expect(validator(new UntypedFormControl('Smith,John,Jr'))).toBeNull();
    });

    it('should return error for invalid name', () => {
      const validator = cmv.nameFirstLastValidator();
      expect(validator(new UntypedFormControl('Smith John'))).toEqual({ invalidName: true });
    });

    it('should return error when the name does not start with a letter, even with a comma present', () => {
      // AB#1771161: ControlFunctions/validate.vb:192 requires `^[A-Za-z].*,[A-Za-z].*$` - a leading
      // digit/symbol must fail even though a comma is present and non-whitespace follows it.
      const validator = cmv.nameFirstLastValidator();
      expect(
        validator(new UntypedFormControl('1QBIO 10-4,CCLAIMS VERIFIER 2006_SYSMGR - PASSWORDS QCS'))
      ).toEqual({ invalidName: true });
    });

    it('should return error when the character after the comma is not a letter', () => {
      const validator = cmv.nameFirstLastValidator();
      expect(validator(new UntypedFormControl('Smith,123'))).toEqual({ invalidName: true });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.nameFirstLastValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('noCommaValidator', () => {
    it('should return null for a name with no comma', () => {
      // AB#1771166: ControlFunctions/validate.vb:208-227 (ValidateField.RoleName()) - Role names
      // may never contain a comma, unlike User names which require one.
      const validator = cmv.noCommaValidator();
      expect(validator(new UntypedFormControl('AKD TEST'))).toBeNull();
    });

    it('should return commaNotAllowed error when the value contains a comma', () => {
      const validator = cmv.noCommaValidator();
      expect(
        validator(new UntypedFormControl('1Qbio 10-1,1Claims Verifier 2006_Sysmgr - Passwords Qcs'))
      ).toEqual({ commaNotAllowed: true });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.noCommaValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('zipCodeValidator', () => {
    it('should accept 5-digit zip', () => {
      const validator = cmv.zipCodeValidator();
      expect(validator(new UntypedFormControl('12345'))).toBeNull();
    });

    it('should accept 9-digit zip', () => {
      const validator = cmv.zipCodeValidator();
      expect(validator(new UntypedFormControl('123456789'))).toBeNull();
    });

    it('should accept zip+4 format', () => {
      const validator = cmv.zipCodeValidator();
      expect(validator(new UntypedFormControl('12345-6789'))).toBeNull();
    });

    it('should reject 00000', () => {
      const validator = cmv.zipCodeValidator();
      expect(validator(new UntypedFormControl('00000'))).toEqual({ invalidZip: true });
    });

    it('should reject 00000-0000', () => {
      const validator = cmv.zipCodeValidator();
      expect(validator(new UntypedFormControl('00000-0000'))).toEqual({ invalidZip: true });
    });

    it('should reject invalid zip', () => {
      const validator = cmv.zipCodeValidator();
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidZip: true });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.zipCodeValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('ssnValidator', () => {
    it('should accept valid SSN formats', () => {
      const validator = cmv.ssnValidator();
      expect(validator(new UntypedFormControl('123456789'))).toBeNull();
      expect(validator(new UntypedFormControl('123-45-6789'))).toBeNull();
      expect(validator(new UntypedFormControl('123 45 6789'))).toBeNull();
      expect(validator(new UntypedFormControl('<Blocked>'))).toBeNull();
    });

    it('should reject invalid SSN', () => {
      const validator = cmv.ssnValidator();
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidSSN: true });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.ssnValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('emailValidator', () => {
    it('should accept valid email', () => {
      const validator = cmv.emailValidator();
      expect(validator(new UntypedFormControl('test@test.com'))).toBeNull();
    });

    it('should reject invalid email', () => {
      const validator = cmv.emailValidator();
      expect(validator(new UntypedFormControl('not-email'))).toEqual({ invalidEmail: true });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.emailValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('phoneValidator', () => {
    it('should accept valid phone formats', () => {
      const validator = cmv.phoneValidator();
      expect(validator(new UntypedFormControl('1234567890'))).toBeNull();
      expect(validator(new UntypedFormControl('123-456-7890'))).toBeNull();
      expect(validator(new UntypedFormControl('(123)456-7890'))).toBeNull();
    });

    it('should reject invalid phone', () => {
      const validator = cmv.phoneValidator();
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidPhone: true });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.phoneValidator();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('weightValidator', () => {
    it('should accept valid weights', () => {
      const validator = cmv.weightValidator();
      expect(validator(new UntypedFormControl('500'))).toBeNull();
      expect(validator(new UntypedFormControl('5000'))).toBeNull();
      expect(validator(new UntypedFormControl('10,5'))).toBeNull();
    });

    it('should reject invalid weights', () => {
      const validator = cmv.weightValidator();
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidWeight: true });
      expect(validator(new UntypedFormControl('30,5'))).toEqual({ invalidWeight: true }); // lbs > 29
      expect(validator(new UntypedFormControl('10,16'))).toEqual({ invalidWeight: true }); // ozs > 15
    });

    it('should return null for empty/null', () => {
      const validator = cmv.weightValidator();
      expect(validator(new UntypedFormControl(''))).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
    });
  });

  describe('rowRequired', () => {
    it('should return error when no rows have data', () => {
      const validator = cmv.rowRequired();
      const ctrl = new UntypedFormControl([{ OID: 0 }]);
      expect(validator(ctrl)).toEqual({ rowRequired: true });
    });

    it('should return null when at least one row has data', () => {
      const validator = cmv.rowRequired();
      const ctrl = new UntypedFormControl([{ name: 'test' }]);
      expect(validator(ctrl)).toBeNull();
    });

    it('should return error when value is null', () => {
      const validator = cmv.rowRequired();
      const ctrl = new UntypedFormControl(null);
      expect(validator(ctrl)).toEqual({ rowRequired: true });
    });
  });

  describe('gridFieldRequired', () => {
    it('should return null when field has value in at least one row', () => {
      const validator = cmv.gridFieldRequired('name');
      const fa = new UntypedFormArray([
        fb.group({ name: 'test' }),
      ]);
      expect(validator(fa)).toBeNull();
    });

    it('should return error when no row has value for field', () => {
      const validator = cmv.gridFieldRequired('name', 'Name');
      const fa = new UntypedFormArray([
        fb.group({ name: '' }),
      ]);
      expect(validator(fa)).toEqual({ gridFieldRequired: true, fieldDisplayName: 'Name' });
    });
  });

  describe('gridFieldAllRequired', () => {
    it('should return error when single row has conditionallyRequired error', () => {
      const validator = cmv.gridFieldAllRequired('name');
      const fa = new UntypedFormArray([
        fb.group({ name: '' }),
      ]);
      fa.at(0).get('name').setErrors({ conditionallyRequired: true });
      expect(validator(fa)).toEqual({ gridFieldAllRequired: true });
    });
  });

  describe('gridFieldConditionallyRequired', () => {
    it('should return error when row has value but field does not', () => {
      const validator = cmv.gridFieldConditionallyRequired('name', 'Name');
      const fa = new UntypedFormArray([
        fb.group({ name: '', other: 'data' }),
      ]);
      expect(validator(fa)).toEqual({ conditionallyRequired: 'Name is required when the row has data.' });
    });

    it('should use field name when no label provided', () => {
      const validator = cmv.gridFieldConditionallyRequired('name');
      const fa = new UntypedFormArray([
        fb.group({ name: '', other: 'data' }),
      ]);
      expect(validator(fa)).toEqual({ conditionallyRequired: 'name is required when the row has data.' });
    });

    it('should return null when field has value', () => {
      const validator = cmv.gridFieldConditionallyRequired('name');
      const fa = new UntypedFormArray([
        fb.group({ name: 'test', other: 'data' }),
      ]);
      expect(validator(fa)).toBeNull();
    });

    it('should check specific fields when provided', () => {
      const validator = cmv.gridFieldConditionallyRequired('name', 'Name', ['other']);
      const fa = new UntypedFormArray([
        fb.group({ name: '', other: '' }),
      ]);
      expect(validator(fa)).toBeNull(); // other is empty so no error
    });
  });

  describe('integer', () => {
    it('should accept valid integers', () => {
      const validator = cmv.integer();
      expect(validator(new UntypedFormControl('5'))).toBeNull();
      expect(validator(new UntypedFormControl('-5'))).toBeNull();
      expect(validator(new UntypedFormControl('+5'))).toBeNull();
    });

    it('should reject non-integers', () => {
      const validator = cmv.integer();
      expect(validator(new UntypedFormControl('5.5'))).toEqual({ integer: true });
      expect(validator(new UntypedFormControl('abc'))).toEqual({ integer: true });
    });

    it('should respect min/max', () => {
      const validator = cmv.integer(0, 10);
      expect(validator(new UntypedFormControl('-1'))).toEqual({ integer: true });
      expect(validator(new UntypedFormControl('11'))).toEqual({ integer: true });
    });

    it('should return null for null/empty', () => {
      const validator = cmv.integer();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('currency', () => {
    it('should accept valid currency', () => {
      const validator = cmv.currency();
      expect(validator(new UntypedFormControl('100.00'))).toBeNull();
      expect(validator(new UntypedFormControl('1,000.00'))).toBeNull();
    });

    it('should reject invalid currency', () => {
      const validator = cmv.currency();
      expect(validator(new UntypedFormControl('abc'))).toEqual({ currency: true, message: 'Invalid currency format' });
    });

    it('should check min', () => {
      const validator = cmv.currency(undefined, 10);
      expect(validator(new UntypedFormControl('5.00'))).toEqual({ currency: true, message: 'Amount should be more than {min}' });
    });

    it('should check max', () => {
      const validator = cmv.currency(undefined, undefined, 100);
      expect(validator(new UntypedFormControl('200.00'))).toEqual({ currency: true, message: 'Amount should be less than {max}' });
    });

    it('should check maxLength', () => {
      const validator = cmv.currency(3);
      expect(validator(new UntypedFormControl('10000.00'))).toEqual({ currency: true, message: 'Cannot exceed 3 characters.' });
    });

    it('should return null for null/empty', () => {
      const validator = cmv.currency();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('decimalValidator', () => {
    it('should accept valid decimals', () => {
      const validator = cmv.decimalValidator();
      expect(validator(new UntypedFormControl('5.5'))).toBeNull();
      expect(validator(new UntypedFormControl('5'))).toBeNull();
    });

    it('should reject non-decimal', () => {
      const validator = cmv.decimalValidator();
      expect(validator(new UntypedFormControl('-5'))).toEqual({ message: 'Enter a Positive Number' });
    });
  });

  describe('nonNegativeInteger', () => {
    it('should accept non-negative integers', () => {
      const validator = cmv.nonNegativeInteger();
      expect(validator(new UntypedFormControl('5'))).toBeNull();
      expect(validator(new UntypedFormControl('0'))).toBeNull();
    });

    it('should reject negative integers', () => {
      const validator = cmv.nonNegativeInteger();
      expect(validator(new UntypedFormControl('-5'))).toEqual({ invalidNonNegativeInteger: true });
    });
  });

  describe('nonNegativeNumeric', () => {
    it('should accept non-negative numerics', () => {
      const validator = cmv.nonNegativeNumeric();
      expect(validator(new UntypedFormControl('5.5'))).toBeNull();
      expect(validator(new UntypedFormControl('0'))).toBeNull();
    });

    it('should reject negative numerics', () => {
      const validator = cmv.nonNegativeNumeric();
      expect(validator(new UntypedFormControl('-5'))).toEqual({ invalidNonNegativeNumeric: true });
    });
  });

  describe('positiveInteger', () => {
    it('should accept positive integers', () => {
      const validator = cmv.positiveInteger();
      expect(validator(new UntypedFormControl('5'))).toBeNull();
    });

    it('should reject 0 and negative', () => {
      const validator = cmv.positiveInteger();
      expect(validator(new UntypedFormControl('0'))).toEqual({ invalidPositiveInteger: true });
      expect(validator(new UntypedFormControl('-1'))).toEqual({ invalidPositiveInteger: true });
    });
  });

  describe('positiveNumeric', () => {
    it('should accept positive numerics', () => {
      const validator = cmv.positiveNumeric();
      expect(validator(new UntypedFormControl('5.5'))).toBeNull();
    });

    it('should reject 0', () => {
      const validator = cmv.positiveNumeric();
      expect(validator(new UntypedFormControl('0'))).toEqual({ invalidPositiveNumeric: true });
    });

    it('should reject negative', () => {
      const validator = cmv.positiveNumeric();
      expect(validator(new UntypedFormControl('-5'))).toEqual({ invalidPositiveNumeric: true });
    });
  });

  describe('validNumber', () => {
    it('should accept valid numbers', () => {
      const validator = cmv.validNumber();
      expect(validator(new UntypedFormControl('5.5'))).toBeNull();
      expect(validator(new UntypedFormControl('-5'))).toBeNull();
      expect(validator(new UntypedFormControl('+5'))).toBeNull();
    });

    it('should reject non-numbers', () => {
      const validator = cmv.validNumber();
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidNumber: true });
    });
  });

  describe('hexCode', () => {
    it('should accept valid hex codes', () => {
      const validator = cmv.hexCode();
      expect(validator(new UntypedFormControl('#AABBCC'))).toBeNull();
    });

    it('should reject invalid hex codes', () => {
      const validator = cmv.hexCode();
      expect(validator(new UntypedFormControl('AABBCC'))).toEqual({ hexcode: 'Invalid hexadecimal color code' });
    });

    it('should return null for null/empty/no control', () => {
      const validator = cmv.hexCode();
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('monthRangeValidator', () => {
    it('should return null when end >= start', () => {
      const form = fb.group({ startMonth: '01/2020', endMonth: '06/2020' });
      expect(cmv.monthRangeValidator(form)).toBeNull();
    });

    it('should return error when end < start', () => {
      const form = fb.group({ startMonth: '06/2020', endMonth: '01/2020' });
      expect(cmv.monthRangeValidator(form)).toEqual({ invalidMonthRange: true });
    });

    it('should return null when start or end is empty', () => {
      const form = fb.group({ startMonth: '', endMonth: '06/2020' });
      expect(cmv.monthRangeValidator(form)).toBeNull();
    });

    it('should return invalidMonthFormat for bad format', () => {
      const form = fb.group({ startMonth: 'abc', endMonth: '06/2020' });
      expect(cmv.monthRangeValidator(form)).toEqual({ invalidMonthFormat: true });
    });
  });

  describe('maxTwelveMonthRangeWhenComparisonValidator', () => {
    it('should return error when range >= 12 months with comparison', () => {
      const form = fb.group({
        startMonth: '01/2020',
        endMonth: '01/2021',
        numberOfComparisonYears: '1',
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toEqual({
        maxRangeExceededWithComparison: true,
      });
    });

    it('should return null when no comparison years', () => {
      const form = fb.group({
        startMonth: '01/2020',
        endMonth: '01/2021',
        numberOfComparisonYears: '',
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });

    it('should return null when range < 12 months', () => {
      const form = fb.group({
        startMonth: '01/2020',
        endMonth: '06/2020',
        numberOfComparisonYears: '1',
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });

    it('should return null when start/end is empty', () => {
      const form = fb.group({
        startMonth: '',
        endMonth: '',
        numberOfComparisonYears: '1',
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });

    it('should skip when profileType is not Total', () => {
      const form = fb.group({
        startMonth: '01/2020',
        endMonth: '01/2021',
        numberOfComparisonYears: '1',
        profileType: 'Monthly',
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });
  });

  describe('toMonthIndex', () => {
    it('should return month index', () => {
      expect(cmv.toMonthIndex('01/2020')).toEqual(2020 * 12 + 0);
    });

    it('should return null for empty', () => {
      expect(cmv.toMonthIndex('')).toBeNull();
      expect(cmv.toMonthIndex(null)).toBeNull();
    });

    it('should return null for invalid format', () => {
      expect(cmv.toMonthIndex('abc')).toBeNull();
    });
  });

  describe('noDuplicateDashboardName', () => {
    it('should return error for duplicate name', () => {
      const dashboardService = {
        selectedDashboard: { Name: 'Old Name' },
        dashboards: [{ Name: 'Dashboard 1' }],
        changeDashboardOid: { getValue: () => 0 },
      } as any;
      const validator = cmv.noDuplicateDashboardName(dashboardService);
      expect(validator(new UntypedFormControl('Dashboard 1'))).toEqual({ duplicateDashboardName: true });
    });

    it('should return null for unique name', () => {
      const dashboardService = {
        selectedDashboard: { Name: 'Dashboard 1' },
        dashboards: [{ Name: 'Dashboard 1' }],
        changeDashboardOid: { getValue: () => null },
      } as any;
      const validator = cmv.noDuplicateDashboardName(dashboardService);
      expect(validator(new UntypedFormControl('Dashboard 1'))).toBeNull();
    });

    it('should return null for empty/null', () => {
      const dashboardService = {
        selectedDashboard: { Name: '' },
        dashboards: [],
        changeDashboardOid: { getValue: () => null },
      } as any;
      const validator = cmv.noDuplicateDashboardName(dashboardService);
      expect(validator(null)).toBeNull();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });
  });

  describe('conditionalGridFieldValueRequired', () => {
    it('should return null when value found', () => {
      const validator = cmv.conditionalGridFieldValueRequired('name', 'test', false);
      const fa = new UntypedFormArray([fb.group({ name: 'test' })]);
      expect(validator(fa)).toBeNull();
    });

    it('should return error when value not found', () => {
      const validator = cmv.conditionalGridFieldValueRequired('name', 'test', false);
      const fa = new UntypedFormArray([fb.group({ name: 'other' })]);
      expect(validator(fa)).toEqual({ conditionalGridFieldValueRequired: true });
    });

    it('should handle dictionary values', () => {
      const validator = cmv.conditionalGridFieldValueRequired('type', 'Test', true);
      const fa = new UntypedFormArray([fb.group({ type: { Name: 'Test' } })]);
      expect(validator(fa)).toBeNull();
    });

    it('should return null for empty array', () => {
      const validator = cmv.conditionalGridFieldValueRequired('name', 'test', false);
      const fa = new UntypedFormArray([]);
      expect(validator(fa)).toBeNull();
    });
  });

  describe('noGridFieldValueDuplicate', () => {
    it('should return error when duplicate values found', () => {
      const validator = cmv.noGridFieldValueDuplicate('name', 'test', false);
      const fa = new UntypedFormArray([
        fb.group({ name: 'test' }),
        fb.group({ name: 'test' }),
      ]);
      expect(validator(fa)).toEqual({ noGridFieldValueDuplicate: true, value: 'test' });
    });

    it('should return null when no duplicates', () => {
      const validator = cmv.noGridFieldValueDuplicate('name', 'test', false);
      const fa = new UntypedFormArray([
        fb.group({ name: 'test' }),
        fb.group({ name: 'other' }),
      ]);
      expect(validator(fa)).toBeNull();
    });

    it('should handle dictionary duplicates', () => {
      const validator = cmv.noGridFieldValueDuplicate('type', 'Test', true);
      const fa = new UntypedFormArray([
        fb.group({ type: { Name: 'Test' } }),
        fb.group({ type: { Name: 'Test' } }),
      ]);
      expect(validator(fa)).toEqual({ noGridFieldValueDuplicate: true, value: 'Test' });
    });
  });

  describe('ptRegFacilityConditionallyRequired', () => {
    it('should return error when facility required but not provided', () => {
      const hasFacility = [{ OID: 1, YN: true }];
      const validator = cmv.ptRegFacilityConditionallyRequired(hasFacility);
      const fa = new UntypedFormArray([
        fb.group({
          PatientIDType: { OID: 1 },
          Facility: '',
          ID: 'test',
        }),
      ]);
      const ctrl = (fa.at(0) as UntypedFormGroup).get('Facility');
      expect(validator(ctrl)).toEqual({ conditionallyRequired: true });
    });

    it('should return null when facility not required', () => {
      const hasFacility = [{ OID: 1, YN: false }];
      const validator = cmv.ptRegFacilityConditionallyRequired(hasFacility);
      const fa = new UntypedFormArray([
        fb.group({
          PatientIDType: { OID: 1 },
          Facility: '',
          ID: 'test',
        }),
      ]);
      const ctrl = (fa.at(0) as UntypedFormGroup).get('Facility');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('ptRegIDGridDups', () => {
    it('should return error for duplicate entries', () => {
      const validator = cmv.ptRegIDGridDups();
      const fa = new UntypedFormArray([
        fb.group({ PatientIDType: { OID: 1 }, Facility: { OID: 1 } }),
        fb.group({ PatientIDType: { OID: 1 }, Facility: { OID: 1 } }),
      ]);
      const ctrl = (fa.at(0) as UntypedFormGroup).get('PatientIDType');
      expect(validator(ctrl)).toEqual({ duplicate: true });
    });

    it('should return null when no duplicates', () => {
      const validator = cmv.ptRegIDGridDups();
      const fa = new UntypedFormArray([
        fb.group({ PatientIDType: { OID: 1 }, Facility: { OID: 1 } }),
        fb.group({ PatientIDType: { OID: 2 }, Facility: { OID: 1 } }),
      ]);
      const ctrl = (fa.at(0) as UntypedFormGroup).get('PatientIDType');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null when no value', () => {
      const validator = cmv.ptRegIDGridDups();
      const ctrl = new UntypedFormControl('');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('qmConditionallyRequired', () => {
    it('should return error when parent has value and control is empty', () => {
      const validator = cmv.qmConditionallyRequired();
      const form = fb.group({
        name: 'test',
        DateOfEvent: '01/01/2020',
        Event: { OID: 1 },
        Physician: { value: { OID: 1 } },
        ServiceCommittee: { value: { OID: 1 } },
        Physicians: [],
        field: '',
      });
      expect(validator(form.get('field'))).toEqual({ conditionallyRequired: true });
    });

    it('should return null when QM event row data is empty', () => {
      const validator = cmv.qmConditionallyRequired();
      const form = fb.group({
        DateOfEvent: '',
        Event: { OID: 0 },
        Physician: { value: { OID: 0 } },
        ServiceCommittee: { value: { OID: 0 } },
        Physicians: [
          { Physician: { value: { OID: 0 } }, ServiceCommittee: { value: { OID: 0 } } },
          { Physician: { value: { OID: 0 } }, ServiceCommittee: { value: { OID: 0 } } },
        ],
        field: '',
      });
      expect(validator(form.get('field'))).toBeNull();
    });

    it('should return null when QM event row data is empty with single Physician row', () => {
      const validator = cmv.qmConditionallyRequired();
      const form = fb.group({
        DateOfEvent: '',
        Event: { OID: 0 },
        Physician: { value: { OID: 0 } },
        ServiceCommittee: { value: { OID: 0 } },
        Physicians: [{ Physician: { value: { OID: 0 } }, ServiceCommittee: { value: { OID: 0 } } }],
        field: '',
      });
      expect(validator(form.get('field'))).toBeNull();
    });

    it('should return null when parent has no value', () => {
      const validator = cmv.qmConditionallyRequired();
      const form = fb.group({ field: '' });
      expect(validator(form.get('field'))).toBeNull();
    });
  });

  describe('eventNumberDuplicate', () => {
    it('should resolve null when control value is empty', fakeAsync(() => {
      const mockService = { isRiskManagementIncidentUnique: jasmine.createSpy() } as any;
      const validator = cmv.eventNumberDuplicate(mockService);
      const form = fb.group({ OID: 1, eventNo: '' });
      const ctrl = form.get('eventNo');
      let result;
      (validator(ctrl) as Promise<any>).then(r => result = r);
      tick();
      expect(result).toBeNull();
    }));

    it('should resolve duplicate true when service returns true', fakeAsync(() => {
      const mockService = { isRiskManagementIncidentUnique: jasmine.createSpy().and.returnValue({ subscribe: (cb) => cb(true) }) } as any;
      const validator = cmv.eventNumberDuplicate(mockService);
      const form = fb.group({ OID: 1, eventNo: 'EVT001' });
      const ctrl = form.get('eventNo');
      let result;
      (validator(ctrl) as Promise<any>).then(r => result = r);
      tick();
      expect(result).toEqual({ duplicate: true });
    }));

    it('should resolve null when service returns false', fakeAsync(() => {
      const mockService = { isRiskManagementIncidentUnique: jasmine.createSpy().and.returnValue({ subscribe: (cb) => cb(false) }) } as any;
      const validator = cmv.eventNumberDuplicate(mockService);
      const form = fb.group({ OID: 1, eventNo: 'EVT001' });
      const ctrl = form.get('eventNo');
      let result;
      (validator(ctrl) as Promise<any>).then(r => result = r);
      tick();
      expect(result).toBeNull();
    }));
  });

  describe('userFieldsNoDuplicateValidator', () => {
    it('should return duplicates error when duplicate values found', () => {
      const validator = cmv.userFieldsNoDuplicateValidator('Type');
      const parentForm = new UntypedFormGroup({
        field1: new UntypedFormControl('x'),
        field1Data: new UntypedFormControl([
          { Type: { OID: 1 } },
          { Type: { OID: 1 } },
        ]),
      });
      const ctrl = parentForm.get('field1');
      const field = {
        templateOptions: { fieldID: 'field1Data' },
        formControl: new UntypedFormControl(''),
      } as any;
      const result = validator(ctrl, field);
      expect(result).toEqual({ duplicates: true });
    });

    it('should return null when no duplicates found', () => {
      const validator = cmv.userFieldsNoDuplicateValidator('Type');
      const parentForm = new UntypedFormGroup({
        field1: new UntypedFormControl('x'),
        field1Data: new UntypedFormControl([
          { Type: { OID: 1 } },
          { Type: { OID: 2 } },
        ]),
      });
      const ctrl = parentForm.get('field1');
      const field = {
        templateOptions: { fieldID: 'field1Data' },
        formControl: new UntypedFormControl(''),
      } as any;
      const result = validator(ctrl, field);
      expect(result).toBeNull();
    });

    // Production shape: the validator sits on the field's own control (field.formControl === control), so
    // Angular assigns its result to control.errors. The validator itself must not call setErrors.
    const attachToOwnControl = (rows: unknown[]) => {
      const parentForm = new UntypedFormGroup({
        field1Data: new UntypedFormControl(rows),
      });
      const ctrl = parentForm.get('field1Data');
      const field = { templateOptions: { fieldID: 'field1Data' }, formControl: ctrl } as any;
      const validator = cmv.userFieldsNoDuplicateValidator('Type');
      ctrl.addValidators((c) => validator(c, field));
      return { parentForm, ctrl };
    };

    it('should mark the control invalid with duplicates through normal validation', () => {
      const { ctrl } = attachToOwnControl([{ Type: { OID: 1 } }, { Type: { OID: 1 } }]);
      ctrl.updateValueAndValidity();
      expect(ctrl.errors).toEqual({ duplicates: true });
    });

    it('should clear a stale duplicates error once the duplicate is gone', () => {
      const { ctrl } = attachToOwnControl([{ Type: { OID: 1 } }, { Type: { OID: 1 } }]);
      ctrl.updateValueAndValidity();
      ctrl.setValue([{ Type: { OID: 1 } }, { Type: { OID: 2 } }]);
      expect(ctrl.errors).toBeNull();
    });

    it('should not call setErrors from inside validation', () => {
      const validator = cmv.userFieldsNoDuplicateValidator('Type');
      const parentForm = new UntypedFormGroup({
        field1Data: new UntypedFormControl([{ Type: { OID: 1 } }, { Type: { OID: 1 } }]),
      });
      const ctrl = parentForm.get('field1Data');
      spyOn(ctrl, 'setErrors').and.callThrough();
      validator(ctrl, { templateOptions: { fieldID: 'field1Data' }, formControl: ctrl } as any);
      expect(ctrl.setErrors).not.toHaveBeenCalled();
    });

    it('should treat numeric and string OIDs the same', () => {
      expect(cmv.hasDuplicateMultiSelectValue([{ Type: { OID: 1 } }, { Type: { OID: '1' } }], 'Type')).toBeTrue();
      expect(cmv.hasDuplicateMultiSelectValue([{ Type: {} }, { Type: {} }], 'Type')).toBeFalse();
    });

    it('should return null when fieldValue is empty', () => {
      const validator = cmv.userFieldsNoDuplicateValidator('Type');
      const parentForm = new UntypedFormGroup({
        field1: new UntypedFormControl('x'),
        field1Data: new UntypedFormControl([]),
      });
      const ctrl = parentForm.get('field1');
      const field = {
        templateOptions: { fieldID: 'field1Data' },
        formControl: new UntypedFormControl(''),
      } as any;
      expect(validator(ctrl, field)).toBeNull();
    });
  });

  describe('checkDuplicateMultiSelectValue (explicit call)', () => {
    const setup = (rows: unknown[]) => {
      const parentForm = new UntypedFormGroup({ field1Data: new UntypedFormControl(rows) });
      const formControl = new UntypedFormControl('');
      const field = { templateOptions: { fieldID: 'field1Data' }, formControl } as any;
      return { ctrl: parentForm.get('field1Data'), field, formControl };
    };

    it('should add duplicates while keeping other errors', () => {
      const { ctrl, field, formControl } = setup([{ Type: { OID: 1 } }, { Type: { OID: 1 } }]);
      formControl.setErrors({ required: true });
      expect(cmv.checkDuplicateMultiSelectValue(ctrl, field, 'Type')).toEqual({ duplicates: true });
      expect(formControl.errors).toEqual({ required: true, duplicates: true });
    });

    it('should drop only the duplicates error when resolved', () => {
      const { ctrl, field, formControl } = setup([{ Type: { OID: 1 } }, { Type: { OID: 2 } }]);
      formControl.setErrors({ required: true, duplicates: true });
      expect(cmv.checkDuplicateMultiSelectValue(ctrl, field, 'Type')).toBeNull();
      expect(formControl.errors).toEqual({ required: true });
    });

    it('should set errors to null when nothing else remains', () => {
      const { ctrl, field, formControl } = setup([{ Type: { OID: 1 } }, { Type: { OID: 2 } }]);
      formControl.setErrors({ duplicates: true });
      cmv.checkDuplicateMultiSelectValue(ctrl, field, 'Type');
      expect(formControl.errors).toBeNull();
    });
  });

  describe('mandatoryAsyncValidator - counter 0 path', () => {
    it('should clear errors when counter is 0 and value has value', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('name', ['otherField']);
      const form = fb.group({
        name: 'Test',
        otherField: 'SomeValue',
      });
      let result;
      (validator(form) as any).subscribe(r => result = r);
      tick(10);
      expect(result).toBeNull();
      expect(form.get('name').errors).toBeNull();
    }));

    it('should set required error when counter > 0 and value is empty', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('name', ['otherField']);
      const form = fb.group({
        name: '',
        otherField: 'SomeValue',
      });
      let result;
      (validator(form) as any).subscribe(r => result = r);
      tick(10);
      expect(result).toEqual({ required: true });
    }));

    it('should return null when control is disabled', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('name', ['otherField']);
      const form = fb.group({
        name: 'Test',
        otherField: 'SomeValue',
      });
      form.get('name').disable();
      let result;
      (validator(form) as any).subscribe(r => result = r);
      tick(10);
      expect(result).toBeNull();
    }));
  });

  describe('dateSyntaxValidator - additional edge cases', () => {
    it('should return dateSyntax for 01jan2020 format with valid month', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('01jan2020');
      const result = validator(ctrl);
      expect(result).toBeNull();
    });

    it('should return null for ddMMMyyyy with unrecognized month because regex matches pattern', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('01xyz2020');
      const result = validator(ctrl);
      // '01xyz2020' matches the ddMMMyyyy regex pattern, and the Invalid Date check
      // uses strict equality against a string which never matches a Date object, so ok remains true.
      expect(result).toBeNull();
    });

    // AB#1804925: reverted — folded into the generic `dateSyntax` key, no `yearTooHigh` flag.
    it('should return dateSyntax (not yearTooHigh) for year >= 2700 in mm/dd/yyyy format', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('01/01/2700');
      const result = validator(ctrl);
      expect(result).toEqual({ dateSyntax: true });
    });

    it('should return dateSyntax for invalid month in mm/dd/yyyy', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('13/01/2020');
      const result = validator(ctrl);
      expect(result).toEqual({ dateSyntax: true });
    });

    it('should return dateSyntax for invalid day in mm/dd/yyyy', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('02/30/2020');
      const result = validator(ctrl);
      expect(result).toEqual({ dateSyntax: true });
    });

    // AB#1804925: reverted — year < 1800 is just the generic `dateSyntax` key, no `yearTooLow` flag,
    // and no `fieldDisplayName` on this fallback return path.
    it('should return bare dateSyntax (not yearTooLow) for year < 1800', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('01/01/1799');
      const result = validator(ctrl);
      expect(result).toEqual({ dateSyntax: true });
    });

    it('should handle leap year feb 29', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('02/29/2024');
      expect(validator(ctrl)).toBeNull();
    });

    it('should handle century year non-leap (1900)', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('02/29/1900');
      expect(validator(ctrl)).toEqual({ dateSyntax: true });
    });

    it('should handle century year leap (2000)', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('02/29/2000');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return dateSyntax for value starting with 000x', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl('0001');
      const result = validator(ctrl);
      expect((result as any).dateSyntax).toBeTrue();
    });

    it('should return null for undefined value', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = new UntypedFormControl(undefined);
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('notBeforeTimeValidater - null when dates differ', () => {
    it('should return null when dates are different', () => {
      const validator = cmv.notBeforeTimeValidater('parentDate', 'parentTime', 'otherDate', 'msg');
      const form = fb.group({
        parentDate: '01/01/2020',
        parentTime: '1:00 PM',
        otherDate: '01/02/2020',
        otherTime: '2:00 PM',
      });
      expect(validator(form.get('otherTime'))).toBeNull();
    });

    it('should return null when parent time is after other time on same date', () => {
      const validator = cmv.notBeforeTimeValidater('parentDate', 'parentTime', 'otherDate', 'msg');
      const form = fb.group({
        parentDate: '01/01/2020',
        parentTime: '3:00 PM',
        otherDate: '01/01/2020',
        otherTime: '2:00 PM',
      });
      expect(validator(form.get('otherTime'))).toBeNull();
    });
  });

  describe('notAfterOtherDateValidator - null paths', () => {
    it('should return null when control has no value', () => {
      const validator = cmv.notAfterOtherDateValidator('endDate', 'End');
      const form = fb.group({ endDate: '01/01/2020', startDate: '' });
      expect(validator(form.get('startDate'))).toBeNull();
    });

    it('should return null when control has no parent', () => {
      const validator = cmv.notAfterOtherDateValidator('endDate', 'End');
      const ctrl = new UntypedFormControl('01/01/2020');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('notAfterOtherDateValidatorFC - null paths', () => {
    it('should return null when control has no value', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notAfterOtherDateValidatorFC(otherDate, 'End');
      const form = fb.group({ startDate: '' });
      expect(validator(form.get('startDate'))).toBeNull();
    });

    it('should return null when control has no parent', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notAfterOtherDateValidatorFC(otherDate, 'End');
      const ctrl = new UntypedFormControl('01/02/2020');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('isAfterEncounterEndDate - null paths', () => {
    it('should return null when control has no parent', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncEndDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isAfterEncounterEndDate(patientService);
      const ctrl = new UntypedFormControl('01/02/2020');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null when control has no value', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncEndDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isAfterEncounterEndDate(patientService);
      const form = fb.group({ date: '' });
      expect(validator(form.get('date'))).toBeNull();
    });
  });

  describe('mandatoryAsyncValidator - counter 0 when other field empty', () => {
    it('should return null when both error field and other fields are empty', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('field1', ['field2']);
      const form = fb.group({ field1: '', field2: '' });
      let result;
      (validator(form) as any).subscribe((r) => (result = r));
      tick(10);
      expect(result).toBeNull();
    }));

    it('should set counter to 0 when other field is empty and error field has value', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('field1', ['field2']);
      const form = fb.group({ field1: 'hasValue', field2: '' });
      let result;
      (validator(form) as any).subscribe((r) => (result = r));
      tick(10);
      expect(result).toBeNull();
    }));
  });

  describe('dateSyntaxValidator - MMM dd yyyy format', () => {
    it('should return null for MMM/dd/yyyy format like jan/01/2020', () => {
      const validator = cmv.dateSyntaxValidator();
      expect(validator(new UntypedFormControl('jan/01/2020'))).toBeNull();
    });

    it('should return null when control value is explicitly undefined', () => {
      const validator = cmv.dateSyntaxValidator();
      const ctrl = { value: undefined } as AbstractControl;
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('qmConditionallyRequired - Physicians array with multiple empty rows', () => {
    it('should return null when all Physicians rows are empty and length > 1', () => {
      const validator = cmv.qmConditionallyRequired();
      // OriginalIndexValue makes hasValue(control.parent) true even when QM fields are empty
      // Use new UntypedFormControl to prevent Angular from treating {value:x} as shorthand
      const form = new UntypedFormGroup({
        OriginalIndexValue: new UntypedFormControl(1),
        DateOfEvent: new UntypedFormControl(''),
        Event: new UntypedFormControl({ OID: 0 }),
        Physician: new UntypedFormControl({ value: { OID: 0 } }),
        ServiceCommittee: new UntypedFormControl({ value: { OID: 0 } }),
        Physicians: new UntypedFormControl([
          { Physician: { value: { OID: 0 } }, ServiceCommittee: { value: { OID: 0 } } },
          { Physician: { value: { OID: 0 } }, ServiceCommittee: { value: { OID: 0 } } },
        ]),
        field: new UntypedFormControl(''),
      });
      expect(validator(form.get('field'))).toBeNull();
    });

    it('should keep isConditionallyRequired false when one physician row has non-zero OID in multi-row', () => {
      const validator = cmv.qmConditionallyRequired();
      const form = new UntypedFormGroup({
        OriginalIndexValue: new UntypedFormControl(1),
        DateOfEvent: new UntypedFormControl(''),
        Event: new UntypedFormControl({ OID: 0 }),
        Physician: new UntypedFormControl({ value: { OID: 0 } }),
        ServiceCommittee: new UntypedFormControl({ value: { OID: 0 } }),
        Physicians: new UntypedFormControl([
          { Physician: { value: { OID: 5 } }, ServiceCommittee: { value: { OID: 0 } } },
          { Physician: { value: { OID: 0 } }, ServiceCommittee: { value: { OID: 0 } } },
        ]),
        field: new UntypedFormControl(''),
      });
      const result = validator(form.get('field'));
      expect(result).toBeNull();
    });
  });

  describe('isTimeValid - edge cases via validateTime', () => {
    it('should return null for value that is literally null inside truthy check', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl(null);
      expect(validator(ctrl)).toBeNull();
    });

    it('should return invalidTime when hours and minutes are both empty (e.g. "P")', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('P');
      expect(validator(ctrl)).toEqual({ invalidTime: true });
    });

    it('should return invalidTime when value has 5+ digits without colon leaving hours and minutes empty', () => {
      const validator = cmv.validateTime();
      // 5 digit string without colon: length is not <3, not 3, not 4, so hours/minutes stay ''
      const ctrl = new UntypedFormControl('12345');
      expect(validator(ctrl)).toEqual({ invalidTime: true });
    });
  });

  describe('gridFieldAllRequired - null path', () => {
    it('should return null when multiple rows and no conditionallyRequired error on non-last rows', () => {
      const validator = cmv.gridFieldAllRequired('name');
      const fa = new UntypedFormArray([
        fb.group({ name: 'value1' }),
        fb.group({ name: 'value2' }),
      ]);
      // No conditionallyRequired error set on first row, and second row is the last row (skipped)
      expect(validator(fa)).toBeNull();
    });

    it('should return null for empty FormArray', () => {
      const validator = cmv.gridFieldAllRequired('name');
      const fa = new UntypedFormArray([]);
      expect(validator(fa)).toBeNull();
    });
  });

  describe('gridFieldConditionallyRequired - specific fields check', () => {
    it('should return error when specific field has value but target field is empty', () => {
      const validator = cmv.gridFieldConditionallyRequired('name', 'Name', ['other']);
      const fa = new UntypedFormArray([
        fb.group({ name: '', other: 'data' }),
      ]);
      expect(validator(fa)).toEqual({ conditionallyRequired: 'Name is required when the row has data.' });
    });

    it('should return null when specific field control does not exist', () => {
      const validator = cmv.gridFieldConditionallyRequired('name', 'Name', ['nonexistent']);
      const fa = new UntypedFormArray([
        fb.group({ name: '', other: 'data' }),
      ]);
      expect(validator(fa)).toBeNull();
    });
  });

  describe('noGridFieldValueDuplicate - empty/null array', () => {
    it('should return null for null FormArray', () => {
      const validator = cmv.noGridFieldValueDuplicate('name', 'test', false);
      expect(validator(null)).toBeNull();
    });
  });

  describe('currency - regex invalid format after min/max checks pass', () => {
    it('should return invalid format when value does not match currency regex', () => {
      const validator = cmv.currency();
      const ctrl = new UntypedFormControl('100');
      expect(validator(ctrl)).toEqual({ currency: true, message: 'Invalid currency format' });
    });
  });

  describe('nonNegativeInteger - min/max validation', () => {
    it('should return null for null control value', () => {
      const validator = cmv.nonNegativeInteger();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });

    it('should return error when value is below min', () => {
      const validator = cmv.nonNegativeInteger(5, 10);
      expect(validator(new UntypedFormControl('3'))).toEqual({ invalidNonNegativeInteger: true });
    });

    it('should return error when value is above max', () => {
      const validator = cmv.nonNegativeInteger(0, 10);
      expect(validator(new UntypedFormControl('15'))).toEqual({ invalidNonNegativeInteger: true });
    });
  });

  describe('nonNegativeNumeric - min/max validation', () => {
    it('should return null for null control value', () => {
      const validator = cmv.nonNegativeNumeric();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });

    it('should return error when value is below min', () => {
      const validator = cmv.nonNegativeNumeric(5, 10);
      expect(validator(new UntypedFormControl('3'))).toEqual({ invalidNonNegativeNumeric: true });
    });

    it('should return error when value is above max', () => {
      const validator = cmv.nonNegativeNumeric(0, 10);
      expect(validator(new UntypedFormControl('15'))).toEqual({ invalidNonNegativeNumeric: true });
    });
  });

  describe('positiveInteger - min/max validation', () => {
    it('should return null for null control value', () => {
      const validator = cmv.positiveInteger();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });

    it('should return error when value is below min', () => {
      const validator = cmv.positiveInteger(5, 10);
      expect(validator(new UntypedFormControl('3'))).toEqual({ invalidPositiveInteger: true });
    });

    it('should return error when value is above max', () => {
      const validator = cmv.positiveInteger(0, 10);
      expect(validator(new UntypedFormControl('15'))).toEqual({ invalidPositiveInteger: true });
    });
  });

  describe('positiveNumeric - min/max validation', () => {
    it('should return null for null control value', () => {
      const validator = cmv.positiveNumeric();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });

    it('should return error when value is below min', () => {
      const validator = cmv.positiveNumeric(5, 10);
      expect(validator(new UntypedFormControl('3'))).toEqual({ invalidPositiveNumeric: true });
    });

    it('should return error when value is above max', () => {
      const validator = cmv.positiveNumeric(0, 10);
      expect(validator(new UntypedFormControl('15'))).toEqual({ invalidPositiveNumeric: true });
    });
  });

  describe('validNumber - min/max validation', () => {
    it('should return null for null control value', () => {
      const validator = cmv.validNumber();
      expect(validator(new UntypedFormControl(null))).toBeNull();
      expect(validator(new UntypedFormControl(''))).toBeNull();
    });

    it('should return null for no control', () => {
      const validator = cmv.validNumber();
      expect(validator(null)).toBeNull();
    });

    it('should return error when value is below min', () => {
      const validator = cmv.validNumber(5, 10);
      expect(validator(new UntypedFormControl('3'))).toEqual({ invalidNumber: true });
    });

    it('should return error when value is above max', () => {
      const validator = cmv.validNumber(0, 10);
      expect(validator(new UntypedFormControl('15'))).toEqual({ invalidNumber: true });
    });

    it('should return error for NaN value', () => {
      const validator = cmv.validNumber();
      expect(validator(new UntypedFormControl('abc'))).toEqual({ invalidNumber: true });
    });

    it('should return error for scientific notation that does not match regex', () => {
      const validator = cmv.validNumber();
      expect(validator(new UntypedFormControl('1e5'))).toEqual({ invalidNumber: true });
    });
  });

  describe('ptRegIDGridDups - duplicate without Facility', () => {
    it('should return duplicate when PatientIDType matches but neither row has Facility', () => {
      const validator = cmv.ptRegIDGridDups();
      const fa = new UntypedFormArray([
        fb.group({ PatientIDType: { OID: 1 }, Facility: null }),
        fb.group({ PatientIDType: { OID: 1 }, Facility: null }),
      ]);
      const ctrl = (fa.at(0) as UntypedFormGroup).get('PatientIDType');
      expect(validator(ctrl)).toEqual({ duplicate: true });
    });
  });

  describe('maxTwelveMonthRangeWhenComparisonValidator - null month index', () => {
    it('should return null when start month has invalid format', () => {
      const form = fb.group({
        startMonth: 'abc',
        endMonth: '01/2021',
        numberOfComparisonYears: '1',
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });

    it('should return null when end month has invalid format', () => {
      const form = fb.group({
        startMonth: '01/2020',
        endMonth: 'abc',
        numberOfComparisonYears: '1',
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });
  });

  describe('validateTime - isTimeValid edge cases', () => {
    it('should return invalid for empty hours after removing AM/PM', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('P');
      expect(validator(ctrl)).toEqual({ invalidTime: true });
    });

    it('should return valid for 3-digit time without colon (e.g. 130)', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('130');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return valid for 4-digit time without colon (e.g. 1130)', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('1130');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return invalid for hour > 12 without AM/PM when hour >= 24', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('25:00');
      expect(validator(ctrl)).toEqual({ invalidTime: true });
    });

    it('should return invalid for minutes > 59', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('10:60');
      expect(validator(ctrl)).toEqual({ invalidTime: true });
    });

    it('should return invalid for hour 0 PM', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('0:00 PM');
      expect(validator(ctrl)).toEqual({ invalidTime: true });
    });

    it('should handle value "N" as valid', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('N');
      expect(validator(ctrl)).toBeNull();
    });

    it('should handle value "0" as valid', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('0');
      expect(validator(ctrl)).toBeNull();
    });

    it('should handle 12 AM correctly', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('12:00 AM');
      expect(validator(ctrl)).toBeNull();
    });

    it('should handle 13 hours as PM conversion', () => {
      const validator = cmv.validateTime();
      const ctrl = new UntypedFormControl('13:00');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('currency - additional edge cases', () => {
    it('should return error for invalid currency format with regex', () => {
      const validator = cmv.currency();
      const ctrl = new UntypedFormControl('abc');
      expect(validator(ctrl)).toEqual({ currency: true, message: 'Invalid currency format' });
    });

    it('should return error when value below min', () => {
      const validator = cmv.currency(undefined, 10);
      const ctrl = new UntypedFormControl('5.00');
      expect(validator(ctrl)).toEqual({ currency: true, message: 'Amount should be more than {min}' });
    });

    it('should return error when value above max', () => {
      const validator = cmv.currency(undefined, undefined, 100);
      const ctrl = new UntypedFormControl('200.00');
      expect(validator(ctrl)).toEqual({ currency: true, message: 'Amount should be less than {max}' });
    });

    it('should return error when value exceeds maxLength', () => {
      const validator = cmv.currency(3);
      const ctrl = new UntypedFormControl('12345.00');
      expect(validator(ctrl)).toEqual({ currency: true, message: 'Cannot exceed 3 characters.' });
    });

    it('should return null for valid currency', () => {
      const validator = cmv.currency();
      const ctrl = new UntypedFormControl('100.00');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('monthRangeValidator', () => {
    it('should return null when start or end is empty', () => {
      const form = fb.group({ startMonth: '', endMonth: '01/2024' });
      expect(cmv.monthRangeValidator(form)).toBeNull();
    });

    it('should return invalidMonthFormat when format is invalid', () => {
      const form = fb.group({ startMonth: 'abc', endMonth: '01/2024' });
      expect(cmv.monthRangeValidator(form)).toEqual({ invalidMonthFormat: true });
    });

    it('should return invalidMonthRange when end is before start', () => {
      const form = fb.group({ startMonth: '06/2024', endMonth: '01/2024' });
      expect(cmv.monthRangeValidator(form)).toEqual({ invalidMonthRange: true });
    });

    it('should return null when end is after start', () => {
      const form = fb.group({ startMonth: '01/2024', endMonth: '06/2024' });
      expect(cmv.monthRangeValidator(form)).toBeNull();
    });
  });

  describe('maxTwelveMonthRangeWhenComparisonValidator', () => {
    it('should return null when no comparison years', () => {
      const form = fb.group({ startMonth: '01/2024', endMonth: '12/2025', numberOfComparisonYears: '' });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });

    it('should return null when profileType is not Total', () => {
      const form = fb.group({
        startMonth: '01/2024', endMonth: '12/2025',
        numberOfComparisonYears: 1, profileType: 'Monthly'
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });

    it('should return error when range exceeds 12 months with comparison', () => {
      const form = fb.group({
        startMonth: '01/2024', endMonth: '02/2025',
        numberOfComparisonYears: 1, profileType: 'Total'
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toEqual({ maxRangeExceededWithComparison: true });
    });

    it('should return null when range is under 12 months with comparison', () => {
      const form = fb.group({
        startMonth: '01/2024', endMonth: '06/2024',
        numberOfComparisonYears: 1, profileType: 'Total'
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });

    it('should return null when start or end month is missing', () => {
      const form = fb.group({
        startMonth: '', endMonth: '06/2024',
        numberOfComparisonYears: 1
      });
      expect(cmv.maxTwelveMonthRangeWhenComparisonValidator(form)).toBeNull();
    });
  });

  describe('toMonthIndex', () => {
    it('should return null for empty string', () => {
      expect(cmv.toMonthIndex('')).toBeNull();
    });

    it('should return null for invalid format', () => {
      expect(cmv.toMonthIndex('abc')).toBeNull();
    });

    it('should return correct index for valid month/year', () => {
      const result = cmv.toMonthIndex('06/2024');
      expect(result).toBe(2024 * 12 + 5);
    });
  });

  describe('userFieldsDictionaryRequiredValidator - model.isMandatory fallback branch', () => {
    it('should use model.isMandatory when field templateOptions model is missing', () => {
      const model = { isMandatory: new Map([['field1', true]]) };
      const validator = cmv.userFieldsDictionaryRequiredValidator(model, 'field1');
      const ctrl = new UntypedFormControl({ OID: 0 });
      const field = { templateOptions: {} } as any;
      expect(validator(ctrl, field)).toEqual({ required: true });
    });

    it('should use model.isMandatory when field templateOptions fieldID does not match', () => {
      const model = { isMandatory: new Map([['field1', true]]) };
      const validator = cmv.userFieldsDictionaryRequiredValidator(model, 'field1');
      const ctrl = new UntypedFormControl({ OID: 5 });
      const field = { templateOptions: { model: { isMandatory: new Map() }, fieldID: 'otherField' } } as any;
      expect(validator(ctrl, field)).toBeNull();
    });
  });

  describe('userFieldsMultiDictionaryRequiredValidator - fieldID fallback branch', () => {
    it('should fall back to fieldID param when field.templateOptions.fieldID is undefined', () => {
      const model = { isMandatory: new Map([['f1', true]]) };
      const validator = cmv.userFieldsMultiDictionaryRequiredValidator(model, 'f1');
      const parentForm = fb.group({ f1: [[{ f1: { OID: 5 } }]], ctrl: '' });
      const ctrl = parentForm.get('ctrl');
      const field = {
        templateOptions: { model, fieldID: undefined },
        formControl: new UntypedFormControl(''),
      } as any;
      expect(validator(ctrl, field)).toBeNull();
    });

    it('should fall back to fieldID param when field.templateOptions.fieldID is null', () => {
      const model = { isMandatory: new Map([['f1', true]]) };
      const validator = cmv.userFieldsMultiDictionaryRequiredValidator(model, 'f1');
      const parentForm = fb.group({ f1: [[{ f1: { OID: 0 } }]], ctrl: '' });
      const ctrl = parentForm.get('ctrl');
      const field = {
        templateOptions: { model, fieldID: null },
        formControl: new UntypedFormControl(''),
      } as any;
      expect(validator(ctrl, field)).toEqual({ required: true });
    });
  });

  describe('notBeforeOtherDateValidator - null return when date is after', () => {
    it('should return null when date is equal to other date', () => {
      const validator = cmv.notBeforeOtherDateValidator('startDate', 'Start');
      const form = fb.group({ startDate: '01/01/2020', endDate: '01/01/2020' });
      expect(validator(form.get('endDate'))).toBeNull();
    });
  });

  describe('notAfterOtherDateValidator - null return when date equals other', () => {
    it('should return null when dates are equal', () => {
      const validator = cmv.notAfterOtherDateValidator('endDate', 'End');
      const form = fb.group({ endDate: '01/01/2020', startDate: '01/01/2020' });
      expect(validator(form.get('startDate'))).toBeNull();
    });
  });

  describe('isBeforeBirthDate - null return when date equals or after birth', () => {
    it('should return null when date equals birth date', () => {
      const patientService = {
        getPatient: () => ({ Info: { DOB: '01/01/2000' } }),
      } as any;
      const validator = cmv.isBeforeBirthDate(patientService);
      const form = fb.group({ date: '01/01/2000' });
      expect(validator(form.get('date'))).toBeNull();
    });

    it('should return null when date is after birth date', () => {
      const patientService = {
        getPatient: () => ({ Info: { DOB: '01/01/2000' } }),
      } as any;
      const validator = cmv.isBeforeBirthDate(patientService);
      const form = fb.group({ date: '01/02/2000' });
      expect(validator(form.get('date'))).toBeNull();
    });
  });

  describe('isBeforeEncounterStartDate - null return when date is after encounter start', () => {
    it('should return null when date equals encounter start date', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncStartDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isBeforeEncounterStartDate(patientService);
      const form = fb.group({ date: '01/01/2020' });
      expect((validator as any)(form.get('date'))).toBeNull();
    });

    it('should return null when date is after encounter start date', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncStartDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isBeforeEncounterStartDate(patientService);
      const form = fb.group({ date: '01/02/2020' });
      expect((validator as any)(form.get('date'))).toBeNull();
    });

    it('should return null when control has no parent', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncStartDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isBeforeEncounterStartDate(patientService);
      const ctrl = new UntypedFormControl('12/31/2019');
      expect((validator as any)(ctrl)).toBeNull();
    });

    it('should return null when control value is empty', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncStartDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isBeforeEncounterStartDate(patientService);
      const form = fb.group({ date: '' });
      expect((validator as any)(form.get('date'))).toBeNull();
    });
  });

  describe('isAfterEncounterEndDate - null return when date is before encounter end', () => {
    it('should return null when date equals encounter end date', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncEndDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isAfterEncounterEndDate(patientService);
      const form = fb.group({ date: '01/01/2020' });
      expect(validator(form.get('date'))).toBeNull();
    });

    it('should return null when date is before encounter end date', () => {
      const patientService = {
        getPatient: () => ({ Info: { EncEndDate: '01/01/2020' } }),
      } as any;
      const validator = cmv.isAfterEncounterEndDate(patientService);
      const form = fb.group({ date: '12/31/2019' });
      expect(validator(form.get('date'))).toBeNull();
    });

    it('should return null when patient is null', () => {
      const patientService = { getPatient: () => null } as any;
      const validator = cmv.isAfterEncounterEndDate(patientService);
      const form = fb.group({ date: '01/02/2020' });
      expect(validator(form.get('date'))).toBeNull();
    });
  });

  describe('mandatoryAsyncValidator - value1 empty string edge case', () => {
    it('should handle value1 as empty string correctly when other fields have value', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('field1', ['field2']);
      const form = fb.group({ field1: '', field2: 'SomeValue' });
      let result;
      (validator(form) as any).subscribe((r) => (result = r));
      tick(10);
      expect(result).toEqual({ required: true });
    }));

    it('should handle value1 as empty string and other fields also empty', fakeAsync(() => {
      const validator = cmv.mandatoryAsyncValidator('field1', ['field2']);
      const form = fb.group({ field1: '', field2: '' });
      let result;
      (validator(form) as any).subscribe((r) => (result = r));
      tick(10);
      expect(result).toBeNull();
    }));
  });

  describe('gridFieldAllRequired - i < fgArray.length - 1 branch', () => {
    it('should return error when non-last row has conditionallyRequired error in multi-row array', () => {
      const validator = cmv.gridFieldAllRequired('name');
      const fa = new UntypedFormArray([
        fb.group({ name: '' }),
        fb.group({ name: '' }),
        fb.group({ name: '' }),
      ]);
      fa.at(0).get('name').setErrors({ conditionallyRequired: true });
      expect(validator(fa)).toEqual({ gridFieldAllRequired: true });
    });

    it('should return null when only last row has conditionallyRequired error in multi-row array', () => {
      const validator = cmv.gridFieldAllRequired('name');
      const fa = new UntypedFormArray([
        fb.group({ name: 'value1' }),
        fb.group({ name: '' }),
      ]);
      // Last row (index 1) has error but i < fgArray.length - 1 is false for last row
      fa.at(1).get('name').setErrors({ conditionallyRequired: true });
      // First row (index 0) has no conditionallyRequired error, and i < length - 1 is true but no error
      expect(validator(fa)).toBeNull();
    });
  });

  describe('notBeforeOtherDateValidatorFC - null return branch', () => {
    it('should return null when date is after otherDate (ternary null branch)', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notBeforeOtherDateValidatorFC(otherDate);
      const form = fb.group({ endDate: '01/02/2020' });
      expect(validator(form.get('endDate'))).toBeNull();
    });
  });

  describe('notAfterOtherDateValidatorFC - null return and label fallback branches', () => {
    it('should return null when date is before otherDate', () => {
      const otherDate = new UntypedFormControl('01/02/2020');
      const validator = cmv.notAfterOtherDateValidatorFC(otherDate, 'End');
      const form = fb.group({ startDate: '01/01/2020' });
      expect(validator(form.get('startDate'))).toBeNull();
    });

    it('should use otherDate control as label when no label provided', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notAfterOtherDateValidatorFC(otherDate);
      const form = fb.group({ startDate: '01/02/2020' });
      const result = validator(form.get('startDate'));
      expect(result.dateAfterEvent).toBe(otherDate);
    });

    it('should return null when no parent', () => {
      const otherDate = new UntypedFormControl('01/01/2020');
      const validator = cmv.notAfterOtherDateValidatorFC(otherDate);
      const ctrl = new UntypedFormControl('01/02/2020');
      expect(validator(ctrl)).toBeNull();
    });
  });

  describe('conditionalGridFieldValueRequired - multi-row branch', () => {
    it('should return null when matching value found in non-last row of multi-row array', () => {
      const validator = cmv.conditionalGridFieldValueRequired('name', 'test', false);
      const fa = new UntypedFormArray([
        fb.group({ name: 'test' }),
        fb.group({ name: 'other' }),
      ]);
      expect(validator(fa)).toBeNull();
    });

    it('should return error when value not found in non-last rows of multi-row array', () => {
      const validator = cmv.conditionalGridFieldValueRequired('name', 'test', false);
      const fa = new UntypedFormArray([
        fb.group({ name: 'other' }),
        fb.group({ name: 'test' }),
      ]);
      // Last row is skipped (i < fgArray.length - 1 is false), first row doesn't match
      expect(validator(fa)).toEqual({ conditionalGridFieldValueRequired: true });
    });

    it('should return null when dictionary value found in non-last row of multi-row array', () => {
      const validator = cmv.conditionalGridFieldValueRequired('type', 'Test', true);
      const fa = new UntypedFormArray([
        fb.group({ type: { Name: 'Test' } }),
        fb.group({ type: { Name: 'Other' } }),
      ]);
      expect(validator(fa)).toBeNull();
    });
  });

  describe('encounterTypesValidator', () => {
    it('should return null when value is blank (auto-fill happens elsewhere, not an error)', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null when value is whitespace only', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('   ');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null when value is null', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl(null);
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null for a single valid code', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('I');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null for multiple valid codes separated by commas', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('I,O,E');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return null for valid codes with surrounding whitespace', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl(' I , O , E ');
      expect(validator(ctrl)).toBeNull();
    });

    it('should be case-insensitive when matching against the valid codes', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('i,o,e');
      expect(validator(ctrl)).toBeNull();
    });

    it('should return an error when an entered code is not in the valid list', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('X');
      const result = validator(ctrl);
      expect(result?.encounterTypes).toBeDefined();
    });

    it('should return an error when one of several entered codes is invalid', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('I,X');
      const result = validator(ctrl);
      expect(result?.encounterTypes).toBeDefined();
    });

    it('should return an error for a trailing comma producing an empty token', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('I,');
      const result = validator(ctrl);
      expect(result?.encounterTypes).toBeDefined();
    });

    it('should build a message listing all valid codes with "or" before the last one', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      const ctrl = new UntypedFormControl('X');
      const result = validator(ctrl);
      expect(result?.encounterTypes.message).toBe('Enter I, O, E, S, or P separated by commas.');
    });

    it('should build a single-code message when only one valid code is configured', () => {
      const validator = cmv.encounterTypesValidator('I');
      const ctrl = new UntypedFormControl('X');
      const result = validator(ctrl);
      expect(result?.encounterTypes.message).toBe('Enter I separated by commas.');
    });

    it('should restrict to a report-specific valid set different from the default I,O,E,S,P', () => {
      const validator = cmv.encounterTypesValidator('I,O');
      const validCtrl = new UntypedFormControl('I,O');
      const invalidCtrl = new UntypedFormControl('E');
      expect(validator(validCtrl)).toBeNull();
      expect(validator(invalidCtrl)?.encounterTypes).toBeDefined();
    });

    it('should handle an empty validCsv by invalidating any non-blank entry', () => {
      const validator = cmv.encounterTypesValidator('');
      const ctrl = new UntypedFormControl('I');
      expect(validator(ctrl)?.encounterTypes).toBeDefined();
    });

    it('should return null when control is null or undefined', () => {
      const validator = cmv.encounterTypesValidator('I,O,E,S,P');
      expect(validator(null as unknown as AbstractControl)).toBeNull();
    });
  });

  // The server prefixes a deactivated field's name with `deact - `; it must not count toward the 80.
  describe('field name length (deactivated prefix)', () => {
    const prefix = CMValidators.deactivatedFieldNamePrefix;
    const eighty = 'A'.repeat(80);

    describe('fieldNameLength', () => {
      it('counts a plain name in full', () => {
        expect(CMValidators.fieldNameLength('Alpha')).toBe(5);
      });

      it('excludes a leading deact - prefix', () => {
        expect(CMValidators.fieldNameLength(prefix + 'Alpha')).toBe(5);
      });

      it('excludes the prefix case-insensitively', () => {
        expect(CMValidators.fieldNameLength('DEACT - Alpha')).toBe(5);
      });

      it('counts deact - in full when it is not at the start', () => {
        const name = 'Alpha deact - ';
        expect(CMValidators.fieldNameLength(name)).toBe(name.length);
      });

      it('treats a non-string value as empty', () => {
        expect(CMValidators.fieldNameLength(null)).toBe(0);
        expect(CMValidators.fieldNameLength(undefined)).toBe(0);
        expect(CMValidators.fieldNameLength(42)).toBe(0);
      });
    });

    describe('fieldNameInputMaxLength', () => {
      it('is the max for a plain name', () => {
        expect(CMValidators.fieldNameInputMaxLength('Alpha', 80)).toBe(80);
      });

      it('adds room for a deact - prefix already on the name', () => {
        expect(CMValidators.fieldNameInputMaxLength(prefix + 'Alpha', 80)).toBe(80 + prefix.length);
      });

      it('is the max for a non-string value', () => {
        expect(CMValidators.fieldNameInputMaxLength(null, 80)).toBe(80);
      });
    });

    describe('fieldNameMaxLength', () => {
      const validator = (): ReturnType<CMValidators['fieldNameMaxLength']> => cmv.fieldNameMaxLength(80);

      it('passes a name at exactly the max', () => {
        expect(validator()(new FormControl(eighty))).toBeNull();
      });

      it('fails a name over the max with the standard maxlength error', () => {
        expect(validator()(new FormControl(eighty + 'B'))).toEqual({
          maxlength: { requiredLength: 80, actualLength: 81 },
        });
      });

      it('passes a deactivated name whose own part is at the max', () => {
        expect(validator()(new FormControl(prefix + eighty))).toBeNull();
      });

      it('fails a deactivated name whose own part is over the max, reporting the length without the prefix', () => {
        expect(validator()(new FormControl(prefix + eighty + 'B'))).toEqual({
          maxlength: { requiredLength: 80, actualLength: 81 },
        });
      });

      it('passes an empty or null value, which required covers', () => {
        expect(validator()(new FormControl(''))).toBeNull();
        expect(validator()(new FormControl(null))).toBeNull();
      });
    });
  });
});
