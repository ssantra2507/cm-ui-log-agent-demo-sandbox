import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormlyDateComponent } from './date.component';
import { Component, forwardRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, FormGroup, NG_VALUE_ACCESSOR, ReactiveFormsModule, ControlValueAccessor } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';

@Component({
  standalone: false,
  selector: 'cm-date',
  template: '',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MockCmDateComponent), multi: true }],
})
class MockCmDateComponent implements ControlValueAccessor {
  writeValue() {}
  registerOnChange() {}
  registerOnTouched() {}
}

describe('FormlyDateComponent', () => {
  let component: FormlyDateComponent;
  let fixture: ComponentFixture<FormlyDateComponent>;
  let mockRulesService: any;
  let mandatorySubject: Subject<string>;

  beforeEach(waitForAsync(() => {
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

    TestBed.configureTestingModule({
      declarations: [FormlyDateComponent, MockCmDateComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [{ provide: RulesService, useValue: mockRulesService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyDateComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyDateComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testDate',
      formControl: new FormControl(''),
      templateOptions: {
        label: 'Test Date',
        required: false,
      },
      data: {
        fieldID: 'testDate',
        fieldType: 'DateField',
        fieldWidth: '150px',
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

    it('should subscribe to formsaveclickedStatus', () => {
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.clikedsaveForm).toBeTrue();
    });

    it('should subscribe to mandatoryStatusChange$ for matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('testDate')).not.toThrow();
    });

    it('should trigger onChange with delay when gridNewRowFields matches', fakeAsync(() => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.inGrid = true;
      (component.field as any).data.parentFieldID = 'gridParent';
      (component.field as any).data.onChange = onChangeSpy;
      mockRulesService.gridNewRowFields = {
        GridName: 'gridParent',
        GridFields: ['otherField', 'testDate'],
      };
      component.ngOnInit();
      tick(1001);
      expect(onChangeSpy).toHaveBeenCalled();
    }));

    it('should NOT trigger onChange when gridNewRowFields does not match', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      mockRulesService.gridNewRowFields = null;
      component.ngOnInit();
      expect(onChangeSpy).not.toHaveBeenCalled();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      (component.field as any).data.parentFieldID = 'parentGrid';

      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testDate', 'parentGrid');
    });

    it('should not throw when fieldData.onChange is undefined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });

    it('should not throw when model is available', () => {
      expect(() => component.onChange()).not.toThrow();
    });

    it('should update model[fieldID] when model and field.key are defined (line 94)', () => {
      const modelObj = { testDate: '' };
      const parentGroup = new FormGroup({ testDate: component.field.formControl });
      component.field.formControl.setValue('01/15/2024');
      (component.field as any).model = modelObj;
      (component.field as any).form = parentGroup;
      Object.defineProperty(component, 'model', { get: () => modelObj, configurable: true });
      Object.defineProperty(component, 'form', { get: () => parentGroup, configurable: true });
      component.onChange();
      expect(modelObj['testDate']).toBe('01/15/2024');
    });
  });

  describe('checkDateValidation', () => {
    it('should return true when validationDisplayStatus is true and formControl is INVALID', () => {
      component.formControl.setErrors({ dateSyntax: true });
      expect(component.checkDateValidation(true)).toBeTrue();
    });

    it('should return true when formControl has value and is INVALID', () => {
      component.formControl.setValue('bad');
      component.formControl.setErrors({ dateSyntax: true });
      expect(component.checkDateValidation(false)).toBeTrue();
    });

    it('should return false when formControl is valid', () => {
      component.formControl.setErrors(null);
      expect(component.checkDateValidation(false)).toBeFalse();
    });

    it('should return true when inGrid and yearTooHigh error exists', () => {
      (component.field as any).data.inGrid = true;
      component.formControl.setErrors({ yearTooHigh: true });
      expect(component.checkDateValidation(false)).toBeTrue();
    });

    it('should return false when inGrid but no yearTooHigh error', () => {
      (component.field as any).data.inGrid = true;
      component.formControl.setErrors(null);
      expect(component.checkDateValidation(false)).toBeFalse();
    });
  });
});
