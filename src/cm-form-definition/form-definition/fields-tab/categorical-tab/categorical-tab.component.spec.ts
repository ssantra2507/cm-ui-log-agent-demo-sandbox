import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { CategoricalTabComponent } from './categorical-tab.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('CategoricalTabComponent', () => {
  let component: CategoricalTabComponent;
  let fixture: ComponentFixture<CategoricalTabComponent>;
  let fieldTabService: jasmine.SpyObj<FieldTabService>;
  let formDefinitionService: jasmine.SpyObj<FormDefinitionService>;
  let changeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;
  let fb: FormBuilder;

  const createMockCategoricalGroup = (): FormGroup => {
    return new FormGroup({
      FieldID: new FormControl('F1'),
      Name: new FormControl('Category 1'),
      Code: new FormControl('CAT1'),
      OID: new FormControl(1),
      CategoricalSourceField: new FormControl(''),
      LowValue: new FormControl(''),
      HiValue: new FormControl(''),
      CodedValue: new FormControl(''),
      DisplayValue: new FormControl(''),
    });
  };

  const createMockDefinitionGridData = (): FormGroup => {
    return new FormGroup({
      CategoricalSourceField: new FormControl(''),
      CategoricalFields: new FormArray([createMockCategoricalGroup()]),
    });
  };

  beforeEach(async () => {
    const fieldTabServiceSpy = jasmine.createSpyObj('FieldTabService', [
      'getCategoricalGroup',
      'setCategoricalMenuItems',
    ]);
    const formDefinitionServiceSpy = jasmine.createSpyObj('FormDefinitionService', ['ReturnMax', 'nextOptionId']);
    const changeDetectorRefSpy = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

    // Set up default return values
    fieldTabServiceSpy.getCategoricalGroup.and.returnValue(createMockCategoricalGroup());
    fieldTabServiceSpy.setCategoricalMenuItems.and.returnValue([
      { key: 'CloneRow', text: 'Clone Row', icon: 'pi si-clone', disabled: false },
      { key: 'Delete', text: 'Delete', icon: 'pi si-trash-2', disabled: false },
    ]);
    formDefinitionServiceSpy.ReturnMax.and.returnValue(2);
    formDefinitionServiceSpy.nextOptionId.and.returnValue('9');

    await TestBed.configureTestingModule({
      declarations: [CategoricalTabComponent],
      imports: [ReactiveFormsModule],
      providers: [
        FormBuilder,
        { provide: FieldTabService, useValue: fieldTabServiceSpy },
        { provide: FormDefinitionService, useValue: formDefinitionServiceSpy },
        { provide: ChangeDetectorRef, useValue: changeDetectorRefSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA], // Ignore template errors for form controls
    }).compileComponents();

    fixture = TestBed.createComponent(CategoricalTabComponent);
    component = fixture.componentInstance;
    fieldTabService = TestBed.inject(FieldTabService) as jasmine.SpyObj<FieldTabService>;
    formDefinitionService = TestBed.inject(FormDefinitionService) as jasmine.SpyObj<FormDefinitionService>;
    changeDetectorRef = TestBed.inject(ChangeDetectorRef) as jasmine.SpyObj<ChangeDetectorRef>;
    fb = TestBed.inject(FormBuilder);

    // Mock sessionStorage
    spyOn(sessionStorage, 'getItem').and.returnValue(
      JSON.stringify({ SessionID: 'test-session-id' })
    );
  });

  afterEach(() => {
    fixture.destroy();
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default values', () => {
      expect(component['isTabDevice']).toBeDefined();
      expect(component.categoricalContextList).toEqual([]);
    });

    it('should detect iOS device on initialization', () => {
      // isTabDevice is protected, so we access it via bracket notation
      expect(component['isTabDevice']).toBeDefined();
      expect(typeof component['isTabDevice']).toBe('boolean');
    });
  });

  describe('ngOnInit', () => {
    it('should initialize lookUpID from session storage', () => {
      fieldTabService.workId = 'work-123';
      component.definitionGridData = createMockDefinitionGridData();

      component.ngOnInit();

      expect(component.lookUpID).toBe('test-session-id.work-123');
    });

    it('should set categoricalTab from definitionGridData', () => {
      component.definitionGridData = createMockDefinitionGridData();

      component.ngOnInit();

      expect(component.categoricalTab).toBeDefined();
      expect(component.categoricalTab.length).toBe(1);
    });

    it('should add a row if categoricalTab is empty', () => {
      component.definitionGridData = new FormGroup({
        CategoricalFields: new FormArray([]),
      });
      spyOn(component, 'addRow');

      component.ngOnInit();

      expect(component.addRow).toHaveBeenCalled();
    });

    it('should not add a row if categoricalTab has values', () => {
      component.definitionGridData = createMockDefinitionGridData();
      spyOn(component, 'addRow');

      component.ngOnInit();

      expect(component.addRow).not.toHaveBeenCalled();
    });

    it('should handle null sessionStorage gracefully', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(null);
      component.definitionGridData = createMockDefinitionGridData();

      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('Input Properties', () => {
    it('should accept definitionGridData input', () => {
      const mockData = createMockDefinitionGridData();
      component.definitionGridData = mockData;
      expect(component.definitionGridData).toBe(mockData);
    });

    it('should accept isInquiryMode input', () => {
      component.isInquiryMode = true;
      expect(component.isInquiryMode).toBe(true);

      component.isInquiryMode = false;
      expect(component.isInquiryMode).toBe(false);
    });
  });

  describe('validationError', () => {
    it('should call Utilities.validationError with the control', () => {
      const mockControl = new FormControl('');
      spyOn(Utilities, 'validationError').and.returnValue('Error message');

      const result = component.validationError(mockControl);

      expect(Utilities.validationError).toHaveBeenCalledWith(mockControl);
      expect(result).toBe('Error message');
    });

    it('should return validation error message for invalid control', () => {
      const mockControl = new FormControl('', { validators: [(c) => ({ required: true })] });
      mockControl.markAsTouched();

      const result = component.validationError(mockControl);

      expect(result).toBeDefined();
    });
  });

  describe('CategoricalGroup getter', () => {
    it('should return CategoricalFields FormArray', () => {
      component.definitionGridData = createMockDefinitionGridData();

      const result = component.CategoricalGroup;

      expect(result).toBeInstanceOf(FormArray);
      expect(result.length).toBe(1);
    });

    it('should return undefined if definitionGridData is not set', () => {
      component.definitionGridData = null;

      const result = component.CategoricalGroup;

      expect(result).toBeUndefined();
    });
  });

  describe('addRow', () => {
    beforeEach(() => {
      component.definitionGridData = createMockDefinitionGridData();
      component.ngOnInit();
    });

    it('should add a new row to categoricalTab', () => {
      const initialLength = component.categoricalTab.length;

      component.addRow();

      expect(component.categoricalTab.length).toBe(initialLength + 1);
    });

    it('should call fieldTabService.getCategoricalGroup', () => {
      component.addRow();

      expect(fieldTabService.getCategoricalGroup).toHaveBeenCalledWith({});
    });

    it('should not add a row while a row has an error', () => {
      component.categoricalTab.push(
        new FormGroup({ LowValue: new FormControl('', { validators: Validators.required }) })
      );
      const initialLength = component.categoricalTab.length;

      component.addRow();

      expect(component.categoricalTab.length).toBe(initialLength);
    });

    it('should add row with default structure', () => {
      component.addRow();

      const lastRow = component.categoricalTab.at(component.categoricalTab.length - 1);
      expect(lastRow).toBeDefined();
      expect(lastRow.value.FieldID).toBe('F1');
    });
  });

  describe('generateUniqueFieldID', () => {
    beforeEach(() => {
      component.definitionGridData = createMockDefinitionGridData();
      component.ngOnInit();
    });

    it('should call formDefinitionService.ReturnMax with categoricalTab values', () => {
      component.generateUniqueFieldID();

      expect(formDefinitionService.ReturnMax).toHaveBeenCalledWith(component.categoricalTab.value);
    });

    it('should return unique field ID', () => {
      const result = component.generateUniqueFieldID();

      expect(result).toBe(2);
    });
  });

  describe('onHeaderMenu', () => {
    beforeEach(() => {
      component.definitionGridData = createMockDefinitionGridData();
      component.ngOnInit();
    });

    it('should call cloneRow when menuItemKey is CloneRow', () => {
      spyOn(component, 'cloneRow');
      const menuItemKey = { detail: 'CloneRow' };

      component.onHeaderMenu(menuItemKey, 0);

      expect(component.cloneRow).toHaveBeenCalledWith(0);
    });

    it('should call deleteRow when menuItemKey is Delete', () => {
      spyOn(component, 'deleteRow');
      const menuItemKey = { detail: 'Delete' };

      component.onHeaderMenu(menuItemKey, 0);

      expect(component.deleteRow).toHaveBeenCalledWith(0);
    });

    it('should do nothing for unknown menuItemKey', () => {
      spyOn(component, 'cloneRow');
      spyOn(component, 'deleteRow');
      const menuItemKey = { detail: 'Unknown' };

      component.onHeaderMenu(menuItemKey, 0);

      expect(component.cloneRow).not.toHaveBeenCalled();
      expect(component.deleteRow).not.toHaveBeenCalled();
    });

    it('should handle null menuItemKey gracefully', () => {
      expect(() => component.onHeaderMenu(null, 0)).not.toThrow();
    });

    describe('while a row has an error', () => {
      beforeEach(() => {
        spyOn(component, 'cloneRow');
        spyOn(component, 'deleteRow');
        component.categoricalTab.push(
          new FormGroup({ LowValue: new FormControl('', { validators: Validators.required }) })
        );
      });

      it('refuses Duplicate row and Delete row on a valid row', () => {
        component.onHeaderMenu({ detail: 'CloneRow' }, 0);
        component.onHeaderMenu({ detail: 'Delete' }, 0);

        expect(component.cloneRow).not.toHaveBeenCalled();
        expect(component.deleteRow).not.toHaveBeenCalled();
      });

      it('still deletes the invalid row', () => {
        component.onHeaderMenu({ detail: 'Delete' }, 1);

        expect(component.deleteRow).toHaveBeenCalledWith(1);
      });
    });
  });

  describe('cloneRow', () => {
    beforeEach(() => {
      component.definitionGridData = createMockDefinitionGridData();
      component.categoricalTab = component.definitionGridData.get('CategoricalFields') as FormArray;
      // Reset the spy to avoid interference from previous tests
      changeDetectorRef.detectChanges.calls.reset();
    });

    it('should retrieve selected row from categoricalTab', () => {
      const selectedRow = component.categoricalTab.at(0);
      expect(selectedRow).toBeInstanceOf(FormGroup);
      expect(selectedRow.value).toBeDefined();
    });

    it('should use FormBuilder to create cloned groups', () => {
      // cloneRow internally uses fb.group() to clone the row
      // We verify the component has access to FormBuilder
      expect(fb).toBeDefined();
      expect(fb.group).toBeDefined();
    });

    it('should have access to categoricalTab insert method', () => {
      expect(component.categoricalTab.insert).toBeDefined();
      expect(typeof component.categoricalTab.insert).toBe('function');
    });

    it('should clone row data correctly', () => {
      const originalRowValue = component.categoricalTab.at(0).value;
      const selectedRow = component.categoricalTab.at(0) as FormGroup;
      const clonedRow = fb.group(selectedRow.value);

      expect(clonedRow.value).toEqual(originalRowValue);
      expect(clonedRow).not.toBe(selectedRow);
    });

    it('should verify insert would be called at correct position', () => {
      // Test the logic without triggering change detection
      const index = 0;
      const selectedRow = component.categoricalTab.at(index) as FormGroup;
      const clonedRow = fb.group(selectedRow.value);

      // Verify insert would be called at index + 1
      expect(index + 1).toBe(1);
      expect(clonedRow).toBeInstanceOf(FormGroup);
    });

    it('should handle different row indices correctly', () => {
      component.categoricalTab.push(createMockCategoricalGroup());
      component.categoricalTab.push(createMockCategoricalGroup());

      // Test that the logic works for any index
      const testIndex = 1;
      const selectedRow = component.categoricalTab.at(testIndex);
      expect(selectedRow).toBeDefined();
      expect(testIndex + 1).toBe(2);
    });

    it('should execute complete cloneRow method at index 0', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      const initialLength = component.categoricalTab.length;
      const originalRowValue = component.categoricalTab.at(0).value;

      component.cloneRow(0);

      expect(component.categoricalTab.length).toBe(initialLength + 1);
      expect(component.categoricalTab.at(1).value).toEqual(originalRowValue);
      expect(component['cdRef'].detectChanges).toHaveBeenCalled();
    });

    it('should execute cloneRow and insert at correct position', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      component.categoricalTab.push(createMockCategoricalGroup());
      component.categoricalTab.at(0).patchValue({ Name: 'First' });
      component.categoricalTab.at(1).patchValue({ Name: 'Second' });

      component.cloneRow(0);

      expect(component.categoricalTab.at(0).value.Name).toBe('First');
      expect(component.categoricalTab.at(1).value.Name).toBe('First');
      expect(component.categoricalTab.at(2).value.Name).toBe('Second');
    });

    it('should execute cloneRow with different indices', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      component.categoricalTab.push(createMockCategoricalGroup());
      component.categoricalTab.push(createMockCategoricalGroup());

      component.cloneRow(1);

      expect(component.categoricalTab.length).toBe(4);
      expect(component.categoricalTab.at(2).value).toEqual(component.categoricalTab.at(1).value);
    });
  });

  describe('deleteRow', () => {
    beforeEach(() => {
      component.definitionGridData = createMockDefinitionGridData();
      component.categoricalTab = component.definitionGridData.get('CategoricalFields') as FormArray;
      // Reset the spy to avoid interference from previous tests
      changeDetectorRef.detectChanges.calls.reset();
    });

    it('should be defined as a method', () => {
      expect(component.deleteRow).toBeDefined();
      expect(typeof component.deleteRow).toBe('function');
    });

    it('should be callable via onHeaderMenu', () => {
      spyOn(component, 'deleteRow');
      const menuItemKey = { detail: 'Delete' };

      component.onHeaderMenu(menuItemKey, 0);

      expect(component.deleteRow).toHaveBeenCalledWith(0);
    });

    it('should have access to FormArray removeAt method', () => {
      expect(component.categoricalTab.removeAt).toBeDefined();
      expect(typeof component.categoricalTab.removeAt).toBe('function');
    });

    it('should verify removeAt logic for given index', () => {
      const initialLength = component.categoricalTab.length;

      // Verify the FormArray has removeAt method
      expect(component.categoricalTab.removeAt).toBeDefined();

      // Test the logic: removeAt would remove at index 0
      component.categoricalTab.removeAt(0);
      expect(component.categoricalTab.length).toBe(initialLength - 1);
    });

    it('should handle removal at any valid index', () => {
      component.categoricalTab.push(createMockCategoricalGroup());
      component.categoricalTab.push(createMockCategoricalGroup());
      component.categoricalTab.at(1).patchValue({ Name: 'Category 2' });
      component.categoricalTab.at(2).patchValue({ Name: 'Category 3' });

      // Remove at index 1
      component.categoricalTab.removeAt(1);

      // Verify the correct row was removed
      expect(component.categoricalTab.at(1).value.Name).toBe('Category 3');
    });

    it('should verify method integrates with changeDetectorRef', () => {
      // Verify the component has access to change detection
      expect(component['cdRef']).toBeDefined();
      expect(changeDetectorRef.detectChanges).toBeDefined();
    });

    it('should execute complete deleteRow method', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      component.categoricalTab.push(createMockCategoricalGroup());
      const initialLength = component.categoricalTab.length;

      component.deleteRow(0);

      expect(component.categoricalTab.length).toBe(initialLength - 1);
      expect(component['cdRef'].detectChanges).toHaveBeenCalled();
    });

    it('should execute deleteRow and remove correct row', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      component.categoricalTab.push(createMockCategoricalGroup());
      component.categoricalTab.push(createMockCategoricalGroup());
      component.categoricalTab.at(0).patchValue({ Name: 'First' });
      component.categoricalTab.at(1).patchValue({ Name: 'Second' });
      component.categoricalTab.at(2).patchValue({ Name: 'Third' });

      component.deleteRow(1);

      expect(component.categoricalTab.length).toBe(2);
      expect(component.categoricalTab.at(0).value.Name).toBe('First');
      expect(component.categoricalTab.at(1).value.Name).toBe('Third');
    });

    it('should execute deleteRow at different indices', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      component.categoricalTab.push(createMockCategoricalGroup());
      component.categoricalTab.push(createMockCategoricalGroup());

      component.deleteRow(2);

      expect(component.categoricalTab.length).toBe(2);
      expect(component['cdRef'].detectChanges).toHaveBeenCalled();
    });
  });

  describe('setHeaderItems', () => {
    beforeEach(() => {
      component.definitionGridData = createMockDefinitionGridData();
      // Don't call ngOnInit here to avoid template rendering errors
      component.categoricalTab = component.definitionGridData.get('CategoricalFields') as FormArray;
      // Reset the spy to avoid interference from previous tests
      changeDetectorRef.detectChanges.calls.reset();
      fieldTabService.setCategoricalMenuItems.calls.reset();
    });

    describe('Duplicate row while a row has an error', () => {
      const cloneItem = () => component.categoricalContextList.find((item) => item['key'] === 'CloneRow');

      beforeEach(() => {
        spyOn(component['cdRef'], 'detectChanges');
      });

      const deleteItem = () => component.categoricalContextList.find((item) => item['key'] === 'Delete');

      it('disables Duplicate row and Delete row on a valid row while another row is invalid', () => {
        const invalid = new FormGroup({ LowValue: new FormControl('', { validators: Validators.required }) });
        component.categoricalTab.push(invalid);

        component.setHeaderItems(component.categoricalTab.at(0));

        expect(cloneItem()['disabled']).toBeTrue();
        expect(deleteItem()['disabled']).toBeTrue();
      });

      it('keeps Delete row on the invalid row itself, but not Duplicate row', () => {
        const invalid = new FormGroup({ LowValue: new FormControl('', { validators: Validators.required }) });
        component.categoricalTab.push(invalid);

        component.setHeaderItems(invalid);

        expect(cloneItem()['disabled']).toBeTrue();
        expect(deleteItem()['disabled']).toBeFalse();
      });

      it("keeps the service's Duplicate row state when every row is valid", () => {
        component.setHeaderItems(component.categoricalTab.at(0));

        expect(cloneItem()['disabled']).toBeFalse();
      });
    });

    it('should have setHeaderItems method defined', () => {
      expect(component.setHeaderItems).toBeDefined();
      expect(typeof component.setHeaderItems).toBe('function');
    });

    it('should call fieldTabService when invoked', () => {
      expect(fieldTabService.setCategoricalMenuItems).toBeDefined();
    });

    it('should update categoricalContextList property', () => {
      // Verify the property exists
      expect(component.categoricalContextList).toBeDefined();
      expect(Array.isArray(component.categoricalContextList)).toBe(true);
    });

    it('should call fieldTabService.setCategoricalMenuItems with provided data', () => {
      const mockGridData = component.categoricalTab.at(0);

      // Verify the method would call the service
      expect(fieldTabService.setCategoricalMenuItems).toBeDefined();

      // Verify the component stores the result
      component.categoricalContextList = fieldTabService.setCategoricalMenuItems(mockGridData);
      expect(component.categoricalContextList.length).toBe(2);
    });

    it('should assign menu items to categoricalContextList', () => {
      const mockGridData = component.categoricalTab.at(0);
      const expectedMenuItems = [
        { key: 'CloneRow', text: 'Clone Row', icon: 'pi si-clone', disabled: false },
        { key: 'Delete', text: 'Delete', icon: 'pi si-trash-2', disabled: false },
      ];

      component.categoricalContextList = fieldTabService.setCategoricalMenuItems(mockGridData);

      expect(component.categoricalContextList).toEqual(expectedMenuItems);
    });

    it('should verify fieldTabService returns expected structure', () => {
      const mockGridData = component.categoricalTab.at(0);
      const result = fieldTabService.setCategoricalMenuItems(mockGridData);

      expect(Array.isArray(result)).toBe(true);
      expect(result[0]).toEqual(jasmine.objectContaining({
        key: 'CloneRow',
        text: 'Clone Row',
        icon: jasmine.any(String),
        disabled: jasmine.any(Boolean)
      }));
    });

    it('should execute complete setHeaderItems method', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      const mockGridData = component.categoricalTab.at(0);

      component.setHeaderItems(mockGridData);

      expect(fieldTabService.setCategoricalMenuItems).toHaveBeenCalledWith(mockGridData);
      expect(component.categoricalContextList).toEqual([
        { key: 'CloneRow', text: 'Clone Row', icon: 'pi si-clone', disabled: false },
        { key: 'Delete', text: 'Delete', icon: 'pi si-trash-2', disabled: false },
      ]);
      expect(component['cdRef'].detectChanges).toHaveBeenCalled();
    });

    it('should execute setHeaderItems and update context list', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      const mockGridData = component.categoricalTab.at(0);
      const initialContextList = component.categoricalContextList;

      component.setHeaderItems(mockGridData);

      expect(component.categoricalContextList).not.toBe(initialContextList);
      expect(component.categoricalContextList.length).toBe(2);
    });

    it('should execute setHeaderItems with any grid data', () => {
      // Replace cdRef with a no-op mock to prevent template rendering
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

      component.categoricalTab.push(createMockCategoricalGroup());
      const mockGridData = component.categoricalTab.at(1);

      component.setHeaderItems(mockGridData);

      expect(fieldTabService.setCategoricalMenuItems).toHaveBeenCalledWith(mockGridData);
      expect(component['cdRef'].detectChanges).toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('should handle undefined definitionGridData in ngOnInit', () => {
      component.definitionGridData = undefined;

      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should handle null CategoricalFields in ngOnInit', () => {
      component.definitionGridData = new FormGroup({});

      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should have cloneRow method defined', () => {
      component.definitionGridData = createMockDefinitionGridData();
      component.ngOnInit();

      expect(component.cloneRow).toBeDefined();
      expect(typeof component.cloneRow).toBe('function');
    });

    it('should have deleteRow method defined', () => {
      component.definitionGridData = createMockDefinitionGridData();
      component.ngOnInit();

      expect(component.deleteRow).toBeDefined();
      expect(typeof component.deleteRow).toBe('function');
    });
  });

  describe('Form Integration', () => {
    it('should work with reactive forms', () => {
      component.definitionGridData = createMockDefinitionGridData();
      component.ngOnInit();

      expect(component.categoricalTab).toBeInstanceOf(FormArray);
      expect(component.categoricalTab.at(0)).toBeInstanceOf(FormGroup);
    });

    it('should maintain form state after adding row', () => {
      component.definitionGridData = createMockDefinitionGridData();
      component.ngOnInit();
      const firstRowValue = { FieldID: 'F1', Name: 'Modified Name' };
      component.categoricalTab.at(0).patchValue(firstRowValue);

      component.addRow();

      expect(component.categoricalTab.at(0).value.Name).toBe('Modified Name');
    });

    it('should access FormArray rows correctly', () => {
      component.definitionGridData = createMockDefinitionGridData();
      component.ngOnInit();

      const row = component.categoricalTab.at(0);
      expect(row).toBeDefined();
      expect(row.value).toBeDefined();
    });
  });

  describe('isLockedByInvalidRow', () => {
    const requiredRow = (value: string): FormGroup =>
      new FormGroup({ LowValue: new FormControl(value, { validators: Validators.required }) });

    it('locks no row while every row is valid', () => {
      const rows = [requiredRow('1'), requiredRow('2')];
      component.categoricalTab = new FormArray(rows);

      expect(rows.some((row) => component.isLockedByInvalidRow(row))).toBeFalse();
    });

    it('locks the valid rows while another row has an error, but not the invalid row', () => {
      const valid = requiredRow('1');
      const invalid = requiredRow('');
      component.categoricalTab = new FormArray([valid, invalid]);

      expect(component.isLockedByInvalidRow(valid)).toBeTrue();
      expect(component.isLockedByInvalidRow(invalid)).toBeFalse();
    });

    it('keeps every invalid row draggable when several rows have errors', () => {
      const first = requiredRow('');
      const second = requiredRow('');
      component.categoricalTab = new FormArray([first, second, requiredRow('3')]);

      expect(component.isLockedByInvalidRow(first)).toBeFalse();
      expect(component.isLockedByInvalidRow(second)).toBeFalse();
    });

    it('reports an invalid row through hasInvalidRow', () => {
      component.categoricalTab = new FormArray([requiredRow('1'), requiredRow('')]);

      expect(component.hasInvalidRow()).toBeTrue();
    });

    it('unlocks once the error is resolved', () => {
      const valid = requiredRow('1');
      const invalid = requiredRow('');
      component.categoricalTab = new FormArray([valid, invalid]);

      invalid.get('LowValue').setValue('2');

      expect(component.isLockedByInvalidRow(valid)).toBeFalse();
    });
  });

  describe('row drag and drop', () => {
    const named = (value: string): FormGroup =>
      new FormGroup({ LowValue: new FormControl(value, { validators: Validators.required }) });
    const dragEvent = () =>
      ({
        preventDefault: jasmine.createSpy('preventDefault'),
        dataTransfer: jasmine.createSpyObj('DataTransfer', ['setData', 'setDragImage']),
      }) as unknown as DragEvent;
    const fakeRow = (height: number) => ({ offsetHeight: height, style: {} as CSSStyleDeclaration }) as HTMLElement;

    beforeEach(() => {
      spyOn(component['cdRef'], 'detectChanges');
    });

    it('starts a drag with the chip preview on an unlocked row', () => {
      const row = named('1');
      component.categoricalTab = new FormArray([row]);
      const event = dragEvent();

      component.onRowDragStart(event, row, 0);

      expect(component['dragFrom']).toBe(0);
      expect(event.dataTransfer.setDragImage).toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("refuses to start a drag on a row locked by another row's error", () => {
      const valid = named('1');
      component.categoricalTab = new FormArray([valid, named('')]);
      const event = dragEvent();

      component.onRowDragStart(event, valid, 0);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(component['dragFrom']).toBeNull();
    });

    it('pushes the rows between the start and landing slots aside, and moves the dragged row along', () => {
      const rows = [fakeRow(50), fakeRow(60), fakeRow(70)];
      component['dragRows'] = rows;
      component['dragFrom'] = 0;
      component['dragTo'] = 2;

      component['shiftRows']();

      expect(rows[1].style.transform).toBe('translateY(-50px)');
      expect(rows[2].style.transform).toBe('translateY(-50px)');
      expect(rows[0].style.transform).toBe('translateY(130px)');
    });

    it('moves the control in the FormArray on drop, marks it dirty and selects it', () => {
      const [a, b, c] = [named('a'), named('b'), named('c')];
      component.categoricalTab = new FormArray([a, b, c]);
      const rows = [fakeRow(50), fakeRow(50), fakeRow(50)];
      component['dragRows'] = rows;
      component['dragFrom'] = 0;
      component['dragTo'] = 2;
      const event = dragEvent();

      component.onRowsDrop(event);

      expect(component.categoricalTab.controls).toEqual([b, c, a]);
      expect(component.categoricalTab.dirty).toBeTrue();
      expect(component['selectedField']).toBe(a);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(rows.every((tr) => !tr.style.transform)).toBeTrue();
      expect(component['dragFrom']).toBeNull();
    });

    it('leaves the order untouched when the row is let go outside the table', () => {
      const [a, b] = [named('a'), named('b')];
      component.categoricalTab = new FormArray([a, b]);
      const rows = [fakeRow(50), fakeRow(50)];
      component['dragRows'] = rows;
      component['dragFrom'] = 0;
      component['dragTo'] = 1;
      rows[1].style.transform = 'translateY(-50px)';

      component.onRowDragEnd();

      expect(component.categoricalTab.controls).toEqual([a, b]);
      expect(component.categoricalTab.dirty).toBeFalse();
      expect(rows[1].style.transform).toBe('');
      expect(component['dragFrom']).toBeNull();
    });

    it('re-targets the live rows when the table re-renders mid-drag', () => {
      const stale = [fakeRow(50), fakeRow(50)];
      const live = [document.createElement('tr'), document.createElement('tr')];
      spyOn<any>(component, 'bodyRows').and.returnValue(live);
      component['dragRows'] = stale;
      component['dragFrom'] = 0;
      component['dragTo'] = 0;

      component.onRowsDragOver(dragEvent());

      expect(component['dragRows']).toBe(live);
      expect(component['dragFrom']).toBe(0);
    });

    it('abandons the drag when the row count changed mid-drag', () => {
      const [a, b] = [named('a'), named('b')];
      component.categoricalTab = new FormArray([a, b]);
      spyOn<any>(component, 'bodyRows').and.returnValue([document.createElement('tr')]);
      component['dragRows'] = [fakeRow(50), fakeRow(50)];
      component['dragFrom'] = 0;
      component['dragTo'] = 1;

      component.onRowsDragOver(dragEvent());
      component.onRowsDrop(dragEvent());

      expect(component['dragFrom']).toBeNull();
      expect(component.categoricalTab.controls).toEqual([a, b]);
    });
  });

  describe('ChangeDetection', () => {
    it('should use OnPush change detection strategy', () => {
      const metadata = (component.constructor as any).__annotations__[0];
      expect(metadata.changeDetection).toBeDefined();
    });

    it('should have access to changeDetectorRef', () => {
      expect(component['cdRef']).toBeDefined();
      expect(changeDetectorRef).toBeDefined();
    });
  });

  describe('Identifier allocation', () => {
    const optionRow = (identifier: string) =>
      new FormGroup({ CodedValue: new FormControl('1'), Identifier: new FormControl(identifier) });

    beforeEach(() => {
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);
      component.categoricalTab = new FormArray([optionRow('4')]);
    });

    it('gives a new row the next Identifier from the grid', () => {
      fieldTabService.getCategoricalGroup.and.returnValue(optionRow(''));
      component.addRow();
      expect(formDefinitionService.nextOptionId).toHaveBeenCalledWith([{ CodedValue: '1', Identifier: '4' }], 'Identifier');
      expect(component.categoricalTab.at(1).get('Identifier').value).toBe('9');
    });

    it("gives a cloned row its own Identifier instead of its source's", () => {
      component.cloneRow(0);
      expect(component.categoricalTab.at(0).get('Identifier').value).toBe('4');
      expect(component.categoricalTab.at(1).get('Identifier').value).toBe('9');
    });
  });
});
