import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { SelectFromListComponent } from './select-from-list.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { NgSelectComponent, NgSelectModule } from '@ng-select/ng-select';
import { By } from '@angular/platform-browser';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { BaseFieldTypes } from 'projects/cm-midas-api';

describe('SelectFromListComponent', () => {
  let component: SelectFromListComponent;
  let fixture: ComponentFixture<SelectFromListComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let mockDictionaryService: jasmine.SpyObj<DictionaryService>;
  let mandatorySubject: Subject<string>;

  beforeEach(async () => {
    mandatorySubject = new Subject<string>();

    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: mandatorySubject.asObservable(),
      gridNewRowFields: null,
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
      },
    };

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['showHideFieldRulesIcon']);
    mockDictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionaryLookup']);

    await TestBed.configureTestingModule({
      declarations: [SelectFromListComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: DictionaryService, useValue: mockDictionaryService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(SelectFromListComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SelectFromListComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testSelectList',
      formControl: new FormControl(''),
      templateOptions: {
        label: 'Test Select From List',
        required: false,
        options: [],
      },
      data: {
        fieldID: 'testSelectList',
        fieldType: 'SelectSingleFromList',
        fieldWidth: '210px',
        promptWidth: 'col-2',
        field: { Column: 0 },
      },
    } as FormlyFieldConfig;
  });

  afterEach(() => {
    component.ngOnDestroy();
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set gridName to empty when not inGrid', () => {
      component.ngOnInit();
      expect(component.gridName).toBe('');
    });

    it('should set gridName to parentFieldID when inGrid', () => {
      (component.field as any).data.inGrid = true;
      (component.field as any).data.parentFieldID = 'parentGrid';
      component.ngOnInit();
      expect(component.gridName).toBe('parentGrid');
    });

    it('should call showHideFieldRulesIcon', () => {
      component.ngOnInit();
      expect(mockFieldRulesService.showHideFieldRulesIcon).toHaveBeenCalledWith(component.fieldData);
    });

    it('should call getOptions when queryParams is defined', () => {
      component.field.templateOptions.queryParams = { Dictionary: 'test' };
      mockDictionaryService.getDictionaryLookup.and.returnValue(of({ Results: { Dict: [] } } as any));
      component.ngOnInit();
      expect(mockDictionaryService.getDictionaryLookup).toHaveBeenCalled();
    });

    it('should not call getOptions when queryParams is undefined', () => {
      component.field.templateOptions.queryParams = undefined;
      component.ngOnInit();
      expect(mockDictionaryService.getDictionaryLookup).not.toHaveBeenCalled();
    });

    it('should trigger onChange with delay when gridNewRowFields matches', fakeAsync(() => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.inGrid = true;
      (component.field as any).data.parentFieldID = 'gridParent';
      (component.field as any).data.onChange = onChangeSpy;
      mockRulesService.gridNewRowFields = {
        GridName: 'gridParent',
        GridFields: ['testSelectList'],
      };
      component.ngOnInit();
      tick(1001);
      expect(onChangeSpy).toHaveBeenCalled();
    }));

    it('should subscribe to mandatoryStatusChange$ for matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('testSelectList')).not.toThrow();
    });
  });

  describe('parseDictionary', () => {
    it('should parse dictionary response into option array', () => {
      const response = {
        Results: {
          Dict: [
            { DisplayValue: 'Option 1', OID: 1, Code: 'O1' },
            { DisplayValue: 'Option 2', OID: 2, Code: 'O2' },
          ],
        },
      } as any;
      const result = component.parseDictionary(response);
      expect(result.length).toBe(2);
      expect(result[0]).toEqual({ label: 'Option 1', value: 1, code: 'O1' });
      expect(result[1]).toEqual({ label: 'Option 2', value: 2, code: 'O2' });
    });

    it('should return empty array when Results is null', () => {
      const result = component.parseDictionary({ Results: null } as any);
      expect(result).toEqual([]);
    });

    it('should return empty array when response is null', () => {
      const result = component.parseDictionary(null);
      expect(result).toEqual([]);
    });
  });

  describe('getFormlySelectCSS', () => {
    it('should return invalid CSS when ruleServiceCheck is true, array is empty, and INVALID', () => {
      component.formControl.setValue([]);
      component.formControl.setErrors({ required: true });
      const result = (component as any).getFormlySelectCSS(true);
      expect(result).toContain('select-field-invalid');
    });

    it('should return invalid CSS when ruleServiceCheck is true, value is falsy, and INVALID', () => {
      component.formControl.setValue(null);
      component.formControl.setErrors({ required: true });
      const result = (component as any).getFormlySelectCSS(true);
      expect(result).toContain('select-field-invalid');
    });

    it('should return empty string when ruleServiceCheck is false', () => {
      const result = (component as any).getFormlySelectCSS(false);
      expect(result).toBe('');
    });

    it('should return empty string when formControl is valid', () => {
      component.formControl.setErrors(null);
      const result = (component as any).getFormlySelectCSS(true);
      expect(result).toBe('');
    });
  });

  describe('getSelectFieldValues', () => {
    it('should return empty string for undefined field', () => {
      (component as any).field = undefined;
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('');
    });

    it('should return label from defaultValue for SelectSingleFromList', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.SelectSingleFromList;
      component.field.defaultValue = { label: 'Test Label' };
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('Test Label');
    });

    it('should return concatenated labels from defaultValue array', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.SelectSingleFromList;
      component.field.defaultValue = [
        { label: 'Label 1' },
        { label: 'Label 2' },
      ];
      const result = (component as any).getSelectFieldValues();
      expect(result).toContain('Label 1');
      expect(result).toContain('Label 2');
    });

    it('should return formControl value label for SelectSingleFromList when no defaultValue', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.SelectSingleFromList;
      component.field.defaultValue = undefined;
      component.formControl.setValue({ label: 'FC Label' });
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('FC Label');
    });

    it('should return formControl value for YesNo types', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.YesNo;
      component.field.templateOptions.selectedValue = 'Yes';
      component.formControl.setValue({ label: 'Yes' });
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('Yes');
    });

    it('should return formControl value as string for other field types', () => {
      (component.field as any).data.fieldType = 'OtherType';
      component.formControl.setValue('plain value');
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('plain value');
    });

    it('should return empty fieldValue when no value is found', () => {
      (component.field as any).data.fieldType = 'OtherType';
      component.formControl.setValue(null);
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('');
    });

    it('should return formControl value as string for non-SelectSingle non-YesNo fieldType with value (line 167)', () => {
      (component.field as any).data.fieldType = 'OtherType';
      component.formControl.setValue('someStringValue');
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('someStringValue');
    });

    it('should resolve fieldType from model.fieldType map when fieldData has no fieldType (line 128)', () => {
      (component.field as any).data.fieldType = undefined;
      const fieldTypeMap = new Map<string, string>();
      fieldTypeMap.set('testSelectList', BaseFieldTypes.SelectSingleFromList);
      (component.field as any).data.model = { fieldType: fieldTypeMap };
      (component.field as any).data.fieldID = 'testSelectList';
      component.field.defaultValue = [{ label: 'Item A' }];
      const result = (component as any).getSelectFieldValues();
      expect(result).toContain('Item A');
    });

    it('should return empty string for YesNo type when formControl.value is null (line 162 null branch)', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.YesNo;
      component.field.templateOptions.selectedValue = 'Yes';
      component.formControl.setValue(null);
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('');
    });

    it('should fall back to selectedValue via nullish coalescing when formControl.value.label is undefined (line 163)', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.YesNoBlank;
      component.field.templateOptions.selectedValue = 'No';
      component.formControl.setValue({ label: undefined });
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('No');
    });

    it('should enter YesNo branch via formControl.value.label when selectedValue conditions are all falsy (line 158)', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.YesNoUnknown;
      component.field.templateOptions.selectedValue = undefined;
      component.formControl.setValue({ label: 'Unknown' });
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('Unknown');
    });

    it('should return formControl value label for SelectSingleFromList when defaultValue is the string "undefined"', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.SelectSingleFromList;
      component.field.defaultValue = 'undefined';
      component.formControl.setValue({ label: 'From FormControl' });
      const result = (component as any).getSelectFieldValues();
      expect(result).toBe('From FormControl');
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      (component.field as any).data.parentFieldID = 'parentGrid';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testSelectList', 'parentGrid');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });
  });

  describe('clearable binding', () => {
    // Uses the component's real template (outer suite overrides it with a stub div),
    // so this block gets its own TestBed to assert the [clearable] input actually reaches ng-select.
    let realFixture: ComponentFixture<SelectFromListComponent>;
    let realComponent: SelectFromListComponent;

    beforeEach(async () => {
      await TestBed.resetTestingModule()
        .configureTestingModule({
          declarations: [SelectFromListComponent],
          imports: [ReactiveFormsModule, FormlyModule.forRoot(), NgSelectModule],
          providers: [
            { provide: RulesService, useValue: mockRulesService },
            { provide: FieldRulesService, useValue: mockFieldRulesService },
            { provide: DictionaryService, useValue: mockDictionaryService },
          ],
          schemas: [NO_ERRORS_SCHEMA],
        })
        .compileComponents();

      realFixture = TestBed.createComponent(SelectFromListComponent);
      realComponent = realFixture.componentInstance;
      realComponent.field = {
        key: 'testSelectList',
        formControl: new FormControl(''),
        templateOptions: {
          label: 'Test Select From List',
          required: false,
          options: [],
        },
        data: {
          fieldID: 'testSelectList',
          fieldType: 'SelectSingleFromList',
          fieldWidth: '210px',
          promptWidth: 'col-2',
          field: { Column: 0 },
        },
      } as FormlyFieldConfig;
    });

    afterEach(() => {
      realComponent.ngOnDestroy();
      realFixture.destroy();
    });

    it('should default clearable to true when to.clearable is not set', () => {
      realComponent.field.templateOptions.clearable = undefined;
      realFixture.detectChanges();
      const select = realFixture.debugElement.query(By.directive(NgSelectComponent))
        .componentInstance as NgSelectComponent;
      expect(select.clearable()).toBe(true);
    });

    it('should set clearable to true when to.clearable is explicitly true', () => {
      realComponent.field.templateOptions.clearable = true;
      realFixture.detectChanges();
      const select = realFixture.debugElement.query(By.directive(NgSelectComponent))
        .componentInstance as NgSelectComponent;
      expect(select.clearable()).toBe(true);
    });
  });
});
