import { FormControl, Validators } from '@angular/forms';
import { WRD_MESSAGES } from './worklist-rule-definition.constants';
import { emptyRuleFormValue, RuleFormValue } from './worklist-rule-definition.model';
import {
  appearMoreThanOnceChanged,
  elapsedTimeError,
  focusCheckDue,
  focusCheckMonitor,
  followupDaysValidator,
  followupError,
  hasInvalidCacheCharacters,
  isAhrqPsoTarget,
  isReservedCode,
  monitorTableChanged,
  noPrimaryAssignee,
  sampleRateValidator,
  virtualWorklistCheckDue,
  when,
} from './worklist-rule-definition.validation';

/** Validation spec (T15g): every client check of legacy `FormDataSave` and the field `Validating` handlers. */
describe('worklist-rule-definition.validation', () => {
  const form = (patch: Partial<RuleFormValue> = {}): RuleFormValue => ({ ...emptyRuleFormValue(), ...patch });

  describe('Sample Rate (L2694-2710)', () => {
    const check = (value: string) => sampleRateValidator(new FormControl(value));

    it('Given Sample Rate 0, then "Sample rate must be greater than 0 and not greater than 100."', () => {
      expect(check('0')).toEqual({ customPattern: 'Sample rate must be greater than 0 and not greater than 100.' });
    });

    it('rejects 101 and non-integers, accepts 1 and 100, leaves blank to required', () => {
      expect(check('101')).not.toBeNull();
      expect(check('5.5')).not.toBeNull();
      expect(check('abc')).not.toBeNull();
      expect(check('1')).toBeNull();
      expect(check('100')).toBeNull();
      expect(check('')).toBeNull();
    });

    it('uses the legacy text on one line for the inline field error', () => {
      expect(WRD_MESSAGES.sampleRateInline).toBe('Sample rate must be greater than 0 and not greater than 100.');
    });
  });

  it('when() runs the validator only while active', () => {
    let active = false;
    const validator = when(() => active, Validators.required);
    expect(validator(new FormControl(null))).toBeNull();
    active = true;
    expect(validator(new FormControl(null))).toEqual({ required: true });
  });

  it('follow-up days are numeric, 3 digits (resx Numeric, 3)', () => {
    expect(followupDaysValidator(new FormControl('12'))).toBeNull();
    expect(followupDaysValidator(new FormControl('1234'))).toEqual({ customPattern: 'Enter a positive integer' });
    expect(followupDaysValidator(new FormControl('x'))).toEqual({ customPattern: 'Enter a positive integer' });
    expect(followupDaysValidator(new FormControl('1.5'))).toEqual({ customPattern: 'Enter a positive integer' });
  });

  it('leaves ~, \\ and ^ to the "Cannot contain" check, so Sample rate and Follow-up days show one message', () => {
    for (const value of ['5~', '\\', '^1']) {
      expect(sampleRateValidator(new FormControl(value))).toBeNull();
      expect(followupDaysValidator(new FormControl(value))).toBeNull();
    }
    expect(hasInvalidCacheCharacters('12')).toBeFalse();
    expect(hasInvalidCacheCharacters('1~2')).toBeTrue();
  });

  it('reserved system codes ("...:nnn...", L2737)', () => {
    expect(isReservedCode('ABC:123')).toBeTrue();
    expect(isReservedCode('ABC:123X')).toBeTrue();
    expect(isReservedCode('ABC123')).toBeFalse();
    expect(isReservedCode('abc:123')).toBeFalse();
  });

  describe('Elapsed time (L3701-3716)', () => {
    it('more than two decimals', () => {
      expect(elapsedTimeError('1.234')).toBe('The Follow-up After number cannot have more than two decimal places.');
    });
    it('anything other than digits and one decimal point', () => {
      for (const value of ['abc', '1a', '-1', '1.2.3', '1 5']) {
        expect(elapsedTimeError(value)).toBe('Enter a positive number');
      }
    });
    it('not greater than 0', () => {
      expect(elapsedTimeError('0')).toBe('The Follow-up After must be greater than 0');
      expect(elapsedTimeError('')).toBe('The Follow-up After must be greater than 0');
    });
    it('accepts 2.25', () => {
      expect(elapsedTimeError('2.25')).toBeNull();
    });
  });

  describe('Follow-up date (L3740-3756)', () => {
    const ref = { OID: 4, Name: 'Admit', Code: '' };
    it('needs a reference date when follow-up data is entered', () => {
      expect(followupError(form({ FollowupDays: '3' }))).toBe(WRD_MESSAGES.followupNoReferenceDate);
      expect(followupError(form({ FollowupAttribute: 'After' }))).toBe(WRD_MESSAGES.followupNoReferenceDate);
    });
    it('days and attribute go together', () => {
      expect(followupError(form({ ReferenceDate: ref, FollowupAttribute: 'After' }))).toBe('Follow-up date days not entered.');
      expect(followupError(form({ ReferenceDate: ref, FollowupDays: '3' }))).toBe('Follow-up date attribute not entered.');
      expect(followupError(form({ ReferenceDate: ref, FollowupDays: '3', FollowupAttribute: 'Before' }))).toBeNull();
      expect(followupError(form())).toBeNull();
    });
  });

  describe('Monitor table / Appear More Than Once changes on a loaded rule (L3655-3693)', () => {
    it('detects a changed table, including legacy asymmetry', () => {
      expect(monitorTableChanged(null, form({ Monitor: 'Encounter' }))).toBeFalse();
      expect(monitorTableChanged({ TargetTable: { OID: 116 } }, form({ Monitor: 'Encounter' }))).toBeFalse();
      expect(monitorTableChanged({ TargetTable: { OID: 103 } }, form({ Monitor: 'Encounter' }))).toBeTrue();
      expect(monitorTableChanged({}, form({ Monitor: 'Registrant' }))).toBeTrue();
      expect(monitorTableChanged({ TargetTable: { OID: 7 } }, form({ Monitor: 'Module', Module: { OID: 8, Name: '', Code: '' } }))).toBeTrue();
      expect(monitorTableChanged({}, form({ Monitor: 'Module', Module: { OID: 8, Name: '', Code: '' } }))).toBeFalse();
    });
    it('detects an Appear More Than Once change', () => {
      expect(appearMoreThanOnceChanged({ WorklistDupsOK: false }, form({ AppearMoreThanOnce: true }))).toBeTrue();
      expect(appearMoreThanOnceChanged({ WorklistDupsOK: true }, form({ AppearMoreThanOnce: true }))).toBeFalse();
      expect(appearMoreThanOnceChanged(null, form({ AppearMoreThanOnce: true }))).toBeFalse();
    });
    it('names the check box by its on-screen label in the change warning', () => {
      expect(WRD_MESSAGES.appearMoreThanOnceChanged.replace(/\n/g, ' ')).toContain(
        'Any change you make in the "Create one entry per qualifying occurrence" checkbox after cases'
      );
    });
    it('keeps the legacy confirm texts', () => {
      expect(WRD_MESSAGES.noPrimaryAssignee).toBe(
        'There is no Primary Assignee. This worklist\nwill appear for all worklist users.\n\nSave without Primary Assignee?'
      );
      expect(WRD_MESSAGES.monitorTableChanged.endsWith('Save anyway?')).toBeTrue();
    });
  });

  it('focus check: Focus rules not monitoring an indicator; Monitor argument per legacy', () => {
    expect(focusCheckDue('Focus', form({ Monitor: 'Module' }))).toBeTrue();
    expect(focusCheckDue('Focus', form({ Monitor: 'Indicator' }))).toBeFalse();
    expect(focusCheckDue('Worklist', form({ Monitor: 'Module' }))).toBeFalse();
    expect(focusCheckMonitor(form({ Monitor: 'Registrant' }))).toBe('Patient');
    expect(focusCheckMonitor(form({ Monitor: 'Encounter' }))).toBe('Encounter');
    expect(focusCheckMonitor(form({ Monitor: 'Module', Module: { OID: 1, Name: 'HCM REVIEW', Code: '' } }))).toBe('HCM REVIEW');
  });

  it('primary assignee and VWL check predicates', () => {
    expect(noPrimaryAssignee(form())).toBeTrue();
    expect(noPrimaryAssignee(form({ ProviderAssignTo: { OID: 1, Name: 'P', Code: '' } }))).toBeFalse();
    expect(virtualWorklistCheckDue(form({ Monitor: 'Indicator' }))).toBeFalse();
    expect(virtualWorklistCheckDue(form({ Monitor: 'Module' }))).toBeTrue();
  });

  it('identifies the AHRQ PSO target by its Code, not its name', () => {
    expect(isAhrqPsoTarget({ OID: 5, Name: 'MIDAS+ AHRQ PSO ACUTE CARE', Code: 'PSO-AC' })).toBeTrue();
    expect(isAhrqPsoTarget({ OID: 9, Name: 'RENAMED PSO TARGET', Code: 'PSO-AC' })).toBeTrue();
    expect(isAhrqPsoTarget({ OID: 5, Name: 'Midas AHRQ PSO ACUTE CARE', Code: '' })).toBeFalse();
    expect(isAhrqPsoTarget({ OID: 4, Name: 'BEDREADY', Code: 'BDRD' })).toBeFalse();
    expect(isAhrqPsoTarget({ OID: 0, Name: '', Code: 'PSO-AC' })).toBeFalse();
    expect(isAhrqPsoTarget(null)).toBeFalse();
    expect(isAhrqPsoTarget(undefined)).toBeFalse();
  });

  it('AHRQ PSO message names the selected target', () => {
    expect(WRD_MESSAGES.ahrqPso('MIDAS+ AHRQ PSO ACUTE CARE')).toBe(
      'Check "Create one entry per qualifying occurrence" when the Virtual Worklist Target is "MIDAS+ AHRQ PSO ACUTE CARE".'
    );
  });

  it('e-mail messages are verbatim, including legacy "An Provider"', () => {
    expect(WRD_MESSAGES.noEmailChangedToNo('Smith')).toBe('Smith does not have an e-mail address defined. Send E-mail option will be changed to "None".');
    expect(WRD_MESSAGES.providerRequiredChangedToNo.startsWith('An Provider must be assigned')).toBeTrue();
    expect(WRD_MESSAGES.recipientNoEmail('Jones')).toBe('Jones does not have an e-mail address defined.');
  });
});
