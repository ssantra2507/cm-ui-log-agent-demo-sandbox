import { throwError, of } from 'rxjs';
import { BaseField, Dictionary } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictMaintRenderField } from './dictionary-maintenance.model';
import { applyDictionaryCascades, resolveSecureComments } from './dictionary-maintenance.rules';

const renderField = (
  index: number,
  label: string,
  overrides: Partial<BaseField> = {},
  kind: DictMaintRenderField['kind'] = 'text'
): DictMaintRenderField => ({
  index,
  key: `field_${index}`,
  kind,
  label: `${label}:`,
  field: { Label: label, ...overrides } as BaseField,
  options: [],
  hasControl: true,
});

describe('resolveSecureComments', () => {
  let coreService: jasmine.SpyObj<CoreService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;

  beforeEach(() => {
    coreService = jasmine.createSpyObj('CoreService', ['getSecureComment']);
    authenticationService = jasmine.createSpyObj('AuthenticationService', ['hasFunctionOrWorklistFunctionSecurity']);
  });

  it('resolves to an empty, unsecured state when there are no comment fields, without checking the override', (done) => {
    const fields: DictMaintRenderField[] = [renderField(0, 'Payer Type')];

    resolveSecureComments(fields, coreService, authenticationService).subscribe((state) => {
      expect(state).toEqual({ flags: {}, override: false });
      expect(authenticationService.hasFunctionOrWorklistFunctionSecurity).not.toHaveBeenCalled();
      done();
    });
  });

  it('resolves a comment field with no SQLTableOrView/SQLColumn as not secured, without calling the service', (done) => {
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    const fields: DictMaintRenderField[] = [
      renderField(0, 'Comments', { SQLTableOrView: '', SQLColumn: '' }, 'comment'),
    ];

    resolveSecureComments(fields, coreService, authenticationService).subscribe((state) => {
      expect(state.flags[0]).toBe(false);
      expect(coreService.getSecureComment).not.toHaveBeenCalled();
      done();
    });
  });

  it('resolves a comment field as secured when the lookup reports Secured: true', (done) => {
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    coreService.getSecureComment.and.returnValue(of({ Secured: true } as any));
    const fields: DictMaintRenderField[] = [
      renderField(0, 'Comments', { SQLTableOrView: 'notes', SQLColumn: 'text' }, 'comment'),
    ];

    resolveSecureComments(fields, coreService, authenticationService).subscribe((state) => {
      expect(coreService.getSecureComment).toHaveBeenCalledWith('NOTES.TEXT');
      expect(state.flags[0]).toBe(true);
      done();
    });
  });

  it('resolves a comment field as not secured when the lookup reports Secured: false', (done) => {
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    coreService.getSecureComment.and.returnValue(of({ Secured: false } as any));
    const fields: DictMaintRenderField[] = [
      renderField(0, 'Comments', { SQLTableOrView: 'notes', SQLColumn: 'text' }, 'comment'),
    ];

    resolveSecureComments(fields, coreService, authenticationService).subscribe((state) => {
      expect(state.flags[0]).toBe(false);
      done();
    });
  });

  it('fails closed to secured when the lookup errors', (done) => {
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    coreService.getSecureComment.and.returnValue(throwError(() => new Error('network error')));
    const fields: DictMaintRenderField[] = [
      renderField(0, 'Comments', { SQLTableOrView: 'notes', SQLColumn: 'text' }, 'comment'),
    ];

    resolveSecureComments(fields, coreService, authenticationService).subscribe((state) => {
      expect(state.flags[0]).toBe(true);
      done();
    });
  });

  it('resolves multiple comment fields independently, keyed by their own absolute index', (done) => {
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    coreService.getSecureComment.and.callFake((name: string) =>
      name === 'A.B' ? of({ Secured: true } as any) : of({ Secured: false } as any)
    );
    const fields: DictMaintRenderField[] = [
      renderField(0, 'Comments', { SQLTableOrView: 'a', SQLColumn: 'b' }, 'comment'),
      renderField(1, 'Notes', { SQLTableOrView: 'c', SQLColumn: 'd' }, 'comment'),
    ];

    resolveSecureComments(fields, coreService, authenticationService).subscribe((state) => {
      expect(state.flags[0]).toBe(true);
      expect(state.flags[1]).toBe(false);
      done();
    });
  });

  it('reports the ESCM override when the user holds it', (done) => {
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    coreService.getSecureComment.and.returnValue(of({ Secured: true } as any));
    const fields: DictMaintRenderField[] = [
      renderField(0, 'Comments', { SQLTableOrView: 'notes', SQLColumn: 'text' }, 'comment'),
    ];

    resolveSecureComments(fields, coreService, authenticationService).subscribe((state) => {
      expect(authenticationService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM',
        true,
        false,
        true,
        false
      );
      expect(state.override).toBe(true);
      done();
    });
  });
});

