import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FormDefinitionConstants } from 'src/cm-form-definition/form-definition.constant';
import { RDEResponseTypes } from 'src/cm-model/form-definition';
import { CustomizationTabs } from 'src/cm-model/field-tab';
import { FieldTabService } from './field-tab.service';

// ─── helpers ──────────────────────────────────────────────────────────────────

function makeRow(opts: {
  criteria?: string;
  memberOfName?: string;
  active?: boolean;
  responseTypeName?: string;
  systemField?: boolean;
  locationToStore?: string;
  isCustomize?: boolean;
  mandatory?: boolean;
  patientExplorerDisplay?: boolean;
  patientExplorerColHeader?: string;
  processFocusLookup?: boolean;
  processFocusLkupColHeader?: string;
} = {}): FormGroup {
  return new FormGroup({
    Criteria: new FormControl(opts.criteria ?? ''),
    MemberOf: new FormGroup({
      Name: new FormControl(opts.memberOfName ?? ''),
      OID: new FormControl(''),
      Code: new FormControl(''),
    }),
    ResponseValidation: new FormGroup({
      Name: new FormControl(opts.responseTypeName ?? ''),
      OID: new FormControl(''),
      Code: new FormControl(''),
    }),
    Active: new FormControl(opts.active ?? true),
    SystemField: new FormControl(opts.systemField ?? false),
    LocationToStore: new FormControl(opts.locationToStore ?? ''),
    isCustomize: new FormControl(opts.isCustomize ?? false),
    Mandatory: new FormControl(opts.mandatory ?? false),
    PatientExplorerDisplayField: new FormControl(opts.patientExplorerDisplay ?? false),
    PatientExplorerColHeader: new FormControl(opts.patientExplorerColHeader ?? ''),
    ProcessFocusLookUpField: new FormControl(opts.processFocusLookup ?? false),
    ProcessFocusLkupColHeader: new FormControl(opts.processFocusLkupColHeader ?? ''),
  });
}

function makeExplorerFormArray(count: number, tabType: string, allMatch = true): FormArray {
  const expFilter = tabType === 'Explorer' ? 'PatientExplorerDisplayField' : 'ProcessFocusLookUpField';
  const colHeader = tabType === 'Explorer' ? 'PatientExplorerColHeader' : 'ProcessFocusLkupColHeader';
  const controls = [];
  for (let i = 0; i < count; i++) {
    controls.push(new FormGroup({
      [expFilter]: new FormControl(allMatch),
      Criteria: new FormControl(`Field${i + 1}`),
      [colHeader]: new FormControl('ColHeader'),
    }));
  }
  return new FormArray(controls);
}

// ─── main describe ─────────────────────────────────────────────────────────────

