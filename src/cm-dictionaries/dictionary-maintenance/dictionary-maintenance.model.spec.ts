import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormGroup, UntypedFormControl } from '@angular/forms';
import { of } from 'rxjs';
import { BaseField, Dictionary, DictTerm } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  DICT_MAINT_DISPLAY_OPTIONS,
  DISPLAY_OPTION_ACTIVE,
  DISPLAY_OPTION_DEACTIVATED,
  DISPLAY_OPTION_ALL,
  DICT_MAINT_STATUS_FILTERS,
  TERM_PAGE_SIZE,
  TERM_FETCH_PAGE_SIZE,
  DICTIONARY_PAGE_SIZE,
  DICTIONARY_FETCH_PAGE_SIZE,
  DICTIONARY_GRID_COLUMNS,
  PERSISTED_ROW_LIMIT,
  isMultiKind,
  privacyProfileHasSeekerData,
  buildBlankStructuredResponse,
  hideConfiguredFields,
  applyLabelOverrides,
  applyVersionsDictionaryName,
  versionsEndDateFor,
  injectStructuredGrids,
  injectStructuredChecklists,
  addGridRow,
  buildPanelSections,
  isFullRowField,
  CODE_KEY,
  DESCRIPTION_KEY,
  INACTIVE_MARKER,
  CODE_MARKER_DICTIONARY,
  CODE_FIELD_INDEX,
  DESCRIPTION_FIELD_INDEX,
  DYNAMIC_FIELD_START_INDEX,
  descriptionFieldIndexFor,
  dictMaintFieldKey,
  isInactiveDescription,
  stripInactiveMarker,
  buildRenderFields,
  initialValueFor,
  applyValueToField,
  DESCRIPTION_MAX_LENGTH,
  descriptionMaxLengthFor,
  buildDynamicFieldsForm,
  buildTermForm,
  DictMaintRenderField,
  buildPrivacyProfileTreeRows,
  mergePrivacyProfileTreeRows,
  collectStructuredPayload,
  applyTermNameToStructuredPayload,
  buildPayerVersionRows,
  mergePayerVersionRows,
  buildPayerVersionSavePayload,
  mergeSpecialtyPrivilegeRows,
  buildSpecialtyCategories,
  finalizeStructuredPayload,
  applyPendingMultiRowValues,
  buildMissingStructuredFields,
  attachMissingFieldMetadata,
  STRUCTURED_DICT_HANDLERS,
  injectSpecialDictSections,
} from './dictionary-maintenance.model';
import {
  PAYER_BASE_RATE_FORMAT_MESSAGE,
  PAYER_BASE_RATE_REQUIRED_MESSAGE,
  PAYER_FACILITY_REQUIRED_MESSAGE,
} from './payer-grid.validators';

