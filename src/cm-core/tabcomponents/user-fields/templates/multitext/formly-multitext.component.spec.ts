import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, of } from 'rxjs';
import { FormlyMultitextComponent } from './formly-multitext.component';
import { RulesService } from 'src/cm-services/core/rules.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('FormlyMultitextComponent', () => {
  let component: FormlyMultitextComponent;
  let fixture: ComponentFixture<FormlyMultitextComponent>;
  let mockRulesService: jasmine.SpyObj<RulesService>;

  beforeEach(async () => {
    mockRulesService = jasmine.createSpyObj('RulesService', ['processRule'], {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: of(''),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
      } as any,
    });

    await TestBed.configureTestingModule({
      declarations: [FormlyMultitextComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [CMValidators, { provide: RulesService, useValue: mockRulesService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyMultitextComponent, { set: { template: '<div></div>' } })
      .compileComponents();

    fixture = TestBed.createComponent(FormlyMultitextComponent);
    component = fixture.componentInstance;

    // Setup basic field configuration
    component.field = {
      key: 'testMultitext',
      formControl: new FormControl([]),
      templateOptions: {
        label: 'Test Multi-Text Field',
        required: false,
      },
      data: {
        fieldID: 'testMultitext',
        fieldType: 'MultiText',
        fieldWidth: '300px',
        promptWidth: 'col-2',
        field: {
          MaxLength: 255,
        },
      },
    } as FormlyFieldConfig;

    // Initialize the 'to' property to reference templateOptions
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with empty array if no value', () => {
    component.field.formControl.setValue(null);
    component.ngOnInit();
    expect(component.formControl.value).toEqual([]);
  });

  it('should set default display field', () => {
    component.ngOnInit();
    expect(component.displayField).toBe('value');
  });

  it('should use custom display field if provided', () => {
    (component.field as any).props = { ...component.field.templateOptions, displayField: 'customField' };
    component.field.templateOptions.displayField = 'customField';
    component.ngOnInit();
    expect(component.displayField).toBe('customField');
  });

  it('should use custom template item if provided', () => {
    const customTemplate = { name: '', value: '' };
    (component.field as any).props = { ...component.field.templateOptions, templateItem: customTemplate };
    component.field.templateOptions.templateItem = customTemplate;
    component.ngOnInit();
    expect(component.templateItem).toEqual(customTemplate);
  });

  it('should handle multitext change event', () => {
    const newValue = [{ value: 'test1' }, { value: 'test2' }];
    component.ngOnInit();
    component.onMultiTextChange(newValue);
    expect(component.formControl.value).toEqual(newValue);
    expect(component.formControl.touched).toBeTruthy();
  });

  it('should trigger onChange when multitext changes', () => {
    const onChangeSpy = jasmine.createSpy('onChange');
    component.field.data.onChange = onChangeSpy;
    component.ngOnInit();

    component.onMultiTextChange([{ value: 'test' }]);

    expect(onChangeSpy).toHaveBeenCalledWith('testMultitext', '');
  });

  it('should pass correct grid name to onChange for fields in grid', () => {
    const onChangeSpy = jasmine.createSpy('onChange');
    component.field.data.onChange = onChangeSpy;
    component.field.data.inGrid = true;
    component.field.data.parentFieldID = 'parentGrid';
    component.ngOnInit();

    component.onMultiTextChange([{ value: 'test' }]);

    expect(onChangeSpy).toHaveBeenCalledWith('testMultitext', 'parentGrid');
  });

  it('should pass empty string to onChange for fields not in grid', () => {
    const onChangeSpy = jasmine.createSpy('onChange');
    component.field.data.onChange = onChangeSpy;
    component.field.data.inGrid = false;
    component.ngOnInit();

    component.onMultiTextChange([{ value: 'test' }]);

    expect(onChangeSpy).toHaveBeenCalledWith('testMultitext', '');
  });

  it('should handle form save event', (done) => {
    component.ngOnInit();
    mockRulesService.formsaveclickedStatus.next(true);

    setTimeout(() => {
      expect(component.clickedSaveForm).toBeTruthy();
      done();
    }, 100);
  });

  it('should handle mandatory status changes', (done) => {
    const mandatorySubject = new BehaviorSubject('testMultitext');
    Object.defineProperty(mockRulesService, 'mandatoryStatusChange$', {
      get: () => mandatorySubject.asObservable(),
    });

    component.ngOnInit();

    setTimeout(() => {
      expect(component).toBeDefined();
      done();
    }, 100);
  });

  it('should call onChange when fieldData.onChange is defined', () => {
    const onChangeSpy = jasmine.createSpy('onChange');
    component.field.data.onChange = onChangeSpy;
    component.onChange();
    expect(onChangeSpy).toHaveBeenCalledWith('testMultitext', '');
  });

  it('should not throw error when onChange called without fieldData.onChange', () => {
    component.field.data.onChange = undefined;
    expect(() => component.onChange()).not.toThrow();
  });

  describe('onBlurField', () => {
    it('should call fieldData.onBlur with key and empty gridName when not in grid', () => {
      const onBlurSpy = jasmine.createSpy('onBlur');
      component.field.data.onBlur = onBlurSpy;
      component.field.data.inGrid = false;
      component.onBlurField();
      expect(onBlurSpy).toHaveBeenCalledWith('testMultitext', '');
    });

    it('should pass the parent grid field id as gridName when in grid', () => {
      const onBlurSpy = jasmine.createSpy('onBlur');
      component.field.data.onBlur = onBlurSpy;
      component.field.data.inGrid = true;
      component.field.data.parentFieldID = 'parentGrid';
      component.onBlurField();
      expect(onBlurSpy).toHaveBeenCalledWith('testMultitext', 'parentGrid');
    });

    it('should not throw when fieldData.onBlur is not defined', () => {
      component.field.data.onBlur = undefined;
      expect(() => component.onBlurField()).not.toThrow();
    });

    it('should not call onChange when only onBlur is wired, keeping the two hooks independent', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      const onBlurSpy = jasmine.createSpy('onBlur');
      component.field.data.onChange = onChangeSpy;
      component.field.data.onBlur = onBlurSpy;
      component.onBlurField();
      expect(onBlurSpy).toHaveBeenCalled();
      expect(onChangeSpy).not.toHaveBeenCalled();
    });
  });

  describe('requiredArrayValidator', () => {
    it('should return null when field is not mandatory', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', false]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return required error when field is mandatory and array is empty', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toEqual({ required: true });
    });

    it('should return required error when field is mandatory and all items are empty', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([{ value: '' }, { value: '  ' }]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toEqual({ required: true });
    });

    it('should return null when field is mandatory and has at least one item with content', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([{ value: 'test' }, { value: '' }]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should handle string format after transformation', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue('test value');
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toBeNull();
    });
  });

  describe('invalidCharactersArrayValidator', () => {
    it('should return null when no invalid characters are present', () => {
      component.ngOnInit();
      component.formControl.setValue([{ value: 'valid text' }]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return error when ^ character is present', () => {
      component.ngOnInit();
      component.formControl.setValue([{ value: 'text^with^caret' }]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toEqual({ invalidCacheCharacters: '^' });
    });

    it('should return error when ~ character is present', () => {
      component.ngOnInit();
      component.formControl.setValue([{ value: 'text~with~tilde' }]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toEqual({ invalidCacheCharacters: '~' });
    });

    it('should return error when \\ character is present', () => {
      component.ngOnInit();
      component.formControl.setValue([{ value: 'text\\with\\backslash' }]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toEqual({ invalidCacheCharacters: '\\' });
    });

    it('should return error with multiple characters when present', () => {
      component.ngOnInit();
      component.formControl.setValue([{ value: 'text^with~multiple\\chars' }]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result?.invalidCacheCharacters).toContain('^');
      expect(result?.invalidCacheCharacters).toContain('~');
      expect(result?.invalidCacheCharacters).toContain('\\');
    });

    it('should return null when value is not an array', () => {
      component.ngOnInit();
      component.formControl.setValue(null);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should check all items in array', () => {
      component.ngOnInit();
      component.formControl.setValue([{ value: 'valid' }, { value: 'invalid^' }]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toEqual({ invalidCacheCharacters: '^' });
    });

    it('should handle string values in array', () => {
      component.ngOnInit();
      component.formControl.setValue(['valid', 'invalid^']);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toEqual({ invalidCacheCharacters: '^' });
    });

    it('should return null for array with empty objects', () => {
      component.ngOnInit();
      component.formControl.setValue([{ value: '' }, { value: null }]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return null for array with non-string non-object items', () => {
      component.ngOnInit();
      component.formControl.setValue([123, true]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toBeNull();
    });
  });

  describe('requiredArrayValidator - additional branches', () => {
    it('should return required error for null value when mandatory', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue(null);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toEqual({ required: true });
    });

    it('should return required error for empty string when mandatory', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue('   ');
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toEqual({ required: true });
    });

    it('should return null for array with non-null non-string item values', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([{ value: 123 }]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return null for array with primitive non-null non-string items', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([42]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return required error when all items are null', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([null, null]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toEqual({ required: true });
    });
  });

  describe('ngOnInit - inGrid branch', () => {
    it('should not set validators when fieldData.inGrid is true', () => {
      component.field.data.inGrid = true;
      const setValidatorsSpy = spyOn(component.formControl, 'setValidators');
      component.ngOnInit();
      expect(setValidatorsSpy).not.toHaveBeenCalled();
    });

    it('should not call updateValueAndValidity on form save when inGrid is true', () => {
      component.field.data.inGrid = true;
      component.ngOnInit();
      const updateSpy = spyOn(component.formControl, 'updateValueAndValidity');
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.clickedSaveForm).toBeTruthy();
      expect(updateSpy).not.toHaveBeenCalled();
    });

    it('should not call updateValueAndValidity on mandatory change when inGrid is true', () => {
      const mandatorySubject = new BehaviorSubject('');
      Object.defineProperty(mockRulesService, 'mandatoryStatusChange$', {
        get: () => mandatorySubject.asObservable(),
        configurable: true,
      });
      component.field.data.inGrid = true;
      component.ngOnInit();
      const updateSpy = spyOn(component.formControl, 'updateValueAndValidity');
      mandatorySubject.next('testMultitext');
      expect(updateSpy).not.toHaveBeenCalled();
    });
  });

  describe('mandatoryStatusChange$ filtering', () => {
    it('should ignore mandatory changes for other field IDs', () => {
      const mandatorySubject = new BehaviorSubject('');
      Object.defineProperty(mockRulesService, 'mandatoryStatusChange$', {
        get: () => mandatorySubject.asObservable(),
        configurable: true,
      });
      component.ngOnInit();
      const updateSpy = spyOn(component.formControl, 'updateValueAndValidity');
      mandatorySubject.next('otherFieldId');
      expect(updateSpy).not.toHaveBeenCalled();
    });

    it('should call updateValueAndValidity when matching fieldID and not inGrid', () => {
      const mandatorySubject = new BehaviorSubject('');
      Object.defineProperty(mockRulesService, 'mandatoryStatusChange$', {
        get: () => mandatorySubject.asObservable(),
        configurable: true,
      });
      component.field.data.inGrid = false;
      component.ngOnInit();
      const updateSpy = spyOn(component.formControl, 'updateValueAndValidity');
      mandatorySubject.next('testMultitext');
      expect(updateSpy).toHaveBeenCalled();
    });
  });

  describe('requiredArrayValidator - object with null property values', () => {
    it('should filter out objects where all values are null', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([{ value: null }, { name: undefined }]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toEqual({ required: true });
    });

    it('should pass when object has at least one non-null non-string value', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([{ value: null, count: 5 }]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return required for primitive empty strings in array', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue(['', '   ']);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toEqual({ required: true });
    });

    it('should return null for primitive non-empty strings in array', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue(['hello']);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return null when isMandatory map does not contain the fieldID', () => {
      const mockModel = { isMandatory: new Map() };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue([]);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return required when value is a non-array non-string and mandatory', () => {
      const mockModel = { isMandatory: new Map([['testMultitext', true]]) };
      Object.defineProperty(component.field, 'model', { value: mockModel, writable: true });
      component.ngOnInit();
      component.formControl.setValue(123 as any);
      const result = (component as any).requiredArrayValidator(component.formControl);
      expect(result).toEqual({ required: true });
    });
  });

  describe('invalidCharactersArrayValidator - edge cases', () => {
    it('should return null for a non-array string value', () => {
      component.ngOnInit();
      component.formControl.setValue('not an array' as any);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should handle null items in array gracefully', () => {
      component.ngOnInit();
      component.formControl.setValue([null, { value: 'valid' }]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toBeNull();
    });

    it('should return null for empty array', () => {
      component.ngOnInit();
      component.formControl.setValue([]);
      const result = (component as any).invalidCharactersArrayValidator(component.formControl);
      expect(result).toBeNull();
    });
  });

  describe('ngOnInit - existing value branch', () => {
    it('should not reset form control value when it already has a value', () => {
      component.field.formControl.setValue([{ value: 'existing' }]);
      component.ngOnInit();
      expect(component.formControl.value).toEqual([{ value: 'existing' }]);
    });
  });

});
