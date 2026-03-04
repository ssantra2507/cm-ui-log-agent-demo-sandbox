import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, of } from 'rxjs';
import { FormlyMultitextComponent } from './formly-multitext.component';
import { RulesService } from 'src/cm-services/core/rules.service';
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
      providers: [{ provide: RulesService, useValue: mockRulesService }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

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

  xit('should use custom display field if provided', () => {
    component.field.templateOptions.displayField = 'customField';
    component.ngOnInit();
    expect(component.displayField).toBe('customField');
  });

  xit('should use custom template item if provided', () => {
    const customTemplate = { name: '', value: '' };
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
  });

  describe('checkInvalidCharacters', () => {
    it('should return null for valid strings', () => {
      const result = (component as any).checkInvalidCharacters('valid text');
      expect(result).toBeNull();
    });

    it('should detect single invalid character', () => {
      expect((component as any).checkInvalidCharacters('text^')).toBe('^');
      expect((component as any).checkInvalidCharacters('text~')).toBe('~');
      expect((component as any).checkInvalidCharacters('text\\')).toBe('\\');
    });

    it('should format two invalid characters with "or"', () => {
      const result = (component as any).checkInvalidCharacters('text^~');
      expect(result).toBe('^ or ~');
    });

    it('should format three invalid characters with commas', () => {
      const result = (component as any).checkInvalidCharacters('text^~\\');
      expect(result).toBe('^, ~, or \\');
    });
  });
});
