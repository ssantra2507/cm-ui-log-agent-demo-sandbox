import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { RadioGroupTemplateComponent } from './radio-group-template.component';
import { NO_ERRORS_SCHEMA, ElementRef } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { FormlySelectModule } from '@ngx-formly/core/select';
import { BehaviorSubject, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';
import { BaseFieldTypes } from 'projects/cm-midas-api';

describe('RadioGroupTemplateComponent', () => {
  let component: RadioGroupTemplateComponent;
  let fixture: ComponentFixture<RadioGroupTemplateComponent>;
  let mockRulesService: any;
  let mandatorySubject: Subject<string>;

  beforeEach(async () => {
    mandatorySubject = new Subject<string>();

    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: mandatorySubject.asObservable(),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
      },
    };

    await TestBed.configureTestingModule({
      declarations: [RadioGroupTemplateComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot(), FormlySelectModule],
      providers: [{ provide: RulesService, useValue: mockRulesService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(RadioGroupTemplateComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RadioGroupTemplateComponent);
    component = fixture.componentInstance;

    const fg = new FormGroup({ testRadio: new FormControl('') });

    component.field = {
      key: 'testRadio',
      id: 'testRadio',
      formControl: fg.get('testRadio'),
      form: fg,
      templateOptions: {
        label: 'Test Radio',
        required: false,
        options: [
          { label: 'Yes', value: 'Yes' },
          { label: 'No', value: 'No' },
        ],
      },
      options: {
        fieldChanges: new Subject<any>(),
      },
      data: {
        fieldID: 'testRadio',
        fieldType: 'YesNo',
        fieldWidth: '300px',
        promptWidth: 'col-2',
        field: { Column: 0, Mandatory: false },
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
    it('should set selectedValue from templateOptions.selectedValue when available', () => {
      component.field.templateOptions.selectedValue = 'Yes';
      component.ngOnInit();
      expect(component.selectedValue).toBe('Yes');
    });

    it('should set selectedValue from form value when available', () => {
      component.field.templateOptions.selectedValue = undefined;
      (component as any).form.get('testRadio').setValue('No');
      component.ngOnInit();
      expect(component.selectedValue).toBe('No');
    });

    it('should set selectedValue to empty string for YesNoBlank fieldType', () => {
      component.field.templateOptions.selectedValue = undefined;
      (component as any).form.get('testRadio').setValue(null);
      (component.field as any).data.fieldType = BaseFieldTypes.YesNoBlank;
      component.ngOnInit();
      expect(component.selectedValue).toBe('');
    });

    it('should set selectedValue to empty string for YesNoNABlank fieldType', () => {
      component.field.templateOptions.selectedValue = undefined;
      (component as any).form.get('testRadio').setValue(null);
      (component.field as any).data.fieldType = BaseFieldTypes.YesNoNABlank;
      component.ngOnInit();
      expect(component.selectedValue).toBe('');
    });

    it('should set selectedValue to empty string for YesNoUnknownBlank fieldType', () => {
      component.field.templateOptions.selectedValue = undefined;
      (component as any).form.get('testRadio').setValue(null);
      (component.field as any).data.fieldType = BaseFieldTypes.YesNoUnknownBlank;
      component.ngOnInit();
      expect(component.selectedValue).toBe('');
    });

    it('should set selectedValue to null for other field types with no value', () => {
      component.field.templateOptions.selectedValue = undefined;
      (component as any).form.get('testRadio').setValue(null);
      (component.field as any).data.fieldType = 'RadioGroup';
      component.ngOnInit();
      expect(component.selectedValue).toBeNull();
    });

    it('should set uid to a numeric value', () => {
      component.ngOnInit();
      expect(component.uid).toBeGreaterThan(0);
    });

    it('should set selectedValue from form when value is 0', () => {
      component.field.templateOptions.selectedValue = undefined;
      (component as any).form.get('testRadio').setValue(0);
      component.ngOnInit();
      expect(component.selectedValue).toBe(0);
    });

    it('should subscribe to formsaveclickedStatus', () => {
      component.ngOnInit();
      expect(() => mockRulesService.formsaveclickedStatus.next(true)).not.toThrow();
    });

    it('should subscribe to mandatoryStatusChange$', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('testRadio')).not.toThrow();
    });

    it('should subscribe to fieldChanges and call onChange when field becomes visible', () => {
      const fieldChangesSubject = new Subject<any>();
      (component.field as any).options = { fieldChanges: fieldChangesSubject };
      spyOn(component, 'onChange');
      component.ngOnInit();
      fieldChangesSubject.next({ field: { id: 'testRadio' }, type: 'hidden', value: false });
      expect(component.onChange).toHaveBeenCalled();
    });

    it('should NOT call onChange when field becomes hidden', () => {
      const fieldChangesSubject = new Subject<any>();
      (component.field as any).options = { fieldChanges: fieldChangesSubject };
      spyOn(component, 'onChange');
      component.ngOnInit();
      fieldChangesSubject.next({ field: { id: 'testRadio' }, type: 'hidden', value: true });
      expect(component.onChange).not.toHaveBeenCalled();
    });
  });

  describe('uniqueIdentifer', () => {
    it('should return option label', () => {
      expect(component.uniqueIdentifer({ label: 'Yes', value: 'Y' })).toBe('Yes');
    });

    it('should return undefined for null option', () => {
      expect(component.uniqueIdentifer(null)).toBeUndefined();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange with debounce when defined', fakeAsync(() => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.onChange();
      tick(11);
      expect(onChangeSpy).toHaveBeenCalledWith('testRadio');
    }));

    it('should not throw when fieldData.onChange is undefined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });

    it('should debounce rapid onChange calls', fakeAsync(() => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.onChange();
      component.onChange();
      component.onChange();
      tick(11);
      expect(onChangeSpy).toHaveBeenCalledTimes(1);
    }));
  });

  describe('getFormlyRadioCss', () => {
    it('should return invalid CSS when ruleServiceCheck is true, mandatory, empty value, invalid, index 0', () => {
      (component.field as any).data.field.Mandatory = true;
      component.formControl.setValue('');
      component.formControl.setErrors({ required: true });
      const result = (component as any).getFormlyRadioCss(true, 0);
      expect(result).toContain('radio-invalid');
      expect(result).toContain('form-icon-field-invalid');
    });

    it('should return empty string when ruleServiceCheck is false', () => {
      const result = (component as any).getFormlyRadioCss(false, 0);
      expect(result).toBe('');
    });

    it('should return empty string when not mandatory', () => {
      (component.field as any).data.field.Mandatory = false;
      const result = (component as any).getFormlyRadioCss(true, 0);
      expect(result).toBe('');
    });

    it('should return empty string when index is not 0', () => {
      (component.field as any).data.field.Mandatory = true;
      component.formControl.setValue('');
      component.formControl.setErrors({ required: true });
      const result = (component as any).getFormlyRadioCss(true, 1);
      expect(result).toBe('');
    });

    it('should return empty string when formControl has value', () => {
      (component.field as any).data.field.Mandatory = true;
      component.formControl.setValue('Yes');
      const result = (component as any).getFormlyRadioCss(true, 0);
      expect(result).toBe('');
    });
  });
});
