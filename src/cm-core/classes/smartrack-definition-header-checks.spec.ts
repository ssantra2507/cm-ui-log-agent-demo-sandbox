import { FormControl, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { Observable, of, Subject, throwError } from 'rxjs';

import { Dictionary } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import {
  SMARTRACK_HEADER_MSG as HEADER_MSG,
  patternValidator,
  SmarTrackDefinitionHeaderChecks,
  SmarTrackHeaderDeps,
} from './smartrack-definition-header-checks';

describe('SmarTrackDefinitionHeaderChecks', () => {
  let header: UntypedFormGroup | null;
  let oid: number;
  let checks: SmarTrackDefinitionHeaderChecks;
  let changed: jasmine.Spy;
  let askYesNo: jasmine.Spy;
  let indicatorService: {
    indicatorDefnNameCheck: jasmine.Spy;
    indicatorDefnCodeCheck: jasmine.Spy;
    indicatorDefnTitleCheck: jasmine.Spy;
  };
  let dictionaryService: { getAutoAssignCode: jasmine.Spy; cancelAutoAssignCode: jasmine.Spy };

  const ctrl = (name: string) => header.get(name);
  /** Synchronously reads the single value an observable emits. */
  const result = <T>(obs: Observable<T>): T => {
    let value: T;
    obs.subscribe((v) => (value = v));
    return value;
  };

  const create = (withChanged = true, extra: Partial<SmarTrackHeaderDeps> = {}, options = {}): void => {
    const deps: SmarTrackHeaderDeps = {
      header: () => header,
      oid: () => oid,
      checkName: (n, o) => indicatorService.indicatorDefnNameCheck(n, o),
      checkCode: (c, o) => indicatorService.indicatorDefnCodeCheck(c, o),
      checkTitle: (t, o) => indicatorService.indicatorDefnTitleCheck(t, o),
      messages: HEADER_MSG,
      dictionaryService: dictionaryService as unknown as DictionaryService,
      askYesNo,
      ...extra,
    };
    if (withChanged) {
      deps.changed = changed;
    }
    checks = new SmarTrackDefinitionHeaderChecks(deps);
    header = checks.buildHeader(new UntypedFormBuilder(), new CMValidators(), options);
  };

  beforeEach(() => {
    oid = 0;
    changed = jasmine.createSpy('changed');
    askYesNo = jasmine.createSpy('askYesNo').and.returnValue(of(true));
    indicatorService = {
      indicatorDefnNameCheck: jasmine.createSpy('indicatorDefnNameCheck').and.returnValue(of('')),
      indicatorDefnCodeCheck: jasmine.createSpy('indicatorDefnCodeCheck').and.returnValue(of('')),
      indicatorDefnTitleCheck: jasmine.createSpy('indicatorDefnTitleCheck').and.returnValue(of(false)),
    };
    dictionaryService = {
      getAutoAssignCode: jasmine.createSpy('getAutoAssignCode').and.returnValue(of('')),
      cancelAutoAssignCode: jasmine.createSpy('cancelAutoAssignCode').and.returnValue(of('')),
    };
    create();
  });

  describe('patternValidator', () => {
    const validator = patternValidator(/^A/, 'must start with A');

    it('accepts an empty or null value', () => {
      expect(validator(new FormControl(''))).toBeNull();
      expect(validator(new FormControl(null))).toBeNull();
    });

    it('accepts a matching value', () => {
      expect(validator(new FormControl('ABC'))).toBeNull();
    });

    it('reports a non-matching value with the message', () => {
      expect(validator(new FormControl('XYZ'))).toEqual({ customPattern: 'must start with A' });
    });
  });

  describe('buildHeader', () => {
    it('requires Name and Code and limits their lengths', () => {
      expect(ctrl('Name').hasError('required')).toBeTrue();
      expect(ctrl('Code').hasError('required')).toBeTrue();
      ctrl('Name').setValue('x'.repeat(66));
      ctrl('Code').setValue('X'.repeat(16));
      ctrl('Title').setValue('x'.repeat(61));
      expect(ctrl('Name').hasError('maxlength')).toBeTrue();
      expect(ctrl('Code').hasError('maxlength')).toBeTrue();
      expect(ctrl('Title').hasError('maxlength')).toBeTrue();
    });

    it('allows a blank Title', () => {
      expect(ctrl('Title').valid).toBeTrue();
    });

    it('rejects reserved system codes', () => {
      ctrl('Code').setValue('ABC:123');
      expect(ctrl('Code').errors).toEqual({ customPattern: HEADER_MSG.codeReserved });
    });

    it('surfaces the code and title server errors', () => {
      ctrl('Code').setValue('IND1');
      expect(ctrl('Code').valid).toBeTrue();
      checks.codeServerError = 'taken';
      checks.titleServerError = 'title taken';
      ctrl('Code').updateValueAndValidity();
      ctrl('Title').updateValueAndValidity();
      expect(ctrl('Code').errors).toEqual({ customPattern: 'taken' });
      expect(ctrl('Title').errors).toEqual({ customPattern: 'title taken' });
    });
  });

  describe('nameAccepted', () => {
    it('is false while the Name is blank', () => {
      expect(checks.nameAccepted).toBeFalse();
    });

    it('is false for a null Name value', () => {
      ctrl('Name').setValue(null);
      expect(checks.nameAccepted).toBeFalse();
    });

    it('is false until the name check accepted the current value', () => {
      ctrl('Name').setValue('Falls');
      expect(checks.nameAccepted).toBeFalse();
      checks.lastName = 'Falls';
      expect(checks.nameAccepted).toBeTrue();
    });

    it('is false when the Name is invalid', () => {
      ctrl('Name').setValue('Falls^');
      checks.lastName = 'Falls^';
      expect(checks.nameAccepted).toBeFalse();
    });

    it('is false when there is no header', () => {
      header = null;
      expect(checks.nameAccepted).toBeFalse();
    });

    it('is false when the header has no Name control', () => {
      header = new UntypedFormGroup({});
      expect(checks.nameAccepted).toBeFalse();
    });
  });

  describe('allocateAutoCode', () => {
    it('does nothing for a saved record', () => {
      oid = 5;
      checks.allocateAutoCode();
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('fills the Code with the trimmed auto code and notifies the host', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(of(' IND7 '));
      ctrl('Code').markAsDirty();
      checks.lastCode = 'OLD';
      checks.allocateAutoCode();
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136);
      expect(checks.pendingAutoCode).toBe('IND7');
      expect(ctrl('Code').value).toBe('IND7');
      expect(ctrl('Code').pristine).toBeTrue();
      expect(checks.lastCode).toBe('');
      expect(changed).toHaveBeenCalled();
    });

    it('works without a changed callback', () => {
      create(false);
      dictionaryService.getAutoAssignCode.and.returnValue(of('IND7'));
      checks.allocateAutoCode();
      expect(ctrl('Code').value).toBe('IND7');
    });

    it('works without a Code control', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(of('IND7'));
      header = new UntypedFormGroup({});
      checks.allocateAutoCode();
      expect(checks.pendingAutoCode).toBe('IND7');
      expect(changed).toHaveBeenCalled();
    });

    it('ignores an empty or null code', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(of(null));
      checks.allocateAutoCode();
      dictionaryService.getAutoAssignCode.and.returnValue(of('  '));
      checks.allocateAutoCode();
      expect(checks.pendingAutoCode).toBe('');
      expect(ctrl('Code').value).toBe('');
      expect(changed).not.toHaveBeenCalled();
    });

    it('ignores a failed request', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(throwError(() => new Error('down')));
      checks.allocateAutoCode();
      expect(checks.pendingAutoCode).toBe('');
      expect(changed).not.toHaveBeenCalled();
    });
  });

  describe('releaseAutoCode', () => {
    it('cancels the pending code once', () => {
      checks.pendingAutoCode = 'IND7';
      checks.releaseAutoCode();
      checks.releaseAutoCode();
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledOnceWith(Dictionary.SmarTrackRules136, 'IND7');
      expect(checks.pendingAutoCode).toBe('');
    });

    it('does nothing without a pending code', () => {
      checks.releaseAutoCode();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('swallows a failed cancel', () => {
      dictionaryService.cancelAutoAssignCode.and.returnValue(throwError(() => new Error('down')));
      checks.pendingAutoCode = 'IND7';
      expect(() => checks.releaseAutoCode()).not.toThrow();
      expect(checks.pendingAutoCode).toBe('');
    });
  });

  describe('commitAutoCode', () => {
    it('keeps the code from being cancelled afterwards', () => {
      checks.pendingAutoCode = 'IND7';
      checks.commitAutoCode();
      checks.releaseAutoCode();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });
  });

  describe('allocateAutoCode while in flight', () => {
    it('does not request a second code while one is being reserved', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(new Subject<string>());
      checks.allocateAutoCode();
      checks.allocateAutoCode();
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledTimes(1);
    });

    it('keeps a code the user typed meanwhile and cancels the late reserved one', () => {
      const code = new Subject<string>();
      dictionaryService.getAutoAssignCode.and.returnValue(code);
      checks.allocateAutoCode();
      ctrl('Code').setValue('MINE');
      code.next('IND7');
      expect(ctrl('Code').value).toBe('MINE');
      expect(checks.pendingAutoCode).toBe('');
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136, 'IND7');
    });
  });

  describe('dispose', () => {
    it('drops an in-flight auto code request', () => {
      const code = new Subject<string>();
      dictionaryService.getAutoAssignCode.and.returnValue(code);
      checks.allocateAutoCode();
      checks.dispose();
      code.next('IND7');
      expect(checks.pendingAutoCode).toBe('');
      expect(ctrl('Code').value).toBe('');
    });
  });

  describe('checkName', () => {
    it('trims the name and fails when blank', () => {
      ctrl('Name').setValue('   ');
      expect(result(checks.checkName())).toBeFalse();
      expect(ctrl('Name').value).toBe('');
      expect(indicatorService.indicatorDefnNameCheck).not.toHaveBeenCalled();
    });

    it('fails a null name', () => {
      ctrl('Name').setValue(null);
      expect(result(checks.checkName())).toBeFalse();
    });

    it('fails when there is no Name control', () => {
      header = new UntypedFormGroup({});
      expect(result(checks.checkName())).toBeFalse();
    });

    it('fails an invalid name without asking the server', () => {
      ctrl('Name').setValue('Falls~');
      expect(result(checks.checkName())).toBeFalse();
      expect(indicatorService.indicatorDefnNameCheck).not.toHaveBeenCalled();
    });

    it('passes an already accepted name without re-checking', () => {
      checks.lastName = 'Falls';
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName())).toBeTrue();
      expect(indicatorService.indicatorDefnNameCheck).not.toHaveBeenCalled();
    });

    it('accepts a unique name, sending the record OID, and allocates a code', () => {
      oid = 0;
      dictionaryService.getAutoAssignCode.and.returnValue(of('IND7'));
      ctrl('Name').setValue(' Falls ');
      expect(result(checks.checkName())).toBeTrue();
      expect(indicatorService.indicatorDefnNameCheck).toHaveBeenCalledWith('Falls', 0);
      expect(checks.lastName).toBe('Falls');
      expect(ctrl('Code').value).toBe('IND7');
      expect(askYesNo).not.toHaveBeenCalled();
    });

    it('treats a null name check result as unique', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of(null));
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName())).toBeTrue();
      expect(askYesNo).not.toHaveBeenCalled();
    });

    it('treats a failed name check as unique', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(throwError(() => new Error('down')));
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName())).toBeTrue();
    });

    it('does not allocate a code when one is entered', () => {
      ctrl('Code').setValue('MINE');
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName())).toBeTrue();
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('does not allocate a second code while one is pending', () => {
      checks.pendingAutoCode = 'IND7';
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName())).toBeTrue();
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('allocates a code when the Code value is null', () => {
      ctrl('Code').setValue(null);
      ctrl('Name').setValue('Falls');
      result(checks.checkName());
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
    });

    it('allocates a code when the header has no Code control', () => {
      header = new UntypedFormGroup({ Name: new FormControl('Falls') });
      result(checks.checkName());
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
    });

    it('asks about a duplicate name and keeps it on Yes', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Existing'));
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName())).toBeTrue();
      expect(askYesNo).toHaveBeenCalledWith(HEADER_MSG.nameDuplicate);
      expect(checks.lastName).toBe('Falls');
    });

    it('clears a duplicate name on No, even after an earlier name was accepted', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Existing'));
      askYesNo.and.returnValue(of(false));
      checks.lastName = 'Old';
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName())).toBeFalse();
      expect(ctrl('Name').value).toBe('');
      expect(ctrl('Name').hasError('required')).toBeTrue();
      expect(checks.lastName).toBe('');
    });
  });

  describe('checkCode', () => {
    it('trims the code and fails when blank', () => {
      checks.lastCode = 'OLD';
      ctrl('Code').setValue('  ');
      expect(result(checks.checkCode())).toBeFalse();
      expect(ctrl('Code').value).toBe('');
      expect(checks.lastCode).toBe('');
      expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
    });

    it('treats a null value as blank', () => {
      ctrl('Code').setValue(null);
      expect(result(checks.checkCode())).toBeFalse();
    });

    it('throws when the header has no Code control', () => {
      header = new UntypedFormGroup({});
      expect(() => checks.checkCode()).toThrowError(TypeError);
    });

    it('releases the auto code once it is replaced', () => {
      checks.pendingAutoCode = 'IND7';
      ctrl('Code').setValue('MINE');
      result(checks.checkCode());
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136, 'IND7');
      expect(checks.pendingAutoCode).toBe('');
    });

    it('keeps the auto code while it is unchanged', () => {
      checks.pendingAutoCode = 'IND7';
      ctrl('Code').setValue('IND7');
      expect(result(checks.checkCode())).toBeTrue();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
      expect(checks.pendingAutoCode).toBe('IND7');
    });

    it('returns the current validity for an already checked code', () => {
      checks.lastCode = 'MINE';
      checks.codeServerError = 'taken';
      ctrl('Code').setValue('MINE');
      expect(result(checks.checkCode())).toBeFalse();
      expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
    });

    it('blocks an invalid code without asking the server', () => {
      ctrl('Code').setValue('BAD^');
      expect(result(checks.checkCode())).toBeFalse();
      expect(checks.lastCode).toBe('BAD^');
      expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
    });

    it('blocks a reserved code', () => {
      ctrl('Code').setValue('ABC:123');
      expect(result(checks.checkCode())).toBeFalse();
      expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
    });

    it('clears an earlier server error before re-checking', () => {
      checks.codeServerError = 'taken';
      ctrl('Code').setValue('MINE');
      expect(result(checks.checkCode())).toBeTrue();
      expect(checks.codeServerError).toBe('');
    });

    it('accepts a unique code, sending the record OID', () => {
      oid = 9;
      ctrl('Code').setValue('MINE');
      expect(result(checks.checkCode())).toBeTrue();
      expect(indicatorService.indicatorDefnCodeCheck).toHaveBeenCalledWith('MINE', 9);
      expect(checks.lastCode).toBe('MINE');
      expect(ctrl('Code').touched).toBeTrue();
    });

    it('treats a null or failed code check as unique', () => {
      indicatorService.indicatorDefnCodeCheck.and.returnValue(of(null));
      ctrl('Code').setValue('MINE');
      expect(result(checks.checkCode())).toBeTrue();
      indicatorService.indicatorDefnCodeCheck.and.returnValue(throwError(() => new Error('down')));
      ctrl('Code').setValue('OTHER');
      expect(result(checks.checkCode())).toBeTrue();
    });

    it('blocks a duplicate code naming its holder', () => {
      indicatorService.indicatorDefnCodeCheck.and.returnValue(of('Falls rate'));
      ctrl('Code').setValue('MINE');
      expect(result(checks.checkCode())).toBeFalse();
      expect(checks.codeServerError).toBe(HEADER_MSG.codeDuplicate('Falls rate'));
      expect(ctrl('Code').errors).toEqual({ customPattern: 'This code is already assigned to Falls rate.' });
    });
  });

  describe('checkTitle', () => {
    it('passes a blank title without asking the server', () => {
      checks.lastTitle = 'Old';
      ctrl('Title').setValue('  ');
      expect(result(checks.checkTitle())).toBeTrue();
      expect(ctrl('Title').value).toBe('');
      expect(checks.lastTitle).toBe('');
      expect(indicatorService.indicatorDefnTitleCheck).not.toHaveBeenCalled();
    });

    it('treats a null title as blank', () => {
      ctrl('Title').setValue(null);
      expect(result(checks.checkTitle())).toBeTrue();
    });

    it('throws when the header has no Title control', () => {
      header = new UntypedFormGroup({});
      expect(() => checks.checkTitle()).toThrowError(TypeError);
    });

    it('returns the current validity for an already checked title', () => {
      checks.lastTitle = 'Falls';
      checks.titleServerError = HEADER_MSG.titleDuplicate;
      ctrl('Title').setValue('Falls');
      expect(result(checks.checkTitle())).toBeFalse();
      expect(indicatorService.indicatorDefnTitleCheck).not.toHaveBeenCalled();
    });

    it('fails an invalid title without asking the server', () => {
      ctrl('Title').setValue('Falls\\');
      expect(result(checks.checkTitle())).toBeFalse();
      expect(checks.lastTitle).toBe('Falls\\');
      expect(indicatorService.indicatorDefnTitleCheck).not.toHaveBeenCalled();
    });

    it('accepts a unique title, sending the record OID', () => {
      oid = 3;
      checks.titleServerError = 'stale';
      ctrl('Title').setValue('Falls');
      expect(result(checks.checkTitle())).toBeTrue();
      expect(indicatorService.indicatorDefnTitleCheck).toHaveBeenCalledWith('Falls', 3);
      expect(checks.titleServerError).toBe('');
      expect(checks.lastTitle).toBe('Falls');
      expect(ctrl('Title').touched).toBeTrue();
    });

    it('treats a failed title check as unique', () => {
      indicatorService.indicatorDefnTitleCheck.and.returnValue(throwError(() => new Error('down')));
      ctrl('Title').setValue('Falls');
      expect(result(checks.checkTitle())).toBeTrue();
    });

    it('blocks a duplicate title', () => {
      indicatorService.indicatorDefnTitleCheck.and.returnValue(of(true));
      ctrl('Title').setValue('Falls');
      expect(result(checks.checkTitle())).toBeFalse();
      expect(ctrl('Title').errors).toEqual({ customPattern: HEADER_MSG.titleDuplicate });
    });
  });

  describe('checkAll', () => {
    beforeEach(() => {
      ctrl('Name').setValue('Falls');
      ctrl('Code').setValue('MINE');
      ctrl('Title').setValue('Falls title');
    });

    it('passes when every check passes', () => {
      expect(result(checks.checkAll())).toBeTrue();
      expect(indicatorService.indicatorDefnTitleCheck).toHaveBeenCalled();
    });

    it('stops at a failed name', () => {
      ctrl('Name').setValue('');
      expect(result(checks.checkAll())).toBeFalse();
      expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
      expect(indicatorService.indicatorDefnTitleCheck).not.toHaveBeenCalled();
    });

    it('stops at a failed code', () => {
      indicatorService.indicatorDefnCodeCheck.and.returnValue(of('Other'));
      expect(result(checks.checkAll())).toBeFalse();
      expect(indicatorService.indicatorDefnTitleCheck).not.toHaveBeenCalled();
    });

    it('fails when No is answered to the duplicate-name prompt', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Existing'));
      askYesNo.and.returnValue(of(false));
      expect(result(checks.checkAll())).toBeFalse();
      expect(ctrl('Name').value).toBe('');
      expect(indicatorService.indicatorDefnCodeCheck).not.toHaveBeenCalled();
    });

    it('reports the whole header validity after the checks', () => {
      indicatorService.indicatorDefnTitleCheck.and.returnValue(of(true));
      expect(result(checks.checkAll())).toBeFalse();
    });

    it('waits for the code a just-accepted name is reserving instead of failing on the empty Code', () => {
      const code = new Subject<string>();
      dictionaryService.getAutoAssignCode.and.returnValue(code);
      ctrl('Code').setValue('');
      let outcome: boolean | undefined;
      checks.checkAll().subscribe((ok) => (outcome = ok));
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledTimes(1);
      expect(outcome).toBeUndefined();
      code.next('IND7');
      code.complete();
      expect(ctrl('Code').value).toBe('IND7');
      expect(indicatorService.indicatorDefnCodeCheck).toHaveBeenCalledWith('IND7', 0);
      expect(outcome).toBeTrue();
    });

    it('still fails on a blank Code once a failed reservation settles', () => {
      const code = new Subject<string>();
      dictionaryService.getAutoAssignCode.and.returnValue(code);
      ctrl('Code').setValue('');
      let outcome: boolean | undefined;
      checks.checkAll().subscribe((ok) => (outcome = ok));
      code.error(new Error('down'));
      expect(outcome).toBeFalse();
    });
  });

  describe('resetTitle', () => {
    it('clears the title and what the check last accepted', () => {
      ctrl('Title').setValue('Falls');
      checks.lastTitle = 'Falls';
      checks.titleServerError = HEADER_MSG.titleDuplicate;
      ctrl('Title').updateValueAndValidity();
      checks.resetTitle();
      expect(ctrl('Title').value).toBe('');
      expect(ctrl('Title').valid).toBeTrue();
      expect(checks.lastTitle).toBe('');
      expect(checks.titleServerError).toBe('');
    });

    it('tolerates a missing Title control', () => {
      header = new UntypedFormGroup({});
      checks.lastTitle = 'Falls';
      checks.resetTitle();
      expect(checks.lastTitle).toBe('');
    });
  });

  describe('snapshot / restore', () => {
    const state = {
      pendingAutoCode: 'IND7',
      lastName: 'Falls',
      lastCode: 'IND7',
      lastTitle: 'Falls title',
      codeServerError: 'taken',
      titleServerError: 'dup',
    };

    it('round-trips the check state', () => {
      checks.restore(state);
      expect(checks.snapshot()).toEqual(state);
    });

    it('resets everything for a null or undefined state', () => {
      checks.restore(state);
      checks.restore(null);
      expect(checks.snapshot()).toEqual({
        pendingAutoCode: '',
        lastName: '',
        lastCode: '',
        lastTitle: '',
        codeServerError: '',
        titleServerError: '',
      });
      checks.restore(state);
      checks.restore(undefined);
      expect(checks.snapshot().lastName).toBe('');
    });

    it('carries a name block only when one is set', () => {
      checks.restore({ ...state, nameServerError: 'blocked' });
      expect(checks.snapshot().nameServerError).toBe('blocked');
      checks.restore(state);
      expect('nameServerError' in checks.snapshot()).toBeFalse();
    });

    it('drops a non-string pending code', () => {
      checks.restore({ pendingAutoCode: 7 as unknown as string });
      expect(checks.pendingAutoCode).toBe('');
      expect(checks.lastCode).toBe('');
    });
  });

  describe('checkName(false), the blur check', () => {
    beforeEach(() => create(true));

    it('flags a duplicate name inline without prompting, then the next prompting check asks', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Existing'));
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName(false))).toBeFalse();
      expect(askYesNo).not.toHaveBeenCalled();
      expect(ctrl('Name').errors).toEqual({ customPattern: HEADER_MSG.nameDuplicateBlock });

      askYesNo.and.returnValue(of(true));
      expect(result(checks.checkName())).toBeTrue();
      expect(askYesNo).toHaveBeenCalledWith(HEADER_MSG.nameDuplicate);
      expect(ctrl('Name').valid).toBeTrue();
      expect(checks.lastName).toBe('Falls');
    });
  });

  describe('nameDuplicateBlocks (D-6)', () => {
    beforeEach(() => create(true, { nameDuplicateBlocks: true }));

    it('blocks a duplicate name inline without prompting or reverting', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Existing'));
      ctrl('Name').setValue('Falls');
      expect(result(checks.checkName())).toBeFalse();
      expect(askYesNo).not.toHaveBeenCalled();
      expect(ctrl('Name').value).toBe('Falls');
      expect(checks.nameServerError).toBe(HEADER_MSG.nameDuplicateBlock);
      expect(ctrl('Name').errors).toEqual({ customPattern: HEADER_MSG.nameDuplicateBlock });
      expect(ctrl('Name').touched).toBeTrue();
      expect(checks.lastName).toBe('');
    });

    it('clears the block when the name changes and the new one is free', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Existing'));
      ctrl('Name').setValue('Falls');
      result(checks.checkName());
      indicatorService.indicatorDefnNameCheck.and.returnValue(of(''));
      ctrl('Name').setValue('Falls 2');
      expect(result(checks.checkName())).toBeTrue();
      expect(checks.nameServerError).toBe('');
      expect(ctrl('Name').valid).toBeTrue();
    });
  });

  describe('titleRequired option', () => {
    it('makes Title mandatory only while the predicate holds', () => {
      let required = true;
      create(true, {}, { titleRequired: () => required });
      expect(ctrl('Title').hasError('required')).toBeTrue();
      required = false;
      ctrl('Title').updateValueAndValidity();
      expect(ctrl('Title').hasError('required')).toBeFalse();
    });

    it('honours custom length limits', () => {
      create(true, {}, { nameMax: 5 });
      ctrl('Name').setValue('abcdef');
      expect(ctrl('Name').hasError('maxlength')).toBeTrue();
    });
  });
});