describe('dictionary-maintenance.model', () => {
  let validators: CMValidators;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      providers: [CMValidators],
    });
    validators = TestBed.inject(CMValidators);
  });

  describe('Constants and Enums', () => {
    describe('Display Options', () => {
      it('should have three display options', () => {
        expect(DICT_MAINT_DISPLAY_OPTIONS.length).toBe(3);
      });

      it('should define DISPLAY_OPTION_ACTIVE as 0', () => {
        expect(DISPLAY_OPTION_ACTIVE).toBe(0);
      });

      it('should define DISPLAY_OPTION_DEACTIVATED as 1', () => {
        expect(DISPLAY_OPTION_DEACTIVATED).toBe(1);
      });

      it('should define DISPLAY_OPTION_ALL as 2', () => {
        expect(DISPLAY_OPTION_ALL).toBe(2);
      });

      it('should have correct status filter order', () => {
        expect(DICT_MAINT_STATUS_FILTERS[0].label).toBe('ALL');
        expect(DICT_MAINT_STATUS_FILTERS[1].label).toBe('ACTIVE');
        expect(DICT_MAINT_STATUS_FILTERS[2].label).toBe('DEACTIVATED');
      });

      it('should have correct status filter indices', () => {
        expect(DICT_MAINT_STATUS_FILTERS[0].index).toBe(2);
        expect(DICT_MAINT_STATUS_FILTERS[1].index).toBe(0);
        expect(DICT_MAINT_STATUS_FILTERS[2].index).toBe(1);
      });
    });

    describe('Page Sizes', () => {
      it('should define TERM_PAGE_SIZE as 10', () => {
        expect(TERM_PAGE_SIZE).toBe(10);
      });

      it('should define TERM_FETCH_PAGE_SIZE as 9999', () => {
        expect(TERM_FETCH_PAGE_SIZE).toBe(9999);
      });

      it('should define DICTIONARY_PAGE_SIZE as 10', () => {
        expect(DICTIONARY_PAGE_SIZE).toBe(10);
      });

      it('should define DICTIONARY_FETCH_PAGE_SIZE as 9999', () => {
        expect(DICTIONARY_FETCH_PAGE_SIZE).toBe(9999);
      });
    });

    describe('Grid and Field Constants', () => {
      it('should define CODE_KEY', () => {
        expect(CODE_KEY).toBe('Code');
      });

      it('should define DESCRIPTION_KEY', () => {
        expect(DESCRIPTION_KEY).toBe('Description');
      });

      it('should define INACTIVE_MARKER', () => {
        expect(INACTIVE_MARKER).toBe('@');
      });

      it('should define CODE_MARKER_DICTIONARY', () => {
        expect(CODE_MARKER_DICTIONARY).toBe('CredIndividualPriv_126');
      });

      it('should define CODE_FIELD_INDEX as 0', () => {
        expect(CODE_FIELD_INDEX).toBe(0);
      });

      it('should define DESCRIPTION_FIELD_INDEX as 1', () => {
        expect(DESCRIPTION_FIELD_INDEX).toBe(1);
      });

      it('should define DYNAMIC_FIELD_START_INDEX as 2', () => {
        expect(DYNAMIC_FIELD_START_INDEX).toBe(2);
      });

      it('should have 3 dictionary grid columns', () => {
        expect(DICTIONARY_GRID_COLUMNS.length).toBe(3);
      });

      it('should define DESCRIPTION_MAX_LENGTH as 200', () => {
        expect(DESCRIPTION_MAX_LENGTH).toBe(200);
      });

      it('should define PERSISTED_ROW_LIMIT', () => {
        expect(PERSISTED_ROW_LIMIT).toBeGreaterThan(0);
      });
    });
  });

  describe('Utility Functions', () => {
    describe('isMultiKind', () => {
      it('should return true for lookupmulti kind', () => {
        expect(isMultiKind('lookupmulti')).toBe(true);
      });

      it('should return true for textmulti kind', () => {
        expect(isMultiKind('textmulti')).toBe(true);
      });

      it('should return false for grid kind (a FormArray kind, but not one of the two MULTI_KINDS)', () => {
        // MULTI_KINDS is exactly ['lookupmulti', 'textmulti'] — grid/checklist also build a
        // FormArray, but through their own separate code paths, not this one.
        expect(isMultiKind('grid')).toBe(false);
      });

      it('should return false for checklist kind', () => {
        expect(isMultiKind('checklist')).toBe(false);
      });

      it('should return false for text kind', () => {
        expect(isMultiKind('text')).toBe(false);
      });

      it('should return false for date kind', () => {
        expect(isMultiKind('date')).toBe(false);
      });
    });

    describe('dictMaintFieldKey', () => {
      it('should generate field key with index 0', () => {
        expect(dictMaintFieldKey(0)).toBe('f0');
      });

      it('should generate field key with index 5', () => {
        expect(dictMaintFieldKey(5)).toBe('f5');
      });

      it('should generate field key with large index', () => {
        expect(dictMaintFieldKey(999)).toBe('f999');
      });
    });

    describe('isInactiveDescription', () => {
      it('should return true for description with @ marker', () => {
        expect(isInactiveDescription('Test@')).toBe(true);
      });

      it('should return false for a leading @ with no trailing marker', () => {
        // isInactiveDescription checks endsWith(), not includes() — a marker anywhere but the end
        // (matching legacy's InStr-anywhere check) doesn't count here.
        expect(isInactiveDescription('@Inactive')).toBe(false);
      });

      it('should return false for an @ in the middle with no trailing marker', () => {
        expect(isInactiveDescription('In@active')).toBe(false);
      });

      it('should return false for description without @', () => {
        expect(isInactiveDescription('Active')).toBe(false);
      });

      it('should return false for empty string', () => {
        expect(isInactiveDescription('')).toBe(false);
      });
    });

    describe('stripInactiveMarker', () => {
      it('should remove trailing @', () => {
        expect(stripInactiveMarker('Description@')).toBe('Description');
      });

      it('should leave a leading @ untouched (only a trailing marker is stripped)', () => {
        expect(stripInactiveMarker('@Description')).toBe('@Description');
      });

      it('should strip only the trailing @, leaving any others in place', () => {
        expect(stripInactiveMarker('@Des@cription@')).toBe('@Des@cription');
      });

      it('should return unchanged value without @', () => {
        expect(stripInactiveMarker('Description')).toBe('Description');
      });

      it('should return only @ as empty string', () => {
        expect(stripInactiveMarker('@')).toBe('');
      });
    });

    describe('descriptionFieldIndexFor', () => {
      it('should return DESCRIPTION_FIELD_INDEX for standard fields', () => {
        const fields = [{} as BaseField, {} as BaseField, {} as BaseField];
        expect(descriptionFieldIndexFor(fields)).toBe(DESCRIPTION_FIELD_INDEX);
      });

      it('should return 1 by default when fields is undefined', () => {
        expect(descriptionFieldIndexFor(undefined)).toBe(1);
      });

      it('should return 1 by default for empty array', () => {
        expect(descriptionFieldIndexFor([])).toBe(1);
      });
    });

    describe('descriptionMaxLengthFor', () => {
      it('should return 200 for undefined dictionary', () => {
        expect(descriptionMaxLengthFor(undefined)).toBe(200);
      });

      it('should return 200 for general dictionaries', () => {
        expect(descriptionMaxLengthFor('Employees7' as any)).toBe(200);
      });

      it('should return configured max length for PrivacyProfile', () => {
        const length = descriptionMaxLengthFor('PrivacyProfile_558' as any);
        expect(length).toBeLessThanOrEqual(200);
      });

      it('should return configured max length for Agency', () => {
        const length = descriptionMaxLengthFor('Agency_1' as any);
        expect(length).toBeLessThanOrEqual(200);
      });
    });

    describe('isFullRowField', () => {
      it('should return false for standard fields', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'text',
          field: {} as BaseField,
          hasControl: true,
          options: [],
        };
        expect(isFullRowField(field)).toBe(false);
      });

      it('should return true for grid fields', () => {
        // 'grid' is one of FULL_ROW_KINDS.
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'grid',
          field: {} as BaseField,
          hasControl: true,
          options: [],
          gridItemKeys: [],
        };
        expect(isFullRowField(field)).toBe(true);
      });
    });
  });

  describe('Field Building Functions', () => {
    describe('buildRenderFields', () => {
      it('should build render fields from base fields', () => {
        // buildRenderFields walks the *whole* Fields array but only emits descriptors from
        // DYNAMIC_FIELD_START_INDEX (2) onward — Fields[0]/[1] are the fixed Code/Description slots,
        // so a one-element array here never reaches the loop at all.
        const fields: BaseField[] = [
          {} as any,
          {} as any,
          {
            Label: 'Test Field',
            FieldType: 'text' as any,
            ReadOnly: false,
            Mandatory: false,
            Values: [{ Name: 'test' }],
          } as any,
        ];

        const result = buildRenderFields(fields);
        expect(result).toBeDefined();
        expect(result.length).toBeGreaterThan(0);
      });

      it('should handle empty fields array', () => {
        const result = buildRenderFields([]);
        expect(result).toBeDefined();
        expect(Array.isArray(result)).toBe(true);
      });

      it('should generate unique keys for fields', () => {
        // Same DYNAMIC_FIELD_START_INDEX offset as above — without the two leading placeholders this
        // silently produced zero render fields and the assertion below never ran.
        const fields: BaseField[] = [
          {} as any,
          {} as any,
          { Label: 'Field 1', FieldType: 'text' as any, ReadOnly: false, Values: [{ Name: '' }] } as any,
          { Label: 'Field 2', FieldType: 'text' as any, ReadOnly: false, Values: [{ Name: '' }] } as any,
        ];

        const result = buildRenderFields(fields);
        expect(result.length).toBe(2);
        expect(result[0].key).not.toBe(result[1].key);
      });

      it('should mark a field unsupported and give it no control for an unmapped FieldType', () => {
        const fields: BaseField[] = [{} as any, {} as any, { Label: 'Odd', FieldType: 'Grid' as any } as any];
        const [result] = buildRenderFields(fields);
        expect(result.kind).toBe('unsupported');
        expect(result.hasControl).toBe(false);
      });

      it('should give a valueless kind (space/group/tab) no control even though it is "supported"', () => {
        const fields: BaseField[] = [{} as any, {} as any, { Label: 'Divider', FieldType: 'Tab' as any } as any];
        const [result] = buildRenderFields(fields);
        expect(result.kind).toBe('tab');
        expect(result.hasControl).toBe(false);
      });

      it('should append a colon to a labelled field and leave an unlabelled one blank', () => {
        const fields: BaseField[] = [
          {} as any,
          {} as any,
          { Label: 'Named', FieldType: 'TextSingle' as any } as any,
          { FieldType: 'TextSingle' as any } as any,
        ];
        const [named, unlabelled] = buildRenderFields(fields);
        expect(named.label).toBe('Named:');
        expect(unlabelled.label).toBe('');
      });

      it('should prefer the server SelectItems over the per-type fallback options', () => {
        const fields: BaseField[] = [
          {} as any,
          {} as any,
          {
            Label: 'Dropdown',
            FieldType: 'SelectSingleFromList' as any,
            SelectItems: [{ InternalValue: 'A', ExternalValue: 'Option A' }],
          } as any,
        ];
        const [result] = buildRenderFields(fields);
        expect(result.options).toEqual([{ key: 'A', text: 'Option A' }]);
      });

      it('should build radio options from RadioGroups when there are no SelectItems', () => {
        const fields: BaseField[] = [
          {} as any,
          {} as any,
          {
            Label: 'Radio',
            FieldType: 'RadioButton' as any,
            RadioGroups: [{ RadioButtonValue: 'Y', RadioButtonLabel: 'Yes' }],
          } as any,
        ];
        const [result] = buildRenderFields(fields);
        expect(result.options).toEqual([{ key: 'Y', text: 'Yes' }]);
      });

      it('should fall back to the tristate option set for a YesNo field with no SelectItems', () => {
        const fields: BaseField[] = [{} as any, {} as any, { Label: 'Tri', FieldType: 'YesNo' as any } as any];
        const [result] = buildRenderFields(fields);
        expect(result.options).toEqual([
          { key: 'Y', text: 'Yes' },
          { key: 'N', text: 'No' },
        ]);
      });

      it('should append a Blank option to the Denial Term Y/N field', () => {
        const fields: BaseField[] = [{} as any, {} as any, { Label: 'Denial Term (Y/N)', FieldType: 'YesNo' as any } as any];
        const [result] = buildRenderFields(fields);
        expect(result.options).toEqual([
          { key: 'Y', text: 'Yes' },
          { key: 'N', text: 'No' },
          { key: '', text: 'Blank' },
        ]);
      });

      it('should not duplicate Blank when the Denial Term options already carry one', () => {
        const fields: BaseField[] = [
          {} as any,
          {} as any,
          {
            Label: 'Denial Term (Y/N)',
            FieldType: 'YesNo' as any,
            SelectItems: [
              { InternalValue: 'Y', ExternalValue: 'Yes' },
              { InternalValue: '', ExternalValue: 'Blank' },
            ],
          } as any,
        ];
        const [result] = buildRenderFields(fields);
        expect(result.options).toEqual([
          { key: 'Y', text: 'Yes' },
          { key: '', text: 'Blank' },
        ]);
      });

      it('should return no options for a field kind that has neither SelectItems nor a fallback', () => {
        const fields: BaseField[] = [{} as any, {} as any, { Label: 'Plain', FieldType: 'TextSingle' as any } as any];
        const [result] = buildRenderFields(fields);
        expect(result.options).toEqual([]);
      });
    });

    describe('initialValueFor', () => {
      it('should return string initial value', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'text',
          field: { Values: [{ Name: 'initial' }] } as any,
          hasControl: true,
          options: [],
        };

        const value = initialValueFor(field);
        expect(value).toBe('initial');
      });

      it('should return empty string for a non-lookup field with no values', () => {
        // Only the 'lookup' kind falls back to null; every other kind (the `default:` branch here,
        // since 'text' has no dedicated case) falls back to ''.
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'text',
          field: { Values: [] } as any,
          hasControl: true,
          options: [],
        };

        const value = initialValueFor(field);
        expect(value).toBe('');
      });

      it('should return null for a lookup field with no values', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'lookup',
          field: { Values: [] } as any,
          hasControl: true,
          options: [],
        };

        const value = initialValueFor(field);
        expect(value).toBeNull();
      });

      it('should return boolean for checkbox fields', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'checkbox',
          field: { Values: [{ Name: '1' }] } as any,
          hasControl: true,
          options: [],
        };

        const value = initialValueFor(field);
        expect(typeof value).toBe('boolean');
      });
    });

    describe('applyValueToField', () => {
      it('should apply string value to field', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'text',
          field: { Values: [] } as any,
          hasControl: true,
          options: [],
        };

        applyValueToField(field, 'new value');
        expect(field.field?.Values?.[0]?.Name).toBe('new value');
      });

      it('should apply null value to field', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'text',
          field: { Values: [] } as any,
          hasControl: true,
          options: [],
        };

        applyValueToField(field, null);
        expect(field.field?.Values?.[0]?.Name).toBe('');
      });

      it('should handle undefined field', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'field1',
          label: 'Label:',
          kind: 'text',
          field: undefined,
          hasControl: true,
          options: [],
        };

        expect(() => applyValueToField(field, 'value')).not.toThrow();
      });

      it('should write a whole term for a lookup field', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'field1', label: 'Label:', kind: 'lookup', field: { Values: [] } as any, hasControl: true, options: [],
        };
        applyValueToField(field, { OID: 5, Name: 'Picked', Code: 'P1' });
        expect(field.field?.Values).toEqual([{ OID: 5, Name: 'Picked', Code: 'P1' } as any]);
      });

      it('should clear Values for a lookup field given a null term', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'field1', label: 'Label:', kind: 'lookup', field: { Values: [{ Name: 'Old' }] } as any, hasControl: true, options: [],
        };
        applyValueToField(field, null);
        expect(field.field?.Values).toEqual([]);
      });

      it('should write one Values entry per filled row for a lookupmulti field', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'field1', label: 'Label:', kind: 'lookupmulti', field: { Values: [] } as any, hasControl: true, options: [],
          multi: { valueKey: 'field1', nameKey: 'field1Name', template: {}, rows: [] },
        };
        applyValueToField(field, [{ field1: { OID: 1, Name: 'A' } }, { field1: null }]);
        expect(field.field?.Values).toEqual([{ OID: 1, Name: 'A' } as any]);
      });

      it('should write one Values entry per filled row for a textmulti field, dropping blanks', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'field1', label: 'Label:', kind: 'textmulti', field: { Values: [] } as any, hasControl: true, options: [],
          multi: { valueKey: 'field1', nameKey: 'field1Name', template: {}, rows: [] },
        };
        applyValueToField(field, [{ field1: 'Alias' }, { field1: '  ' }]);
        expect(field.field?.Values).toEqual([{ Name: 'Alias' }]);
      });

      it('should encode a checkbox value as Y/N', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'field1', label: 'Label:', kind: 'checkbox', field: { Values: [] } as any, hasControl: true, options: [],
        };
        applyValueToField(field, true);
        expect(field.field?.Values).toEqual([{ Name: 'Y' }]);
        applyValueToField(field, false);
        expect(field.field?.Values).toEqual([{ Name: 'N' }]);
      });

      it('should skip a structured-only grid field so the structured save is the only writer', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'field1', label: 'Label:', kind: 'grid', structuredKey: 'GridData',
          field: { Values: [{ Name: 'Untouched' }] } as any, hasControl: true, options: [],
        };
        applyValueToField(field, 'attempted overwrite');
        expect(field.field?.Values).toEqual([{ Name: 'Untouched' }]);
      });

      it('should still write a real dictMaintGet field that also has a structuredKey (not structured-only)', () => {
        // DICT_EXISTING_FIELD_STRUCTURED_MAP fields are real, generic-panel fields too — unlike grid/
        // checklist/missing fields, skipping them here would drop the edit from the generic save payload.
        const field: DictMaintRenderField = {
          index: 0, key: 'field1', label: 'External Code:', kind: 'text', structuredKey: 'ExternalCode',
          field: { Values: [{ Name: 'Old' }] } as any, hasControl: true, options: [],
        };
        applyValueToField(field, 'New Code');
        expect(field.field?.Values).toEqual([{ Name: 'New Code' }]);
      });
    });
  });

  describe('Form Building Functions', () => {
    describe('buildTermForm', () => {
      it('should create a form group', () => {
        const renderFields: DictMaintRenderField[] = [];
        const form = buildTermForm(renderFields, '', '', 30, validators, 200);
        expect(form).toBeInstanceOf(UntypedFormGroup);
      });

      it('should include Code and Description controls', () => {
        const renderFields: DictMaintRenderField[] = [];
        const form = buildTermForm(renderFields, '', '', 30, validators, 200);
        expect(form.get(CODE_KEY)).toBeDefined();
        expect(form.get(DESCRIPTION_KEY)).toBeDefined();
      });

      it('should set initial description value', () => {
        const renderFields: DictMaintRenderField[] = [];
        const form = buildTermForm(renderFields, 'Test Description', '', 30, validators, 200);
        expect(form.get(DESCRIPTION_KEY)?.value).toBe('Test Description');
      });

      it('should set initial code value', () => {
        const renderFields: DictMaintRenderField[] = [];
        const form = buildTermForm(renderFields, '', 'TEST123', 30, validators, 200);
        expect(form.get(CODE_KEY)?.value).toBe('TEST123');
      });
    });

    describe('buildDynamicFieldsForm', () => {
      it('should create form for dynamic fields', () => {
        const fields: DictMaintRenderField[] = [
          {
            index: 2,
            key: 'field1',
            label: 'Test Field:',
            kind: 'text',
            field: {} as BaseField,
            hasControl: true,
            options: [],
          },
        ];

        const form = buildDynamicFieldsForm(fields, validators);
        expect(form).toBeInstanceOf(UntypedFormGroup);
      });

      it('should include controls for all fields with hasControl true', () => {
        const fields: DictMaintRenderField[] = [
          {
            index: 2,
            key: 'field1',
            label: 'Test Field:',
            kind: 'text',
            field: {} as BaseField,
            hasControl: true,
            options: [],
          },
          {
            index: 3,
            key: 'field2',
            label: 'Test Field 2:',
            kind: 'text',
            field: {} as BaseField,
            hasControl: true,
            options: [],
          },
        ];

        const form = buildDynamicFieldsForm(fields, validators);
        expect(form.get('field1')).toBeDefined();
        expect(form.get('field2')).toBeDefined();
      });

      it('should skip controls for fields with hasControl false', () => {
        const fields: DictMaintRenderField[] = [
          {
            index: 2,
            key: 'field1',
            label: 'Test Field:',
            kind: 'unsupported',
            field: {} as BaseField,
            hasControl: false,
            options: [],
          },
        ];

        // AbstractControl.get() returns null (never undefined) for a name with no matching control.
        const form = buildDynamicFieldsForm(fields, validators);
        expect(form.get('field1')).toBeNull();
      });

      it('should require a mandatory field', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Required:', kind: 'text', field: { Mandatory: true } as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        expect(form.get('field1')?.hasError('required')).toBe(true);
      });

      it('should flag an invalid cache character on a text field', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Text:', kind: 'text', field: {} as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        form.get('field1')?.setValue('bad^value');
        expect(form.get('field1')?.hasError('invalidCacheCharacters')).toBe(true);
      });

      it('should reject a non-numeric value on a numeric field', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Numeric:', kind: 'numeric', field: {} as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        form.get('field1')?.setValue('abc');
        expect(form.get('field1')?.invalid).toBe(true);
      });

      it('should reject an invalid zip code on a text field labelled Zip', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Zip Code:', kind: 'text', field: { Label: 'Zip Code' } as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        form.get('field1')?.setValue('not-a-zip');
        expect(form.get('field1')?.invalid).toBe(true);
        form.get('field1')?.setValue('90210');
        expect(form.get('field1')?.valid).toBe(true);
      });

      it('should reject an invalid URL on a text field labelled URL', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'URL:', kind: 'text', field: { Label: 'URL' } as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        form.get('field1')?.setValue('not-a-url');
        expect(form.get('field1')?.hasError('invalidUrl')).toBe(true);
        form.get('field1')?.setValue('https://example.com');
        expect(form.get('field1')?.valid).toBe(true);
      });

      it('should not apply the URL validator to a differently labelled URL field', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Website/URL:', kind: 'text', field: { Label: 'Website/URL' } as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        form.get('field1')?.setValue('not-a-url');
        expect(form.get('field1')?.hasError('invalidUrl')).toBe(false);
      });

      it('should build a lookupmulti control seeded from the field\'s existing rows', () => {
        const fields: DictMaintRenderField[] = [
          {
            index: 2,
            key: 'field1',
            label: 'Picks:',
            kind: 'lookupmulti',
            field: { Values: [{ OID: 1, Name: 'Existing' }] } as any,
            hasControl: true,
            options: [],
          },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        expect(form.get('field1')).toBeInstanceOf(UntypedFormArray);
        expect(fields[0].multi?.valueKey).toBe('field1');
      });

      it('should require a mandatory repeating field to have at least one filled row', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Picks:', kind: 'lookupmulti', field: { Mandatory: true, Values: [] } as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        // The blank trailing row means the array itself is never empty — a plain `required` check would
        // pass here, which is exactly why this field carries its own `multiRequired` validator instead.
        expect(form.get('field1')?.hasError('required')).toBe(true);
      });

      it('should clear the required error once a row carries a plain filled value', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Picks:', kind: 'textmulti', field: { Mandatory: true, Values: [] } as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        const array = form.get('field1') as UntypedFormArray;
        array.push(new UntypedFormControl({ field1: 'Filled', field1Name: 'Filled' }));
        array.updateValueAndValidity();
        expect(array.hasError('required')).toBe(false);
      });

      it('should clear the required error once a row carries a DictTerm with only a Name', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Picks:', kind: 'lookupmulti', field: { Mandatory: true, Values: [] } as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        const array = form.get('field1') as UntypedFormArray;
        array.push(new UntypedFormControl({ field1: { Name: 'Only Name' } }));
        array.updateValueAndValidity();
        expect(array.hasError('required')).toBe(false);
      });

      it('should stay required when the only filled key is the display-mirror "Name" column', () => {
        const fields: DictMaintRenderField[] = [
          { index: 2, key: 'field1', label: 'Picks:', kind: 'lookupmulti', field: { Mandatory: true, Values: [] } as any, hasControl: true, options: [] },
        ];
        const form = buildDynamicFieldsForm(fields, validators);
        const array = form.get('field1') as UntypedFormArray;
        // A half-typed lookup: the user only ever touched the display column, never picked a term.
        array.push(new UntypedFormControl({ field1Name: 'Typed but never selected' }));
        array.updateValueAndValidity();
        expect(array.hasError('required')).toBe(true);
      });
    });
  });

  describe('Panel and Section Functions', () => {
    describe('buildPanelSections', () => {
      it('should build sections from render fields', () => {
        const fields: DictMaintRenderField[] = [
          {
            index: 0,
            key: 'field1',
            label: 'Field 1:',
            kind: 'text',
            field: {} as BaseField,
            hasControl: true,
            options: [],
          },
        ];

        const sections = buildPanelSections(fields);
        expect(Array.isArray(sections)).toBe(true);
        expect(sections.length).toBeGreaterThanOrEqual(0);
      });

      it('should handle empty fields', () => {
        const sections = buildPanelSections([]);
        expect(Array.isArray(sections)).toBe(true);
      });

      it('should put every field before the first divider into one unlabelled leading section', () => {
        const fields: DictMaintRenderField[] = [
          { index: 0, key: 'f1', label: 'A:', kind: 'text', field: {} as BaseField, hasControl: true, options: [] },
          { index: 1, key: 'f2', label: 'B:', kind: 'text', field: {} as BaseField, hasControl: true, options: [] },
        ];
        const sections = buildPanelSections(fields);
        expect(sections.length).toBe(1);
        expect(sections[0].level).toBe('none');
        expect(sections[0].fields.length).toBe(2);
      });

      it('should open a new section on a tab/group divider and consume it as the heading', () => {
        const fields: DictMaintRenderField[] = [
          { index: 0, key: 'f1', label: 'A:', kind: 'text', field: {} as BaseField, hasControl: true, options: [] },
          { index: 1, key: 'f2', label: '', kind: 'tab', field: { Label: 'Details' } as BaseField, hasControl: false, options: [] },
          { index: 2, key: 'f3', label: 'C:', kind: 'text', field: {} as BaseField, hasControl: true, options: [] },
        ];
        const sections = buildPanelSections(fields);
        expect(sections.length).toBe(2);
        expect(sections[0].fields.length).toBe(1);
        expect(sections[1]).toEqual(jasmine.objectContaining({ label: 'Details', level: 'tab' }));
        expect(sections[1].fields.length).toBe(1);
      });

      it('should distinguish a group divider from a tab divider', () => {
        const fields: DictMaintRenderField[] = [
          { index: 0, key: 'f1', label: '', kind: 'group', field: { Label: 'Bed Count' } as BaseField, hasControl: false, options: [] },
          { index: 1, key: 'f2', label: 'A:', kind: 'text', field: {} as BaseField, hasControl: true, options: [] },
        ];
        const sections = buildPanelSections(fields);
        expect(sections[0].level).toBe('group');
      });

      it('should drop an empty, unlabelled leading section but keep an empty labelled one', () => {
        const fields: DictMaintRenderField[] = [
          { index: 0, key: 'f1', label: '', kind: 'tab', field: { Label: 'Empty Tab' } as BaseField, hasControl: false, options: [] },
        ];
        const sections = buildPanelSections(fields);
        // No leading unlabelled section is created here at all (the divider is the first item), and the
        // titled-but-empty tab itself must survive — it is a real tab the server sent.
        expect(sections.length).toBe(1);
        expect(sections[0].label).toBe('Empty Tab');
      });
    });
  });

  describe('Grid Functions', () => {
    describe('addGridRow', () => {
      it('should add row to grid FormArray', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'grid1',
          label: 'Grid:',
          kind: 'grid',
          field: {} as BaseField,
          hasControl: true,
          options: [],
          gridItemKeys: [{ key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false }],
        };

        const array = new UntypedFormArray([]);
        addGridRow(array, field, validators);
        expect(array.length).toBe(1);
      });

      it('should create proper form group structure for row', () => {
        const field: DictMaintRenderField = {
          index: 0,
          key: 'grid1',
          label: 'Grid:',
          kind: 'grid',
          field: {} as BaseField,
          hasControl: true,
          options: [],
          gridItemKeys: [{ key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false }],
        };

        const array = new UntypedFormArray([]);
        addGridRow(array, field, validators);
        const row = array.at(0);
        expect(row).toBeInstanceOf(UntypedFormGroup);
      });

      it('should flag a group-level error when StartDate is after EndDate', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'grid1', label: 'Grid:', kind: 'grid', field: {} as BaseField, hasControl: true, options: [],
          gridItemKeys: [
            { key: 'StartDate', isTerm: false, kind: 'date' },
            { key: 'EndDate', isTerm: false, kind: 'date' },
          ],
        };
        const array = new UntypedFormArray([]);
        addGridRow(array, field, validators);
        const row = array.at(0) as UntypedFormGroup;
        row.get('StartDate')?.setValue('2024-06-01');
        row.get('EndDate')?.setValue('2024-01-01');
        expect(row.invalid).toBe(true);
      });

      it('should render a checkbox column as a real boolean control', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'grid1', label: 'Grid:', kind: 'grid', field: {} as BaseField, hasControl: true, options: [],
          gridItemKeys: [{ key: 'Active', isTerm: false, kind: 'checkbox' }],
        };
        const array = new UntypedFormArray([]);
        addGridRow(array, field, validators);
        const row = array.at(0) as UntypedFormGroup;
        expect(row.get('Active')?.value).toBe(false);
      });

      it('should validate a zip-named text column', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'grid1', label: 'Grid:', kind: 'grid', field: {} as BaseField, hasControl: true, options: [],
          gridItemKeys: [{ key: 'Zip', isTerm: false, kind: 'text' }],
        };
        const array = new UntypedFormArray([]);
        addGridRow(array, field, validators);
        const row = array.at(0) as UntypedFormGroup;
        row.get('Zip')?.setValue('not-a-zip');
        expect(row.get('Zip')?.invalid).toBe(true);
      });

      it('should keep a lookup-with-dictionary column holding the whole term', () => {
        const field: DictMaintRenderField = {
          index: 0, key: 'grid1', label: 'Grid:', kind: 'grid', field: {} as BaseField, hasControl: true, options: [],
          gridItemKeys: [{ key: 'Term', isTerm: true, lookupDictionary: 'Employees7' as any }],
        };
        const array = new UntypedFormArray([]);
        addGridRow(array, field, validators);
        addGridRow(array, field, validators);
        const rowWithValue = array.at(0) as UntypedFormGroup;
        rowWithValue.get('Term')?.setValue({ OID: 1, Name: 'Picked' });
        expect(rowWithValue.get('Term')?.value).toEqual({ OID: 1, Name: 'Picked' });
      });
    });
  });

  describe('Structured Dictionary Functions', () => {
    describe('privacyProfileHasSeekerData', () => {
      it('should return false for null', () => {
        expect(privacyProfileHasSeekerData(null)).toBe(false);
      });

      it('should return false for undefined', () => {
        expect(privacyProfileHasSeekerData(undefined)).toBe(false);
      });

      it('should return false for empty object', () => {
        expect(privacyProfileHasSeekerData({} as any)).toBe(false);
      });
    });

    describe('buildBlankStructuredResponse', () => {
      it('should return structured response object', () => {
        const response = buildBlankStructuredResponse('Employees7' as any);
        expect(response).toBeDefined();
        expect(typeof response === 'object').toBe(true);
      });

      it('should return valid structure for different dictionaries', () => {
        const response1 = buildBlankStructuredResponse('Employees7' as any);
        const response2 = buildBlankStructuredResponse('Provider_12' as any);
        expect(response1).toBeDefined();
        expect(response2).toBeDefined();
      });
    });

    describe('hideConfiguredFields', () => {
      it('should return the array unchanged for a dictionary with no configured patterns', () => {
        const fields = [{ field: { Label: 'Anything' } } as any];
        expect(hideConfiguredFields('Employees7' as any, fields)).toBe(fields);
      });

      it('should mark a matching field as hidden without dropping it', () => {
        const fields = [{ field: { Label: 'Contact' } } as any];
        const [result] = hideConfiguredFields('Agency_513' as any, fields);
        expect(result.hidden).toBe(true);
      });

      it('should leave a non-matching field alone', () => {
        const fields = [{ field: { Label: 'Something Else' } } as any];
        const [result] = hideConfiguredFields('Agency_513' as any, fields);
        expect(result.hidden).toBeUndefined();
      });

      it('should never hide a field that already has a structuredKey', () => {
        // Agency's real "Contacts" grid shares the exact label pattern with the flat field this hides —
        // only the one with no structuredKey yet (the flat duplicate) should ever be hidden.
        const fields = [{ structuredKey: 'Contacts', field: { Label: 'Contact' } } as any];
        const [result] = hideConfiguredFields('Agency_513' as any, fields);
        expect(result.hidden).toBeUndefined();
      });
    });

    describe('applyLabelOverrides', () => {
      it('should return the array unchanged for a dictionary with no configured overrides', () => {
        const fields = [{ label: 'Anything:' } as any];
        expect(applyLabelOverrides('Employees7' as any, fields)).toBe(fields);
      });

      it('should rename a matching field label', () => {
        const fields = [{ label: 'Accreditation:' } as any];
        const [result] = applyLabelOverrides('Agency_513' as any, fields);
        expect(result.label).toBe('Accredited By:');
      });

      it('should leave a non-matching field label alone', () => {
        const fields = [{ label: 'Something Else:' } as any];
        const [result] = applyLabelOverrides('Agency_513' as any, fields);
        expect(result.label).toBe('Something Else:');
      });

      it('applyVersionsDictionaryName should show DRG and set the stored value to 20 (Edit)', () => {
        const numberField = { label: 'Dictionary:', field: { Label: 'Dictionary Number', Values: [{ Name: '7' }] } } as any;
        const endDate = { label: 'End Date:', field: { Label: 'End Date' } } as any;
        const [result, other] = applyVersionsDictionaryName('Versions_514' as any, [numberField, endDate]);
        expect(result.displayValue).toBe('DRG');
        expect(result.field.Values).toEqual([{ Name: '20' }]);
        expect(other).toBe(endDate);
      });

      it('applyVersionsDictionaryName should fill 20 when the field is empty (Add)', () => {
        const numberField = { label: 'Dictionary:', field: { Label: 'Dictionary Number', Values: [] } } as any;
        const [result] = applyVersionsDictionaryName('Versions_514' as any, [numberField]);
        expect(result.displayValue).toBe('DRG');
        expect(result.field.Values).toEqual([{ Name: '20' }]);
      });

      it('applyVersionsDictionaryName should be a no-op for other dictionaries', () => {
        const fields = [{ label: 'Dictionary Number:', field: { Label: 'Dictionary Number' } } as any];
        expect(applyVersionsDictionaryName('Agency_513' as any, fields)).toBe(fields);
      });

      it('versionsEndDateFor should return one year less a day from the start date', () => {
        expect(versionsEndDateFor('10/01/2020')).toBe('09/30/2021');
        expect(versionsEndDateFor('1/1/2024')).toBe('12/31/2024');
        expect(versionsEndDateFor('03/01/2023')).toBe('02/29/2024');
      });

      it('versionsEndDateFor should return blank for a blank or invalid start date', () => {
        expect(versionsEndDateFor('')).toBe('');
        expect(versionsEndDateFor('13/45/2020')).toBe('');
        expect(versionsEndDateFor(null)).toBe('');
      });

      it('should rename Versions_514 "Dictionary Number" to "Dictionary"', () => {
        const fields = [{ label: 'Dictionary Number:' } as any, { label: 'End Date:' } as any];
        const [dictionary, endDate] = applyLabelOverrides('Versions_514' as any, fields);
        expect(dictionary.label).toBe('Dictionary:');
        expect(endDate.label).toBe('End Date:');
      });
    });
  });

  describe('Injection Functions', () => {
    describe('injectStructuredGrids', () => {
      const unsupportedGridField = (label: string) =>
        ({ kind: 'unsupported', key: 'f1', label, field: { FieldType: 'Grid', Label: label } } as any);

      it('should return fields unchanged for a dictionary with no configured grid map', () => {
        const fields = [unsupportedGridField('Anything')];
        expect(injectStructuredGrids('Employees7' as any, fields, {} as any)).toBe(fields);
      });

      it('should return fields unchanged when structuredResponse is null', () => {
        const fields = [unsupportedGridField('Agency Contacts')];
        expect(injectStructuredGrids('Agency_513' as any, fields, null)).toBe(fields);
      });

      it('should leave a non-Grid/non-unsupported field untouched', () => {
        const field = { kind: 'text', key: 'f1', label: 'Agency Contacts', field: { FieldType: 'TextSingle' } } as any;
        const [result] = injectStructuredGrids('Agency_513' as any, [field], { Contacts: [] } as any);
        expect(result).toBe(field);
      });

      it('should leave a field with no mapping match untouched when nothing else claims it', () => {
        const field = unsupportedGridField('Totally Unrelated Label');
        const [result] = injectStructuredGrids('Agency_513' as any, [field], {} as any);
        expect(result).toBe(field);
      });

      it('should skip a field a configured checklist already claims, leaving it for injectStructuredChecklists', () => {
        const field = unsupportedGridField('Care Management Block List');
        const [result] = injectStructuredGrids('PrivacyProfile_558' as any, [field], {} as any);
        expect(result).toBe(field);
      });

      it('should fall back to a plain grid keyed by SQLColumn when no mapping matches', () => {
        const field = {
          kind: 'unsupported',
          key: 'f1',
          label: 'Some Unmapped Grid',
          field: { FieldType: 'Grid', Label: 'Some Unmapped Grid', SQLColumn: 'CustomRows' },
        } as any;
        const [result] = injectStructuredGrids(
          'Agency_513' as any,
          [field],
          { CustomRows: [{ Name: 'Row 1' }] } as any
        );
        expect(result.kind).toBe('grid');
        expect(result.structuredKey).toBe('CustomRows');
        expect(result.gridItemKeys).toEqual([{ key: 'Name', isTerm: false, lookupDictionary: undefined, kind: undefined, options: undefined }]);
      });

      it('should build a full grid with ordered summary keys and term columns from real rows', () => {
        const field = unsupportedGridField('Agency Contacts');
        const rows = [
          { Contact: 'Jane', ContactType: { OID: 1, Name: 'Billing' }, ContactPhone: '555-1000', ContactFax: '' },
        ];
        const [result] = injectStructuredGrids('Agency_513' as any, [field], { Contacts: rows } as any);

        expect(result.kind).toBe('grid');
        expect(result.structuredKey).toBe('Contacts');
        expect(result.gridExpandable).toBe(true);
        expect(result.gridSummaryKeys).toEqual(['Contact', 'ContactType']);
        // Summary keys come first, in their own configured order, ahead of whatever else the row carried.
        expect(result.gridItemKeys?.map((k) => k.key)).toEqual(['Contact', 'ContactType', 'ContactPhone', 'ContactFax']);
        const contactType = result.gridItemKeys?.find((k) => k.key === 'ContactType');
        expect(contactType?.isTerm).toBe(true);
        expect(contactType?.lookupDictionary).toBe('AgencyContactType_549');
      });

      it('should union emptyRowKeys onto a real row sample missing some columns', () => {
        const field = unsupportedGridField('Agency Contacts');
        // Real row is missing ContactFax entirely — emptyRowKeys should still add a control for it.
        const rows = [{ Contact: 'Jane', ContactType: { OID: 1, Name: 'Billing' }, ContactPhone: '555-1000' }];
        const [result] = injectStructuredGrids('Agency_513' as any, [field], { Contacts: rows } as any);
        expect(result.gridItemKeys?.some((k) => k.key === 'ContactFax')).toBe(true);
      });

      it('should infer every column from emptyRowKeys/columnDictionaries/summaryKeys for a brand-new empty grid', () => {
        const field = unsupportedGridField('Agency Contacts');
        const [result] = injectStructuredGrids('Agency_513' as any, [field], { Contacts: [] } as any);
        expect(result.kind).toBe('grid');
        const keys = result.gridItemKeys?.map((k) => k.key) ?? [];
        expect(keys).toEqual(jasmine.arrayContaining(['Contact', 'ContactType', 'ContactPhone', 'ContactFax']));
      });

      it('should mark excludeKeys as hidden without dropping their control', () => {
        const field = unsupportedGridField('Version Items');
        const rows = [{ Version: { OID: 1, Name: 'V1' }, Dictionary: { OID: 2, Name: 'DRG' }, StartDate: '2024-01-01' }];
        const [result] = injectStructuredGrids('Payer_31' as any, [field], { VersionItems: rows } as any);
        const dictionaryKey = result.gridItemKeys?.find((k) => k.key === 'Dictionary');
        expect(dictionaryKey?.hidden).toBe(true);
      });

      it('should point Payer Version Items at DictionaryVersions/VersionedDictionaries lookups', () => {
        const field = unsupportedGridField('Version Items');
        const [result] = injectStructuredGrids('Payer_31' as any, [field], { VersionItems: [] } as any);
        expect(result.gridItemKeys?.find((k) => k.key === 'Version')?.lookupDictionary).toBe('DictionaryVersions' as any);
        expect(result.gridValidators).toEqual(jasmine.any(Function));
      });

      describe('Payer Base Rate', () => {
        const baseRateRows = [{ Facility: { OID: 1, Name: 'Alpha' }, BaseRate: '10', StartDate: '', EndDate: '' }];
        const injectBaseRate = (rows: Record<string, unknown>[] = baseRateRows) =>
          injectStructuredGrids('Payer_31' as any, [unsupportedGridField('Base Rate')], { BaseRate: rows } as any)[0];

        it('should mark BaseRate numeric and give Facility/BaseRate their required messages', () => {
          const result = injectBaseRate();
          const baseRate = result.gridItemKeys?.find((k) => k.key === 'BaseRate');
          const facility = result.gridItemKeys?.find((k) => k.key === 'Facility');
          expect(baseRate?.kind).toBe('numeric');
          expect(baseRate?.requiredMessage).toBe(PAYER_BASE_RATE_REQUIRED_MESSAGE);
          expect(facility?.requiredMessage).toBe(PAYER_FACILITY_REQUIRED_MESSAGE);
          expect(result.gridValidators).toEqual(jasmine.any(Function));
        });

        it('should apply the numeric and required checks per cell', () => {
          const result = injectBaseRate();
          const form = buildDynamicFieldsForm([result], validators);
          const row = (form.get(result.key) as UntypedFormArray).at(0) as UntypedFormGroup;

          expect(row.get('BaseRate')?.valid).toBe(true);
          row.get('BaseRate')?.setValue('abc');
          expect(row.get('BaseRate')?.errors).toEqual({ message: PAYER_BASE_RATE_FORMAT_MESSAGE });
          row.get('BaseRate')?.setValue('');
          expect(row.get('BaseRate')?.errors).toEqual({ message: PAYER_BASE_RATE_REQUIRED_MESSAGE });

          expect(row.get('Facility')?.valid).toBe(true);
          row.get('Facility')?.setValue(null);
          expect(row.get('Facility')?.errors).toEqual({ message: PAYER_FACILITY_REQUIRED_MESSAGE });
        });

        it('should set the grid-level validator on the FormArray itself', () => {
          const result = injectBaseRate([
            { Facility: { OID: 1, Name: 'Alpha' }, BaseRate: '10', StartDate: '01/01/2024', EndDate: '' },
          ]);
          const form = buildDynamicFieldsForm([result], validators);
          expect(form.get(result.key)?.errors).toEqual(
            jasmine.objectContaining({ message: 'Start Date in first facility row must be blank.', rowIndex: 0 })
          );
        });
      });

      it('should render a single term-typed column as a real lookupmulti field', () => {
        const field = unsupportedGridField('Accreditation');
        const rows = [{ Accreditation: { OID: 9, Name: 'JCAHO' } }];
        const [result] = injectStructuredGrids('Agency_513' as any, [field], { Accreditation: rows } as any);
        expect(result.kind).toBe('lookupmulti');
        expect(result.structuredKey).toBe('Accreditation');
        expect((result.field as any).Dictionary).toBe('Accreditation_518');
        expect(result.field?.Values).toEqual([{ OID: 9, Name: 'JCAHO' }]);
      });

      it('should render a single plain-text column as a real textmulti field', () => {
        const field = unsupportedGridField('Other Names');
        const rows = [{ OtherName: 'Alias One' }];
        const [result] = injectStructuredGrids('Agency_513' as any, [field], { OtherName: rows } as any);
        expect(result.kind).toBe('textmulti');
        expect(result.structuredKey).toBe('OtherName');
        expect(result.field?.Values).toEqual([{ Name: 'Alias One' }]);
      });
    });

    describe('injectStructuredChecklists', () => {
      const unsupportedGridField = (label: string) =>
        ({ kind: 'unsupported', key: 'f1', label, field: { FieldType: 'Grid', Label: label } } as any);

      it('should return fields unchanged for a dictionary with no configured checklist map', () => {
        const fields = [unsupportedGridField('Anything')];
        expect(injectStructuredChecklists('Employees7' as any, fields, {} as any)).toBe(fields);
      });

      it('should return fields unchanged when structuredResponse is null', () => {
        const fields = [unsupportedGridField('Care Management Block List')];
        expect(injectStructuredChecklists('PrivacyProfile_558' as any, fields, null)).toBe(fields);
      });

      it('should leave a field unchanged when no configured spec matches its label', () => {
        const field = unsupportedGridField('Totally Unrelated Label');
        const [result] = injectStructuredChecklists('PrivacyProfile_558' as any, [field], {} as any);
        expect(result).toBe(field);
      });

      it('should leave a matched field unchanged when its structured rows are empty', () => {
        const field = unsupportedGridField('Care Management Block List');
        const [result] = injectStructuredChecklists(
          'PrivacyProfile_558' as any,
          [field],
          { CareManagementChecklist: [] } as any
        );
        expect(result).toBe(field);
      });

      it('should convert a matched field with rows into a checklist keyed by the shared target', () => {
        const field = unsupportedGridField('Care Management Block List');
        const rows = [{ OID: 1, Label: 'Item One', Group: 'General', Code: 'I1', Checked: true }];
        const [result] = injectStructuredChecklists(
          'PrivacyProfile_558' as any,
          [field],
          { CareManagementChecklist: rows } as any
        );
        expect(result.kind).toBe('checklist');
        expect(result.structuredKey).toBe('SystemSecurity');
        expect(result.checklistItems).toEqual([{ label: 'Item One', group: 'General', checked: true }]);
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long field labels', () => {
      const longLabel = 'A'.repeat(500) + ':';
      const field: DictMaintRenderField = {
        index: 0,
        key: 'field1',
        label: longLabel,
        kind: 'text',
        field: {} as BaseField,
        hasControl: true,
        options: [],
      };
      expect(field.label.length).toBe(501);
    });

    it('should handle special characters in values', () => {
      expect(stripInactiveMarker('Test<>&"\'@')).toContain("Test<>&\"'");
    });

    it('should handle multiple @ symbols', () => {
      expect(isInactiveDescription('@@@@')).toBe(true);
    });

    it('should handle empty render fields array', () => {
      const sections = buildPanelSections([]);
      expect(sections.length).toBeGreaterThanOrEqual(0);
    });

    it('should handle fields with null values', () => {
      const field: DictMaintRenderField = {
        index: 0,
        key: 'field1',
        label: 'Label:',
        kind: 'text',
        field: { Values: [{ Name: null }] } as any,
        hasControl: true,
        options: [],
      };
      const value = initialValueFor(field);
      expect(value).toBeDefined();
    });
  });

  describe('Privacy Profile tree functions', () => {
    describe('buildPrivacyProfileTreeRows', () => {
      it('should return empty checklists for a null tree', () => {
        const result = buildPrivacyProfileTreeRows(null, []);
        expect(result).toEqual({ CareManagementChecklist: [], SeekerChecklist: [] });
      });

      it('should split checkable nodes into Care Management and Seeker branches, dropping headings', () => {
        const treeDefs = {
          TreeNodeDefinition: [
            // Roots — ParentOID -1, never checkboxes themselves.
            { ChildOID: 1, ChildName: 'Care Management', ParentOID: -1, ParentName: '', TreeBranchOIDs: [] },
            { ChildOID: 2, ChildName: 'Seeker', ParentOID: -1, ParentName: '', TreeBranchOIDs: [] },
            { ChildOID: 3, ChildName: 'System Manager', ParentOID: -1, ParentName: '', TreeBranchOIDs: [] },
            // A checkable leaf under Care Management.
            { ChildOID: 10, ChildName: 'Provider ID', ParentOID: 1, ParentName: 'Care Management', TreeBranchOIDs: [1] },
            // A checkable leaf under Seeker.
            { ChildOID: 20, ChildName: 'Seeker Field', ParentOID: 2, ParentName: 'Seeker', TreeBranchOIDs: [2] },
            // A leaf under System Manager — must be dropped, this dictionary's screen never shows that root.
            { ChildOID: 30, ChildName: 'Sys Field', ParentOID: 3, ParentName: 'System Manager', TreeBranchOIDs: [3] },
          ],
        } as any;
        const systemSecurity = [{ Security: { OID: 10, Code: 'PID' }, SubLevelSecurity: 'Y' }];

        const result = buildPrivacyProfileTreeRows(treeDefs, systemSecurity);

        expect(result.CareManagementChecklist).toEqual([
          { OID: 10, Label: 'Provider ID', Group: 'Care Management', Code: 'PID', Checked: true },
        ]);
        expect(result.SeekerChecklist).toEqual([
          { OID: 20, Label: 'Seeker Field', Group: 'Seeker', Code: '', Checked: false },
        ]);
      });

      it('should drop a node that is itself a parent (a grouping node, not a checkbox)', () => {
        const treeDefs = {
          TreeNodeDefinition: [
            { ChildOID: 1, ChildName: 'Care Management', ParentOID: -1, ParentName: '', TreeBranchOIDs: [] },
            // 100 groups 101 beneath it, so 100 is a heading, not a checkbox.
            { ChildOID: 100, ChildName: 'Group', ParentOID: 1, ParentName: 'Care Management', TreeBranchOIDs: [1] },
            // TreeBranchOIDs lists ancestors immediate-parent-first, root-last — the function reads
            // branch[branch.length - 1] as the root OID.
            { ChildOID: 101, ChildName: 'Leaf', ParentOID: 100, ParentName: 'Group', TreeBranchOIDs: [100, 1] },
          ],
        } as any;

        const result = buildPrivacyProfileTreeRows(treeDefs, []);

        expect(result.CareManagementChecklist.map((row) => row.OID)).toEqual([101]);
      });

      it('should tolerate the nested ReturnType response shape', () => {
        const treeDefs = {
          ReturnType: {
            TreeNodeDefinition: {
              UserDefn_TreeNodeDefinition: [
                { ChildOID: 1, ChildName: 'Care Management', ParentOID: -1, ParentName: '', TreeBranchOIDs: [] },
                { ChildOID: 10, ChildName: 'Field', ParentOID: 1, ParentName: 'Care Management', TreeBranchOIDs: [1] },
              ],
            },
          },
        } as any;

        const result = buildPrivacyProfileTreeRows(treeDefs, []);

        expect(result.CareManagementChecklist.length).toBe(1);
      });
    });

    describe('mergePrivacyProfileTreeRows', () => {
      it('should return the structured payload unchanged when treeDefs is null', () => {
        const structured = { Name: 'Test' } as any;
        expect(mergePrivacyProfileTreeRows(structured, null)).toBe(structured);
      });

      it('should merge checklist rows onto the structured payload', () => {
        const treeDefs = {
          TreeNodeDefinition: [
            { ChildOID: 1, ChildName: 'Care Management', ParentOID: -1, ParentName: '', TreeBranchOIDs: [] },
            { ChildOID: 10, ChildName: 'Field', ParentOID: 1, ParentName: 'Care Management', TreeBranchOIDs: [1] },
          ],
        } as any;

        const result = mergePrivacyProfileTreeRows({ Name: 'Test' } as any, treeDefs);

        expect((result as any).Name).toBe('Test');
        expect((result as any).CareManagementChecklist).toEqual([
          { OID: 10, Label: 'Field', Group: 'Care Management', Code: '', Checked: false },
        ]);
        expect((result as any).SeekerChecklist).toBeUndefined();
      });

      it('should default a null structured payload to an empty object before merging', () => {
        const treeDefs = {
          TreeNodeDefinition: [
            { ChildOID: 1, ChildName: 'Seeker', ParentOID: -1, ParentName: '', TreeBranchOIDs: [] },
            { ChildOID: 10, ChildName: 'Field', ParentOID: 1, ParentName: 'Seeker', TreeBranchOIDs: [1] },
          ],
        } as any;

        const result = mergePrivacyProfileTreeRows(null, treeDefs);

        expect((result as any).SeekerChecklist.length).toBe(1);
      });
    });
  });

  describe('collectStructuredPayload', () => {
    it('should skip a render field with no structuredKey', () => {
      const form = new UntypedFormGroup({});
      const result = collectStructuredPayload([{ kind: 'text', key: 'f1' } as any], form, { Existing: 'kept' } as any);
      expect((result as any).Existing).toBe('kept');
    });

    it('should collect a grid field from its form control value', () => {
      const form = new UntypedFormGroup({
        grid1: new UntypedFormControl([{ Name: 'Row 1' }]),
      });
      const renderField = {
        kind: 'grid',
        key: 'grid1',
        structuredKey: 'GridData',
        gridItemKeys: [{ key: 'Name' }],
        gridRows: [{ Name: 'Row 1' }],
      } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      expect((result as any).GridData.length).toBe(1);
    });

    it('should collect checked checklist rows as Security entries', () => {
      const form = new UntypedFormGroup({
        checklist1: new UntypedFormControl([true, false]),
      });
      const renderField = {
        kind: 'checklist',
        key: 'checklist1',
        structuredKey: 'SystemSecurity',
        gridRows: [
          { OID: 1, Label: 'Field One', Code: 'F1' },
          { OID: 2, Label: 'Field Two', Code: 'F2' },
        ],
      } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      expect((result as any).SystemSecurity).toEqual([
        { Security: { OID: 1, Name: 'Field One', Code: 'F1' }, SubLevelSecurity: 'Y' },
      ]);
    });

    it('should reset a checklist target key once even when nothing is checked', () => {
      const form = new UntypedFormGroup({ checklist1: new UntypedFormControl([false]) });
      const renderField = {
        kind: 'checklist',
        key: 'checklist1',
        structuredKey: 'SystemSecurity',
        gridRows: [{ OID: 1, Label: 'Field One' }],
      } as any;

      const result = collectStructuredPayload([renderField], form, { SystemSecurity: ['stale'] } as any);

      expect((result as any).SystemSecurity).toEqual([]);
    });

    it('should wrap picked terms for a structured lookupmulti field', () => {
      const form = new UntypedFormGroup({
        pick1: new UntypedFormControl([{ Term: { OID: 5, Name: 'Picked' } }]),
      });
      const renderField = {
        kind: 'lookupmulti',
        key: 'pick1',
        structuredKey: 'Picks',
        gridItemKeys: [{ key: 'Term' }],
        multi: { valueKey: 'Term' },
      } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      expect((result as any).Picks).toEqual([{ Term: { OID: 5, Name: 'Picked' } }]);
    });

    it('should wrap typed strings for a structured textmulti field', () => {
      const form = new UntypedFormGroup({
        notes1: new UntypedFormControl([{ Text: 'Hello' }, { Text: '  ' }]),
      });
      const renderField = {
        kind: 'textmulti',
        key: 'notes1',
        structuredKey: 'Notes',
        gridItemKeys: [{ key: 'Text' }],
        multi: { valueKey: 'Text' },
      } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      // The blank row is dropped.
      expect((result as any).Notes).toEqual([{ Text: 'Hello' }]);
    });

    it('should keep an object form value as-is for a term field', () => {
      const form = new UntypedFormGroup({ f1: new UntypedFormControl({ OID: 9, Name: 'Picked' }) });
      const renderField = { kind: 'lookup', key: 'f1', structuredKey: 'Provider', isTermField: true } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      expect((result as any).Provider).toEqual({ OID: 9, Name: 'Picked' });
    });

    it('should wrap a plain string into the original term shape for a term field', () => {
      const form = new UntypedFormGroup({ f1: new UntypedFormControl('Typed Name') });
      const renderField = { kind: 'lookup', key: 'f1', structuredKey: 'Provider', isTermField: true } as any;

      const result = collectStructuredPayload([renderField], form, { Provider: { OID: 9, Code: 'P1' } } as any);

      expect((result as any).Provider).toEqual({ OID: 9, Code: 'P1', Name: 'Typed Name' });
    });

    it('should coerce a checkbox field to a boolean', () => {
      const form = new UntypedFormGroup({ f1: new UntypedFormControl(true) });
      const renderField = { kind: 'checkbox', key: 'f1', structuredKey: 'Flag' } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      expect((result as any).Flag).toBe(true);
    });

    it('should map a structuredBoolean field from its Y/N control value', () => {
      const form = new UntypedFormGroup({ f1: new UntypedFormControl('Y') });
      const renderField = { kind: 'text', key: 'f1', structuredKey: 'Active', structuredBoolean: true } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      expect((result as any).Active).toBe(true);
    });

    it('should pass a staticlist value through as a plain string', () => {
      const form = new UntypedFormGroup({ f1: new UntypedFormControl('Email') });
      const renderField = { kind: 'staticlist', key: 'f1', structuredKey: 'ContactMethod' } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      expect((result as any).ContactMethod).toBe('Email');
    });

    it('should pass any other field kind through with the raw form value', () => {
      const form = new UntypedFormGroup({ f1: new UntypedFormControl('Plain') });
      const renderField = { kind: 'text', key: 'f1', structuredKey: 'PlainField' } as any;

      const result = collectStructuredPayload([renderField], form, {} as any);

      expect((result as any).PlainField).toBe('Plain');
    });
  });

  describe('applyTermNameToStructuredPayload', () => {
    it('should write Name/Code for a dictionary with no configured key override', () => {
      const result = applyTermNameToStructuredPayload('Employees7' as any, {} as any, 'A Name', 'A Code');
      expect((result as any).Name).toBe('A Name');
      expect((result as any).Code).toBe('A Code');
    });

    it('should write Facility/Code for Facility_501', () => {
      const result = applyTermNameToStructuredPayload('Facility_501' as any, {} as any, 'A Facility', 'F1');
      expect((result as any).Facility).toBe('A Facility');
      expect((result as any).Code).toBe('F1');
      expect((result as any).Name).toBeUndefined();
    });
  });

  describe('Payer version functions', () => {
    describe('buildPayerVersionRows', () => {
      it('should return empty row sets for a null response', () => {
        expect(buildPayerVersionRows(null)).toEqual({ VersionedDictionaries: [], VersionItems: [] });
      });

      it('should flatten Versions into row sets', () => {
        const response = {
          Versions: [
            {
              Dictionary: { OID: 1, Name: 'Dict A' },
              VersionItems: [{ Version: { OID: 10 }, StartDate: '2024-01-01', EndDate: '2024-06-01' }],
            },
          ],
        } as any;

        const result = buildPayerVersionRows(response);

        expect(result.VersionedDictionaries).toEqual([{ Dictionary: { OID: 1, Name: 'Dict A' } }]);
        expect(result.VersionItems).toEqual([
          { Dictionary: { OID: 1, Name: 'Dict A' }, Version: { OID: 10 }, StartDate: '2024-01-01', EndDate: '2024-06-01' },
        ]);
      });
    });

    describe('mergePayerVersionRows', () => {
      it('should return the structured payload unchanged when versions is null', () => {
        const structured = { Name: 'Payer' } as any;
        expect(mergePayerVersionRows(structured, null)).toBe(structured);
      });

      it('should merge flattened rows and keep the original nested data', () => {
        const versions = {
          Versions: [{ Dictionary: { OID: 1 }, VersionItems: [{ Version: { OID: 10 } }] }],
        } as any;

        const result = mergePayerVersionRows({ Name: 'Payer' } as any, versions);

        expect((result as any).Name).toBe('Payer');
        expect((result as any).VersionedDictionaries.length).toBe(1);
        expect((result as any).__PayerVersionsOriginal).toEqual(versions.Versions);
      });
    });

    describe('buildPayerVersionSavePayload', () => {
      it('should group version items by dictionary OID', () => {
        const basePayload = {
          VersionedDictionaries: [{ Dictionary: { OID: 1, Name: 'Dict A', Code: 'DA' } }],
          VersionItems: [
            { Dictionary: { OID: 1 }, Version: { OID: 10, Name: 'V1', Code: 'V1C' }, StartDate: '2024-01-01', EndDate: '' },
          ],
        } as any;

        const result = buildPayerVersionSavePayload(basePayload, 99);

        expect(result.PayerOID).toBe(99);
        expect(result.Data.Versions.length).toBe(1);
        expect(result.Data.Versions[0].Dictionary).toEqual({ OID: 1, Name: 'Dict A', Code: 'DA' });
        expect(result.Data.Versions[0].VersionItems).toEqual([
          { Version: { OID: 10, Name: 'V1', Code: 'V1C' }, StartDate: '2024-01-01', EndDate: '' },
        ]);
      });

      it('should exclude a dictionary with no version items', () => {
        const basePayload = {
          VersionedDictionaries: [{ Dictionary: { OID: 1, Name: 'Dict A', Code: 'DA' } }],
          VersionItems: [],
        } as any;

        const result = buildPayerVersionSavePayload(basePayload, 99);

        expect(result.Data.Versions).toEqual([]);
      });

      it('should normalize a freshly picked dictionary whose OID arrived as a string', () => {
        const basePayload = {
          VersionedDictionaries: [{ Dictionary: { OID: '1', Name: 'Dict A', Code: 'DA' } }],
          VersionItems: [{ Dictionary: { OID: '1' }, Version: { OID: '10', Name: 'V1', Code: 'V1C' } }],
        } as any;

        const result = buildPayerVersionSavePayload(basePayload, 99);

        // A numeric 1 and string '1' matching confirms the OID normalization did its job.
        expect(result.Data.Versions.length).toBe(1);
        expect(result.Data.Versions[0].Dictionary.OID).toBe(1);
      });

      it('should recover the original VersionMap for a previously loaded dictionary', () => {
        const basePayload = {
          __PayerVersionsOriginal: [{ Dictionary: { OID: 1 }, VersionMap: { OID: 5, Name: 'Map', Code: 'M1' } }],
          VersionedDictionaries: [{ Dictionary: { OID: 1, Name: 'Dict A', Code: 'DA' } }],
          VersionItems: [{ Dictionary: { OID: 1 }, Version: { OID: 10, Name: 'V1', Code: 'V1C' } }],
        } as any;

        const result = buildPayerVersionSavePayload(basePayload, 99);

        expect(result.Data.Versions[0].VersionMap).toEqual({ OID: 5, Name: 'Map', Code: 'M1' });
      });

      it('should default VersionMap to a blank term for a newly added dictionary', () => {
        const basePayload = {
          VersionedDictionaries: [{ Dictionary: { OID: 1, Name: 'Dict A', Code: 'DA' } }],
          VersionItems: [{ Dictionary: { OID: 1 }, Version: { OID: 10, Name: 'V1', Code: 'V1C' } }],
        } as any;

        const result = buildPayerVersionSavePayload(basePayload, 99);

        expect(result.Data.Versions[0].VersionMap).toEqual({ OID: 0, Name: '', Code: '' });
      });
    });
  });

  describe('CredSpecialty functions', () => {
    describe('mergeSpecialtyPrivilegeRows', () => {
      it('should be a no-op for any other dictionary', () => {
        const structured = { Categories: [{}] } as any;
        expect(mergeSpecialtyPrivilegeRows('Employees7' as any, structured)).toBe(structured);
      });

      it('should be a no-op for a null structured payload', () => {
        expect(mergeSpecialtyPrivilegeRows('CredSpecialty_245' as any, null)).toBeNull();
      });

      it('should flatten categories with privileges into rows', () => {
        const structured = {
          Categories: [
            {
              Category: { OID: 1, Name: 'Cat A' },
              IndividualPrivileges: [{ IndividualPrivilege: { OID: 10, Name: 'Priv A' }, SpecialtyType: 'Type', MinNumOfProcedures: '3' }],
            },
          ],
        } as any;

        const result = mergeSpecialtyPrivilegeRows('CredSpecialty_245' as any, structured);

        expect((result as any).SpecialtyPrivilegeRows).toEqual([
          { Category: { OID: 1, Name: 'Cat A' }, IndividualPrivilege: { OID: 10, Name: 'Priv A' }, SpecialtyType: 'Type', MinNumOfProcedures: '3' },
        ]);
      });

      it('should contribute one bare row for a category with no privileges yet', () => {
        const structured = { Categories: [{ Category: { OID: 1, Name: 'Cat A' }, IndividualPrivileges: [] }] } as any;

        const result = mergeSpecialtyPrivilegeRows('CredSpecialty_245' as any, structured);

        expect((result as any).SpecialtyPrivilegeRows).toEqual([
          { Category: { OID: 1, Name: 'Cat A' }, IndividualPrivilege: null, SpecialtyType: '', MinNumOfProcedures: '' },
        ]);
      });
    });

    describe('buildSpecialtyCategories', () => {
      it('should return an empty array for no rows', () => {
        expect(buildSpecialtyCategories({} as any)).toEqual([]);
      });

      it('should group rows by category OID', () => {
        const payload = {
          SpecialtyPrivilegeRows: [
            { Category: { OID: 1, Name: 'Cat A' }, IndividualPrivilege: { OID: 10, Name: 'Priv A' } },
            { Category: { OID: 1, Name: 'Cat A' }, IndividualPrivilege: { OID: 11, Name: 'Priv B' } },
          ],
        } as any;

        const result = buildSpecialtyCategories(payload);

        expect(result.length).toBe(1);
        expect(result[0].IndividualPrivileges?.length).toBe(2);
      });

      it('should drop a row with no category OID', () => {
        const payload = { SpecialtyPrivilegeRows: [{ Category: undefined, IndividualPrivilege: { OID: 10 } }] } as any;
        expect(buildSpecialtyCategories(payload)).toEqual([]);
      });

      it('should keep a category with no privilege picked yet as an empty-privileges entry', () => {
        const payload = {
          SpecialtyPrivilegeRows: [{ Category: { OID: 1, Name: 'Cat A' }, IndividualPrivilege: undefined }],
        } as any;

        const result = buildSpecialtyCategories(payload);

        expect(result).toEqual([{ Category: { OID: 1, Name: 'Cat A' } as any, IndividualPrivileges: [] }]);
      });

      it('should round-trip through mergeSpecialtyPrivilegeRows', () => {
        const structured = {
          Categories: [
            {
              Category: { OID: 1, Name: 'Cat A' },
              IndividualPrivileges: [{ IndividualPrivilege: { OID: 10, Name: 'Priv A' }, SpecialtyType: '', MinNumOfProcedures: '' }],
            },
          ],
        } as any;

        const merged = mergeSpecialtyPrivilegeRows('CredSpecialty_245' as any, structured);
        const rebuilt = buildSpecialtyCategories(merged as any);

        expect(rebuilt[0].Category).toEqual({ OID: 1, Name: 'Cat A' } as any);
        expect(rebuilt[0].IndividualPrivileges?.[0]?.IndividualPrivilege).toEqual({ OID: 10, Name: 'Priv A' } as any);
      });
    });
  });

  describe('finalizeStructuredPayload', () => {
    it('should strip synthetic keys for a non-CredSpecialty dictionary', () => {
      const collected = { Name: 'Test', VersionedDictionaries: [{}], VersionItems: [{}] } as any;
      const result = finalizeStructuredPayload('Employees7' as any, collected);
      expect((result as any).Name).toBe('Test');
      expect((result as any).VersionedDictionaries).toBeUndefined();
      expect((result as any).VersionItems).toBeUndefined();
    });

    it('should rebuild Categories for CredSpecialty and strip its own synthetic keys', () => {
      const collected = {
        SpecialtyPrivilegeRows: [{ Category: { OID: 1, Name: 'Cat A' }, IndividualPrivilege: { OID: 10, Name: 'Priv A' } }],
        MajorPrivilegeCategoryRows: [{ Category: { OID: 1, Name: 'Cat A' } }],
      } as any;

      const result = finalizeStructuredPayload('CredSpecialty_245' as any, collected);

      expect((result as any).Categories.length).toBe(1);
      expect((result as any).SpecialtyPrivilegeRows).toBeUndefined();
      expect((result as any).MajorPrivilegeCategoryRows).toBeUndefined();
    });

    it('should fall back to the single picked category for a Qualified Privilege row missing its own Category', () => {
      const collected = {
        SpecialtyPrivilegeRows: [{ Category: undefined, IndividualPrivilege: { OID: 20, Name: 'Priv B' } }],
        MajorPrivilegeCategoryRows: [{ Category: { OID: 1, Name: 'Cat A' } }],
      } as any;

      const result = finalizeStructuredPayload('CredSpecialty_245' as any, collected);

      expect((result as any).Categories).toEqual([
        {
          Category: { OID: 1, Name: 'Cat A' },
          IndividualPrivileges: [{ IndividualPrivilege: { OID: 20, Name: 'Priv B' }, SpecialtyType: '', MinNumOfProcedures: '' }],
        },
      ]);
    });

    it('should not guess a fallback category when more than one is picked', () => {
      const collected = {
        SpecialtyPrivilegeRows: [{ Category: undefined, IndividualPrivilege: { OID: 20, Name: 'Priv B' } }],
        MajorPrivilegeCategoryRows: [{ Category: { OID: 1, Name: 'Cat A' } }, { Category: { OID: 2, Name: 'Cat B' } }],
      } as any;

      const result = finalizeStructuredPayload('CredSpecialty_245' as any, collected);

      // The row with no Category is dropped by buildSpecialtyCategories, but the two picks still add
      // their own bare category entries via mergeMajorPrivilegeCategoryPicks.
      expect((result as any).Categories.length).toBe(2);
    });
  });

  describe('applyPendingMultiRowValues', () => {
    it('should do nothing when pendingValues is null', () => {
      const renderField = { key: 'field1', kind: 'lookupmulti', field: { Values: [{ Name: 'original' }] } } as any;
      applyPendingMultiRowValues([renderField], null);
      expect(renderField.field.Values).toEqual([{ Name: 'original' }]);
    });

    it('should skip a field whose stored value is not an array', () => {
      const renderField = { key: 'field1', kind: 'lookupmulti', field: { Values: [{ Name: 'original' }] } } as any;
      applyPendingMultiRowValues([renderField], { field1: 'not-an-array' });
      expect(renderField.field.Values).toEqual([{ Name: 'original' }]);
    });

    it('should restore a lookupmulti field from its stored rows', () => {
      const renderField = { key: 'field1', kind: 'lookupmulti', field: {} } as any;
      applyPendingMultiRowValues([renderField], { field1: [{ field1: { OID: 5, Name: 'Restored' } }] });
      expect(renderField.field.Values).toEqual([{ OID: 5, Name: 'Restored' }]);
    });

    it('should default a lookupmulti row with no picked term to a blank term', () => {
      const renderField = { key: 'field1', kind: 'lookupmulti', field: {} } as any;
      applyPendingMultiRowValues([renderField], { field1: [{ field1: null }] });
      expect(renderField.field.Values).toEqual([{ OID: 0, Name: '' }]);
    });

    it('should restore a textmulti field from its stored rows', () => {
      const renderField = { key: 'field1', kind: 'textmulti', field: {} } as any;
      applyPendingMultiRowValues([renderField], { field1: [{ field1: 'Restored Text' }] });
      expect(renderField.field.Values).toEqual([{ OID: 0, Name: 'Restored Text' }]);
    });

    it('should restore a grid field into gridRows', () => {
      const renderField = { key: 'field1', kind: 'grid' } as any;
      const rows = [{ Name: 'Row 1' }];
      applyPendingMultiRowValues([renderField], { field1: rows });
      expect(renderField.gridRows).toEqual(rows);
    });

    it('should leave a checklist field untouched (no entry point here)', () => {
      const renderField = { key: 'field1', kind: 'checklist', gridRows: [{ Name: 'Existing' }] } as any;
      applyPendingMultiRowValues([renderField], { field1: [{ field1: 'ignored' }] });
      expect(renderField.gridRows).toEqual([{ Name: 'Existing' }]);
    });
  });

  describe('buildMissingStructuredFields', () => {
    it('should return an empty array for a null structured response', () => {
      expect(buildMissingStructuredFields('Payer_31' as any, null, [])).toEqual([]);
    });

    it('should synthesize a scalar text field not already present', () => {
      const result = buildMissingStructuredFields('Payer_31' as any, { Comments: 'Some notes' } as any, []);
      const field = result.find((f) => f.SQLColumn === 'Comments');
      expect(field?.Label).toBe('Comments');
      expect(field?.Tag).toBe('__missing__');
      expect(field?.Values).toEqual([{ Name: 'Some notes' }]);
    });

    it('should skip a scalar field whose label already exists on the real payload', () => {
      const existingFields = [{ Label: 'Comments' } as any];
      const result = buildMissingStructuredFields('Payer_31' as any, { Comments: 'Some notes' } as any, existingFields);
      expect(result.find((f) => f.SQLColumn === 'Comments')).toBeUndefined();
    });

    it('should synthesize a lookup field carrying the whole term', () => {
      const result = buildMissingStructuredFields(
        'Payer_31' as any,
        { Insst: { OID: 5, Name: 'Ohio', Code: 'OH' } } as any,
        []
      );
      const field = result.find((f) => f.SQLColumn === 'Insst');
      expect(field?.FieldType).toBe('SelectSingleFromLookup');
      expect(field?.Values).toEqual([{ OID: 5, Name: 'Ohio', Code: 'OH' }]);
      expect((field as any).Dictionary).toBe('StateAbbreviations_163');
    });

    it('should default a lookup field with no structured value to a blank term', () => {
      const result = buildMissingStructuredFields('Payer_31' as any, {} as any, []);
      const field = result.find((f) => f.SQLColumn === 'Insst');
      expect(field?.Values).toEqual([{ OID: 0, Name: '', Code: '' }]);
    });

    it('should encode a checkbox field as Y/N', () => {
      const result = buildMissingStructuredFields('Facility_501' as any, { DaylightTime: true } as any, []);
      const field = result.find((f) => f.SQLColumn === 'DaylightTime');
      expect(field?.FieldType).toBe('CheckBox');
      expect(field?.Values).toEqual([{ Name: 'Y' }]);
    });

    it('should synthesize a placeholder grid field for a grid missing entirely', () => {
      const result = buildMissingStructuredFields('Agency_513' as any, { Contacts: [] } as any, []);
      const grid = result.find((f) => f.SQLColumn === 'Contacts');
      expect(grid?.Label).toBe('Agency Contacts');
      expect(grid?.FieldType).toBe('Grid');
      expect(grid?.Tag).toBe('__missing__');
    });

    it('should skip the grid placeholder when a real Grid-type field already matches its label pattern', () => {
      const existingFields = [{ FieldType: 'Grid' as any, Label: 'Agency Contacts List' } as any];
      const result = buildMissingStructuredFields('Agency_513' as any, { Contacts: [] } as any, existingFields);
      expect(result.find((f) => f.SQLColumn === 'Contacts')).toBeUndefined();
    });

    it('should not count a non-Grid field with a matching label as the grid already existing', () => {
      // buildMissingStructuredFields' own existing-field check for grids only counts a real Grid-type
      // match — a plain flat field sharing the label pattern (Agency's real "Contact" field) must not
      // suppress the placeholder.
      const existingFields = [{ FieldType: 'TextSingle' as any, Label: 'Contact' } as any];
      const result = buildMissingStructuredFields('Agency_513' as any, { Contacts: [] } as any, existingFields);
      expect(result.find((f) => f.SQLColumn === 'Contacts')).toBeDefined();
    });

    it('should synthesize a checklist placeholder only when the structured rows are non-empty', () => {
      const withRows = buildMissingStructuredFields(
        'PrivacyProfile_558' as any,
        { CareManagementChecklist: [{ OID: 1 }] } as any,
        []
      );
      expect(withRows.find((f) => f.SQLColumn === 'CareManagementChecklist')).toBeDefined();

      const withoutRows = buildMissingStructuredFields(
        'PrivacyProfile_558' as any,
        { CareManagementChecklist: [] } as any,
        []
      );
      expect(withoutRows.find((f) => f.SQLColumn === 'CareManagementChecklist')).toBeUndefined();
    });

    it('should skip the checklist placeholder when a real field already matches its label pattern', () => {
      const existingFields = [{ Label: 'Care Management Block List' } as any];
      const result = buildMissingStructuredFields(
        'PrivacyProfile_558' as any,
        { CareManagementChecklist: [{ OID: 1 }] } as any,
        existingFields
      );
      expect(result.find((f) => f.SQLColumn === 'CareManagementChecklist')).toBeUndefined();
    });
  });

  describe('attachMissingFieldMetadata', () => {
    it('should leave a field that already has a structuredKey untouched', () => {
      const renderField = { key: 'f1', kind: 'text', structuredKey: 'Already', field: {} } as any;
      const [result] = attachMissingFieldMetadata('Payer_31' as any, [renderField], {} as any);
      expect(result).toBe(renderField);
    });

    it('should tag a synthetic missing field with its stashed SQLColumn as structuredKey', () => {
      const renderField = { key: 'f1', kind: 'text', field: { Tag: '__missing__', SQLColumn: 'Comments' } } as any;
      const [result] = attachMissingFieldMetadata('Payer_31' as any, [renderField], {} as any);
      expect(result.structuredKey).toBe('Comments');
      expect(result.isTermField).toBe(false);
    });

    it('should mark a synthetic missing lookup field as a term field', () => {
      const renderField = { key: 'f1', kind: 'lookup', field: { Tag: '__missing__', SQLColumn: 'Insst' } } as any;
      const [result] = attachMissingFieldMetadata('Payer_31' as any, [renderField], {} as any);
      expect(result.structuredKey).toBe('Insst');
      expect(result.isTermField).toBe(true);
    });

    it('should leave a synthetic missing field with no stashed SQLColumn untouched', () => {
      const renderField = { key: 'f1', kind: 'text', field: { Tag: '__missing__' } } as any;
      const [result] = attachMissingFieldMetadata('Payer_31' as any, [renderField], {} as any);
      expect(result.structuredKey).toBeUndefined();
    });

    it('should tag a real field configured in DICT_EXISTING_FIELD_STRUCTURED_MAP and overwrite its Values', () => {
      const renderField = { key: 'f1', kind: 'text', field: { Label: 'External Code' } } as any;
      const [result] = attachMissingFieldMetadata('Agency_513' as any, [renderField], { ExternalCode: 'EC1' } as any);
      expect(result.structuredKey).toBe('ExternalCode');
      expect(result.field.Values).toEqual([{ Name: 'EC1' }]);
    });

    it('should match a configured real field case/punctuation-insensitively', () => {
      const renderField = { key: 'f1', kind: 'text', field: { Label: 'external code:' } } as any;
      const [result] = attachMissingFieldMetadata('Agency_513' as any, [renderField], { ExternalCode: 'EC1' } as any);
      expect(result.structuredKey).toBe('ExternalCode');
    });

    it('should attach a wrapper key for a configured repeating lookupmulti field', () => {
      const renderField = { key: 'f1', kind: 'lookupmulti', field: { Label: 'Region' } } as any;
      const [result] = attachMissingFieldMetadata(
        'Agency_513' as any,
        [renderField],
        { ServiceRegions: [{ Region: { OID: 1, Name: 'North' } }] } as any
      );
      expect(result.structuredKey).toBe('ServiceRegions');
      expect(result.gridItemKeys).toEqual([{ key: 'Region', isTerm: true }]);
      expect(result.field.Values).toEqual([{ OID: 1, Name: 'North' }]);
    });

    describe('generic auto-binding (unconfigured dictionary)', () => {
      it('should bind by SQLColumn when it matches a structured response key', () => {
        const renderField = { key: 'f1', kind: 'text', hasControl: true, field: { SQLColumn: 'MyColumn' } } as any;
        const [result] = attachMissingFieldMetadata('Unconfigured' as any, [renderField], { MyColumn: 'value' } as any);
        expect(result.structuredKey).toBe('MyColumn');
      });

      it('should bind by the collapsed label when the SQLColumn does not match', () => {
        const renderField = {
          key: 'f1',
          kind: 'text',
          hasControl: true,
          field: { Label: 'Professional Suffix', SQLColumn: 'SomeOtherCol' },
        } as any;
        const [result] = attachMissingFieldMetadata(
          'Unconfigured' as any,
          [renderField],
          { ProfessionalSuffix: 'Jr' } as any
        );
        expect(result.structuredKey).toBe('ProfessionalSuffix');
      });

      it('should still bind on the column name when the response does not carry it at all', () => {
        const renderField = { key: 'f1', kind: 'text', hasControl: true, field: { SQLColumn: 'BrandNewCol' } } as any;
        const [result] = attachMissingFieldMetadata('Unconfigured' as any, [renderField], {} as any);
        expect(result.structuredKey).toBe('BrandNewCol');
      });

      it('should never bind a reserved key', () => {
        const renderField = { key: 'f1', kind: 'text', hasControl: true, field: { SQLColumn: 'Code' } } as any;
        const [result] = attachMissingFieldMetadata('Unconfigured' as any, [renderField], { Code: 'X' } as any);
        expect(result.structuredKey).toBeUndefined();
      });

      it('should not bind a key another field already claimed', () => {
        const claimed = { key: 'f0', kind: 'text', structuredKey: 'MyColumn', field: {} } as any;
        const renderField = { key: 'f1', kind: 'text', hasControl: true, field: { SQLColumn: 'MyColumn' } } as any;
        const [, result] = attachMissingFieldMetadata(
          'Unconfigured' as any,
          [claimed, renderField],
          { MyColumn: 'value' } as any
        );
        expect(result.structuredKey).toBeUndefined();
      });

      it('should reject a value-shape mismatch (lookup control, scalar structured value)', () => {
        const renderField = { key: 'f1', kind: 'lookup', hasControl: true, field: { SQLColumn: 'MyColumn' } } as any;
        const [result] = attachMissingFieldMetadata('Unconfigured' as any, [renderField], { MyColumn: 'scalar' } as any);
        expect(result.structuredKey).toBeUndefined();
      });

      it('should accept a lookup control matching a term-like structured value', () => {
        const renderField = { key: 'f1', kind: 'lookup', hasControl: true, field: { SQLColumn: 'MyColumn' } } as any;
        const [result] = attachMissingFieldMetadata(
          'Unconfigured' as any,
          [renderField],
          { MyColumn: { OID: 1, Name: 'X' } } as any
        );
        expect(result.structuredKey).toBe('MyColumn');
        expect(result.isTermField).toBe(true);
      });

      it('should reject an array-valued structured property for a scalar control', () => {
        const renderField = { key: 'f1', kind: 'text', hasControl: true, field: { SQLColumn: 'MyColumn' } } as any;
        const [result] = attachMissingFieldMetadata('Unconfigured' as any, [renderField], { MyColumn: [1, 2, 3] } as any);
        expect(result.structuredKey).toBeUndefined();
      });

      it('should bind a repeating lookupmulti field from a single-key row array', () => {
        const renderField = { key: 'f1', kind: 'lookupmulti', hasControl: true, field: { SQLColumn: 'MyColumn' } } as any;
        const [result] = attachMissingFieldMetadata(
          'Unconfigured' as any,
          [renderField],
          { MyColumn: [{ Term: { OID: 1, Name: 'X' } }] } as any
        );
        expect(result.structuredKey).toBe('MyColumn');
        expect(result.gridItemKeys).toEqual([{ key: 'Term', isTerm: true }]);
      });

      it('should not auto-bind a kind outside AUTO_STRUCTURED_KIND (e.g. grid)', () => {
        const renderField = { key: 'f1', kind: 'grid', hasControl: true, field: { SQLColumn: 'MyColumn' } } as any;
        const [result] = attachMissingFieldMetadata('Unconfigured' as any, [renderField], { MyColumn: 'value' } as any);
        expect(result.structuredKey).toBeUndefined();
      });

      it('should not auto-bind a field with no control', () => {
        const renderField = { key: 'f1', kind: 'text', hasControl: false, field: { SQLColumn: 'MyColumn' } } as any;
        const [result] = attachMissingFieldMetadata('Unconfigured' as any, [renderField], { MyColumn: 'value' } as any);
        expect(result.structuredKey).toBeUndefined();
      });

      it('should not auto-bind a synthetic missing-field-tagged field (handled by its own branch, not here)', () => {
        const renderField = {
          key: 'f1',
          kind: 'text',
          hasControl: true,
          field: { SQLColumn: 'MyColumn', Tag: '__missing__' },
        } as any;
        // No spec configured for 'Unconfigured', so the missing-field branch finds nothing and returns
        // the field with structuredKey still set from SQLColumn — but isTermField stays false since no
        // spec exists to say otherwise, distinguishing this from the auto-bind path.
        const [result] = attachMissingFieldMetadata('Unconfigured' as any, [renderField], { MyColumn: 'value' } as any);
        expect(result.structuredKey).toBe('MyColumn');
        expect(result.isTermField).toBe(false);
      });
    });
  });

  describe('STRUCTURED_DICT_HANDLERS', () => {
    // [dictionary, get method, save method, does `get` forward the `inquiry` flag too]
    const HANDLERS: [Dictionary, string, string, boolean][] = [
      ['Agency_513' as Dictionary, 'dictMaintAgencyGet', 'saveDictMaintAgency', false],
      ['Providers_1' as Dictionary, 'dictMaintProviderGet', 'saveDictMaintProvider', false],
      ['PrivacyProfile_558' as Dictionary, 'dictMaintPrivacyProfileGet', 'saveDictMaintPrivacyProfile', false],
      ['HCMAssignMethodRules_172' as Dictionary, 'dictMaintHCMRuleGet', 'saveDictMaintHCMRule', false],
      ['CredAttendeesOthers_81' as Dictionary, 'dictMaintAttendeesOthersGet', 'saveDictMaintAttendeesOthers', false],
      ['CredPractice_271' as Dictionary, 'dictMaintPracticeGet', 'saveDictMaintPractice', true],
      ['CredMajorPrivilege_127' as Dictionary, 'dictMaintMajorPrivilegeGet', 'saveDictMaintMajorPrivilege', true],
      ['CredIndividualPriv_126' as Dictionary, 'dictMaintIndividualPrivilegeGet', 'saveDictMaintIndividualPrivilege', false],
      ['Payer_31' as Dictionary, 'dictMaintPayerGet', 'saveDictMaintPayer', true],
      ['Facility_501' as Dictionary, 'dictMaintFacilityGet', 'saveDictMaintFacility', false],
      ['CredOrganization_249' as Dictionary, 'dictMaintOrganizationGet', 'saveDictMaintOrganization', true],
      ['CredSpecialty_245' as Dictionary, 'dictMaintSpecialtiesGet', 'saveDictMaintSpecialties', true],
      ['CredContractType_651' as Dictionary, 'dictMaintContractTypeGet', 'saveDictMaintContractType', false],
    ];

    HANDLERS.forEach(([dict, getMethod, saveMethod, forwardsInquiry]) => {
      it(`should route ${dict} get/save through ${getMethod}/${saveMethod}`, () => {
        const getReturn$ = of({ marker: 'get-result' } as any);
        const saveReturn$ = of({ marker: 'save-result' } as any);
        const service = {
          [getMethod]: jasmine.createSpy(getMethod).and.returnValue(getReturn$),
          [saveMethod]: jasmine.createSpy(saveMethod).and.returnValue(saveReturn$),
        } as any;
        const payload = { marker: 'payload' } as any;

        const handler = STRUCTURED_DICT_HANDLERS[dict];
        expect(handler).toBeDefined();

        expect(handler!.get(service, 42, true)).toBe(getReturn$);
        expect(handler!.save(service, payload)).toBe(saveReturn$);

        expect(service[saveMethod]).toHaveBeenCalledWith(payload);
        expect(service[getMethod]).toHaveBeenCalledWith(...(forwardsInquiry ? [42, true] : [42]));
      });
    });

    it('should have no entry for a dictionary outside the special-maintenance set', () => {
      expect(STRUCTURED_DICT_HANDLERS['SomeUnconfiguredDict' as any]).toBeUndefined();
    });
  });

  describe('injectSpecialDictSections', () => {
    it('should return fields unchanged when no layout is configured for the dictionary', () => {
      const fields = [{ Label: 'Random Field' } as BaseField];
      expect(injectSpecialDictSections('Unconfigured' as any, fields)).toEqual(fields);
    });

    it('should drop repeated Description/Code fields regardless of dictionary', () => {
      const fields = [
        { Label: 'Description' } as BaseField,
        { Label: 'Code:' } as BaseField,
        { Label: 'Something' } as BaseField,
      ];
      const result = injectSpecialDictSections('Unconfigured' as any, fields);
      expect(result.length).toBe(1);
      expect(result[0].Label).toBe('Something');
    });

    it('should return an empty array when nothing is left after dedup', () => {
      const fields = [{ Label: 'Description' } as BaseField];
      expect(injectSpecialDictSections('Agency_513' as any, fields)).toEqual([]);
    });

    it('should pass through unchanged when the server already sends its own Group/Tab dividers', () => {
      const fields = [
        { Label: 'Existing Section', FieldType: 'Group' as any } as BaseField,
        { Label: 'X' } as BaseField,
      ];
      expect(injectSpecialDictSections('Agency_513' as any, fields)).toEqual(fields);
    });

    it('should file a noHeading section field without injecting a synthetic Group divider', () => {
      const fields = [{ Label: 'External Code' } as BaseField];
      const result = injectSpecialDictSections('Agency_513' as any, fields);
      expect(result.length).toBe(1);
      expect(result[0].Label).toBe('External Code');
    });

    it('should classify an unmatched field into the fallback heading (first non-noHeading section)', () => {
      const fields = [{ Label: 'Totally Unknown Field' } as BaseField];
      const result = injectSpecialDictSections('Agency_513' as any, fields);
      expect(result[0]).toEqual({ FieldType: 'Group' as any, Label: 'Type/Region', Tag: '__section__' } as any);
      expect(result[1].Label).toBe('Totally Unknown Field');
    });

    it('should group multiple fields matching the same pattern under one heading', () => {
      const fields = [{ Label: 'Service Type' } as BaseField, { Label: 'Region' } as BaseField];
      const result = injectSpecialDictSections('Agency_513' as any, fields);
      expect(result.length).toBe(3);
      expect(result[0].Label).toBe('Type/Region');
      expect(result[1].Label).toBe('Service Type');
      expect(result[2].Label).toBe('Region');
    });

    it('should emit sections in layout order (not input order) and drop empty sections', () => {
      // Input order is Details-then-noHeading, the opposite of the layout's own order, and neither
      // Type/Region nor Address nor Bed Count gets a field — those three buckets stay empty.
      const fields = [{ Label: 'Last Visit' } as BaseField, { Label: 'External Code' } as BaseField];
      const result = injectSpecialDictSections('Agency_513' as any, fields);
      expect(result.map((f) => f.Label)).toEqual(['External Code', 'Details', 'Last Visit']);
      expect(result[1].FieldType).toBe('Group' as any);
      expect(result[1].Tag).toBe('__section__');
    });
  });
});
