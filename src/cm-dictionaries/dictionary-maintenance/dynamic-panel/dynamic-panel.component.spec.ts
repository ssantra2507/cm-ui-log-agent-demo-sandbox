import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, UntypedFormGroup, UntypedFormArray, UntypedFormControl, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DynamicPanelComponent } from './dynamic-panel.component';
import { DictMaintRenderField, buildPanelSections } from '../dictionary-maintenance.model';

describe('DynamicPanelComponent', () => {
  let component: DynamicPanelComponent;
  let fixture: ComponentFixture<DynamicPanelComponent>;
  let mockChangeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;
  let mockNgZone: any;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;

  const createMockRenderField = (overrides?: Partial<DictMaintRenderField>): DictMaintRenderField => ({
    index: 2,
    key: 'Field1',
    label: 'Test Label:',
    kind: 'text',
    field: {
      Label: 'Test Label',
      FieldWidth: 100,
      ReadOnly: false,
      Mandatory: false,
      Values: [{ Name: 'test value' }],
    } as any,
    hasControl: true,
    options: [],
    multi: undefined,
    checklistItems: undefined,
    gridItemKeys: undefined,
    gridSummaryKeys: undefined,
    gridSummaryHeaders: undefined,
    gridColumnLabels: undefined,
    structuredKey: undefined,
    gridExpandable: false,
    ...overrides,
  });

  beforeEach(async () => {
    mockChangeDetectorRef = jasmine.createSpyObj('ChangeDetectorRef', ['markForCheck']);
    mockNgZone = jasmine.createSpyObj('NgZone', ['runOutsideAngular', 'run']);
    mockNgZone.runOutsideAngular.and.callFake((fn: () => void) => fn());
    mockNgZone.run.and.callFake((fn: () => void) => fn());

    await TestBed.configureTestingModule({
      imports: [
        DynamicPanelComponent,
        CommonModule,
        ReactiveFormsModule,
        CmCoreModule,
        AlloyFormsModule,
      ],
      providers: [
        CMValidators,
        { provide: ChangeDetectorRef, useValue: mockChangeDetectorRef },
        { provide: BsModalService, useValue: (modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show'])) },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    // `CmCoreModule` registers a real `BsModalService` in the standalone component's own injector, which
    // would win over the providers entry above.
    TestBed.overrideProvider(BsModalService, { useValue: modalServiceSpy });
    await TestBed.compileComponents();

    fixture = TestBed.createComponent(DynamicPanelComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have empty renderFields by default', () => {
      expect(component.renderFields()).toEqual([]);
    });

    it('should have isInquiry false by default', () => {
      expect(component.isInquiry).toBe(false);
    });

    it('should have empty secureFields by default', () => {
      expect(component.secureFields).toEqual({});
    });

    it('should have commentOverride false by default', () => {
      expect(component.commentOverride).toBe(false);
    });

    it('should have layout as "rows" by default', () => {
      expect(component.layout).toBe('rows');
    });
  });

  describe('labelWidth', () => {
    it('should return null when layout is stacked', () => {
      component.layout = 'stacked';
      fixture.componentRef.setInput('renderFields', [
        createMockRenderField({ label: 'Very Long Label:' }),
      ]);
      expect(component.labelWidth).toBeNull();
    });

    it('should calculate width based on longest label in rows layout', () => {
      component.layout = 'rows';
      fixture.componentRef.setInput('renderFields', [
        createMockRenderField({ label: 'Short:' }),
        createMockRenderField({ label: 'Very Long Label:' }),
      ]);
      const width = component.labelWidth;
      expect(width).toContain('ch');
    });

    it('should use minimum width of 8ch', () => {
      component.layout = 'rows';
      fixture.componentRef.setInput('renderFields', [
        createMockRenderField({ label: 'A:' }),
      ]);
      expect(component.labelWidth).toContain('8');
    });
  });

  describe('isSecure', () => {
    it('should return true by default (fail closed)', () => {
      const field = createMockRenderField({ index: 0 });
      component.secureFields = {};
      expect(component.isSecure(field)).toBe(true);
    });

    it('should return false when secureFields explicitly marks field as not secure', () => {
      const field = createMockRenderField({ index: 0 });
      component.secureFields = { 0: false };
      expect(component.isSecure(field)).toBe(false);
    });

    it('should return true when secureFields marks field as secure', () => {
      const field = createMockRenderField({ index: 1 });
      component.secureFields = { 1: true };
      expect(component.isSecure(field)).toBe(true);
    });
  });

  describe('control', () => {
    it('should get control from form by renderField key', () => {
      const mockControl = new UntypedFormControl('test value');
      const mockForm = new UntypedFormGroup({ Field1: mockControl });
      component.theForm = mockForm;

      const field = createMockRenderField({ key: 'Field1' });
      const result = component.control(field);
      expect(result).toBe(mockControl);
    });

    it('should return null when form or control does not exist', () => {
      component.theForm = new UntypedFormGroup({});
      const field = createMockRenderField({ key: 'NonExistent' });
      const result = component.control(field);
      expect(result).toBeNull();
    });
  });

  describe('multiParentArray', () => {
    it('should return current control value if it exists and has length', () => {
      const multiData = [{ name: 'item1' }, { name: 'item2' }];
      const mockControl = new UntypedFormControl(multiData);
      const mockForm = new UntypedFormGroup({ Field1: mockControl });
      component.theForm = mockForm;

      const field = createMockRenderField({
        key: 'Field1',
        multi: { rows: [], nameKey: 'Name', valueKey: 'Value', template: {} },
      });
      const result = component.multiParentArray(field);
      expect(result).toEqual(multiData);
    });

    it('should fall back to renderField multi rows if control value is empty', () => {
      const multiRows = [{ name: 'fallback1' }];
      const mockControl = new UntypedFormControl([]);
      const mockForm = new UntypedFormGroup({ Field1: mockControl });
      component.theForm = mockForm;

      const field = createMockRenderField({
        key: 'Field1',
        multi: { rows: multiRows, nameKey: 'Name', valueKey: 'Value', template: {} },
      });
      const result = component.multiParentArray(field);
      expect(result).toEqual(multiRows);
    });

    it('should return empty array if no data available', () => {
      const mockControl = new UntypedFormControl(null);
      const mockForm = new UntypedFormGroup({ Field1: mockControl });
      component.theForm = mockForm;

      const field = createMockRenderField({
        key: 'Field1',
        multi: { rows: [], nameKey: 'Name', valueKey: 'Value', template: {} },
      });
      const result = component.multiParentArray(field);
      expect(result).toEqual([]);
    });
  });

  describe('validationError', () => {
    it('should return validation error message for invalid control', () => {
      const mockControl = new UntypedFormControl(null, { validators: [] });
      mockControl.setErrors({ required: true });
      mockControl.markAsTouched();

      spyOn(Utilities, 'validationError').and.returnValue('Field is required');
      const result = component.validationError(mockControl, 'Test Field');
      expect(result).toBe('Field is required');
    });

    it('should pass true as third parameter to Utilities.validationError', () => {
      const mockControl = new UntypedFormControl();
      spyOn(Utilities, 'validationError').and.returnValue('Error');
      component.validationError(mockControl, 'Test');
      expect(Utilities.validationError).toHaveBeenCalledWith(mockControl, 'Test', true);
    });
  });

  describe('multiRowError', () => {
    it('should return error message for first invalid row', () => {
      const invalidControl = new UntypedFormControl('');
      invalidControl.setErrors({ required: true });
      invalidControl.markAsDirty();

      const validControl = new UntypedFormControl('valid');
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({ Name: invalidControl }),
        new UntypedFormGroup({ Name: validControl }),
      ]);
      const mockForm = new UntypedFormGroup({ Field1: formArray });
      component.theForm = mockForm;

      spyOn(Utilities, 'validationError').and.returnValue('Name is required');
      const field = createMockRenderField({
        key: 'Field1',
        multi: { nameKey: 'Name', valueKey: 'Value', template: {}, rows: [] },
      });
      const result = component.multiRowError(field);
      expect(result).toBe('Name is required');
    });

    it('should return empty string if no errors in rows', () => {
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({ Name: new UntypedFormControl('valid1') }),
        new UntypedFormGroup({ Name: new UntypedFormControl('valid2') }),
      ]);
      const mockForm = new UntypedFormGroup({ Field1: formArray });
      component.theForm = mockForm;

      const field = createMockRenderField({
        key: 'Field1',
        multi: { nameKey: 'Name', valueKey: 'Value', template: {}, rows: [] },
      });
      const result = component.multiRowError(field);
      expect(result).toBe('');
    });
  });

  describe('textMultiRowError', () => {
    it('should check errors in textmulti value column', () => {
      const invalidControl = new UntypedFormControl('');
      invalidControl.setErrors({ required: true });
      invalidControl.markAsDirty();

      const formArray = new UntypedFormArray([
        new UntypedFormGroup({ Value: invalidControl }),
      ]);
      const mockForm = new UntypedFormGroup({ Field1: formArray });
      component.theForm = mockForm;

      spyOn(Utilities, 'validationError').and.returnValue('Value is required');
      const field = createMockRenderField({
        key: 'Field1',
        multi: { valueKey: 'Value', nameKey: 'Name', template: {}, rows: [] },
      });
      const result = component.textMultiRowError(field);
      expect(result).toBe('Value is required');
    });
  });

  describe('onDropdownChange', () => {
    it('should update control value with event detail', () => {
      const mockControl = new UntypedFormControl('');
      const mockForm = new UntypedFormGroup({ Field1: mockControl });
      component.theForm = mockForm;

      const field = createMockRenderField({ key: 'Field1' });
      const customEvent = new CustomEvent('change', { detail: 'new value' });
      component.onDropdownChange(field, customEvent);

      expect(mockControl.value).toBe('new value');
    });

    it('should mark control as dirty', () => {
      const mockControl = new UntypedFormControl('');
      const mockForm = new UntypedFormGroup({ Field1: mockControl });
      component.theForm = mockForm;

      const field = createMockRenderField({ key: 'Field1' });
      const customEvent = new CustomEvent('change', { detail: 'value' });
      component.onDropdownChange(field, customEvent);

      expect(mockControl.dirty).toBe(true);
    });

    it('should set empty string if event detail is missing', () => {
      const mockControl = new UntypedFormControl('old');
      const mockForm = new UntypedFormGroup({ Field1: mockControl });
      component.theForm = mockForm;

      const field = createMockRenderField({ key: 'Field1' });
      const customEvent = new CustomEvent('change', { detail: undefined });
      component.onDropdownChange(field, customEvent);

      expect(mockControl.value).toBe('');
    });
  });

  describe('dictionaryName', () => {
    it('should return dictionary key for a valid dictionary ID', () => {
      const field = createMockRenderField({
        field: { Dictionary: 'ServiceRegion_517' } as any,
      });
      const result = component.dictionaryName(field);
      expect(result).toBeTruthy();
    });

    it('should return empty string if dictionary name is not valid', () => {
      const field = createMockRenderField({
        field: { Dictionary: undefined } as any,
      });
      const result = component.dictionaryName(field);
      expect(result).toBe('');
    });
  });

  describe('getNumericFieldMaxlength', () => {
    it('should return 8 for Agency bed count fields', () => {
      const field = createMockRenderField({ structuredKey: 'TotalBeds' });
      expect(component.getNumericFieldMaxlength(field)).toBe(8);
    });

    it('should return 2 for Privacy minimum character fields', () => {
      const field = createMockRenderField({
        structuredKey: 'MinCharsForLastnameLookup',
      });
      expect(component.getNumericFieldMaxlength(field)).toBe(2);
    });

    it('should return field width if available', () => {
      const field = createMockRenderField({
        structuredKey: 'SomeField',
        field: { FieldWidth: 50 } as any,
      });
      expect(component.getNumericFieldMaxlength(field)).toBe(50);
    });

    it('should return null if no specific restriction', () => {
      const field = createMockRenderField({
        structuredKey: 'GenericField',
        field: {} as any,
      });
      expect(component.getNumericFieldMaxlength(field)).toBeNull();
    });
  });

  describe('isFullRow', () => {
    it('should identify full row fields', () => {
      const field = createMockRenderField();
      const result = component.isFullRow(field);
      expect(typeof result).toBe('boolean');
    });
  });

  describe('arrayFor', () => {
    it('should get FormArray for grid field', () => {
      const formArray = new UntypedFormArray([]);
      const mockForm = new UntypedFormGroup({ Grid1: formArray });
      component.theForm = mockForm;

      const field = createMockRenderField({ key: 'Grid1', kind: 'grid' });
      const result = component.arrayFor(field);
      expect(result).toBe(formArray);
    });
  });

  describe('gridHeaderTitle', () => {
    it('should return grid title with row count', () => {
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({ Name: new UntypedFormControl('item1') }),
        new UntypedFormGroup({ Name: new UntypedFormControl('item2') }),
      ]);
      const mockForm = new UntypedFormGroup({ Grid1: formArray });
      component.theForm = mockForm;

      const field = createMockRenderField({
        key: 'Grid1',
        label: 'Items:',
        kind: 'grid',
      });
      const result = component.gridHeaderTitle(field);
      expect(result).toBe('Items (2)');
    });

    it('should handle label with trailing colon', () => {
      const formArray = new UntypedFormArray([]);
      const mockForm = new UntypedFormGroup({ Grid1: formArray });
      component.theForm = mockForm;

      const field = createMockRenderField({
        key: 'Grid1',
        label: 'My Grid:',
      });
      const result = component.gridHeaderTitle(field);
      expect(result).toContain('My Grid (0)');
    });
  });

  describe('checklistControl', () => {
    it('should get control at index in checklist array', () => {
      const control0 = new UntypedFormControl(false);
      const control1 = new UntypedFormControl(true);
      const formArray = new UntypedFormArray([control0, control1]);
      const mockForm = new UntypedFormGroup({ Checklist: formArray });
      component.theForm = mockForm;

      const field = createMockRenderField({ key: 'Checklist' });
      expect(component.checklistControl(field, 0)).toBe(control0);
      expect(component.checklistControl(field, 1)).toBe(control1);
    });
  });

  describe('checklistBranchLabel', () => {
    it('should remove trailing colon and "block list"', () => {
      const field = createMockRenderField({
        label: 'Care Management Block List:',
      });
      const result = component.checklistBranchLabel(field);
      expect(result).toBe('Care Management');
    });

    it('should handle case insensitivity', () => {
      const field = createMockRenderField({
        label: 'CARE MANAGEMENT BLOCK LIST:',
      });
      const result = component.checklistBranchLabel(field);
      expect(result).toContain('CARE MANAGEMENT');
    });
  });

  describe('showChecklistBlockHeading', () => {
    it('should return true for Care Management Block List', () => {
      const field = createMockRenderField({
        label: 'Care Management Block List:',
      });
      expect(component.showChecklistBlockHeading(field)).toBe(true);
    });

    it('should return false for other checklist fields', () => {
      const field = createMockRenderField({
        label: 'Other Checklist:',
      });
      expect(component.showChecklistBlockHeading(field)).toBe(false);
    });
  });

  describe('expandedGridIndices', () => {
    it('should return empty array by default', () => {
      const field = createMockRenderField();
      expect(component.expandedGridIndices(field)).toEqual([]);
    });
  });

  describe('toggleGridRow', () => {
    it('should add index to expanded rows', () => {
      const field = createMockRenderField({ key: 'Grid1' });
      component.toggleGridRow(field, 0);
      expect(component.expandedGridIndices(field)).toContain(0);
    });

    it('should remove index if already expanded', () => {
      const field = createMockRenderField({ key: 'Grid1' });
      component.toggleGridRow(field, 0);
      component.toggleGridRow(field, 0);
      expect(component.expandedGridIndices(field)).not.toContain(0);
    });
  });

  describe('addGridRow', () => {
    it('should add new row to grid FormArray', () => {
      const field = createMockRenderField({
        key: 'Grid1',
        kind: 'grid',
        gridItemKeys: [{ key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false }],
      });
      const formArray = new UntypedFormArray([]);
      const mockForm = new UntypedFormGroup({ Grid1: formArray });
      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [field]);

      component.addGridRow(field);
      expect(formArray.length).toBe(1);
    });

    it('should expand newly added row for expandable grid', () => {
      const field = createMockRenderField({
        key: 'Grid1',
        kind: 'grid',
        gridExpandable: true,
        gridItemKeys: [{ key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false }],
      });
      const formArray = new UntypedFormArray([]);
      const mockForm = new UntypedFormGroup({ Grid1: formArray });
      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [field]);

      component.addGridRow(field);
      expect(component.expandedGridIndices(field)).toContain(0);
    });

    it('should NOT process VersionItems logic for non-VersionItems fields', () => {
      const field = createMockRenderField({
        key: 'RegularGrid',
        kind: 'grid',
        structuredKey: 'RegularField',
        gridItemKeys: [{ key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false }],
      });
      const formArray = new UntypedFormArray([]);
      const mockForm = new UntypedFormGroup({ RegularGrid: formArray });
      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [field]);

      component.addGridRow(field);
      expect(formArray.length).toBe(1);
      // New row should not have Dictionary field set by VersionItems logic
      const newRow = formArray.at(0) as UntypedFormGroup;
      expect(newRow.get('Dictionary')).toBeNull();
    });

    it('should process VersionItems when structuredKey is VersionItems', () => {
      const versionField = createMockRenderField({
        key: 'VersionItems',
        kind: 'grid',
        structuredKey: 'VersionItems',
        gridItemKeys: [
          { key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false },
          { key: 'Dictionary', lookupDictionary: undefined, hidden: false, isTerm: false },
        ],
      });

      const versionedDictField = createMockRenderField({
        key: 'VersionedDictionaries',
        structuredKey: 'VersionedDictionaries',
        kind: 'lookupmulti',
      });

      const versionItemsArray = new UntypedFormArray([]);
      const versionedDictArray = new UntypedFormArray([
        new UntypedFormGroup({
          VersionedDictionaries: new UntypedFormControl({ OID: 1, Name: 'Dict1' }),
        }),
      ]);

      const mockForm = new UntypedFormGroup({
        VersionItems: versionItemsArray,
        VersionedDictionaries: versionedDictArray,
      });

      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [versionField, versionedDictField]);

      component.addGridRow(versionField);

      expect(versionItemsArray.length).toBe(1);
      const newRow = versionItemsArray.at(0) as UntypedFormGroup;
      expect(newRow.get('Dictionary')?.value).toEqual({ OID: 1, Name: 'Dict1' });
    });

    it('should set Dictionary value to first versionedDictRows entry', () => {
      const versionField = createMockRenderField({
        key: 'VersionItems',
        kind: 'grid',
        structuredKey: 'VersionItems',
        gridItemKeys: [
          { key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false },
          { key: 'Dictionary', lookupDictionary: undefined, hidden: false, isTerm: false },
        ],
      });

      const versionedDictField = createMockRenderField({
        key: 'VersionedDictionaries',
        structuredKey: 'VersionedDictionaries',
        kind: 'lookupmulti',
      });

      const dictEntry1 = { OID: 1, Name: 'Dict1' };
      const dictEntry2 = { OID: 2, Name: 'Dict2' };

      const versionItemsArray = new UntypedFormArray([]);
      const versionedDictArray = new UntypedFormArray([
        new UntypedFormGroup({ VersionedDictionaries: new UntypedFormControl(dictEntry1) }),
        new UntypedFormGroup({ VersionedDictionaries: new UntypedFormControl(dictEntry2) }),
      ]);

      const mockForm = new UntypedFormGroup({
        VersionItems: versionItemsArray,
        VersionedDictionaries: versionedDictArray,
      });

      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [versionField, versionedDictField]);

      component.addGridRow(versionField);

      const newRow = versionItemsArray.at(0) as UntypedFormGroup;
      expect(newRow.get('Dictionary')?.value).toEqual(dictEntry1);
    });

    it('should still add a Version Items row when the screen has no VersionedDictionaries field', () => {
      const versionField = createMockRenderField({
        key: 'VersionItems',
        kind: 'grid',
        structuredKey: 'VersionItems',
        gridItemKeys: [{ key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false }],
      });

      const versionItemsArray = new UntypedFormArray([]);
      const mockForm = new UntypedFormGroup({ VersionItems: versionItemsArray });

      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [versionField]);

      component.addGridRow(versionField);

      expect(versionItemsArray.length).toBe(1);
    });

    it('should not add a Version Items row while Versioned Dictionary is empty', () => {
      const versionField = createMockRenderField({
        key: 'VersionItems',
        kind: 'grid',
        structuredKey: 'VersionItems',
        gridItemKeys: [{ key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false }],
      });

      const versionedDictField = createMockRenderField({
        key: 'VersionedDictionaries',
        structuredKey: 'VersionedDictionaries',
        kind: 'lookupmulti',
      });

      const versionItemsArray = new UntypedFormArray([]);
      const versionedDictArray = new UntypedFormArray([]);

      const mockForm = new UntypedFormGroup({
        VersionItems: versionItemsArray,
        VersionedDictionaries: versionedDictArray,
      });

      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [versionField, versionedDictField]);

      component.addGridRow(versionField);

      expect(versionItemsArray.length).toBe(0);
    });

    it('should patch Dictionary value correctly', () => {
      const versionField = createMockRenderField({
        key: 'VersionItems',
        kind: 'grid',
        structuredKey: 'VersionItems',
        gridItemKeys: [
          { key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false },
          { key: 'Dictionary', lookupDictionary: undefined, hidden: false, isTerm: false },
        ],
      });

      const versionedDictField = createMockRenderField({
        key: 'VersionedDictionaries',
        structuredKey: 'VersionedDictionaries',
        kind: 'lookupmulti',
      });

      const dictEntry = { OID: 1, Name: 'Dict1' };
      const versionItemsArray = new UntypedFormArray([]);
      const versionedDictArray = new UntypedFormArray([
        new UntypedFormGroup({ VersionedDictionaries: new UntypedFormControl(dictEntry) }),
      ]);

      const mockForm = new UntypedFormGroup({
        VersionItems: versionItemsArray,
        VersionedDictionaries: versionedDictArray,
      });

      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [versionField, versionedDictField]);

      component.addGridRow(versionField);

      expect(versionItemsArray.length).toBe(1);
      const newRow = versionItemsArray.at(0) as UntypedFormGroup;
      expect(newRow.get('Dictionary')?.value).toEqual(dictEntry);
    });

    it('should not add a Version Items row while the only Versioned Dictionary row has no term', () => {
      const versionField = createMockRenderField({
        key: 'VersionItems',
        kind: 'grid',
        structuredKey: 'VersionItems',
        gridItemKeys: [{ key: 'Name', lookupDictionary: undefined, hidden: false, isTerm: false }],
      });

      const versionedDictField = createMockRenderField({
        key: 'VersionedDictionaries',
        structuredKey: 'VersionedDictionaries',
        kind: 'lookupmulti',
      });

      const versionItemsArray = new UntypedFormArray([]);
      const versionedDictArray = new UntypedFormArray([
        new UntypedFormGroup({ VersionedDictionaries: new UntypedFormControl(null) }),
      ]);

      const mockForm = new UntypedFormGroup({
        VersionItems: versionItemsArray,
        VersionedDictionaries: versionedDictArray,
      });

      component.theForm = mockForm;
      fixture.componentRef.setInput('renderFields', [versionField, versionedDictField]);

      component.addGridRow(versionField);

      expect(versionItemsArray.length).toBe(0);
    });
  });

  describe('cannotAddGridRow', () => {
    const versionedDictField = createMockRenderField({
      key: 'VersionedDictionaries',
      structuredKey: 'VersionedDictionaries',
      kind: 'lookupmulti',
    });
    const versionField = createMockRenderField({
      key: 'VersionItems',
      kind: 'grid',
      structuredKey: 'VersionItems',
      gridItemKeys: [{ key: 'Version', isTerm: true } as any, { key: 'Dictionary', isTerm: true } as any],
    });
    const versionRow = (Version: unknown) =>
      new UntypedFormGroup({ Version: new UntypedFormControl(Version), Dictionary: new UntypedFormControl({ OID: 1 }) });

    const setUpVersionItems = (dictionaries: unknown[], rows: UntypedFormGroup[]) => {
      component.theForm = new UntypedFormGroup({
        VersionItems: new UntypedFormArray(rows),
        VersionedDictionaries: new UntypedFormArray(
          dictionaries.map((value) => new UntypedFormGroup({ VersionedDictionaries: new UntypedFormControl(value) }))
        ),
      });
      fixture.componentRef.setInput('renderFields', [versionField, versionedDictField]);
    };

    it('should block Add when the grid has no FormArray', () => {
      component.theForm = new UntypedFormGroup({});
      expect(component.cannotAddGridRow(createMockRenderField({ key: 'Missing', kind: 'grid' }))).toBe(true);
    });

    it('should block Add on any grid while a row is invalid', () => {
      const field = createMockRenderField({ key: 'Grid1', kind: 'grid' });
      const cell = new UntypedFormControl('', Validators.required);
      component.theForm = new UntypedFormGroup({ Grid1: new UntypedFormArray([new UntypedFormGroup({ Name: cell })]) });
      expect(component.cannotAddGridRow(field)).toBe(true);

      cell.setValue('filled');
      expect(component.cannotAddGridRow(field)).toBe(false);
    });

    it('should block Add on any grid while the grid has its own cross-row error', () => {
      const field = createMockRenderField({ key: 'Grid1', kind: 'grid' });
      const array = new UntypedFormArray([], () => ({ gridError: true }));
      component.theForm = new UntypedFormGroup({ Grid1: array });
      expect(component.cannotAddGridRow(field)).toBe(true);
    });

    it('should block Version Items Add while no Versioned Dictionary is picked', () => {
      setUpVersionItems([], []);
      expect(component.cannotAddGridRow(versionField)).toBe(true);

      setUpVersionItems([null], []);
      expect(component.cannotAddGridRow(versionField)).toBe(true);
    });

    it('should allow Version Items Add once a Versioned Dictionary is picked and every row has a Version', () => {
      setUpVersionItems([{ OID: 1, Name: 'DRG' }], [versionRow({ OID: 10, Name: 'v1' })]);
      expect(component.cannotAddGridRow(versionField)).toBe(false);
    });

    it('should block Version Items Add while a row has an empty Version', () => {
      setUpVersionItems([{ OID: 1, Name: 'DRG' }], [versionRow({ OID: 10, Name: 'v1' }), versionRow(null)]);
      expect(component.cannotAddGridRow(versionField)).toBe(true);
    });

    it('should block Base Rate Add while a row has an empty Facility', () => {
      const field = createMockRenderField({
        key: 'BaseRateGrid',
        kind: 'grid',
        structuredKey: 'BaseRate',
        gridItemKeys: [{ key: 'Facility', isTerm: true } as any, { key: 'BaseRate', isTerm: false, kind: 'numeric' } as any],
      });
      const facility = new UntypedFormControl('');
      component.theForm = new UntypedFormGroup({
        BaseRateGrid: new UntypedFormArray([new UntypedFormGroup({ Facility: facility, BaseRate: new UntypedFormControl('2') })]),
      });
      expect(component.cannotAddGridRow(field)).toBe(true);

      facility.setValue({ OID: 5, Name: 'Gladden Hospital' });
      expect(component.cannotAddGridRow(field)).toBe(false);
    });

    it('should not treat a column the grid does not carry as missing', () => {
      const field = createMockRenderField({
        key: 'BaseRateGrid',
        kind: 'grid',
        structuredKey: 'BaseRate',
        gridItemKeys: [{ key: 'BaseRate', isTerm: false, kind: 'numeric' } as any],
      });
      component.theForm = new UntypedFormGroup({
        BaseRateGrid: new UntypedFormArray([new UntypedFormGroup({ BaseRate: new UntypedFormControl('2') })]),
      });
      expect(component.cannotAddGridRow(field)).toBe(false);
    });

    it('should allow Version Items Add when the screen has no VersionedDictionaries field', () => {
      component.theForm = new UntypedFormGroup({ VersionItems: new UntypedFormArray([]) });
      fixture.componentRef.setInput('renderFields', [versionField]);
      expect(component.cannotAddGridRow(versionField)).toBe(false);
    });
  });

  describe('blockedGridAdds', () => {
    const gridField = createMockRenderField({ key: 'Grid1', kind: 'grid' });

    it('should re-evaluate when a value is written to the form from outside the panel', () => {
      const cell = new UntypedFormControl('', Validators.required);
      component.theForm = new UntypedFormGroup({ Grid1: new UntypedFormArray([new UntypedFormGroup({ Name: cell })]) });
      fixture.componentRef.setInput('renderFields', [gridField]);
      expect(component.blockedGridAdds().has('Grid1')).toBe(true);

      cell.setValue('picked in a modal');
      expect(component.blockedGridAdds().has('Grid1')).toBe(false);
    });

    it('should not hand back a new result when nothing blocked changed', () => {
      const cell = new UntypedFormControl('a');
      component.theForm = new UntypedFormGroup({ Grid1: new UntypedFormArray([new UntypedFormGroup({ Name: cell })]) });
      fixture.componentRef.setInput('renderFields', [gridField]);
      const first = component.blockedGridAdds();

      cell.setValue('b');
      expect(component.blockedGridAdds()).toBe(first);
    });
  });

  describe('removeGridRow', () => {
    it('should remove row at specified index', () => {
      const field = createMockRenderField({ key: 'Grid1' });
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({ Name: new UntypedFormControl('item1') }),
        new UntypedFormGroup({ Name: new UntypedFormControl('item2') }),
      ]);
      const mockForm = new UntypedFormGroup({ Grid1: formArray });
      component.theForm = mockForm;

      component.removeGridRow(field, 0);
      expect(formArray.length).toBe(1);
      expect(formArray.at(0).get('Name')?.value).toBe('item2');
    });

    it('should adjust expanded indices after removal', () => {
      const field = createMockRenderField({ key: 'Grid1', gridExpandable: true });
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({}),
        new UntypedFormGroup({}),
      ]);
      const mockForm = new UntypedFormGroup({ Grid1: formArray });
      component.theForm = mockForm;

      component.toggleGridRow(field, 0);
      component.toggleGridRow(field, 1);
      component.removeGridRow(field, 0);

      expect(component.expandedGridIndices(field)).toContain(0);
      expect(component.expandedGridIndices(field)).not.toContain(1);
    });
  });

  describe('onMultiLookupChanged', () => {
    const versionedDictField = createMockRenderField({
      key: 'VersionedDictionaries',
      structuredKey: 'VersionedDictionaries',
      kind: 'lookupmulti',
    });
    const versionField = createMockRenderField({
      key: 'VersionItems',
      kind: 'grid',
      structuredKey: 'VersionItems',
      gridExpandable: true,
      gridItemKeys: [{ key: 'Version', isTerm: true } as any, { key: 'Dictionary', isTerm: true } as any],
    });
    const versionRow = (dictionary: unknown, version: string) =>
      new UntypedFormGroup({
        Version: new UntypedFormControl({ OID: version, Name: version }),
        Dictionary: new UntypedFormControl(dictionary),
      });
    let dictArray: UntypedFormArray;
    let itemsArray: UntypedFormArray;

    const setUp = (dictionaries: unknown[], rows: UntypedFormGroup[], fields = [versionField, versionedDictField]) => {
      dictArray = new UntypedFormArray(
        dictionaries.map((value) => new UntypedFormGroup({ VersionedDictionaries: new UntypedFormControl(value) }))
      );
      itemsArray = new UntypedFormArray(rows);
      component.theForm = new UntypedFormGroup({ VersionItems: itemsArray, VersionedDictionaries: dictArray });
      fixture.componentRef.setInput('renderFields', fields);
    };
    const versionNames = (): string[] => itemsArray.controls.map((row) => row.get('Version')?.value?.Name);

    it('should remove the Version Items of a dictionary no longer in the Versioned Dictionary list', () => {
      setUp(
        [{ OID: 1, Name: 'DRG' }, { OID: 2, Name: 'APC' }],
        [versionRow({ OID: 1 }, 'v1'), versionRow({ OID: 2 }, 'a1'), versionRow({ OID: 1 }, 'v2')]
      );
      dictArray.removeAt(0);

      component.onMultiLookupChanged(versionedDictField);

      expect(versionNames()).toEqual(['a1']);
      expect(itemsArray.dirty).toBe(true);
    });

    it('should remove every Version Item when the only dictionary is cleared', () => {
      setUp([{ OID: 1, Name: 'DRG' }], [versionRow({ OID: 1 }, 'v1'), versionRow({ OID: 1 }, 'v2')]);
      dictArray.at(0).get('VersionedDictionaries')?.setValue('');

      component.onMultiLookupChanged(versionedDictField);

      expect(itemsArray.length).toBe(0);
    });

    it('should match a freshly picked string OID against a loaded numeric one', () => {
      setUp([{ OID: '1', Name: 'DRG' }], [versionRow({ OID: 1 }, 'v1')]);

      component.onMultiLookupChanged(versionedDictField);

      expect(versionNames()).toEqual(['v1']);
      expect(itemsArray.dirty).toBe(false);
    });

    it('should leave rows with no Dictionary alone', () => {
      setUp([], [versionRow(null, 'v1'), versionRow({ OID: '' }, 'v2')]);

      component.onMultiLookupChanged(versionedDictField);

      expect(versionNames()).toEqual(['v1', 'v2']);
    });

    it('should keep expanded row indices in step with the removed rows', () => {
      setUp([{ OID: 2, Name: 'APC' }], [versionRow({ OID: 1 }, 'v1'), versionRow({ OID: 2 }, 'a1')]);
      component.toggleGridRow(versionField, 1);

      component.onMultiLookupChanged(versionedDictField);

      expect(component.expandedGridIndices(versionField)).toEqual([0]);
    });

    it('should ignore changes from any other lookupmulti field', () => {
      setUp([], [versionRow({ OID: 1 }, 'v1')]);

      component.onMultiLookupChanged(createMockRenderField({ key: 'Region', kind: 'lookupmulti', structuredKey: 'Region' }));

      expect(itemsArray.length).toBe(1);
    });

    it('should keep every Version Item when the Versioned Dictionary FormArray is missing', () => {
      itemsArray = new UntypedFormArray([versionRow({ OID: 1 }, 'v1'), versionRow({ OID: 2 }, 'a1')]);
      component.theForm = new UntypedFormGroup({ VersionItems: itemsArray });
      fixture.componentRef.setInput('renderFields', [versionField, versionedDictField]);

      component.onMultiLookupChanged(versionedDictField);

      expect(versionNames()).toEqual(['v1', 'a1']);
    });

    it('should do nothing when the screen has no Version Items grid', () => {
      setUp([], [versionRow({ OID: 1 }, 'v1')], [versionedDictField]);

      expect(() => component.onMultiLookupChanged(versionedDictField)).not.toThrow();
      expect(itemsArray.length).toBe(1);
    });
  });

  describe('rowErrors', () => {
    it('should return error message for dateRangeInvalid', () => {
      const row = new UntypedFormGroup({});
      row.setErrors({ dateRangeInvalid: 'End date must be after start date' });
      expect(component.rowErrors(row)).toBe('End date must be after start date');
    });

    it('should return null if no errors', () => {
      const row = new UntypedFormGroup({});
      expect(component.rowErrors(row)).toBeNull();
    });
  });

  describe('isEndDateKey', () => {
    it('should identify end date columns', () => {
      const itemKey = { key: 'EndDate' } as any;
      expect(component.isEndDateKey(itemKey)).toBe(true);
    });

    it('should handle case insensitivity', () => {
      const itemKey = { key: 'end date' } as any;
      expect(component.isEndDateKey(itemKey)).toBe(true);
    });

    it('should return false for non-end-date fields', () => {
      const itemKey = { key: 'StartDate' } as any;
      expect(component.isEndDateKey(itemKey)).toBe(false);
    });
  });

  describe('visibleGridItemKeys', () => {
    it('should filter out hidden columns', () => {
      const field = createMockRenderField({
        gridItemKeys: [
          { key: 'Name', hidden: false },
          { key: 'Secret', hidden: true },
          { key: 'Code', hidden: false },
        ] as any,
      });
      const result = component.visibleGridItemKeys(field);
      expect(result.length).toBe(2);
      expect(result.some((k) => k.key === 'Secret')).toBe(false);
    });
  });

  describe('onGridDropdownChange', () => {
    it('should update grid cell control value with event detail', () => {
      const control = new UntypedFormControl('');
      const row = new UntypedFormGroup({ Name: control });
      const customEvent = new CustomEvent('change', { detail: 'new value' });

      component.onGridDropdownChange(row, 'Name', customEvent);

      expect(control.value).toBe('new value');
    });

    it('should mark control as dirty', () => {
      const control = new UntypedFormControl('');
      const row = new UntypedFormGroup({ Name: control });
      const customEvent = new CustomEvent('change', { detail: 'value' });

      component.onGridDropdownChange(row, 'Name', customEvent);

      expect(control.dirty).toBe(true);
    });

    it('should set empty string if event detail is missing', () => {
      const control = new UntypedFormControl('old');
      const row = new UntypedFormGroup({ Name: control });
      const customEvent = new CustomEvent('change', { detail: undefined });

      component.onGridDropdownChange(row, 'Name', customEvent);

      expect(control.value).toBe('');
    });
  });

  describe('gridColumnDictionaryName', () => {
    it('should return dictionary name for valid lookup dictionary', () => {
      const itemKey = { key: 'Code', lookupDictionary: 'ServiceRegion_517', hidden: false, isTerm: false } as any;
      const result = component.gridColumnDictionaryName(itemKey);
      expect(typeof result).toBe('string');
    });

    it('should return empty string when no lookup dictionary', () => {
      const itemKey = { key: 'Code', lookupDictionary: undefined, hidden: false, isTerm: false } as any;
      const result = component.gridColumnDictionaryName(itemKey);
      expect(result).toBe('');
    });

    it('should return empty string for invalid lookup dictionary', () => {
      const itemKey = { key: 'Code', lookupDictionary: 'INVALID_999', hidden: false, isTerm: false } as any;
      const result = component.gridColumnDictionaryName(itemKey);
      expect(result).toBe('');
    });
  });

  describe('gridCellLabel', () => {
    it('should return label from gridSummaryHeaders when available', () => {
      const itemKey = { key: 'Code', hidden: false, isTerm: false } as any;
      const field = createMockRenderField({
        gridSummaryKeys: ['Code', 'Name'],
        gridSummaryHeaders: ['Identifier', 'Description'],
      });

      const result = component.gridCellLabel(field, itemKey);
      expect(result).toBe('Identifier');
    });

    it('should return label from gridColumnLabels as fallback', () => {
      const itemKey = { key: 'Code', hidden: false, isTerm: false } as any;
      const field = createMockRenderField({
        gridColumnLabels: { Code: 'Item Code' },
      });

      const result = component.gridCellLabel(field, itemKey);
      expect(result).toBe('Item Code');
    });

    it('should return key when no label found', () => {
      const itemKey = { key: 'UnknownField', hidden: false, isTerm: false } as any;
      const field = createMockRenderField({});

      const result = component.gridCellLabel(field, itemKey);
      expect(result).toBe('UnknownField');
    });
  });

  describe('gridCellControl', () => {
    it('should get form control from row by key', () => {
      const control = new UntypedFormControl('value');
      const row = new UntypedFormGroup({ Name: control });

      const result = component.gridCellControl(row, 'Name');
      expect(result).toBe(control);
    });

    it('should return null for non-existent key', () => {
      const row = new UntypedFormGroup({ Name: new UntypedFormControl('value') });

      const result = component.gridCellControl(row, 'NonExistent');
      expect(result).toBeNull();
    });
  });

  describe('checklistTreeLinks', () => {
    it('should return cached links if available', () => {
      const items = [{ label: 'Item 1', group: 'Group 1', checked: false }];
      const field = createMockRenderField({
        key: 'checklist1',
        checklistItems: items,
      });

      const mockControl = new UntypedFormControl([false]);
      const mockForm = new UntypedFormGroup({ checklist1: mockControl });
      component.theForm = mockForm;

      const result1 = component.checklistTreeLinks(field);
      const result2 = component.checklistTreeLinks(field);

      expect(result1).toBe(result2);
    });

    it('should rebuild tree if items reference changes', () => {
      const items1 = [{ label: 'Item 1', group: 'Group 1', checked: false }];
      const items2 = [{ label: 'Item 2', group: 'Group 2', checked: false }];

      const field1 = createMockRenderField({
        key: 'checklist1',
        checklistItems: items1,
      });

      const field2 = createMockRenderField({
        key: 'checklist1',
        checklistItems: items2,
      });

      const mockControl = new UntypedFormControl([false, false]);
      const mockForm = new UntypedFormGroup({ checklist1: mockControl });
      component.theForm = mockForm;

      const result1 = component.checklistTreeLinks(field1);
      const result2 = component.checklistTreeLinks(field2);

      expect(result1).not.toBe(result2);
    });
  });

  describe('buildChecklistTree', () => {
    it('should build tree structure with groups', () => {
      const items = [
        { label: 'Item 1', group: 'Group A', checked: false },
        { label: 'Item 2', group: 'Group A', checked: true },
        { label: 'Item 3', group: 'Group B', checked: false },
      ];

      const field = createMockRenderField({
        key: 'checklist1',
        checklistItems: items,
      });

      const mockControl = new UntypedFormControl([false, true, false]);
      const mockForm = new UntypedFormGroup({ checklist1: mockControl });
      component.theForm = mockForm;

      const result = (component as any).buildChecklistTree(field);

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(1);
      expect(result[0].isExpanded).toBe(false);
    });

    it('should use live control values not cached items', () => {
      const items = [
        { label: 'Item 1', group: 'Group A', checked: false },
        { label: 'Item 2', group: 'Group A', checked: false },
      ];

      const field = createMockRenderField({
        key: 'checklist1',
        checklistItems: items,
      });

      const mockControl = new UntypedFormControl([true, false]);
      const mockForm = new UntypedFormGroup({ checklist1: mockControl });
      component.theForm = mockForm;

      const result = (component as any).buildChecklistTree(field);

      expect(result[0].links[0].links[0].isSelected).toBe(true);
      expect(result[0].links[0].links[1].isSelected).toBe(false);
    });
  });

  describe('onChecklistTreeSelect', () => {
    it('should not apply changes in inquiry mode', () => {
      component.isInquiry = true;
      const field = createMockRenderField({ key: 'checklist1' });
      const link = { key: 'item-0', isSelected: true } as any;

      spyOn(component as any, 'applyChecklistLeafState');
      component.onChecklistTreeSelect(field, link);

      expect((component as any).applyChecklistLeafState).not.toHaveBeenCalled();
    });

    it('should not apply changes for read-only fields', () => {
      component.isInquiry = false;
      const field = createMockRenderField({
        key: 'checklist1',
        field: { ReadOnly: true } as any,
      });
      const link = { key: 'item-0', isSelected: true } as any;

      spyOn(component as any, 'applyChecklistLeafState');
      component.onChecklistTreeSelect(field, link);

      expect((component as any).applyChecklistLeafState).not.toHaveBeenCalled();
    });

    it('should apply changes for editable fields', () => {
      component.isInquiry = false;
      const field = createMockRenderField({
        key: 'checklist1',
        field: { ReadOnly: false } as any,
      });
      const link = { key: 'item-0', isSelected: true } as any;

      spyOn(component as any, 'applyChecklistLeafState');
      component.onChecklistTreeSelect(field, link);

      expect((component as any).applyChecklistLeafState).toHaveBeenCalledWith(field, link);
    });
  });

  describe('applyChecklistLeafState', () => {
    it('should update checkbox control value', () => {
      const field = createMockRenderField({ key: 'checklist1' });
      const control = new UntypedFormControl(false);
      const mockForm = new UntypedFormGroup({ checklist1: new UntypedFormArray([control]) });
      component.theForm = mockForm;

      const link = { key: 'checklist1-item-0', isSelected: true } as any;
      (component as any).applyChecklistLeafState(field, link);

      expect(control.value).toBe(true);
    });

    it('should mark control as dirty', () => {
      const field = createMockRenderField({ key: 'checklist1' });
      const control = new UntypedFormControl(false);
      const mockForm = new UntypedFormGroup({ checklist1: new UntypedFormArray([control]) });
      component.theForm = mockForm;

      const link = { key: 'checklist1-item-0', isSelected: true } as any;
      (component as any).applyChecklistLeafState(field, link);

      expect(control.dirty).toBe(true);
    });

    it('should recursively apply to child nodes', () => {
      const field = createMockRenderField({ key: 'checklist1' });
      const control0 = new UntypedFormControl(false);
      const control1 = new UntypedFormControl(false);
      const mockForm = new UntypedFormGroup({ checklist1: new UntypedFormArray([control0, control1]) });
      component.theForm = mockForm;

      const childLink0 = { key: 'checklist1-item-0', isSelected: true } as any;
      const childLink1 = { key: 'checklist1-item-1', isSelected: true } as any;
      const parentLink = { key: 'group', links: [childLink0, childLink1] } as any;

      (component as any).applyChecklistLeafState(field, parentLink);

      expect(control0.value).toBe(true);
      expect(control1.value).toBe(true);
    });
  });

  describe('gridSummaryValue', () => {
    it('should return Name property for lookup dictionary items', () => {
      const itemKey = { key: 'Facility', lookupDictionary: true, hidden: false, isTerm: false } as any;
      const value = { Name: 'Facility A', OID: 123 };
      const row = new UntypedFormGroup({ Facility: new UntypedFormControl(value) });
      const field = createMockRenderField({ gridItemKeys: [itemKey] });

      const result = component.gridSummaryValue(field, row, 'Facility');
      expect(result).toBe('Facility A');
    });

    it('should return string value for non-lookup fields', () => {
      const itemKey = { key: 'Code', lookupDictionary: undefined, hidden: false, isTerm: false } as any;
      const row = new UntypedFormGroup({ Code: new UntypedFormControl('CODE123') });
      const field = createMockRenderField({ gridItemKeys: [itemKey] });

      const result = component.gridSummaryValue(field, row, 'Code');
      expect(result).toBe('CODE123');
    });

    it('should return empty string for null/undefined lookup items', () => {
      const itemKey = { key: 'Facility', lookupDictionary: true, hidden: false, isTerm: false } as any;
      const row = new UntypedFormGroup({ Facility: new UntypedFormControl(null) });
      const field = createMockRenderField({ gridItemKeys: [itemKey] });

      const result = component.gridSummaryValue(field, row, 'Facility');
      expect(result).toBe('');
    });

    it('should return string representation of values', () => {
      const itemKey = { key: 'Count', lookupDictionary: undefined, hidden: false, isTerm: false } as any;
      const row = new UntypedFormGroup({ Count: new UntypedFormControl(42) });
      const field = createMockRenderField({ gridItemKeys: [itemKey] });

      const result = component.gridSummaryValue(field, row, 'Count');
      expect(result).toBe('42');
    });
  });

  describe('grid cell errors', () => {
    const gridError = { message: 'Date ranges cannot overlap.', rowIndex: 1, column: 'StartDate' };
    let field: DictMaintRenderField;
    let array: UntypedFormArray;

    beforeEach(() => {
      field = createMockRenderField({ key: 'Grid1', kind: 'grid', gridExpandable: true });
      array = new UntypedFormArray([new UntypedFormGroup({}), new UntypedFormGroup({})]);
      component.theForm = new UntypedFormGroup({ Grid1: array });
    });

    it('gridCellShowsError should require the cell to be both invalid and touched', () => {
      const control = new UntypedFormControl('');
      control.setErrors({ message: 'bad' });
      const row = new UntypedFormGroup({ Name: control });
      expect(component.gridCellShowsError(row, 'Name')).toBe(false);
      control.markAsTouched();
      expect(component.gridCellShowsError(row, 'Name')).toBe(true);
    });

    it('gridErrorRowIndex should be null without a cell-tied grid error', () => {
      expect(component.gridErrorRowIndex(field)).toBeNull();
      array.setErrors({ message: 'no row' });
      expect(component.gridErrorRowIndex(field)).toBeNull();
    });

    it('gridErrorRowIndex/gridCellGridError should place the error on its own row and column', () => {
      array.setErrors(gridError);
      expect(component.gridErrorRowIndex(field)).toBe(1);
      expect(component.gridCellGridError(field, 1, 'StartDate')).toBe(gridError.message);
      expect(component.gridCellGridError(field, 1, 'EndDate')).toBeNull();
      expect(component.gridCellGridError(field, 0, 'StartDate')).toBeNull();
    });

    it('gridErrorShownOnCell should be true only while that row is expanded', () => {
      array.setErrors(gridError);
      expect(component.gridErrorShownOnCell(field)).toBe(false);
      component.toggleGridRow(field, 1);
      expect(component.gridErrorShownOnCell(field)).toBe(true);
    });

    it('gridErrorShownOnCell should always be true for a non-expandable grid with a cell error', () => {
      const flat = createMockRenderField({ key: 'Grid1', kind: 'grid', gridExpandable: false });
      array.setErrors(gridError);
      expect(component.gridErrorShownOnCell(flat)).toBe(true);
    });
  });

  describe('gridCellFilterParameter', () => {
    const versionKey = { key: 'Version', isTerm: true } as any;
    const row = new UntypedFormGroup({ Dictionary: new UntypedFormControl({ OID: 42, Name: 'DRG' }) });

    it("should send the row's own Dictionary OID for Version Items' Version column", () => {
      const field = createMockRenderField({ structuredKey: 'VersionItems' });
      expect(component.gridCellFilterParameter(field, row, versionKey)).toBe('42');
    });

    it('should be null for any other grid or column', () => {
      expect(component.gridCellFilterParameter(createMockRenderField({ structuredKey: 'BaseRate' }), row, versionKey)).toBeNull();
      const field = createMockRenderField({ structuredKey: 'VersionItems' });
      expect(component.gridCellFilterParameter(field, row, { key: 'StartDate' } as any)).toBeNull();
    });

    it('should be null when the row has no Dictionary yet', () => {
      const field = createMockRenderField({ structuredKey: 'VersionItems' });
      const blank = new UntypedFormGroup({ Dictionary: new UntypedFormControl(null) });
      expect(component.gridCellFilterParameter(field, blank, versionKey)).toBeNull();
    });
  });

  describe('toggleGridRow touched state', () => {
    it('should mark a row touched when it is collapsed, not when it is expanded', () => {
      const field = createMockRenderField({ key: 'Grid1', kind: 'grid', gridExpandable: true });
      const cell = new UntypedFormControl('');
      component.theForm = new UntypedFormGroup({ Grid1: new UntypedFormArray([new UntypedFormGroup({ Name: cell })]) });

      component.toggleGridRow(field, 0);
      expect(cell.touched).toBe(false);
      component.toggleGridRow(field, 0);
      expect(cell.touched).toBe(true);
    });
  });

  describe('addGridRow for Payer Base Rate', () => {
    let field: DictMaintRenderField;
    let array: UntypedFormArray;
    let onHide: Subject<unknown>;
    let modalRef: { onHide: Subject<unknown>; content: { selectedData?: unknown[] } };

    beforeEach(() => {
      field = createMockRenderField({
        key: 'BaseRateGrid',
        kind: 'grid',
        structuredKey: 'BaseRate',
        gridItemKeys: [
          { key: 'Facility', isTerm: true, lookupDictionary: 'Facility_501' as any },
          { key: 'BaseRate', isTerm: false, kind: 'numeric' },
        ],
      });
      array = new UntypedFormArray([]);
      component.theForm = new UntypedFormGroup({ BaseRateGrid: array });
      fixture.componentRef.setInput('renderFields', [field]);
      onHide = new Subject();
      modalRef = { onHide, content: {} };
      modalServiceSpy.show.and.returnValue(modalRef as any);
    });

    it('should open the Facility lookup in multi-select mode', () => {
      component.addGridRow(field);
      expect(modalServiceSpy.show).toHaveBeenCalled();
      const options = modalServiceSpy.show.calls.mostRecent().args[1] as any;
      expect(options.initialState.selectionMode).toBe('multiple');
      expect(array.length).toBe(0);
    });

    it('should add one row per facility picked', () => {
      component.addGridRow(field);
      modalRef.content.selectedData = [
        { OID: 1, Name: 'Alpha' },
        { OID: 2, Name: 'Beta' },
      ];
      onHide.next(null);

      expect(array.length).toBe(2);
      expect(array.at(0).get('Facility')?.value).toEqual(jasmine.objectContaining({ OID: 1 }));
      expect(array.at(1).get('Facility')?.value).toEqual(jasmine.objectContaining({ OID: 2 }));
      expect(array.dirty).toBe(true);
    });

    it('should not add a row when the lookup is dismissed without a pick', () => {
      component.addGridRow(field);
      onHide.next(null);
      expect(array.length).toBe(0);
    });

    it('should not open the lookup while a row has no Facility', () => {
      array.push(new UntypedFormGroup({ Facility: new UntypedFormControl(null), BaseRate: new UntypedFormControl('2') }));
      component.addGridRow(field);
      expect(modalServiceSpy.show).not.toHaveBeenCalled();
      expect(array.length).toBe(1);
    });

    it('should fall back to a plain row when the Facility column has no dictionary', () => {
      field = { ...field, gridItemKeys: [{ key: 'BaseRate', isTerm: false, kind: 'numeric' }] };
      component.addGridRow(field);
      expect(modalServiceSpy.show).not.toHaveBeenCalled();
      expect(array.length).toBe(1);
    });
  });

  describe('Display Current Base Rates', () => {
    let field: DictMaintRenderField;
    let array: UntypedFormArray;
    const rowEnding = (EndDate: string) =>
      new UntypedFormGroup({ StartDate: new UntypedFormControl(''), EndDate: new UntypedFormControl(EndDate) });

    beforeEach(() => {
      field = createMockRenderField({
        key: 'BaseRateGrid',
        kind: 'grid',
        structuredKey: 'BaseRate',
        gridItemKeys: [
          { key: 'StartDate', isTerm: false, kind: 'date' },
          { key: 'EndDate', isTerm: false, kind: 'date' },
        ],
      });
      array = new UntypedFormArray([rowEnding('01/01/2000'), rowEnding(''), rowEnding('12/31/2999')]);
      component.theForm = new UntypedFormGroup({ BaseRateGrid: array });
    });

    it('should keep its checkbox control off the form and reuse it per field', () => {
      const control = component.displayCurrentControl(field);
      expect(control.value).toBe(false);
      expect(component.displayCurrentControl(field)).toBe(control);
      expect(Object.keys(component.theForm.controls)).toEqual(['BaseRateGrid']);
    });

    it('should stop refreshing the view once the component is destroyed', () => {
      const markForCheck = spyOn((component as any).cdr, 'markForCheck');
      const control = component.displayCurrentControl(field);
      control.setValue(true);
      expect(markForCheck).toHaveBeenCalledTimes(1);

      fixture.destroy();
      control.setValue(false);
      expect(markForCheck).toHaveBeenCalledTimes(1);
    });

    it('should hide nothing while unchecked', () => {
      expect(array.controls.map((row) => component.isGridRowHidden(field, row))).toEqual([false, false, false]);
    });

    it('should hide only rows whose End Date has passed while checked', () => {
      component.displayCurrentControl(field).setValue(true);
      expect(component.isDisplayCurrent(field)).toBe(true);
      expect(array.controls.map((row) => component.isGridRowHidden(field, row))).toEqual([true, false, false]);
    });

    it('should hide nothing while the grid is invalid', () => {
      component.displayCurrentControl(field).setValue(true);
      array.setErrors({ message: 'bad' });
      expect(array.controls.map((row) => component.isGridRowHidden(field, row))).toEqual([false, false, false]);
    });
  });

  describe('onGridDateChange', () => {
    const startKey = { key: 'StartDate', isTerm: false, kind: 'date' } as any;
    const dictA = { OID: 1, Name: 'A' };
    const dictB = { OID: 2, Name: 'B' };
    const versionRow = (Dictionary: unknown, StartDate = '', EndDate = '') =>
      new UntypedFormGroup({
        Dictionary: new UntypedFormControl(Dictionary),
        StartDate: new UntypedFormControl(StartDate),
        EndDate: new UntypedFormControl(EndDate),
      });
    let field: DictMaintRenderField;

    beforeEach(() => {
      field = createMockRenderField({ key: 'VersionGrid', kind: 'grid', structuredKey: 'VersionItems' });
    });

    const setUp = (rows: UntypedFormGroup[]): UntypedFormArray => {
      const array = new UntypedFormArray(rows);
      component.theForm = new UntypedFormGroup({ VersionGrid: array });
      return array;
    };

    const enterStart = (array: UntypedFormArray, index: number, value: string): void => {
      const start = array.at(index).get('StartDate')!;
      start.setValue(value);
      start.markAsDirty();
      component.onGridDateChange(field, index, startKey);
    };

    it("should fill the previous same-dictionary version's blank End Date with the day before", () => {
      const array = setUp([versionRow(dictA), versionRow(dictB), versionRow(dictA)]);
      enterStart(array, 2, '01/01/2024');
      expect(array.at(0).get('EndDate')?.value).toBe('12/31/2023');
      expect(array.at(1).get('EndDate')?.value).toBe('');
    });

    it('should leave an End Date that is already filled in', () => {
      const array = setUp([versionRow(dictA, '', '06/30/2023'), versionRow(dictA)]);
      enterStart(array, 1, '01/01/2024');
      expect(array.at(0).get('EndDate')?.value).toBe('06/30/2023');
    });

    it('should ignore a Start Date that was not edited by the user', () => {
      const array = setUp([versionRow(dictA), versionRow(dictA, '01/01/2024')]);
      component.onGridDateChange(field, 1, startKey);
      expect(array.at(0).get('EndDate')?.value).toBe('');
    });

    it('should ignore other grids and other columns', () => {
      const array = setUp([versionRow(dictA), versionRow(dictA)]);
      array.at(1).get('StartDate')!.setValue('01/01/2024');
      array.at(1).get('StartDate')!.markAsDirty();
      component.onGridDateChange(createMockRenderField({ key: 'VersionGrid', structuredKey: 'BaseRate' }), 1, startKey);
      component.onGridDateChange(field, 1, { key: 'EndDate' } as any);
      expect(array.at(0).get('EndDate')?.value).toBe('');
    });
  });

  describe('displayValue', () => {
    it('shows the display value instead of the control for any field kind, leaving the control value alone', () => {
      const field = createMockRenderField({ kind: 'text', displayValue: 'DRG' });
      const form = new UntypedFormGroup({ [field.key]: new UntypedFormControl('20') });
      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('renderFields', [field]);
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector(`[data-testid="dict-maint-display-value-${field.index}"]`);
      expect(input?.value).toBe('DRG');
      expect(fixture.nativeElement.querySelector('cm-text')).toBeNull();
      expect(form.get(field.key)?.value).toBe('20');
    });
  });
});