describe('applyDictionaryCascades', () => {
  let coreService: jasmine.SpyObj<CoreService>;

  beforeEach(() => {
    coreService = jasmine.createSpyObj('CoreService', ['getSiteParameter']);
  });

  describe('Facility_501', () => {
    // Indices follow legacy LoadFields: 0 Health Plan?, 1/2 Auth Interface fields, 3 Functions,
    // 13 Block Dx in all functions?, 14 Functions To Block.
    const buildFields = (overrides: Record<number, Partial<BaseField>> = {}): DictMaintRenderField[] =>
      Array.from({ length: 15 }, (_, index) => renderField(index, `Field ${index}`, overrides[index] ?? {}));

    beforeEach(() => {
      // The Midas Live visibility check reads 'SSO - BASE URL'; a configured URL leaves it shown.
      coreService.getSiteParameter.and.returnValue(of('https://sso.example.com'));
    });

    it('makes both auth-interface fields mandatory when Health Plan? is Y', (done) => {
      const fields = buildFields({ 0: { Values: [{ Name: 'Y' }] } });

      applyDictionaryCascades(Dictionary.Facility501, fields, coreService).subscribe(() => {
        expect(fields[1].field.Mandatory).toBe(true);
        expect(fields[2].field.Mandatory).toBe(true);
        done();
      });
    });

    it('leaves the auth-interface fields alone when Health Plan? is not Y', (done) => {
      const fields = buildFields({ 0: { Values: [{ Name: 'N' }] } });

      applyDictionaryCascades(Dictionary.Facility501, fields, coreService).subscribe(() => {
        expect(fields[1].field.Mandatory).toBeFalsy();
        expect(fields[2].field.Mandatory).toBeFalsy();
        done();
      });
    });

    it('makes Functions mandatory when either auth-interface field is Y', (done) => {
      const fields = buildFields({ 1: { Values: [{ Name: 'Y' }] } });

      applyDictionaryCascades(Dictionary.Facility501, fields, coreService).subscribe(() => {
        expect(fields[3].field.Mandatory).toBe(true);
        done();
      });
    });

    it('leaves Functions alone when neither auth-interface field is Y', (done) => {
      const fields = buildFields();

      applyDictionaryCascades(Dictionary.Facility501, fields, coreService).subscribe(() => {
        expect(fields[3].field.Mandatory).toBeFalsy();
        done();
      });
    });

    it('clears and locks Functions To Block when Block Dx in all functions? is Y', (done) => {
      const fields = buildFields({
        13: { Values: [{ Name: 'Y' }] },
        14: { Values: [{ Name: 'Some Function' }] },
      });

      applyDictionaryCascades(Dictionary.Facility501, fields, coreService).subscribe(() => {
        expect(fields[14].field.Values).toEqual([]);
        expect(fields[14].field.ReadOnly).toBe(true);
        done();
      });
    });

    it('leaves Functions To Block untouched when Block Dx in all functions? is not Y', (done) => {
      const fields = buildFields({
        13: { Values: [{ Name: 'N' }] },
        14: { Values: [{ Name: 'Some Function' }] },
      });

      applyDictionaryCascades(Dictionary.Facility501, fields, coreService).subscribe(() => {
        expect(fields[14].field.Values).toEqual([{ Name: 'Some Function' }]);
        expect(fields[14].field.ReadOnly).toBeFalsy();
        done();
      });
    });
  });

  describe('Payer_31 — Facility (Primary) read-only', () => {
    it('marks Facility (Primary) read-only when it sits behind an injected section-heading field (Screen B sidebar shape)', (done) => {
      coreService.getSiteParameter.and.returnValue(of('N'));

      // Mirrors what `injectSpecialDictSections` hands the cascade: a synthetic Group heading at index 0,
      // pushing the real "Facility (Primary)" field to index 1 — the exact shape that let the field stay
      // editable before this fix (setFieldReadOnly(fields, 0) hit the heading, not the field).
      const fields: DictMaintRenderField[] = [
        renderField(0, 'General', {}, 'group'),
        renderField(1, 'Facility (Primary)', {}, 'lookup'),
        renderField(2, 'Precert Required'),
      ];

      applyDictionaryCascades(Dictionary.Payer31, fields, coreService).subscribe(() => {
        expect(fields[1].field.ReadOnly).toBe(true);
        expect(fields[0].field.ReadOnly).toBeFalsy();
        expect(fields[2].field.ReadOnly).toBeFalsy();
        done();
      });
    });

    it('marks the field read-only by its structuredKey alone, even when the label no longer matches', (done) => {
      coreService.getSiteParameter.and.returnValue(of('N'));

      // `attachMissingFieldMetadata` (Screen B only) tags the real field with `structuredKey:
      // 'FacilityPrimary'` off DICT_EXISTING_FIELD_STRUCTURED_MAP — matching on that key has to work on
      // its own, independent of the label pattern, since a relabel elsewhere must not silently stop this
      // from finding the field.
      const fields: DictMaintRenderField[] = [
        renderField(0, 'General', {}, 'group'),
        { ...renderField(1, 'Some Renamed Label', {}, 'lookup'), structuredKey: 'FacilityPrimary' },
      ];

      applyDictionaryCascades(Dictionary.Payer31, fields, coreService).subscribe(() => {
        expect(fields[1].field.ReadOnly).toBe(true);
        done();
      });
    });

    it('marks Facility (Primary) read-only when it is the first dynamic field (Screen C term-edit shape)', (done) => {
      coreService.getSiteParameter.and.returnValue(of('N'));

      const fields: DictMaintRenderField[] = [
        renderField(0, 'Facility (Primary)', {}, 'lookup'),
        renderField(1, 'Precert Required'),
      ];

      applyDictionaryCascades(Dictionary.Payer31, fields, coreService).subscribe(() => {
        expect(fields[0].field.ReadOnly).toBe(true);
        expect(fields[1].field.ReadOnly).toBeFalsy();
        done();
      });
    });

    it('leaves Facility (Primary) editable when the site parameter is Y', (done) => {
      coreService.getSiteParameter.and.returnValue(of('Y'));

      const fields: DictMaintRenderField[] = [
        renderField(0, 'General', {}, 'group'),
        renderField(1, 'Facility (Primary)', {}, 'lookup'),
      ];

      applyDictionaryCascades(Dictionary.Payer31, fields, coreService).subscribe(() => {
        expect(coreService.getSiteParameter).toHaveBeenCalledWith('DE ENTER PAYOR FACILITY?');
        expect(fields[1].field.ReadOnly).toBeFalsy();
        done();
      });
    });

    it('does nothing when no field matches the Facility (Primary) label', (done) => {
      coreService.getSiteParameter.and.returnValue(of('N'));

      const fields: DictMaintRenderField[] = [renderField(0, 'Precert Required')];

      applyDictionaryCascades(Dictionary.Payer31, fields, coreService).subscribe(() => {
        expect(fields[0].field.ReadOnly).toBeFalsy();
        done();
      });
    });
  });

  describe('HCMStatusCause_123', () => {
    it('makes both fields read-only when the MCAP? site parameter is not Y', (done) => {
      coreService.getSiteParameter.and.returnValue(of('N'));
      const fields: DictMaintRenderField[] = [renderField(0, 'Status Cause'), renderField(1, 'Status Reason')];

      applyDictionaryCascades(Dictionary.HCMStatusCause123, fields, coreService).subscribe(() => {
        expect(coreService.getSiteParameter).toHaveBeenCalledWith('MCAP?');
        expect(fields[0].field.ReadOnly).toBe(true);
        expect(fields[1].field.ReadOnly).toBe(true);
        done();
      });
    });

    it('leaves both fields editable when the MCAP? site parameter is Y', (done) => {
      coreService.getSiteParameter.and.returnValue(of('Y'));
      const fields: DictMaintRenderField[] = [renderField(0, 'Status Cause'), renderField(1, 'Status Reason')];

      applyDictionaryCascades(Dictionary.HCMStatusCause123, fields, coreService).subscribe(() => {
        expect(fields[0].field.ReadOnly).toBeFalsy();
        expect(fields[1].field.ReadOnly).toBeFalsy();
        done();
      });
    });
  });

  describe('HCMTypeOfDays_170', () => {
    it('makes only the second field read-only when the MCAP? site parameter is not Y', (done) => {
      coreService.getSiteParameter.and.returnValue(of('N'));
      const fields: DictMaintRenderField[] = [renderField(0, 'Type Of Day'), renderField(1, 'Default Days')];

      applyDictionaryCascades(Dictionary.HCMTypeOfDays170, fields, coreService).subscribe(() => {
        expect(coreService.getSiteParameter).toHaveBeenCalledWith('MCAP?');
        expect(fields[0].field.ReadOnly).toBeFalsy();
        expect(fields[1].field.ReadOnly).toBe(true);
        done();
      });
    });

    it('leaves the second field editable when the MCAP? site parameter is Y', (done) => {
      coreService.getSiteParameter.and.returnValue(of('Y'));
      const fields: DictMaintRenderField[] = [renderField(0, 'Type Of Day'), renderField(1, 'Default Days')];

      applyDictionaryCascades(Dictionary.HCMTypeOfDays170, fields, coreService).subscribe(() => {
        expect(fields[1].field.ReadOnly).toBeFalsy();
        done();
      });
    });
  });

  describe('URLs_701', () => {
    it('makes the first field mandatory and drops the <blank> option from the second field', (done) => {
      const fields: DictMaintRenderField[] = [
        renderField(0, 'URL Type'),
        { ...renderField(1, 'URL Function'), options: [{ key: '', text: '<blank>' }, { key: 'A', text: 'Alpha' }] },
      ];

      applyDictionaryCascades(Dictionary.URLs701, fields, coreService).subscribe(() => {
        expect(fields[0].field.Mandatory).toBe(true);
        expect(fields[1].options).toEqual([{ key: 'A', text: 'Alpha' }]);
        expect(coreService.getSiteParameter).not.toHaveBeenCalled();
        done();
      });
    });

    it('does not throw when the second field is missing', (done) => {
      const fields: DictMaintRenderField[] = [renderField(0, 'URL Type')];

      applyDictionaryCascades(Dictionary.URLs701, fields, coreService).subscribe(() => {
        expect(fields[0].field.Mandatory).toBe(true);
        done();
      });
    });
  });

  describe('Versions_514', () => {
    it('makes Dictionary Number and End Date read-only and leaves Start Date editable', (done) => {
      const fields: DictMaintRenderField[] = [
        renderField(0, 'Dictionary Number'),
        renderField(1, 'Start Date'),
        renderField(2, 'End Date'),
      ];

      applyDictionaryCascades(Dictionary.Versions514, fields, coreService).subscribe(() => {
        expect(fields[0].field.ReadOnly).toBe(true);
        expect(fields[1].field.ReadOnly).toBeFalsy();
        expect(fields[2].field.ReadOnly).toBe(true);
        expect(coreService.getSiteParameter).not.toHaveBeenCalled();
        done();
      });
    });
  });

  describe('an unmapped dictionary', () => {
    it('resolves without mutating any field', (done) => {
      const fields: DictMaintRenderField[] = [renderField(0, 'Payer Name')];

      applyDictionaryCascades(Dictionary.Providers1, fields, coreService).subscribe(() => {
        expect(fields[0].field).toEqual({ Label: 'Payer Name' });
        expect(coreService.getSiteParameter).not.toHaveBeenCalled();
        done();
      });
    });
  });
});
