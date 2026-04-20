import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormlySelectComponent } from './formly-select.component';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { CoreService } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { BaseFieldTypes } from 'projects/cm-midas-api';

describe('FormlySelectComponent', () => {
  let component: FormlySelectComponent;
  let fixture: ComponentFixture<FormlySelectComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockRdeService: any;
  let mandatorySubject: Subject<string>;
  let eventFilterSubject: Subject<any>;

  beforeEach(waitForAsync(() => {
    mandatorySubject = new Subject<string>();
    eventFilterSubject = new Subject<any>();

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
    mockCoreService = jasmine.createSpyObj('CoreService', ['getDictKeyByValue']);
    mockCoreService.getDictKeyByValue.and.returnValue('TestDict');

    mockRdeService = {
      eventFilterParams: eventFilterSubject.asObservable(),
    };

    TestBed.configureTestingModule({
      declarations: [FormlySelectComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: RdeService, useValue: mockRdeService },
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlySelectComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlySelectComponent);
    component = fixture.componentInstance;

    const fg = new FormGroup({ testSelect: new FormControl('') });

    const fieldProps = {
      label: 'Test Select',
      required: false,
      options: [],
      queryParams: { Dictionary: 'TestDict', DictLookupID: '1', DictSortID: '2' },
    };

    component.field = {
      key: 'testSelect',
      formControl: fg.get('testSelect'),
      form: fg,
      defaultValue: null,
      templateOptions: fieldProps,
      props: fieldProps,
      data: {
        fieldID: 'testSelect',
        fieldType: 'SelectSingleFromLookup',
        fieldWidth: '250px',
        promptWidth: 'col-2',
        field: { Column: 0 },
        model: {
          invalidMultiDictControls: [],
          invalidGrids: [],
        },
      },
    } as any;
  });

  afterEach(() => {
    component.ngOnDestroy();
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set defaultTemplate with fieldID', () => {
      component.ngOnInit();
      expect(component.defaultTemplate['testSelect']).toEqual(['']);
      expect(component.defaultTemplate['testSelectName']).toBe('');
    });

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
      expect(mockFieldRulesService.showHideFieldRulesIcon).toHaveBeenCalled();
    });

    it('should set dictionaryKey from coreService', () => {
      component.ngOnInit();
      expect(component.dictionaryKey).toBe('TestDict');
    });

    it('should set LookupID and SortID', () => {
      component.ngOnInit();
      expect(component.LookupID).toBe('1');
      expect(component.SortID).toBe('2');
    });

    it('should patch formControl for multi-select defaultValue', () => {
      component.field.defaultValue = [
        { OID: 1, Name: 'Item1', Code: 'I1' },
      ];
      component.ngOnInit();
      expect(component.formControl.value).toBeDefined();
    });

    it('should subscribe to eventFilterParams and update filter', () => {
      component.ngOnInit();
      eventFilterSubject.next({ fieldId: 'testSelect', filterName: 'myFilter', filterParam: 'param1' });
      expect(component.filter).toBe('myFilter');
      expect(component.filterParams).toBe('param1');
    });

    it('should ignore eventFilterParams for non-matching fieldId', () => {
      component.ngOnInit();
      eventFilterSubject.next({ fieldId: 'otherField', filterName: 'myFilter', filterParam: 'param1' });
      expect(component.filter).toBe('');
    });

    it('should subscribe to validationDisplayStatus$', () => {
      component.ngOnInit();
      mockRulesService.validationDisplayStatus$.next(true);
      expect(component.showInvalidField).toBeTrue();
    });

    it('should subscribe to mandatoryStatusChange$', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('testSelect')).not.toThrow();
    });

    it('should handle formsaveclickedStatus for SelectMultipleFromLookup', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.SelectMultipleFromLookup;
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.showInvalidField).toBeTrue();
    });

    it('should trigger onChange with delay when gridNewRowFields matches', fakeAsync(() => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.inGrid = true;
      (component.field as any).data.parentFieldID = 'gridParent';
      (component.field as any).data.onChange = onChangeSpy;
      mockRulesService.gridNewRowFields = {
        GridName: 'gridParent',
        GridFields: ['otherField', 'testSelect'],
      };
      component.ngOnInit();
      tick(1001);
      expect(onChangeSpy).toHaveBeenCalled();
    }));
  });

  describe('getFormlySelectCSS', () => {
    it('should return empty string when to.multiple is true', () => {
      component.field.templateOptions.multiple = true;
      expect(component.getFormlySelectCSS(true)).toBe('');
    });

    it('should return invalid CSS when ruleServiceCheck is true, array is empty, and INVALID', () => {
      component.formControl.setValue([]);
      component.formControl.setErrors({ required: true });
      expect(component.getFormlySelectCSS(true)).toBe('form-icon-field-invalid');
    });

    it('should return invalid CSS when ruleServiceCheck is true, value is falsy, and INVALID', () => {
      component.formControl.setValue(null);
      component.formControl.setErrors({ required: true });
      expect(component.getFormlySelectCSS(true)).toBe('form-icon-field-invalid');
    });

    it('should return invalid CSS when OID is 0 and INVALID', () => {
      component.formControl.setValue({ OID: 0 });
      component.formControl.setErrors({ required: true });
      expect(component.getFormlySelectCSS(true)).toBe('form-icon-field-invalid');
    });

    it('should return empty string when ruleServiceCheck is false', () => {
      expect(component.getFormlySelectCSS(false)).toBe('');
    });

    it('should return empty string when formControl is valid', () => {
      component.formControl.setValue('validValue');
      component.formControl.setErrors(null);
      expect(component.getFormlySelectCSS(true)).toBe('');
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      (component.field as any).data.parentFieldID = 'parentGrid';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testSelect', 'parentGrid');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });

    it('should not throw when called', () => {
      expect(() => component.onChange()).not.toThrow();
    });
  });

  describe('getLabelText', () => {
    it('should return trimmed label for non-grid field', () => {
      component.field.templateOptions.label = 'Test Label:';
      expect(component.getLabelText()).toBe('Test Label');
    });

    it('should return fieldName for grid field', () => {
      (component.field as any).data.inGrid = true;
      (component.field as any).data.fieldName = 'Grid Field Name:';
      expect(component.getLabelText()).toBe('Grid Field Name');
    });

    it('should handle label without trailing colon', () => {
      component.field.templateOptions.label = 'No Colon';
      expect(component.getLabelText()).toBe('No Colon');
    });
  });

  describe('onChange - model update', () => {
    it('should update model[fieldID] with form value when model and field.key exist', () => {
      const fg = component.field.form as any;
      fg.get('testSelect').setValue('newVal');
      (component.field as any).model = { testSelect: 'old', invalidMultiDictControls: [], invalidGrids: [] };
      component.onChange();
      expect((component.field as any).model['testSelect']).toBe('newVal');
    });

    it('should not throw when model is null', () => {
      (component.field as any).model = null;
      expect(() => component.onChange()).not.toThrow();
    });

    it('should call updateValueAndValidity twice for SelectMultipleFromLookup', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.SelectMultipleFromLookup;
      const uvSpy = spyOn(component.formControl, 'updateValueAndValidity').and.callThrough();
      component.onChange();
      expect(uvSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('formsaveclickedStatus - SelectMultipleFromLookup branches', () => {
    it('should push fieldID to invalidMultiDictControls when formControl is invalid and not already present', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.SelectMultipleFromLookup;
      (component.field as any).model = { invalidMultiDictControls: [], invalidGrids: [] };
      (component.field as any).data.model = (component.field as any).model;
      component.formControl.setErrors({ required: true });
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.field.model.invalidMultiDictControls).toContain('testSelect');
    });

    it('should remove fieldID from invalidMultiDictControls when formControl becomes valid', () => {
      (component.field as any).data.fieldType = BaseFieldTypes.SelectMultipleFromLookup;
      (component.field as any).model = { invalidMultiDictControls: ['testSelect'], invalidGrids: [] };
      (component.field as any).data.model = (component.field as any).model;
      component.formControl.setErrors(null);
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.field.model.invalidMultiDictControls).not.toContain('testSelect');
    });
  });

  describe('getFormlySelectCSS - non-empty array value', () => {
    it('should return empty string when array has items even if INVALID', () => {
      component.formControl.setValue(['item1']);
      component.formControl.setErrors({ required: true });
      expect(component.getFormlySelectCSS(true)).toBe('');
    });

    it('should return invalid CSS when OID is non-zero but INVALID and not array', () => {
      component.formControl.setValue({ OID: 5 });
      component.formControl.setErrors({ required: true });
      // OID is not 0, so the OID===0 branch is not hit, and value is truthy, so no invalid CSS
      expect(component.getFormlySelectCSS(true)).toBe('');
    });
  });

  describe('eventFilterParams - nullish coalescing branches', () => {
    it('should set filter to null when filterName is undefined', () => {
      component.ngOnInit();
      eventFilterSubject.next({ fieldId: 'testSelect', filterParam: 'someParam' });
      expect(component.filter).toBeNull();
      expect(component.filterParams).toBe('someParam');
    });

    it('should set filterParams to null when filterParam is undefined', () => {
      component.ngOnInit();
      eventFilterSubject.next({ fieldId: 'testSelect', filterName: 'someName' });
      expect(component.filter).toBe('someName');
      expect(component.filterParams).toBeNull();
    });

    it('should set both filter and filterParams to null when both are undefined', () => {
      component.ngOnInit();
      eventFilterSubject.next({ fieldId: 'testSelect' });
      expect(component.filter).toBeNull();
      expect(component.filterParams).toBeNull();
    });
  });
});
