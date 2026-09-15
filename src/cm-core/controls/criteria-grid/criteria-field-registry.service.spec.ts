import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';

import { BaseField, BaseFieldTypes, DictTerm } from 'projects/cm-midas-api';

import { CMValidators } from 'src/cm-core/classes/validators';

import { CriteriaFieldRegistry } from './criteria-field-registry.service';
import { BLANK_OPTION } from './criteria-field-options';
import { CriteriaFieldTypeDef, CriteriaGridRow, CriteriaGridState } from './criteria-grid.types';
import { provideCriteriaGrid, provideCriteriaFieldType } from './criteria-grid.providers';

/**
 * The registry is the single read/write contract for a criterion row: the grid renders from `build`, and
 * `encode` writes back onto `BaseField.Values`. A divergence between the two silently files the wrong
 * value, so both directions are pinned here.
 */
describe('CriteriaFieldRegistry', () => {
  const fb = new UntypedFormBuilder();
  let registry: CriteriaFieldRegistry;

  const field = (over: Partial<BaseField> = {}): BaseField =>
    ({ FieldType: BaseFieldTypes.TextSingle, ...over }) as BaseField;

  /** A row group shaped the way Formly builds it from the type's own `build` + `seed`. */
  const rowGroup = (
    values: {
      Response?: unknown;
      Response2?: string;
      ResponseTerm?: unknown;
      ResponseTerms?: Array<DictTerm>;
    } = {}
  ): UntypedFormGroup =>
    fb.group({
      Response: [values.Response ?? ''],
      Response2: [values.Response2 ?? ''],
      ResponseTerm: [values.ResponseTerm ?? null],
      ResponseTerms: [values.ResponseTerms ?? []],
    });

  const state = (isInquiry = false): CriteriaGridState => ({
    isInquiry: signal(isInquiry),
    submittedInvalid: signal(false),
    secureOverride: signal(false),
    blur: () => undefined,
  });

  const kind = (fieldType: BaseFieldTypes): string => registry.resolve(field({ FieldType: fieldType })).kind;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [CMValidators, ...provideCriteriaGrid()] });
    registry = TestBed.inject(CriteriaFieldRegistry);
  });

  describe('resolve', () => {
    it('should treat Literal, Space and HTMLCode as non-editable literal rows', () => {
      expect(kind(BaseFieldTypes.Literal)).toBe('literal');
      expect(kind(BaseFieldTypes.Space)).toBe('literal');
      expect(kind(BaseFieldTypes.HTMLCode)).toBe('literal');
    });

    it('should map each editable family to its own response type', () => {
      expect(kind(BaseFieldTypes.WordProcessing)).toBe('comment');
      expect(kind(BaseFieldTypes.Comments)).toBe('comment');
      expect(kind(BaseFieldTypes.DateField)).toBe('date');
      expect(kind(BaseFieldTypes.TimeField)).toBe('time');
      expect(kind(BaseFieldTypes.CombinedDateTime)).toBe('datetime');
      expect(kind(BaseFieldTypes.SelectSingleFromLookup)).toBe('lookup');
      expect(kind(BaseFieldTypes.SingleProvider)).toBe('lookup');
      expect(kind(BaseFieldTypes.SingleEpisode)).toBe('lookup');
      expect(kind(BaseFieldTypes.SelectMultipleFromLookup)).toBe('multi');
      expect(kind(BaseFieldTypes.MultipleProviders)).toBe('multi');
      expect(kind(BaseFieldTypes.MultipleEpisodes)).toBe('multi');
      expect(kind(BaseFieldTypes.SelectSingleFromList)).toBe('list');
      expect(kind(BaseFieldTypes.YesNoNABlank)).toBe('yesno');
      expect(kind(BaseFieldTypes.CheckBox)).toBe('checkbox');
      expect(kind(BaseFieldTypes.Numeric)).toBe('numeric');
      expect(kind(BaseFieldTypes.NonNegitiveNumeric)).toBe('numeric');
      expect(kind(BaseFieldTypes.TextSingle)).toBe('text');
    });

    it('should fall back to unsupported for multi-value criteria with no inline editor', () => {
      expect(kind(BaseFieldTypes.SelectMultipleFromList)).toBe('unsupported');
      expect(kind(BaseFieldTypes.TextMultiple)).toBe('unsupported');
    });

    it('should not throw on a missing field', () => {
      expect(registry.resolve(null).kind).toBe('unsupported');
      expect(registry.resolve(undefined).kind).toBe('unsupported');
    });
  });

  describe('isMandatory', () => {
    it('should honour the criterion definition for an editable family', () => {
      expect(registry.isMandatory(field({ Mandatory: true }))).toBeTrue();
      expect(registry.isMandatory(field({ Mandatory: false }))).toBeFalse();
    });

    it('should never make a row mandatory when it has no editor to fill in', () => {
      expect(registry.isMandatory(field({ FieldType: BaseFieldTypes.Literal, Mandatory: true }))).toBeFalse();
      expect(registry.isMandatory(field({ FieldType: BaseFieldTypes.TextMultiple, Mandatory: true }))).toBeFalse();
    });
  });

  describe('encode', () => {
    it('should never persist a value for a literal row', () => {
      expect(registry.encode(field({ FieldType: BaseFieldTypes.Literal }), rowGroup({ Response: 'ignored' }))).toEqual(
        []
      );
    });

    it('should round-trip an unsupported criterion untouched instead of blanking it', () => {
      const values = [{ Name: 'server value', OID: 7 }];

      expect(registry.encode(field({ FieldType: BaseFieldTypes.TextMultiple, Values: values }), rowGroup())).toBe(
        values
      );
    });

    it('should always persist Y or N for a checkbox criterion', () => {
      const checkbox = field({ FieldType: BaseFieldTypes.CheckBox });

      expect(registry.encode(checkbox, rowGroup({ Response: true }))).toEqual([{ Name: 'Y', OID: 0 }]);
      expect(registry.encode(checkbox, rowGroup({ Response: false }))).toEqual([{ Name: 'N', OID: 0 }]);
    });

    it('should write the date and time halves of a CombinedDateTime as two elements', () => {
      const result = registry.encode(
        field({ FieldType: BaseFieldTypes.CombinedDateTime }),
        rowGroup({ Response: '2026-09-02', Response2: '10:15' })
      );

      expect(result).toEqual([
        { Name: '2026-09-02', OID: 0 },
        { Name: '10:15', OID: 0 },
      ]);
    });

    it('should write an EMPTY array for a CombinedDateTime with both halves blank', () => {
      expect(registry.encode(field({ FieldType: BaseFieldTypes.CombinedDateTime }), rowGroup())).toEqual([]);
    });

    it('should carry the OID for a lookup criterion', () => {
      const result = registry.encode(
        field({ FieldType: BaseFieldTypes.SelectSingleFromLookup }),
        rowGroup({ ResponseTerm: { Name: 'Smith,John', OID: 42 } })
      );

      expect(result).toEqual([{ Name: 'Smith,John', OID: 42 }]);
    });

    it('should write an EMPTY array for a lookup with nothing chosen', () => {
      const lookup = field({ FieldType: BaseFieldTypes.SelectSingleFromLookup });

      expect(registry.encode(lookup, rowGroup())).toEqual([]);
      expect(registry.encode(lookup, rowGroup({ ResponseTerm: { Name: '', OID: 0 } }))).toEqual([]);
    });

    it('should carry every chosen term of a multi criterion, in the order they were chosen', () => {
      const result = registry.encode(
        field({ FieldType: BaseFieldTypes.SelectMultipleFromLookup }),
        rowGroup({
          ResponseTerms: [
            { Name: 'One', OID: 1 },
            { Name: 'Two', OID: 2 },
          ],
        })
      );

      expect(result).toEqual([
        { Name: 'One', OID: 1 },
        { Name: 'Two', OID: 2 },
      ]);
    });

    it('should write an EMPTY array for a multi criterion with nothing chosen', () => {
      const multi = field({
        FieldType: BaseFieldTypes.SelectMultipleFromLookup,
        Values: [{ Name: 'Stale', OID: 9 }],
      });

      expect(registry.encode(multi, rowGroup())).toEqual([]);
      expect(registry.encode(multi, rowGroup({ ResponseTerms: [{ Name: '', OID: 0 }] }))).toEqual([]);
    });

    it('should persist the internal value of a list criterion as typed', () => {
      expect(
        registry.encode(field({ FieldType: BaseFieldTypes.SelectSingleFromList }), rowGroup({ Response: '2' }))
      ).toEqual([{ Name: '2', OID: 0 }]);
    });

    it('should encode a <blank> selection as no value at all, matching the legacy `<blank>` reset', () => {
      const naBlank = field({ FieldType: BaseFieldTypes.YesNoNABlank });

      expect(registry.encode(naBlank, rowGroup({ Response: BLANK_OPTION.key }))).toEqual([]);
      expect(registry.encode(naBlank, rowGroup({ Response: 'NA' }))).toEqual([{ Name: 'NA', OID: 0 }]);
    });

    it('should write an EMPTY array — not a blank element — for a blank scalar response', () => {
      expect(registry.encode(field({ FieldType: BaseFieldTypes.TextSingle }), rowGroup())).toEqual([]);
      expect(registry.encode(field({ FieldType: BaseFieldTypes.Numeric }), rowGroup({ Response: '' }))).toEqual([]);
    });
  });

  describe('buildRows', () => {
    const rows: Array<CriteriaGridRow> = [
      { Field: field({ FieldType: BaseFieldTypes.Literal, Label: 'Section A' }) },
      { Field: field({ Label: 'Free text', Mandatory: true }), HelpText: 'Explain', Provider: { Name: 'Dr', OID: 5 } },
      { Field: field({ FieldType: BaseFieldTypes.CombinedDateTime, Label: 'When' }) },
    ];

    it('should keep one built row per criterion, in server order', () => {
      const cells = registry.buildRows(rows, state());

      expect(cells.length).toBe(3);
      expect(cells.map((cell) => cell.index)).toEqual([0, 1, 2]);
      expect(cells.map((cell) => cell.label)).toEqual(['Section A', 'Free text', 'When']);
    });

    it('should key each row config by its POSITION, so the FormArray the host owns keeps its indexes', () => {
      const cells = registry.buildRows(rows, state());

      expect(cells.map((cell) => cell.config.key)).toEqual(['0', '1', '2']);
    });

    it('should give a literal row no editor, no provider and no mandatory marker', () => {
      const [literal] = registry.buildRows(rows, state());

      expect(literal.provider).toBeNull();
      expect(literal.mandatory).toBeFalse();
      expect(literal.rowClass).toContain('criteria-literal-row');
      expect(literal.model.Provider).toBeUndefined();
    });

    it('should give every editable row an editable Provider lookup seeded from the row', () => {
      const [, text] = registry.buildRows(rows, state());

      expect(text.provider?.key).toBe('Provider');
      expect(text.model.Provider).toEqual({ Name: 'Dr', OID: 5 });
      expect(text.mandatory).toBeTrue();
      expect(text.helpText).toBe('Explain');
    });

    it('should seed a Provider of null rather than a zero-OID term, so the lookup starts empty', () => {
      const [, , dateTime] = registry.buildRows(rows, state());

      expect(dateTime.model.Provider).toBeNull();
    });

    it('should expose both halves of a CombinedDateTime under one keyless composite cell', () => {
      const [, , dateTime] = registry.buildRows(rows, state());

      expect(dateTime.response.length).toBe(1);
      expect(dateTime.response[0].key).toBeUndefined();
      expect(dateTime.response[0].fieldGroup?.map((half) => half.key)).toEqual(['Response', 'Response2']);
    });

    it('should include the provider cell in the row config so Formly builds its control too', () => {
      const [, text] = registry.buildRows(rows, state());

      expect(text.config.fieldGroup?.map((cell) => cell.key)).toEqual(['Response', 'Provider']);
    });

    it('should disable every cell of a read-only criterion, and of any criterion in inquiry mode', () => {
      const [readOnly] = registry.buildRows([{ Field: field({ ReadOnly: true }) }], state());
      const [inquiry] = registry.buildRows([{ Field: field() }], state(true));

      expect(readOnly.response[0].props?.readonly).toBeTrue();
      expect(readOnly.response[0].props?.disabled).toBeTrue();
      expect(inquiry.response[0].props?.readonly).toBeFalse();
      expect(inquiry.response[0].props?.disabled).toBeTrue();
    });

    it('should not throw for a row with no criterion behind it', () => {
      expect(() => registry.buildRows([{}], state())).not.toThrow();
    });
  });

  describe('extensibility', () => {
    const customType: CriteriaFieldTypeDef = {
      kind: 'custom',
      matches: (f) => f?.FieldType === BaseFieldTypes.TextSingle,
      build: () => [],
      seed: () => ({}),
      encode: () => [{ Name: 'custom', OID: 0 }],
    };

    it('should resolve a consumer-supplied type BEFORE the built-ins, so a consumer can override one', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [CMValidators, ...provideCriteriaGrid(customType)],
      });
      const custom = TestBed.inject(CriteriaFieldRegistry);

      expect(custom.resolve(field({ FieldType: BaseFieldTypes.TextSingle })).kind).toBe('custom');
      expect(custom.resolve(field({ FieldType: BaseFieldTypes.DateField })).kind).toBe('date');
    });

    it('should let a type be registered on its own, without re-providing the registry', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [CMValidators, ...provideCriteriaGrid(), ...provideCriteriaFieldType(customType)],
      });
      const custom = TestBed.inject(CriteriaFieldRegistry);

      expect(custom.resolve(field({ FieldType: BaseFieldTypes.TextSingle })).kind).toBe('custom');
    });
  });
});