describe('FieldTabService', () => {
  let service: FieldTabService;
  let modalHideSubject: Subject<void>;
  let mockModalRef: any;
  let mockModalService: any;
  let mockFormDefinitionService: any;

  beforeEach(() => {
    modalHideSubject = new Subject<void>();
    mockModalRef = { content: { value: 'OK' }, hide: jasmine.createSpy('hide') };
    mockModalService = {
      show: jasmine.createSpy('show').and.returnValue(mockModalRef),
      onHide: modalHideSubject.asObservable(),
    };
    mockFormDefinitionService = {
      checkValidity: jasmine.createSpy('checkValidity').and.returnValue(true),
      modalWindowConfig: jasmine.createSpy('modalWindowConfig').and.returnValue({}),
    };

    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      providers: [
        FieldTabService,
        CMValidators,
        { provide: BsModalService, useValue: mockModalService },
        { provide: FormDefinitionService, useValue: mockFormDefinitionService },
      ],
    });
    service = TestBed.inject(FieldTabService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
    it('tabvalid defaults to false', (done) => {
      service.tabvalid.subscribe(v => { expect(v).toBeFalse(); done(); });
    });
    it('CriteriaInvalid defaults to false', (done) => {
      service.CriteriaInvalid.subscribe(v => { expect(v).toBeFalse(); done(); });
    });
    it('selectMultiple defaults to false', (done) => {
      service.selectMultiple.subscribe(v => { expect(v).toBeFalse(); done(); });
    });
    it('explorerLookUpStatus defaults to false', (done) => {
      service.explorerLookUpStatus.subscribe(v => { expect(v).toBeFalse(); done(); });
    });
    it('selectTerm defaults to false', (done) => {
      service.selectTerm.subscribe(v => { expect(v).toBeFalse(); done(); });
    });
    it('elapsStatus defaults to false', () => {
      expect(service.elapsStatus).toBeFalse();
    });
  });

  // ─── populateFieldTable ───────────────────────────────────────────────────

  describe('populateFieldTable', () => {
    it('should return a FormGroup', () => {
      const form = service.populateFieldTable(null);
      expect(form instanceof FormGroup).toBeTrue();
    });
    it('should contain core controls', () => {
      const form = service.populateFieldTable(null);
      expect(form.get('Criteria')).toBeTruthy();
      expect(form.get('ResponseValidation')).toBeTruthy();
      expect(form.get('Active')).toBeTruthy();
    });
    // A deactivated field reopens as `deact - <name>`; the prefix must not push an 80-char name over the limit.
    it('Criteria allows 80 characters, excluding a deact - prefix', () => {
      const criteria = service.populateFieldTable(null).get('Criteria');
      const eighty = 'A'.repeat(80);

      criteria?.setValue(eighty);
      expect(criteria?.errors?.['maxlength']).toBeUndefined();

      criteria?.setValue(`deact - ${eighty}`);
      expect(criteria?.errors?.['maxlength']).toBeUndefined();

      criteria?.setValue(`deact - ${eighty}B`);
      expect(criteria?.errors?.['maxlength']).toEqual({ requiredLength: 80, actualLength: 81 });

      criteria?.setValue(`${eighty}B`);
      expect(criteria?.errors?.['maxlength']).toEqual({ requiredLength: 80, actualLength: 81 });
    });
    it('SubCriteria is a FormArray (empty when null rowData)', () => {
      const form = service.populateFieldTable(null);
      expect((form.get('SubCriteria') as FormArray).length).toBe(0);
    });
    it('RadioGroups is empty when rowData.RadioGroups is null', () => {
      expect((service.populateFieldTable(null).get('RadioGroups') as FormArray).length).toBe(0);
    });
    it('RadioGroups is populated from rowData', () => {
      const rowData = { RadioGroups: [{ RadioButtonLabel: 'L', RadioButtonValue: 'V' }] };
      expect((service.populateFieldTable(rowData).get('RadioGroups') as FormArray).length).toBe(1);
    });
    it('CategoricalFields is empty when rowData.CategoricalFields is null', () => {
      expect((service.populateFieldTable(null).get('CategoricalFields') as FormArray).length).toBe(0);
    });
    it('CategoricalFields is populated from rowData', () => {
      const rowData = { CategoricalFields: [{}] };
      expect((service.populateFieldTable(rowData).get('CategoricalFields') as FormArray).length).toBe(1);
    });

    describe('CategoricalSourceField is required for a CATEGORICAL row', () => {
      /** The panel's `Field`, as `customizeFormValidate` sees it: built, then patched with the row value. */
      const sourceFieldFor = (responseType: string, term: unknown) => {
        const form = service.populateFieldTable(null);
        form.patchValue({ ResponseValidation: { Name: responseType }, CategoricalSourceField: term });
        return form.get('CategoricalSourceField');
      };

      it('objects to the empty object the control is initialised to', () => {
        // `Validators.required` would pass here — `{}` is truthy — which is why this has its own validator.
        expect(sourceFieldFor('CATEGORICAL', {})?.hasError('required')).toBeTrue();
      });
      it('accepts a term that names a field', () => {
        expect(sourceFieldFor('CATEGORICAL', { OID: 12, Name: 'Admit date', Code: '' })?.valid).toBeTrue();
      });
      it('leaves every other response type alone', () => {
        // `populateFieldTable` builds every type's controls on every row, so an unconditional required
        // would make a DATE field invalid for a Categorical control it never shows.
        expect(sourceFieldFor('DATE', {})?.valid).toBeTrue();
      });
      it('accepts a code-only term (positive OID, no Name)', () => {
        expect(sourceFieldFor('CATEGORICAL', { OID: 12, Name: '', Code: 'ADM' })?.valid).toBeTrue();
      });
      it('objects to the stored empty term (OID 0, no Name) that definition 11014 carries', () => {
        expect(sourceFieldFor('CATEGORICAL', { OID: 0, Name: '', Code: '' })?.hasError('required')).toBeTrue();
      });
      it('objects to a null term', () => {
        expect(sourceFieldFor('CATEGORICAL', null)?.hasError('required')).toBeTrue();
      });
      it('reports valid on a detached control (no parent row to read the type from)', () => {
        const control = service.populateFieldTable(null).get('CategoricalSourceField') as FormControl;
        const detached = new FormControl({}, control.validator);
        expect(detached.valid).toBeTrue();
      });

      /**
       * Bug 1765555 — legacy validates the missing source on active rows only (`Focus/UserFormDefinition.vb`
       * `FormDataSave`: `If objFocDefn.Criteria(iRow).Active = True`). A deactivated row is hidden from the
       * grid, so failing it blocked Save on a row the user could not see.
       */
      describe('active rows only (Bug 1765555)', () => {
        const sourceFieldOn = (active: unknown, term: unknown) => {
          const form = service.populateFieldTable(null);
          form.patchValue({ ResponseValidation: { Name: 'CATEGORICAL' }, Active: active });
          form.get('CategoricalSourceField')?.setValue(term);
          return form.get('CategoricalSourceField');
        };

        it('leaves an inactive CATEGORICAL row with no source alone', () => {
          expect(sourceFieldOn(false, { OID: 0, Name: '', Code: '' })?.valid).toBeTrue();
        });
        it('still objects on an active CATEGORICAL row with no source', () => {
          expect(sourceFieldOn(true, { OID: 0, Name: '', Code: '' })?.hasError('required')).toBeTrue();
        });
        it('treats the unset Active of a fresh row as active (only an explicit false exempts it)', () => {
          // `populateFieldTable` initialises `Active` to `''`; `addRow` sets it true afterwards.
          expect(sourceFieldOn('', {})?.hasError('required')).toBeTrue();
        });
        it('passes the untouched initial {} on an inactive row once rechecked', () => {
          const form = service.populateFieldTable(null);
          form.patchValue({ ResponseValidation: { Name: 'CATEGORICAL' }, Active: false });
          form.get('CategoricalSourceField')?.updateValueAndValidity();
          expect(form.get('CategoricalSourceField')?.valid).toBeTrue();
        });
        it('needs an explicit recheck after Active changes — Angular does not rerun it on a sibling', () => {
          // Why `FieldsTabV2Component.applyActiveEnablement` calls `updateValueAndValidity` on this control.
          const control = sourceFieldOn(true, {});
          expect(control?.invalid).toBeTrue();
          control?.parent?.get('Active')?.setValue(false);
          expect(control?.invalid).toBeTrue();
          control?.updateValueAndValidity();
          expect(control?.valid).toBeTrue();
        });
      });
    });

    describe('MidicDictionary is required for every dictionary-backed row', () => {
      const dictionaryFor = (responseType: string, term: unknown) => {
        const form = service.populateFieldTable(null);
        form.patchValue({ ResponseValidation: { Name: responseType } });
        form.get('MidicDictionary')?.setValue(term);
        return form.get('MidicDictionary');
      };

      // DROP DOWN SINGLE SELECT is in this list as of the change that pre-fills and auto-opens all three;
      // it used to be exempt, so its dictionary could be saved as `None`.
      for (const responseType of ['DROP DOWN SINGLE SELECT', 'SELECT SINGLE', 'SELECT MULTIPLE']) {
        it(`objects to the empty string the control is initialised to, on ${responseType}`, () => {
          expect(dictionaryFor(responseType, '')?.hasError('required')).toBeTrue();
        });
        it(`accepts a dictionary term on ${responseType}`, () => {
          expect(dictionaryFor(responseType, { OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' })?.valid).toBeTrue();
        });
        it(`accepts a DataVision dictionary (OID 0, named) on ${responseType}`, () => {
          // Bug 1765555 — e.g. FD 76 CORE SCIP ANTIBIOTICS 2@: DictionaryNo 2581 isn't in `^MIDIC(0`, so the
          // term arrives with `OID: 0`. Legacy counts a Name as populated (`Focus/UserFormDefinition.vb:7667`).
          expect(dictionaryFor(responseType, { OID: 0, Name: 'ANTIBIOTICS', Code: '' })?.valid).toBeTrue();
        });
        it(`objects to an explicitly empty term (OID 0, no Name) on ${responseType}`, () => {
          expect(dictionaryFor(responseType, { OID: 0, Name: '', Code: '' })?.hasError('required')).toBeTrue();
        });
        it(`objects to null on ${responseType}`, () => {
          expect(dictionaryFor(responseType, null)?.hasError('required')).toBeTrue();
        });
      }

      it('leaves a response type with no dictionary alone', () => {
        // Same reason as CategoricalSourceField: every row carries this control, dictionary type or not.
        expect(dictionaryFor('DATE', '')?.valid).toBeTrue();
      });

      it('keeps a loaded DataVision definition valid, so Preview is not blocked by its save-first gate', () => {
        // Bug 1765555 regression guard: a merge once put `CMValidators.dictionaryRequiredValidator` back
        // in place of `midicDictionaryRequired`. It rejects every `OID: 0`, so the untouched form loaded
        // invalid and Preview stopped at "One or more problems found".
        const form = dictionaryFor('SELECT SINGLE', { OID: 0, Name: 'ANTIBIOTICS', Code: '' });

        expect(form?.errors).toBeNull();
      });

      it('re-checks when the row switches from a dictionary-free type to a dictionary-backed one', () => {
        const form = service.populateFieldTable(null);
        form.get('MidicDictionary')?.setValue('');
        expect(form.get('MidicDictionary')?.valid).toBeTrue();

        form.patchValue({ ResponseValidation: { Name: 'SELECT MULTIPLE' } });
        form.get('MidicDictionary')?.updateValueAndValidity();

        expect(form.get('MidicDictionary')?.hasError('required')).toBeTrue();
      });
    });

    /**
     * `midicDictionaryRequired` — the type-independent half of `MidicDictionary`'s validation (Bug 1765555).
     * Exercised on a DATE row so `dictionaryRequiredForDictionaryTypes` stays out of the way and every result
     * below is this validator's alone.
     */
    describe('MidicDictionary validator (Bug 1765555)', () => {
      const dictControlFor = (term: unknown) => {
        const form = service.populateFieldTable(null);
        form.patchValue({ ResponseValidation: { Name: 'DATE' } });
        form.get('MidicDictionary')?.setValue(term);
        return form.get('MidicDictionary');
      };

      it('is invalid when OID is 0 and Name is empty — no dictionary at all', () => {
        expect(dictControlFor({ OID: 0, Name: '' })?.hasError('required')).toBeTrue();
      });

      it('is invalid when OID is the string "0" and Name is missing', () => {
        // `+term.OID` — the API can hand the OID back as a string.
        expect(dictControlFor({ OID: '0' })?.hasError('required')).toBeTrue();
      });

      it('is valid when OID is 0 but Name is set — DataVision dictionary', () => {
        // e.g. FD 76 CORE SCIP ANTIBIOTICS 2@: {OID: 0, Name: 'ANTIBIOTICS'}, DictionaryNo 2581
        expect(dictControlFor({ OID: 0, Name: 'ANTIBIOTICS' })?.valid).toBeTrue();
      });

      it('is valid when OID is positive — standard MIDIC dictionary', () => {
        expect(dictControlFor({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' })?.valid).toBeTrue();
      });

      it('is valid when control holds a plain empty string (initial state before row data loads)', () => {
        // The control starts as ''; the validator must not fail that — it applies only to object terms.
        expect(dictControlFor('')?.valid).toBeTrue();
      });

      it('is valid when control holds null', () => {
        expect(dictControlFor(null)?.valid).toBeTrue();
      });
    });
  });

  // ─── applyDefaultDictionary ───────────────────────────────────────────────

  /**
   * The other half of the required check above: every path that produces a dictionary-backed row runs this,
   * so the check only ever fires on a dictionary the *user* cleared. Without it a definition saved with
   * `Dictionary: 'None'` would load invalid — the row's panel is the only other thing that fills the
   * default in, and nothing opens it on load.
   */
  describe('applyDefaultDictionary', () => {
    const rowFor = (responseType: string, dictionary: unknown = '', terms: unknown = null): FormGroup => {
      const row = service.populateFieldTable(null);
      row.patchValue({ ResponseValidation: { Name: responseType } });
      row.get('MidicDictionary')?.setValue(dictionary);
      row.get('DictTermsToUse')?.setValue(terms);
      return row;
    };

    for (const responseType of ['DROP DOWN SINGLE SELECT', 'SELECT SINGLE', 'SELECT MULTIPLE']) {
      it(`fills the default in, and reports that it did, on an empty ${responseType} row`, () => {
        const row = rowFor(responseType);

        expect(service.applyDefaultDictionary(row)).toBeTrue();
        expect(row.get('MidicDictionary')?.value).toEqual({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' });
        expect(row.get('DictTermsToUse')?.value).toBe('All');
        // The whole point: the row is saveable the moment it loads.
        expect(row.get('MidicDictionary')?.valid).toBeTrue();
      });
    }

    it('does not touch a row that already names a dictionary', () => {
      // A DataVision dictionary's OID is legitimately 0 (Bug 1765555), so `Name` is what makes it a
      // dictionary — the same test the validator applies.
      const row = rowFor('SELECT SINGLE', { OID: 0, Name: 'ANTIBIOTICS', Code: '' });

      expect(service.applyDefaultDictionary(row)).toBeFalse();
      expect(row.get('MidicDictionary')?.value?.Name).toBe('ANTIBIOTICS');
      expect(row.get('DictTermsToUse')?.value).toBeNull();
    });

    it('keeps a term subset the row was saved with', () => {
      const row = rowFor('SELECT MULTIPLE', '', 'Selected');

      expect(service.applyDefaultDictionary(row)).toBeTrue();
      expect(row.get('DictTermsToUse')?.value).toBe('Selected');
    });

    it('is a no-op on a response type that takes no dictionary', () => {
      const row = rowFor('DATE');

      expect(service.applyDefaultDictionary(row)).toBeFalse();
      expect(row.get('MidicDictionary')?.value).toBe('');
      expect(row.get('DictTermsToUse')?.value).toBeNull();
    });

    it('survives a row that has no dictionary controls at all', () => {
      expect(service.applyDefaultDictionary(new FormGroup({}))).toBeFalse();
      expect(service.applyDefaultDictionary(null)).toBeFalse();
    });

    it('writes without emitting when the caller is filling a whole definition in', () => {
      const row = rowFor('SELECT SINGLE');
      const seen: unknown[] = [];
      row.get('MidicDictionary')?.valueChanges?.subscribe((value) => seen.push(value));

      service.applyDefaultDictionary(row, { emitEvent: false });

      expect(seen).toEqual([]);
      expect(row.get('MidicDictionary')?.value?.OID).toBe(236);
    });

    describe('Medical Records Definition (MRS)', () => {
      beforeEach(() => {
        service.functionCode = MidasFunctions.MRS;
      });

      it('fills the default dictionary on an empty MRS row', () => {
        const row = rowFor('SELECT MULTIPLE');

        expect(service.applyDefaultDictionary(row)).toBeTrue();
        expect(row.get('MidicDictionary')?.value).toEqual({ OID: 236, Name: 'FOCUS-SUBCRITERIA', Code: '' });
      });

      it('does NOT set DictTermsToUse to All — MRS has no Terms picker', () => {
        const row = rowFor('SELECT MULTIPLE');

        service.applyDefaultDictionary(row);

        expect(row.get('DictTermsToUse')?.value).toBeNull();
      });

      it('leaves an existing DictTermsToUse value untouched', () => {
        const row = rowFor('SELECT SINGLE', '', 'Selected');

        service.applyDefaultDictionary(row);

        expect(row.get('DictTermsToUse')?.value).toBe('Selected');
      });
    });

    describe('non-MRS function codes (FD/RDE*/ESD) — unchanged behavior', () => {
      beforeEach(() => {
        service.functionCode = MidasFunctions.FD;
      });

      it('still sets DictTermsToUse to All on an empty row', () => {
        const row = rowFor('SELECT MULTIPLE');

        service.applyDefaultDictionary(row);

        expect(row.get('DictTermsToUse')?.value).toBe('All');
      });
    });
  });

  // ─── normalizeCommentLineEndings ──────────────────────────────────────────

  /**
   * The server returns the Prompt / Instructions / HTML texts with `\r\n`, but `cm-comment`'s textarea only
   * ever reports `\n`. Left as-is, a 32500-character text with six line breaks loaded as 32506 — over the
   * row's `maxLength(32500)` and the counter's limit — until the first keystroke dropped the CRs.
   */
  describe('normalizeCommentLineEndings', () => {
    const FIELDS = ['DataEntryPrompt', 'CriteriaInstructions', 'HTMLCode'];

    for (const field of FIELDS) {
      it(`replaces CRLF and bare CR with LF on ${field}`, () => {
        const row = service.populateFieldTable(null);
        row.get(field)?.setValue('one\r\ntwo\rthree\nfour');

        service.normalizeCommentLineEndings(row);

        expect(row.get(field)?.value).toBe('one\ntwo\nthree\nfour');
      });
    }

    it('brings a loaded text at the limit back inside maxLength', () => {
      const row = service.populateFieldTable(null);
      const text = Array.from({ length: 7 }, () => 'x'.repeat(4642)).join('\r\n');
      row.get('DataEntryPrompt')?.setValue(text);
      expect(text.length).toBe(32506);
      expect(row.get('DataEntryPrompt')?.hasError('maxlength')).toBeTrue();

      service.normalizeCommentLineEndings(row);

      expect(row.get('DataEntryPrompt')?.value?.length).toBe(32500);
      expect(row.get('DataEntryPrompt')?.valid).toBeTrue();
    });

    it('drops the line terminator the server appends to a text saved at the limit', () => {
      const row = service.populateFieldTable(null);
      row.get('DataEntryPrompt')?.setValue('x'.repeat(32500) + '\r\n');
      expect(row.get('DataEntryPrompt')?.hasError('maxlength')).toBeTrue();

      service.normalizeCommentLineEndings(row);

      expect(row.get('DataEntryPrompt')?.value?.length).toBe(32500);
      expect(row.get('DataEntryPrompt')?.valid).toBeTrue();
    });

    it('drops only that one trailing break, keeping a break the user typed at the end', () => {
      const row = service.populateFieldTable(null);
      row.get('CriteriaInstructions')?.setValue('typed\r\n\r\n');

      service.normalizeCommentLineEndings(row);

      expect(row.get('CriteriaInstructions')?.value).toBe('typed\n');
    });

    it('leaves a CR-free value untouched and emits nothing for it', () => {
      const row = service.populateFieldTable(null);
      row.get('CriteriaInstructions')?.setValue('already\nclean');
      const seen: unknown[] = [];
      row.get('CriteriaInstructions')?.valueChanges?.subscribe((value) => seen.push(value));

      service.normalizeCommentLineEndings(row);

      expect(seen).toEqual([]);
      expect(row.get('CriteriaInstructions')?.value).toBe('already\nclean');
    });

    it('writes without emitting when the caller is filling a whole definition in', () => {
      const row = service.populateFieldTable(null);
      row.get('DataEntryPrompt')?.setValue('a\r\nb');
      const seen: unknown[] = [];
      row.get('DataEntryPrompt')?.valueChanges?.subscribe((value) => seen.push(value));

      service.normalizeCommentLineEndings(row, { emitEvent: false });

      expect(seen).toEqual([]);
      expect(row.get('DataEntryPrompt')?.value).toBe('a\nb');
    });

    it('survives a row without the controls', () => {
      expect(() => service.normalizeCommentLineEndings(new FormGroup({}))).not.toThrow();
      expect(() => service.normalizeCommentLineEndings(null)).not.toThrow();
    });
  });

  // ─── getSubCriteria ───────────────────────────────────────────────────────

  describe('getSubCriteria', () => {
    it('should return a FormGroup with the named control', () => {
      const result = service.getSubCriteria({}, 'SubCriteria');
      expect(result.get('SubCriteria')).toBeTruthy();
    });
    it('should default to empty strings when subItem has no data', () => {
      const group = service.getSubCriteria({}, 'SubCriteriaBeginWith').get('SubCriteriaBeginWith') as FormGroup;
      expect(group.get('Name')?.value).toBe('');
      expect(group.get('OID')?.value).toBe('');
      expect(group.get('Code')?.value).toBe('');
    });
    it('should use subItem values when provided', () => {
      const subItem = { SubCriteriaBeginWith: { Name: 'N', OID: '1', Code: 'C' } };
      const group = service.getSubCriteria(subItem, 'SubCriteriaBeginWith').get('SubCriteriaBeginWith') as FormGroup;
      expect(group.get('Name')?.value).toBe('N');
      expect(group.get('OID')?.value).toBe('1');
      expect(group.get('Code')?.value).toBe('C');
    });
  });

  // ─── getCategoricalGroup ──────────────────────────────────────────────────

  describe('getCategoricalGroup', () => {
    it('should return a FormGroup with expected controls', () => {
      const result = service.getCategoricalGroup({});
      ['LowValue', 'HiValue', 'CodedValue', 'DisplayValue', 'Identifier'].forEach(ctrl => {
        expect(result.get(ctrl)).toBeTruthy();
      });
    });
    it('should default to empty strings when subItem data is absent', () => {
      const result = service.getCategoricalGroup({});
      expect(result.get('LowValue')?.value).toBe('');
      expect(result.get('CodedValue')?.value).toBe('');
    });
    it('should use subItem values when provided', () => {
      const subItem = { subCategoricalGroups: { LowValue: '1', HiValue: '5', CodedValue: '3', DisplayValue: 'Three', Identifier: 'ID1' } };
      const result = service.getCategoricalGroup(subItem);
      expect(result.get('LowValue')?.value).toBe('1');
      expect(result.get('HiValue')?.value).toBe('5');
      expect(result.get('DisplayValue')?.value).toBe('Three');
    });
  });

  // ─── getRadioGroups ───────────────────────────────────────────────────────

  describe('getRadioGroups', () => {
    it('should return a FormGroup with expected controls', () => {
      const result = service.getRadioGroups({});
      ['RadioButtonLabel', 'RadioButtonValue', 'RadioGroupDefault', 'RadioButtonActive', 'RadioButtonID', 'RadioButtonSavedToDD'].forEach(ctrl => {
        expect(result.get(ctrl)).toBeTruthy();
      });
    });
    it('should default to empty strings', () => {
      expect(service.getRadioGroups({}).get('RadioButtonLabel')?.value).toBe('');
    });
    it('should use subItem values when provided', () => {
      const subItem = { RadioButtonLabel: 'Option A', RadioButtonValue: 'A', RadioGroupDefault: 'Y' };
      const result = service.getRadioGroups(subItem);
      expect(result.get('RadioButtonLabel')?.value).toBe('Option A');
      expect(result.get('RadioButtonValue')?.value).toBe('A');
      expect(result.get('RadioGroupDefault')?.value).toBe('Y');
    });
  });

  // ─── addFormGroup ─────────────────────────────────────────────────────────

  describe('addFormGroup', () => {
    it('should return undefined when rowData is null', () => {
      expect(service.addFormGroup(null, 'SubCriteria')).toBeUndefined();
    });
    it('should return mapped array when rowData has the controlName', () => {
      const rowData = { SubCriteria: [{ SubCriteriaBeginWith: { Name: 'N', OID: '1', Code: 'C' } }] };
      const result = service.addFormGroup(rowData, 'SubCriteria');
      expect(result.length).toBe(1);
    });
  });

  // ─── addFormArray ─────────────────────────────────────────────────────────

  describe('addFormArray', () => {
    it('should return empty FormArray when rowData is null', () => {
      const result = service.addFormArray(null, 'SubCriteria');
      expect(result instanceof FormArray).toBeTrue();
      expect(result.length).toBe(0);
    });
    it('should return empty FormArray when controlName not in rowData', () => {
      expect(service.addFormArray({}, 'SubCriteria').length).toBe(0);
    });
    it('should return populated FormArray when data present', () => {
      const rowData = { SubCriteria: [{ SubCriteriaBeginWith: { Name: 'N', OID: '1', Code: 'C' } }] };
      expect(service.addFormArray(rowData, 'SubCriteria').length).toBe(1);
    });

    describe('Terms picker required check (subCriteriaRequired)', () => {
      function host(termsMode: string, controlName: string, rowData: any): FormArray {
        const parent = new FormGroup({
          DictTermsToUse: new FormControl(termsMode),
          [controlName]: service.addFormArray(rowData, controlName),
        });
        const array = parent.get(controlName) as FormArray;
        // The validator reads DictTermsToUse off the parent, which only exists once the array is attached.
        array.updateValueAndValidity();
        return array;
      }

      it('should require at least one SubCriteria term when DictTermsToUse is Selected', () => {
        const array = host('Selected', 'SubCriteria', { SubCriteria: [{}] });
        expect(array.hasError('required')).toBeTrue();
      });

      it('should pass once a SubCriteria term with an OID is picked', () => {
        const array = host('Selected', 'SubCriteria', { SubCriteria: [{ SubCriteria: { Name: 'N', OID: 5, Code: 'C' } }] });
        expect(array.hasError('required')).toBeFalse();
      });

      it('should require a SubCriteriaBeginWith term only in BeginEnd mode', () => {
        expect(host('BeginEnd', 'SubCriteriaBeginWith', {}).hasError('required')).toBeTrue();
        expect(host('Selected', 'SubCriteriaBeginWith', {}).hasError('required')).toBeFalse();
      });

      it('should not require SubCriteria when DictTermsToUse is not Selected', () => {
        expect(host('All', 'SubCriteria', {}).hasError('required')).toBeFalse();
      });

      describe('Medical Records Definition (MRS) — Subcriteria is optional', () => {
        beforeEach(() => {
          service.functionCode = MidasFunctions.MRS;
        });

        it('does NOT require SubCriteria even when DictTermsToUse is Selected', () => {
          const array = host('Selected', 'SubCriteria', { SubCriteria: [{}] });
          expect(array.hasError('required')).toBeFalse();
        });

        it('does NOT require SubCriteriaBeginWith even when DictTermsToUse is BeginEnd', () => {
          const array = host('BeginEnd', 'SubCriteriaBeginWith', {});
          expect(array.hasError('required')).toBeFalse();
        });

        it('does NOT require SubCriteriaEndWith even when DictTermsToUse is BeginEnd', () => {
          const array = host('BeginEnd', 'SubCriteriaEndWith', {});
          expect(array.hasError('required')).toBeFalse();
        });
      });

      describe('non-MRS (FD/RDE*/ESD) — unchanged required logic', () => {
        beforeEach(() => {
          service.functionCode = MidasFunctions.FD;
        });

        it('still requires SubCriteria when DictTermsToUse is Selected', () => {
          const array = host('Selected', 'SubCriteria', { SubCriteria: [{}] });
          expect(array.hasError('required')).toBeTrue();
        });

        it('still requires SubCriteriaBeginWith when DictTermsToUse is BeginEnd', () => {
          const array = host('BeginEnd', 'SubCriteriaBeginWith', {});
          expect(array.hasError('required')).toBeTrue();
        });
      });
    });
  });

  // ─── addFormControl ───────────────────────────────────────────────────────

  describe('addFormControl', () => {
    it('should setValue when control already exists', () => {
      const form = new FormGroup({ myCtrl: new FormControl('old') });
      service.addFormControl(form, 'myCtrl', 'new');
      expect(form.get('myCtrl')?.value).toBe('new');
    });
    it('should addControl when control does not exist', () => {
      const form = new FormGroup({});
      service.addFormControl(form, 'newCtrl', 'val');
      expect(form.get('newCtrl')?.value).toBe('val');
    });
    it('should apply validators when adding a new control', () => {
      const form = new FormGroup({});
      service.addFormControl(form, 'req', '', [Validators.required]);
      expect(form.get('req')?.status).toBe('INVALID');
    });
  });

  // ─── validateTab ──────────────────────────────────────────────────────────

  describe('validateTab', () => {
    it('should return empty array when tabSetConfig is null', () => {
      expect(service.validateTab(null)).toEqual([]);
    });
    it('should return empty array when tabSetConfig is undefined', () => {
      expect(service.validateTab(undefined)).toEqual([]);
    });
    it('should return empty array for empty tabSetConfig', () => {
      expect(service.validateTab([])).toEqual([]);
    });
    it('should return empty array when tabTitle is not in CustomizationTabs', () => {
      const result = service.validateTab([{ tabTitle: 'UnknownTab_XYZ' }], new FormGroup({}));
      expect(result).toEqual([]);
    });
    it('should add rowData when a CustomizationTab field is INVALID', () => {
      // Prompt tab has field 'DataEntryPrompt'
      const fieldsTab = new FormGroup({
        DataEntryPrompt: new FormControl('', Validators.required), // INVALID
      });
      const tabSetConfig = [{ tabTitle: 'Prompt' }];
      const result = service.validateTab(tabSetConfig, fieldsTab);
      expect(result.length).toBe(1);
      expect(result[0].tabTitle).toBe('Prompt');
    });
    it('should add rowData when the rowData.tabTitle itself is INVALID in fieldsTab', () => {
      const fieldsTab = new FormGroup({
        Layout: new FormControl('', Validators.required), // INVALID
      });
      const tabSetConfig = [{ tabTitle: 'Layout' }];
      const result = service.validateTab(tabSetConfig, fieldsTab);
      // The fallback arm (`fieldsTab.get(rowData.tabTitle)`) is inside the loop over
      // CustomizationTabs.Layout, so the same rowData is pushed once per field in that tab (5) — the
      // caller only ever asks "is this non-empty", so the duplication is harmless but real.
      expect(result.length).toBe(CustomizationTabs.Layout.length);
      expect(result.every((row) => row.tabTitle === 'Layout')).toBeTrue();
    });
    it('should return empty when fieldsTab controls are VALID', () => {
      const fieldsTab = new FormGroup({
        DataEntryPrompt: new FormControl('ValidValue'),
      });
      const tabSetConfig = [{ tabTitle: 'Prompt' }];
      const result = service.validateTab(tabSetConfig, fieldsTab);
      expect(result).toEqual([]);
    });
  });

  // ─── isItContainerField ───────────────────────────────────────────────────

  describe('isItContainerField', () => {
    it('should return false when memberOfData is null', () => {
      expect(service.isItContainerField(makeRow({ criteria: 'A' }), null)).toBeFalse();
    });
    it('should return true when a member row references selectedField criteria', () => {
      const selected = makeRow({ criteria: 'ParentField' });
      const memberData = [makeRow({ memberOfName: 'ParentField', criteria: 'ChildField' })];
      expect(service.isItContainerField(selected, memberData)).toBeTrue();
    });
    it('should return false when no member row references selectedField criteria', () => {
      const selected = makeRow({ criteria: 'ParentField' });
      const memberData = [makeRow({ memberOfName: 'OtherField' })];
      expect(service.isItContainerField(selected, memberData)).toBeFalse();
    });
    it('should return false when selectedField criteria is empty string', () => {
      const selected = makeRow({ criteria: '' });
      const memberData = [makeRow({ memberOfName: '' })];
      expect(service.isItContainerField(selected, memberData)).toBeFalse();
    });
  });

  // ─── checkRDEDBFormFields ─────────────────────────────────────────────────

  describe('checkRDEDBFormFields', () => {
    const rowData = { value: { LocationToStore: 'loc1' } };

    it('should return undefined when RDEMandatoryFields is null', () => {
      expect(service.checkRDEDBFormFields(rowData, true, null)).toBeUndefined();
    });
    it('should return undefined when RDEMandatoryFields has no Fields', () => {
      expect(service.checkRDEDBFormFields(rowData, true, {})).toBeUndefined();
    });
    it('should return undefined when Fields is empty', () => {
      expect(service.checkRDEDBFormFields(rowData, true, { Fields: [] })).toBeUndefined();
    });
    it('should return true when location matches and isRDE is true', () => {
      const rde = { Fields: [{ LocatationToStore: 'loc1' }] };
      expect(service.checkRDEDBFormFields(rowData, true, rde)).toBeTrue();
    });
    it('should return false when location matches but isRDE is false', () => {
      const rde = { Fields: [{ LocatationToStore: 'loc1' }] };
      expect(service.checkRDEDBFormFields(rowData, false, rde)).toBeFalse();
    });
    it('should return false when location does not match', () => {
      const rde = { Fields: [{ LocatationToStore: 'other' }] };
      expect(service.checkRDEDBFormFields(rowData, true, rde)).toBeFalse();
    });
  });

  // ─── isParentDeactivated ──────────────────────────────────────────────────

  describe('isParentDeactivated', () => {
    it('should return false when fieldsTab is null', () => {
      expect(service.isParentDeactivated(makeRow({ memberOfName: 'P' }), null)).toBeFalse();
    });
    it('should return true when parent criteria matches and active is false', () => {
      const selected = makeRow({ memberOfName: 'Parent' });
      const fieldsTab = new FormArray([makeRow({ criteria: 'Parent', active: false })]);
      expect(service.isParentDeactivated(selected, fieldsTab)).toBeTrue();
    });
    it('should return false when parent criteria matches but active is true', () => {
      const selected = makeRow({ memberOfName: 'Parent' });
      const fieldsTab = new FormArray([makeRow({ criteria: 'Parent', active: true })]);
      expect(service.isParentDeactivated(selected, fieldsTab)).toBeFalse();
    });
    it('should return false when MemberOf.Name is empty', () => {
      const selected = makeRow({ memberOfName: '' });
      const fieldsTab = new FormArray([makeRow({ criteria: '', active: false })]);
      expect(service.isParentDeactivated(selected, fieldsTab)).toBeFalse();
    });
    it('should return false when no row matches the parent criteria', () => {
      const selected = makeRow({ memberOfName: 'Parent' });
      const fieldsTab = new FormArray([makeRow({ criteria: 'Other', active: false })]);
      expect(service.isParentDeactivated(selected, fieldsTab)).toBeFalse();
    });
    // Optimized path with precomputed Set (lines 334-336)
    it('should return true when deactivatedFieldNames Set contains the parent name', () => {
      const selected = makeRow({ memberOfName: 'Parent' });
      const deactivatedSet = new Set(['Parent', 'Other']);
      expect(service.isParentDeactivated(selected, null, deactivatedSet)).toBeTrue();
    });
    it('should return false when deactivatedFieldNames Set does not contain the parent name', () => {
      const selected = makeRow({ memberOfName: 'Parent' });
      const deactivatedSet = new Set(['Other', 'Another']);
      expect(service.isParentDeactivated(selected, null, deactivatedSet)).toBeFalse();
    });
    it('should return false when parent name is empty and deactivatedFieldNames Set is provided', () => {
      const selected = makeRow({ memberOfName: '' });
      const deactivatedSet = new Set(['Parent']);
      expect(service.isParentDeactivated(selected, null, deactivatedSet)).toBeFalse();
    });
  });

  // ─── isChild ──────────────────────────────────────────────────────────────

  describe('isChild', () => {
    it('should return false when fieldsTab is null', () => {
      expect(service.isChild(makeRow({ criteria: 'P' }), null)).toBeFalse();
    });
    it('should return true when a row has the selectedField criteria as its MemberOf', () => {
      const selected = makeRow({ criteria: 'Parent' });
      const fieldsTab = new FormArray([makeRow({ memberOfName: 'Parent' })]);
      expect(service.isChild(selected, fieldsTab)).toBeTrue();
    });
    it('should return false when no row references selectedField criteria', () => {
      const selected = makeRow({ criteria: 'Parent' });
      const fieldsTab = new FormArray([makeRow({ memberOfName: 'Other' })]);
      expect(service.isChild(selected, fieldsTab)).toBeFalse();
    });
  });

  // ─── fieldFacilityCheckForRDE ─────────────────────────────────────────────

  describe('fieldFacilityCheckForRDE', () => {
    it('should return true when all three conditions are met', () => {
      const form = new FormGroup({
        Criteria: new FormControl(FormDefinitionConstants.FACILITY),
        ResponseValidation: new FormGroup({ Name: new FormControl(FormDefinitionConstants.DROPDWON) }),
        Mandatory: new FormControl(true),
      });
      expect(service.fieldFacilityCheckForRDE(form)).toBeTrue();
    });
    it('should return false when Criteria is not FACILITY', () => {
      const form = new FormGroup({
        Criteria: new FormControl('NOT_FACILITY'),
        ResponseValidation: new FormGroup({ Name: new FormControl(FormDefinitionConstants.DROPDWON) }),
        Mandatory: new FormControl(true),
      });
      expect(service.fieldFacilityCheckForRDE(form)).toBeFalse();
    });
    it('should return false when ResponseValidation.Name is not DROPDWON', () => {
      const form = new FormGroup({
        Criteria: new FormControl(FormDefinitionConstants.FACILITY),
        ResponseValidation: new FormGroup({ Name: new FormControl('TEXT') }),
        Mandatory: new FormControl(true),
      });
      expect(service.fieldFacilityCheckForRDE(form)).toBeFalse();
    });
    it('should return false when Mandatory is false', () => {
      const form = new FormGroup({
        Criteria: new FormControl(FormDefinitionConstants.FACILITY),
        ResponseValidation: new FormGroup({ Name: new FormControl(FormDefinitionConstants.DROPDWON) }),
        Mandatory: new FormControl(false),
      });
      expect(service.fieldFacilityCheckForRDE(form)).toBeFalse();
    });
  });

  // ─── disableTooltip ───────────────────────────────────────────────────────

  describe('disableTooltip', () => {
    it('should return true when p-dropdown-label offsetWidth >= scrollWidth', () => {
      const el = { offsetWidth: 100, scrollWidth: 50 };
      const ref = { querySelector: (s: string) => s === '.p-dropdown-label' ? el : null };
      expect(service.disableTooltip(ref)).toBeTrue();
    });
    it('should return false when p-dropdown-label offsetWidth < scrollWidth', () => {
      const el = { offsetWidth: 50, scrollWidth: 100 };
      const ref = { querySelector: (s: string) => s === '.p-dropdown-label' ? el : null };
      expect(service.disableTooltip(ref)).toBeFalse();
    });
    it('should fall back to p-cellEditor when p-dropdown-label is null', () => {
      const cellEditor = { offsetWidth: 80, scrollWidth: 80 };
      const ref = {
        querySelector: (s: string) => {
          if (s === '.p-dropdown-label') return null;
          if (s === 'p-cellEditor') return cellEditor;
          return null;
        },
      };
      expect(service.disableTooltip(ref)).toBeTrue();
    });
    it('should fall back to .rt_disabled_type when both previous selectors return null', () => {
      const rtEl = { offsetWidth: 40, scrollWidth: 100 };
      const ref = {
        querySelector: (s: string) => {
          if (s === '.p-dropdown-label') return null;
          if (s === 'p-cellEditor') return null;
          if (s === '.rt_disabled_type') return rtEl;
          return null;
        },
      };
      expect(service.disableTooltip(ref)).toBeFalse();
    });
    it('should return false when elementRef is null', () => {
      // null?.querySelector returns undefined; undefined >= undefined evaluates to false
      expect(service.disableTooltip(null)).toBeFalse();
    });
  });

  // ─── isRDEForm ────────────────────────────────────────────────────────────

  describe('isRDEForm', () => {
    it('should return true for RDEDR', () => {
      expect(service.isRDEForm(MidasFunctions.RDEDR)).toBeTrue();
    });
    it('should return true for RDEEHE', () => {
      expect(service.isRDEForm(MidasFunctions.RDEEHE)).toBeTrue();
    });
    it('should return true for RDEDP', () => {
      expect(service.isRDEForm(MidasFunctions.RDEDP)).toBeTrue();
    });
    it('should return false for ESD', () => {
      expect(service.isRDEForm(MidasFunctions.ESD)).toBeFalse();
    });
    it('should return false for FD', () => {
      expect(service.isRDEForm(MidasFunctions.FD)).toBeFalse();
    });
    it('should return false for unknown function code', () => {
      expect(service.isRDEForm('UNKNOWN')).toBeFalse();
    });
  });

  // ─── isUFDForm ────────────────────────────────────────────────────────────

  describe('isUFDForm', () => {
    it('should return true for ESD', () => {
      expect(service.isUFDForm(MidasFunctions.ESD)).toBeTrue();
    });
    it('should return false for RDEDR', () => {
      expect(service.isUFDForm(MidasFunctions.RDEDR)).toBeFalse();
    });
    it('should return false for RDEEHE', () => {
      expect(service.isUFDForm(MidasFunctions.RDEEHE)).toBeFalse();
    });
    it('should return false for RDEDP', () => {
      expect(service.isUFDForm(MidasFunctions.RDEDP)).toBeFalse();
    });
    it('should return false for FD', () => {
      expect(service.isUFDForm(MidasFunctions.FD)).toBeFalse();
    });
    it('should return false for unknown function code', () => {
      expect(service.isUFDForm('UNKNOWN')).toBeFalse();
    });
  });

  // ─── isDBFields ───────────────────────────────────────────────────────────

  describe('isDBFields', () => {
    it('should return true when isRDE is false (any responseType)', () => {
      expect(service.isDBFields('ANY_TYPE', false)).toBeTrue();
    });
    it('should return false when isRDE is true and responseType is not in RDEResponseTypes', () => {
      expect(service.isDBFields('NOT_IN_LIST_XYZ', true)).toBeFalse();
    });
    it('should return true when isRDE is true and responseType is in RDEResponseTypes', () => {
      if (RDEResponseTypes?.length > 0) {
        expect(service.isDBFields(RDEResponseTypes[0].value, true)).toBeTrue();
      }
    });
    it('should return true when isRDE is false regardless of responseType', () => {
      expect(service.isDBFields('GROUP', false)).toBeTrue();
    });
  });

  // ─── fieldDisableCheck ────────────────────────────────────────────────────

  describe('fieldDisableCheck', () => {
    it('should return true when isInquiryMode is true', () => {
      expect(service.fieldDisableCheck(makeRow(), true, false)).toBeTrue();
    });
    it('should return true when SystemField is true', () => {
      expect(service.fieldDisableCheck(makeRow({ systemField: true }), false, false)).toBeTrue();
    });
    it('should return true when isRDE and fieldFacilityCheckForRDE returns true', () => {
      const form = new FormGroup({
        Criteria: new FormControl(FormDefinitionConstants.FACILITY),
        ResponseValidation: new FormGroup({ Name: new FormControl(FormDefinitionConstants.DROPDWON) }),
        Mandatory: new FormControl(true),
        SystemField: new FormControl(false),
      });
      expect(service.fieldDisableCheck(form, false, true)).toBeTrue();
    });
    it('should return false when all disable conditions are false', () => {
      expect(service.fieldDisableCheck(makeRow({ systemField: false }), false, false)).toBeFalse();
    });
  });

  // ─── isResponseTypeDisabled ───────────────────────────────────────────────

  describe('isResponseTypeDisabled', () => {
    it('should return true when fieldDisableCheck returns true', () => {
      expect(service.isResponseTypeDisabled(makeRow({ systemField: true }), false, false)).toBeTrue();
    });
    it('should return true when LocationToStore has value and checkValidity returns false', () => {
      mockFormDefinitionService.checkValidity.and.returnValue(false);
      expect(service.isResponseTypeDisabled(makeRow({ locationToStore: 'loc', responseTypeName: 'TYPE' }), false, false)).toBeTrue();
    });
    it('should return false when LocationToStore has value and checkValidity returns true', () => {
      mockFormDefinitionService.checkValidity.and.returnValue(true);
      expect(service.isResponseTypeDisabled(makeRow({ locationToStore: 'loc', responseTypeName: 'TYPE' }), false, false)).toBeFalse();
    });
    it('should return falsy when LocationToStore is empty and fieldDisableCheck is false', () => {
      // false || ('' && ...) = false || '' = '' — JS || returns last evaluated operand
      expect(service.isResponseTypeDisabled(makeRow({ locationToStore: '' }), false, false)).toBeFalsy();
    });

    describe('RDE rows (L-F2 / L-F3)', () => {
      function makeRdeRow(opts: { responseTypeName?: string; saved?: boolean; lfn?: string; locationToStore?: string }) {
        const row = makeRow({ responseTypeName: opts.responseTypeName, locationToStore: opts.locationToStore });
        row.addControl('Saved', new FormControl(opts.saved ?? false));
        row.addControl('DDFieldLFN', new FormControl(opts.lfn ?? ''));
        return row;
      }

      it('should lock the type of a saved formatting / container row', () => {
        expect(service.isResponseTypeDisabled(makeRdeRow({ responseTypeName: 'GROUP', saved: true }), false, true)).toBeTrue();
      });

      it('should NOT lock the type of an unsaved formatting row', () => {
        expect(service.isResponseTypeDisabled(makeRdeRow({ responseTypeName: 'GROUP', saved: false }), false, true)).toBeFalse();
      });

      it('should NOT lock a saved row whose type is not a formatting type', () => {
        expect(service.isResponseTypeDisabled(makeRdeRow({ responseTypeName: 'TEXT', saved: true }), false, true)).toBeFalse();
      });

      it('should lock a user-field DB row (DDFieldLFN without LocationToStore)', () => {
        expect(service.isResponseTypeDisabled(makeRdeRow({ responseTypeName: 'TEXT', lfn: '19001' }), false, true)).toBeTrue();
      });

      it('should NOT lock a module DB row whose type is still valid (has LocationToStore)', () => {
        mockFormDefinitionService.checkValidity.and.returnValue(true);
        const row = makeRdeRow({ responseTypeName: 'TEXT', lfn: '46.016', locationToStore: 'loc' });
        expect(service.isResponseTypeDisabled(row, false, true)).toBeFalse();
      });

      it('should keep an already-disabled RDE row disabled without re-evaluating the RDE rules', () => {
        const row = makeRdeRow({ responseTypeName: 'TEXT', saved: false });
        expect(service.isResponseTypeDisabled(row, true, true)).toBeTrue();
      });

      it('should ignore the RDE rules on a non-RDE form', () => {
        expect(service.isResponseTypeDisabled(makeRdeRow({ responseTypeName: 'GROUP', saved: true, lfn: '19001' }), false, false)).toBeFalsy();
      });
    });
  });

  // ─── rdeFieldKind ─────────────────────────────────────────────────────────

  describe('rdeFieldKind', () => {
    function makeKindRow(lfn: string, location: string): FormGroup {
      return new FormGroup({ DDFieldLFN: new FormControl(lfn), LocationToStore: new FormControl(location) });
    }

    it('should classify a row with neither LocationToStore nor DDFieldLFN as formatting', () => {
      expect(service.rdeFieldKind(makeKindRow('', ''), MidasFunctions.RDEDR)).toBe('formatting');
      expect(service.rdeFieldKind(makeKindRow('   ', '  '), MidasFunctions.RDEDR)).toBe('formatting');
    });

    it('should classify a null row as formatting', () => {
      expect(service.rdeFieldKind(null, MidasFunctions.RDEDR)).toBe('formatting');
    });

    it('should classify an Employee Health 3-part LFN as ehSub (before the NaN user-field check)', () => {
      expect(service.rdeFieldKind(makeKindRow('46.016.2', 'loc'), MidasFunctions.RDEEHE)).toBe('ehSub');
    });

    it('should NOT treat a 3-part LFN as ehSub outside Employee Health', () => {
      expect(service.rdeFieldKind(makeKindRow('46.016.2', 'loc'), MidasFunctions.RDEDR)).toBe('module');
    });

    it('should classify an LFN above 19000 as a user field', () => {
      expect(service.rdeFieldKind(makeKindRow('19001', ''), MidasFunctions.RDEDP)).toBe('userField');
    });

    it('should classify LFN 19000 itself as a module field', () => {
      expect(service.rdeFieldKind(makeKindRow('19000', ''), MidasFunctions.RDEDP)).toBe('module');
    });

    it('should classify a row with only LocationToStore as a module field', () => {
      expect(service.rdeFieldKind(makeKindRow('', 'loc'), MidasFunctions.RDEDR)).toBe('module');
    });

    it('should read a plain { value } row when it has no get()', () => {
      expect(service.rdeFieldKind({ value: { DDFieldLFN: '19500' } }, MidasFunctions.RDEDR)).toBe('userField');
      expect(service.rdeFieldKind({ value: { LocationToStore: 'loc' } }, MidasFunctions.RDEDR)).toBe('module');
      expect(service.rdeFieldKind({ value: {} }, MidasFunctions.RDEDR)).toBe('formatting');
    });

    it('should fall back to the row value when the FormGroup lacks the control', () => {
      const row = new FormGroup({ Other: new FormControl('x') });
      expect(service.rdeFieldKind(row, MidasFunctions.RDEDR)).toBe('formatting');
    });
  });

  // ─── rdeDbFieldKey ────────────────────────────────────────────────────────

  describe('rdeDbFieldKey', () => {
    it('should key an Employee Health sub-field by LocationToStore, never by its 3-part LFN', () => {
      expect(
        service.rdeDbFieldKey({ DDFieldLFN: '46.016.2', LocationToStore: 'EH.LOC' }, MidasFunctions.RDEEHE)
      ).toBe('EH.LOC');
      expect(service.rdeDbFieldKey({ DDFieldLFN: '46.016.2' }, MidasFunctions.RDEEHE)).toBe('');
    });

    it('should prefer LocationToStore when set', () => {
      expect(service.rdeDbFieldKey({ DDFieldLFN: '19001', LocationToStore: ' LOC ' }, MidasFunctions.RDEDR)).toBe('LOC');
    });

    it('should key a user field (LFN > 19000) by its DDFieldLFN when there is no LocationToStore', () => {
      expect(service.rdeDbFieldKey({ DDFieldLFN: '19001' }, MidasFunctions.RDEDR)).toBe('19001');
    });

    it('should return no key for a module LFN without LocationToStore', () => {
      expect(service.rdeDbFieldKey({ DDFieldLFN: '46.016' }, MidasFunctions.RDEDR)).toBe('');
    });

    it('should return no key when neither field is set, or criteria is null', () => {
      expect(service.rdeDbFieldKey({}, MidasFunctions.RDEDR)).toBe('');
      expect(service.rdeDbFieldKey(null, MidasFunctions.RDEDR)).toBe('');
    });

    it('should accept a row FormGroup as well as a plain criteria object', () => {
      const row = new FormGroup({ DDFieldLFN: new FormControl('19002'), LocationToStore: new FormControl(null) });
      expect(service.rdeDbFieldKey(row, MidasFunctions.RDEDP)).toBe('19002');
      const rowWithLocation = new FormGroup({ LocationToStore: new FormControl('LOC') });
      expect(service.rdeDbFieldKey(rowWithLocation, MidasFunctions.RDEDP)).toBe('LOC');
    });
  });

  // ─── eventDateNameLockForRDE ──────────────────────────────────────────────

  describe('eventDateNameLockForRDE', () => {
    function makeEventRow(criteria: string, location: string, lfn = ''): FormGroup {
      return new FormGroup({
        Criteria: new FormControl(criteria),
        LocationToStore: new FormControl(location),
        DDFieldLFN: new FormControl(lfn),
      });
    }

    it('should lock the name of an "Event Date" DB row', () => {
      expect(service.eventDateNameLockForRDE(makeEventRow('Event Date', 'loc'), MidasFunctions.RDEDR)).toBeTrue();
    });

    it('should lock the name of an "Event Date" user-field DB row', () => {
      expect(service.eventDateNameLockForRDE(makeEventRow('Event Date', '', '19001'), MidasFunctions.RDEDR)).toBeTrue();
    });

    it('should NOT lock an "Event Date" formatting row (no DB binding)', () => {
      expect(service.eventDateNameLockForRDE(makeEventRow('Event Date', ''), MidasFunctions.RDEDR)).toBeFalse();
    });

    it('should NOT lock a DB row with a different name', () => {
      expect(service.eventDateNameLockForRDE(makeEventRow('Event Time', 'loc'), MidasFunctions.RDEDR)).toBeFalse();
    });

    it('should return false for a null row', () => {
      expect(service.eventDateNameLockForRDE(null, MidasFunctions.RDEDR)).toBeFalse();
    });
  });

  // ─── setCategoricalMenuItems ──────────────────────────────────────────────

  describe('setCategoricalMenuItems', () => {
    it('should return 2 items', () => {
      const form = new FormGroup({ LowValue: new FormControl('1'), CodedValue: new FormControl('5') });
      expect(service.setCategoricalMenuItems(form).length).toBe(2);
    });
    it('CloneRow disabled is false when LowValue and CodedValue are both truthy', () => {
      const form = new FormGroup({ LowValue: new FormControl('1'), CodedValue: new FormControl('5') });
      expect(service.setCategoricalMenuItems(form)[0].disabled).toBeFalse();
    });
    it('CloneRow disabled is false when HiValue is empty (High Value is optional)', () => {
      const form = new FormGroup({
        LowValue: new FormControl('1'),
        HiValue: new FormControl(''),
        CodedValue: new FormControl('5'),
      });
      expect(service.setCategoricalMenuItems(form)[0].disabled).toBeFalse();
    });
    it('CloneRow disabled is true when LowValue is empty', () => {
      const form = new FormGroup({ LowValue: new FormControl(''), CodedValue: new FormControl('5') });
      expect(service.setCategoricalMenuItems(form)[0].disabled).toBeTrue();
    });
    it('CloneRow disabled is true when CodedValue is empty', () => {
      const form = new FormGroup({ LowValue: new FormControl('1'), CodedValue: new FormControl('') });
      expect(service.setCategoricalMenuItems(form)[0].disabled).toBeTrue();
    });
    it('Delete row key is "Delete"', () => {
      const form = new FormGroup({ LowValue: new FormControl(''), CodedValue: new FormControl('') });
      expect(service.setCategoricalMenuItems(form)[1].key).toBe('Delete');
    });
  });

  // ─── setRadiogroupMenuItems ───────────────────────────────────────────────

  describe('setRadiogroupMenuItems', () => {
    it('should return 2 items', () => {
      const form = new FormGroup({ RadioButtonLabel: new FormControl('L'), RadioButtonValue: new FormControl('V') });
      expect(service.setRadiogroupMenuItems(form, false).length).toBe(2);
    });
    // The Fields grid's own row menu renames this same `CloneRow` key to 'Duplicate row', and both menus
    // are reachable at once (this one lives in the grid's Customizations panel), so the wording has to
    // match there — a silent revert to 'Copy & paste row' would give one action two names on one screen.
    it('offers Duplicate row and Delete row, in that order', () => {
      const form = new FormGroup({ RadioButtonLabel: new FormControl('L'), RadioButtonValue: new FormControl('V') });
      expect(service.setRadiogroupMenuItems(form, false).map((item) => item.text)).toEqual([
        'Duplicate row',
        'Delete row',
      ]);
    });
    it('CloneRow disabled is false when label and value are both truthy', () => {
      const form = new FormGroup({ RadioButtonLabel: new FormControl('L'), RadioButtonValue: new FormControl('V') });
      expect(service.setRadiogroupMenuItems(form, false)[0].disabled).toBeFalse();
    });
    it('CloneRow disabled is true when label is empty', () => {
      const form = new FormGroup({ RadioButtonLabel: new FormControl(''), RadioButtonValue: new FormControl('V') });
      expect(service.setRadiogroupMenuItems(form, false)[0].disabled).toBeTrue();
    });
    it('CloneRow disabled is true when value is empty', () => {
      const form = new FormGroup({ RadioButtonLabel: new FormControl('L'), RadioButtonValue: new FormControl('') });
      expect(service.setRadiogroupMenuItems(form, false)[0].disabled).toBeTrue();
    });
    it('Delete disabled is true when isSingleRow is true', () => {
      const form = new FormGroup({ RadioButtonLabel: new FormControl(''), RadioButtonValue: new FormControl('') });
      expect(service.setRadiogroupMenuItems(form, true)[1].disabled).toBeTrue();
    });
    it('Delete disabled is false when isSingleRow is false', () => {
      const form = new FormGroup({ RadioButtonLabel: new FormControl(''), RadioButtonValue: new FormControl('') });
      expect(service.setRadiogroupMenuItems(form, false)[1].disabled).toBeFalse();
    });
  });

  // ─── setDefaultMenuItems ──────────────────────────────────────────────────

  describe('setDefaultMenuItems', () => {
    function makeDefRow(responseTypeName = '', criteria = '', systemField = false): FormGroup {
      return new FormGroup({
        ResponseValidation: new FormGroup({ Name: new FormControl(responseTypeName) }),
        Criteria: new FormControl(criteria),
        SystemField: new FormControl(systemField),
        isCustomize: new FormControl(false),
        LocationToStore: new FormControl(''),
        Active: new FormControl(true),
      });
    }

    it('should return 3 items', () => {
      expect(service.setDefaultMenuItems(makeDefRow(), false, false).length).toBe(3);
    });

    // Every call site passes isInquiryMode/isRDE explicitly, so their defaults are never exercised.
    // Omitting both must read the same as passing `false, false` — an accidental `= true` default
    // would silently disable Copy & paste for every caller that trusts the signature.
    it('defaults isInquiryMode and isRDE to false when both arguments are omitted', () => {
      const row = makeDefRow('DATE', 'F1', false);
      expect(service.setDefaultMenuItems(row).length).toBe(3);
      expect(service.setDefaultMenuItems(row)[0].disabled).toBe(
        service.setDefaultMenuItems(row, false, false)[0].disabled
      );
    });

    it('CloneRow disabled is false when all enabling conditions met', () => {
      spyOn(service, 'isDBFields').and.returnValue(true);
      const row = makeDefRow('DATE', 'Field1', false);
      expect(service.setDefaultMenuItems(row, false, false)[0].disabled).toBeFalse();
    });
    it('CloneRow disabled is true when isInquiryMode is true', () => {
      spyOn(service, 'isDBFields').and.returnValue(true);
      expect(service.setDefaultMenuItems(makeDefRow('DATE', 'F1', false), true, false)[0].disabled).toBeTrue();
    });
    it('CloneRow disabled is true when isDBFields returns false', () => {
      spyOn(service, 'isDBFields').and.returnValue(false);
      expect(service.setDefaultMenuItems(makeDefRow('DATE', 'F1', false), false, true)[0].disabled).toBeTrue();
    });
    it('CloneRow disabled is true when ResponseValidation.Name is empty', () => {
      spyOn(service, 'isDBFields').and.returnValue(true);
      expect(service.setDefaultMenuItems(makeDefRow('', 'F1', false), false, false)[0].disabled).toBeTrue();
    });
    it('CloneRow disabled is true when Criteria is empty', () => {
      spyOn(service, 'isDBFields').and.returnValue(true);
      expect(service.setDefaultMenuItems(makeDefRow('DATE', '', false), false, false)[0].disabled).toBeTrue();
    });
    it('CloneRow disabled is true when SystemField is true', () => {
      spyOn(service, 'isDBFields').and.returnValue(true);
      expect(service.setDefaultMenuItems(makeDefRow('DATE', 'F1', true), false, false)[0].disabled).toBeTrue();
    });
    it('CloneRow disabled is true when ResponseValidation control is missing', () => {
      const row = new FormGroup({
        Criteria: new FormControl('F1'),
        SystemField: new FormControl(false),
        isCustomize: new FormControl(false),
      });
      expect(service.setDefaultMenuItems(row, false, false)[0].disabled).toBeTrue();
    });
    it('CloneRow disabled is true when Criteria control is missing', () => {
      const row = new FormGroup({
        ResponseValidation: new FormGroup({ Name: new FormControl('DATE') }),
        SystemField: new FormControl(false),
        isCustomize: new FormControl(false),
      });
      expect(service.setDefaultMenuItems(row, false, false)[0].disabled).toBeTrue();
    });

    it('Customize disabled is true when ResponseValidation.Name is empty', () => {
      service.formType = 'T';
      expect(service.setDefaultMenuItems(makeDefRow(''), false, false, null, new FormArray([]))[1].disabled).toBeTrue();
    });
    it('Customize disabled is true when formType is not set', () => {
      service.formType = undefined;
      expect(service.setDefaultMenuItems(makeDefRow('DATE'), false, false, null, new FormArray([]))[1].disabled).toBeTrue();
    });
    it('Customize disabled is false when ResponseValidation has name and formType is set', () => {
      service.formType = 'SomeType';
      expect(service.setDefaultMenuItems(makeDefRow('DATE'), false, false, null, new FormArray([]))[1].disabled).toBeFalse();
    });
    it('Customize disabled is true when checkCustomizeErrors finds an invalid customized field', () => {
      service.formType = 'SomeType';
      const invalidRow = new FormGroup({
        isCustomize: new FormControl(true),
        f: new FormControl('', Validators.required),
      });
      const fieldsTab = new FormArray([invalidRow]);
      expect(service.setDefaultMenuItems(makeDefRow('DATE'), false, false, null, fieldsTab)[1].disabled).toBeTrue();
    });

    it('Delete disabled is true when isInquiryMode is true', () => {
      expect(service.setDefaultMenuItems(makeDefRow(), true, false)[2].disabled).toBeTrue();
    });
    it('Delete disabled is true when SystemField is true', () => {
      expect(service.setDefaultMenuItems(makeDefRow('', '', true), false, false)[2].disabled).toBeTrue();
    });
    it('Delete disabled is true when isRDE and checkRDEDBFormFields returns true', () => {
      spyOn(service, 'checkRDEDBFormFields').and.returnValue(true);
      expect(service.setDefaultMenuItems(makeDefRow(), false, true, {})[2].disabled).toBeTrue();
    });
    it('Delete disabled is false when no disable condition applies', () => {
      expect(service.setDefaultMenuItems(makeDefRow('DATE', 'F1', false), false, false)[2].disabled).toBeFalse();
    });
    it('Delete disabled is true while the open Customizations panel holds errors', () => {
      // Same gate as Customize row above: the open panel's row is not committed, so no row may be removed
      // from under it.
      const invalidRow = new FormGroup({
        isCustomize: new FormControl(true),
        f: new FormControl('', Validators.required),
      });
      const fieldsTab = new FormArray([invalidRow]);
      expect(
        service.setDefaultMenuItems(makeDefRow('DATE', 'F1', false), false, false, null, fieldsTab)[2].disabled
      ).toBeTrue();
    });
  });

  // ─── setDropdownList ──────────────────────────────────────────────────────

  describe('setDropdownList', () => {
    it('should return matching item', () => {
      const list = [{ DisplayValue: 'A', OID: 1 }, { DisplayValue: 'B', OID: 2 }];
      const result = service.setDropdownList('A', list) as any[];
      expect(result.length).toBe(1);
      expect(result[0].OID).toBe(1);
    });
    it('should return empty array when no match', () => {
      const result = service.setDropdownList('Z', [{ DisplayValue: 'A', OID: 1 }]) as any[];
      expect(result.length).toBe(0);
    });
  });

  // ─── getCriteriaStatus ────────────────────────────────────────────────────

  describe('getCriteriaStatus', () => {
    it('should return the CriteriaInvalid BehaviorSubject', () => {
      expect(service.getCriteriaStatus()).toBe(service.CriteriaInvalid);
    });
  });

  // ─── customizeFormValidate ────────────────────────────────────────────────

  describe('customizeFormValidate', () => {
    it('should return a FormGroup without Criteria', () => {
      const base = service.populateFieldTable(null);
      const result = service.customizeFormValidate(base);
      expect(result instanceof FormGroup).toBeTrue();
      expect(result.get('Criteria')).toBeNull();
    });
    it('should retain other controls', () => {
      const base = service.populateFieldTable(null);
      const result = service.customizeFormValidate(base);
      expect(result.get('Active')).toBeTruthy();
    });
  });

  // ─── validateAddrow ───────────────────────────────────────────────────────

  describe('validateAddrow', () => {
    it('should set tabvalid to true when form is INVALID', () => {
      const form = new FormGroup({ f: new FormControl('', Validators.required) });
      service.validateAddrow(form);
      expect(service.tabvalid.getValue()).toBeTrue();
    });
    it('should set tabvalid to true when form is VALID and data is true', () => {
      const form = new FormGroup({ f: new FormControl('val') });
      service.validateAddrow(form, true);
      expect(service.tabvalid.getValue()).toBeTrue();
    });
    it('should set tabvalid to false when form is VALID and data is false', () => {
      const form = new FormGroup({ f: new FormControl('val') });
      service.validateAddrow(form, false);
      expect(service.tabvalid.getValue()).toBeFalse();
    });
    it('should set tabvalid to false when form is VALID and data is undefined', () => {
      const form = new FormGroup({ f: new FormControl('val') });
      service.validateAddrow(form);
      expect(service.tabvalid.getValue()).toBeFalse();
    });
  });

  // ─── validateTabOnChange ──────────────────────────────────────────────────

  describe('validateTabOnChange', () => {
    it('should set tabvalid to true when customizeFormValidate returns INVALID form', () => {
      spyOn(service, 'customizeFormValidate').and.returnValue(
        new FormGroup({ f: new FormControl('', Validators.required) }) as any
      );
      service.validateTabOnChange({} as any);
      expect(service.tabvalid.getValue()).toBeTrue();
    });
    it('should set tabvalid to false when customizeFormValidate returns VALID form', () => {
      spyOn(service, 'customizeFormValidate').and.returnValue(
        new FormGroup({ f: new FormControl('val') }) as any
      );
      service.validateTabOnChange({} as any);
      expect(service.tabvalid.getValue()).toBeFalse();
    });
  });

  // ─── checkElaps ───────────────────────────────────────────────────────────

  describe('checkElaps', () => {
    it('should return true for ELAPSED DAYS', () => {
      expect(service.checkElaps([{ ResponseValidation: { Name: 'ELAPSED DAYS' } }])).toBeTrue();
    });
    it('should return true for ELAPSED TIME', () => {
      expect(service.checkElaps([{ ResponseValidation: { Name: 'ELAPSED TIME' } }])).toBeTrue();
    });
    it('should return true for ELAPSED COMBINED DAYS/TIME', () => {
      expect(service.checkElaps([{ ResponseValidation: { Name: 'ELAPSED COMBINED DAYS/TIME' } }])).toBeTrue();
    });
    it('should return false when no elapsed type present', () => {
      expect(service.checkElaps([{ ResponseValidation: { Name: 'TEXT' } }])).toBeFalse();
    });
    it('should return false for empty array', () => {
      expect(service.checkElaps([])).toBeFalse();
    });
    it('should return falsy when formData is null', () => {
      expect(service.checkElaps(null)).toBeFalsy();
    });
  });

  // ─── modalServiceResposeCheck ─────────────────────────────────────────────

  describe('modalServiceResposeCheck', () => {
    it('should return false when input is null', () => {
      expect(service.modalServiceResposeCheck(null)).toBeFalse();
    });
    it('should return false when input is undefined', () => {
      expect(service.modalServiceResposeCheck(undefined)).toBeFalse();
    });
    it('should return true when content.value === "OK"', () => {
      const ref = { hide: jasmine.createSpy('hide'), content: { value: 'OK' } };
      expect(service.modalServiceResposeCheck(ref)).toBeTrue();
    });
    it('should return false when content.value !== "OK"', () => {
      const ref = { hide: jasmine.createSpy('hide'), content: { value: 'Cancel' } };
      expect(service.modalServiceResposeCheck(ref)).toBeFalse();
    });
    it('should call hide() on the ref', () => {
      const hideSpy = jasmine.createSpy('hide');
      service.modalServiceResposeCheck({ hide: hideSpy, content: { value: 'OK' } });
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  // ─── getExplorerLookupPopupWarning ────────────────────────────────────────

  describe('getExplorerLookupPopupWarning', () => {
    it('should emit explorerLookUpStatus true when count <= 3 (Explorer)', () => {
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(3, 'Explorer'), 'Encounter', 'Explorer');
      expect(service.explorerLookUpStatus.getValue()).toBeTrue();
    });
    it('should emit explorerLookUpStatus true when count <= 3 (Lookup)', () => {
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(2, 'Lookup'), 'Process', 'Lookup');
      expect(service.explorerLookUpStatus.getValue()).toBeTrue();
    });
    it('should reset explorerLookUpStatus to false at the start of each call', () => {
      service.explorerLookUpStatus.next(true);
      // empty FormData → count = 0, still emits true at end, but starts with false
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(0, 'Explorer'), 'Encounter', 'Explorer');
      expect(service.explorerLookUpStatus.getValue()).toBeTrue();
    });
    it('should show modal when count > 3', () => {
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(4, 'Explorer'), 'Encounter', 'Explorer');
      expect(mockModalService.show).toHaveBeenCalled();
    });
    it('should emit explorerLookUpStatus true on OK modal response', () => {
      mockModalRef.content.value = 'OK';
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(4, 'Explorer'), 'Encounter', 'Explorer');
      modalHideSubject.next();
      expect(service.explorerLookUpStatus.getValue()).toBeTrue();
    });
    it('should emit explorerLookUpStatus false on non-OK modal response', () => {
      mockModalRef.content.value = 'Cancel';
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(4, 'Explorer'), 'Encounter', 'Explorer');
      modalHideSubject.next();
      expect(service.explorerLookUpStatus.getValue()).toBeFalse();
    });
    it('should reset 4th+ fields to false/empty on OK response', () => {
      mockModalRef.content.value = 'OK';
      const formData = makeExplorerFormArray(4, 'Explorer');
      service.getExplorerLookupPopupWarning(formData, 'Encounter', 'Explorer');
      modalHideSubject.next();
      expect((formData.controls[3] as FormGroup).get('PatientExplorerDisplayField')?.value).toBeFalse();
      expect((formData.controls[3] as FormGroup).get('PatientExplorerColHeader')?.value).toBe('');
    });
    it('count > 4 — still shows modal (plural "fields:")', () => {
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(5, 'Explorer'), 'Encounter', 'Explorer');
      expect(mockModalService.show).toHaveBeenCalled();
    });
    it('Patient frmType — shows modal when count > 3', () => {
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(4, 'Explorer'), 'Patient', 'Explorer');
      expect(mockModalService.show).toHaveBeenCalled();
    });
    it('Organization frmType — shows modal when count > 3', () => {
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(4, 'Explorer'), 'Organization', 'Explorer');
      expect(mockModalService.show).toHaveBeenCalled();
    });
    it('Provider frmType — shows modal when count > 3', () => {
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(4, 'Explorer'), 'Provider', 'Explorer');
      expect(mockModalService.show).toHaveBeenCalled();
    });
    it('Process frmType — shows modal when count > 3', () => {
      service.getExplorerLookupPopupWarning(makeExplorerFormArray(4, 'Explorer'), 'Process', 'Explorer');
      expect(mockModalService.show).toHaveBeenCalled();
    });
    it('Lookup tabType — uses ProcessFocusLookUpField filter', () => {
      const formData = makeExplorerFormArray(4, 'Lookup');
      service.getExplorerLookupPopupWarning(formData, 'Process', 'Lookup');
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // ─── createInputElement ───────────────────────────────────────────────────

  describe('createInputElement', () => {
    it('should call renderer.createElement with "input"', () => {
      const mockInput = {};
      const mockNativeElement = { querySelector: jasmine.createSpy().and.returnValue(mockInput) };
      const mockRenderer = {
        createElement: jasmine.createSpy('createElement').and.returnValue(mockInput),
        addClass: jasmine.createSpy('addClass'),
        appendChild: jasmine.createSpy('appendChild'),
        selectRootElement: jasmine.createSpy('selectRootElement').and.returnValue({ focus: jasmine.createSpy() }),
      };
      service.createInputElement(mockRenderer, { nativeElement: mockNativeElement });
      expect(mockRenderer.createElement).toHaveBeenCalledWith('input');
    });
    it('should add hidden-element class to the input', () => {
      const mockInput = {};
      const mockNativeElement = { querySelector: jasmine.createSpy().and.returnValue(mockInput) };
      const mockRenderer = {
        createElement: jasmine.createSpy().and.returnValue(mockInput),
        addClass: jasmine.createSpy('addClass'),
        appendChild: jasmine.createSpy('appendChild'),
        selectRootElement: jasmine.createSpy().and.returnValue({ focus: jasmine.createSpy() }),
      };
      service.createInputElement(mockRenderer, { nativeElement: mockNativeElement });
      expect(mockRenderer.addClass).toHaveBeenCalledWith(mockInput, 'hidden-element');
    });
  });

  describe('branch coverage', () => {
    it('builds Computed rows from ComputedFields, defaulting missing values', () => {
      const form = service.populateFieldTable({
        ComputedFields: [{ ComputedFieldID: 3, ReferenceField: { OID: 1 }, Weight: '2' }, {}],
      });
      const computed = form.get('ComputedFields') as FormArray;
      expect(computed.length).toBe(2);
      expect(computed.at(0).value).toEqual({ ComputedFieldID: 3, ReferenceField: { OID: 1 }, Weight: '2' });
      expect(computed.at(1).value).toEqual({ ComputedFieldID: '', ReferenceField: null, Weight: '' });
    });

    it('offers Duplicate row and Delete row on the Computed table menu', () => {
      // `CloneRow` was added alongside `Delete` (handled in `ComputedTabComponent`'s menu dispatch).
      expect(service.setComputedMenuItems().map((item) => item.key)).toEqual(['CloneRow', 'Delete']);
      expect(service.setComputedMenuItems().map((item) => item.text)).toEqual(['Duplicate row', 'Delete row']);
    });
  });

  // ─── layout defaults (AB#1780344) ───────────────────────────────────────────

  describe('layout defaults', () => {
    const serverTable = {
      LayoutDefaults: [
        { FieldTypeName: 'TEXT', Height: 20, Width: '210' },
        { FieldTypeName: 'NUMERIC', Height: 20, Width: '210' },
        { FieldTypeName: 'TAB', Height: 150, Width: '210' },
        { FieldTypeName: 'GRID', Height: 125 },
        { FieldTypeName: 'SPACE', Height: 25, Width: '50' },
        { FieldTypeName: 'COMMENTS', Height: 120, Width: '300' },
        { FieldTypeName: 'LABEL', Height: 20, Width: '210' },
      ],
    };

    function layoutRow(type: string, width = '', height = ''): FormGroup {
      return new FormGroup({
        ResponseValidation: new FormGroup({ Name: new FormControl(type) }),
        FieldWidth: new FormControl(width),
        FieldHeight: new FormControl(height),
      });
    }

    beforeEach(() => {
      mockFormDefinitionService.getUserFormDefnLayoutDefaults = jasmine
        .createSpy('getUserFormDefnLayoutDefaults')
        .and.returnValue(of(serverTable));
    });

    describe('loadLayoutDefaults', () => {
      it('fetches the table only once', () => {
        service.loadLayoutDefaults();
        service.loadLayoutDefaults();
        expect(mockFormDefinitionService.getUserFormDefnLayoutDefaults).toHaveBeenCalledTimes(1);
      });

      it('allows a retry after the request fails', () => {
        mockFormDefinitionService.getUserFormDefnLayoutDefaults.and.returnValue(throwError(() => new Error('x')));
        service.loadLayoutDefaults();
        mockFormDefinitionService.getUserFormDefnLayoutDefaults.and.returnValue(of(serverTable));
        service.loadLayoutDefaults();
        expect(mockFormDefinitionService.getUserFormDefnLayoutDefaults).toHaveBeenCalledTimes(2);
        expect(service.layoutDefaultFor('TEXT')?.FieldWidth).toBe('210');
      });

      it('copes with an empty response (falls back to the client table)', () => {
        mockFormDefinitionService.getUserFormDefnLayoutDefaults.and.returnValue(of(null));
        service.loadLayoutDefaults();
        expect(service.layoutDefaultFor('TEXT')).toEqual({ FieldWidth: '210', FieldHeight: '' });
      });

      it('falls back to the client table when the request fails', () => {
        mockFormDefinitionService.getUserFormDefnLayoutDefaults.and.returnValue(throwError(() => new Error('404')));
        service.loadLayoutDefaults();
        expect(service.layoutDefaultFor('DATE')).toEqual({ FieldWidth: '100', FieldHeight: '' });
      });
    });

    describe('layoutDefaultFor', () => {
      describe('before the server table loads (ResponseTypeLayoutDefaults fallback)', () => {
        const expected: Record<string, { FieldWidth: string; FieldHeight: string }> = {
          CHECKBOX: { FieldWidth: '50', FieldHeight: '' },
          CATEGORICAL: { FieldWidth: '210', FieldHeight: '' },
          'COMBINED DATE/TIME': { FieldWidth: '180', FieldHeight: '' },
          COMMENTS: { FieldWidth: '300', FieldHeight: '120' },
          COMPUTED: { FieldWidth: '210', FieldHeight: '' },
          DATE: { FieldWidth: '100', FieldHeight: '' },
          'DROP DOWN SINGLE SELECT': { FieldWidth: '210', FieldHeight: '' },
          'ELAPSED DAYS': { FieldWidth: '90', FieldHeight: '' },
          'ELAPSED TIME': { FieldWidth: '90', FieldHeight: '' },
          'ELAPSED COMBINED DAYS/TIME': { FieldWidth: '210', FieldHeight: '' },
          GRID: { FieldWidth: '', FieldHeight: '125' },
          GROUP: { FieldWidth: '210', FieldHeight: '' },
          NUMERIC: { FieldWidth: '210', FieldHeight: '' },
          'RADIO GROUP': { FieldWidth: '210', FieldHeight: '' },
          'SELECT MULTIPLE': { FieldWidth: '210', FieldHeight: '75' },
          'SELECT SINGLE': { FieldWidth: '210', FieldHeight: '' },
          SPACE: { FieldWidth: '50', FieldHeight: '25' },
          TAB: { FieldWidth: '', FieldHeight: '150' },
          TEXT: { FieldWidth: '210', FieldHeight: '' },
          TIME: { FieldWidth: '70', FieldHeight: '' },
          'WORD PROCESSING': { FieldWidth: '210', FieldHeight: '60' },
          'YES/NO': { FieldWidth: '95', FieldHeight: '' },
          'YES/NO/BLANK': { FieldWidth: '230', FieldHeight: '' },
          'YES/NO/NA/BLANK': { FieldWidth: '230', FieldHeight: '' },
          'YES/NO/UNKNOWN': { FieldWidth: '175', FieldHeight: '' },
          'YES/NO/UNKNOWN/BLANK': { FieldWidth: '230', FieldHeight: '' },
        };

        Object.entries(expected).forEach(([type, sizes]) => {
          it(`${type} -> width '${sizes.FieldWidth}', height '${sizes.FieldHeight}'`, () => {
            expect(service.layoutDefaultFor(type)).toEqual(sizes);
          });
        });

        it('has no default for HTML CODE / IMAGE / LABEL / LINE (no sizes apply)', () => {
          ['HTML CODE', 'IMAGE', 'LABEL', 'LINE'].forEach((type) => expect(service.layoutDefaultFor(type)).toBeUndefined());
        });
      });

      it('prefers the server table over the client fallback once loaded', () => {
        mockFormDefinitionService.getUserFormDefnLayoutDefaults.and.returnValue(
          of({ LayoutDefaults: [{ FieldTypeName: 'TEXT', Height: 20, Width: '150' }] })
        );
        service.loadLayoutDefaults();
        expect(service.layoutDefaultFor('TEXT')?.FieldWidth).toBe('150');
      });

      describe('after load', () => {
        beforeEach(() => service.loadLayoutDefaults());

        it('returns the server width, and no height for a type that takes none', () => {
          expect(service.layoutDefaultFor('TEXT')).toEqual({ FieldWidth: '210', FieldHeight: '' });
        });

        it('matches the response type case-insensitively', () => {
          expect(service.layoutDefaultFor('numeric')).toEqual({ FieldWidth: '210', FieldHeight: '' });
        });

        it('TAB takes a height and no width (legacy msExcludeFieldWidth)', () => {
          expect(service.layoutDefaultFor('TAB')).toEqual({ FieldWidth: '', FieldHeight: '150' });
        });

        it('GRID keeps a blank width (null = sum of the column widths)', () => {
          expect(service.layoutDefaultFor('GRID')).toEqual({ FieldWidth: '', FieldHeight: '125' });
        });

        it('SPACE and COMMENTS take both sizes', () => {
          expect(service.layoutDefaultFor('SPACE')).toEqual({ FieldWidth: '50', FieldHeight: '25' });
          expect(service.layoutDefaultFor('COMMENTS')).toEqual({ FieldWidth: '300', FieldHeight: '120' });
        });

        it('LABEL takes neither size', () => {
          expect(service.layoutDefaultFor('LABEL')).toEqual({ FieldWidth: '', FieldHeight: '' });
        });

        it('returns undefined for a type missing from the table, or no type', () => {
          expect(service.layoutDefaultFor('UNKNOWN')).toBeUndefined();
          expect(service.layoutDefaultFor(undefined as never)).toBeUndefined();
        });
      });
    });

    describe('restoreBlankLayoutSize', () => {
      beforeEach(() => {
        spyOn(service, 'validateTabOnChange');
        service.loadLayoutDefaults();
      });

      it('puts the type default back into a blank Field Width and revalidates', () => {
        const row = layoutRow('TEXT');
        service.restoreBlankLayoutSize(row, 'FieldWidth');
        expect(row.get('FieldWidth')?.value).toBe('210');
        expect(service.validateTabOnChange).toHaveBeenCalledWith(row);
      });

      it('puts the type default back into a blank Field Height', () => {
        const row = layoutRow('TAB');
        service.restoreBlankLayoutSize(row, 'FieldHeight');
        expect(row.get('FieldHeight')?.value).toBe('150');
      });

      it('treats a whitespace-only value as blank', () => {
        const row = layoutRow('NUMERIC', '   ');
        service.restoreBlankLayoutSize(row, 'FieldWidth');
        expect(row.get('FieldWidth')?.value).toBe('210');
      });

      it('leaves a value the user typed alone', () => {
        const row = layoutRow('TEXT', '99');
        service.restoreBlankLayoutSize(row, 'FieldWidth');
        expect(row.get('FieldWidth')?.value).toBe('99');
        expect(service.validateTabOnChange).not.toHaveBeenCalled();
      });

      it('leaves a GRID width blank (no width default)', () => {
        const row = layoutRow('GRID');
        service.restoreBlankLayoutSize(row, 'FieldWidth');
        expect(row.get('FieldWidth')?.value).toBe('');
        expect(service.validateTabOnChange).not.toHaveBeenCalled();
      });

      it('does nothing for a type with no default', () => {
        const row = layoutRow('UNKNOWN');
        service.restoreBlankLayoutSize(row, 'FieldWidth');
        expect(row.get('FieldWidth')?.value).toBe('');
      });

      it('does nothing without a row', () => {
        expect(() => service.restoreBlankLayoutSize(null as never, 'FieldWidth')).not.toThrow();
      });
    });
  });
});
