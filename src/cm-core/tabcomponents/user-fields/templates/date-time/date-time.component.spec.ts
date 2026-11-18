import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormlyDateTimeComponent } from './date-time.component';
import { Component, NO_ERRORS_SCHEMA, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormGroup,
} from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';
import { CMValidators } from 'src/cm-core/classes/validators';

/** Minimal `cm-date`/`cm-time` test doubles providing a ControlValueAccessor so `[formControl]` in
 *  the real template resolves (the real controls pull in their full UIControlComponent dependency
 *  chain, which is out of scope for this template-rendering test). */
@Component({
  standalone: false,
  selector: 'cm-date',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => FakeCmDateComponent), multi: true }],
})
class FakeCmDateComponent implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

@Component({
  standalone: false,
  selector: 'cm-time',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => FakeCmTimeComponent), multi: true }],
})
class FakeCmTimeComponent implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

describe('DateTimeComponent', () => {
  let component: FormlyDateTimeComponent;
  let fixture: ComponentFixture<FormlyDateTimeComponent>;
  let mockRulesService: any;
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

    await TestBed.configureTestingModule({
      declarations: [FormlyDateTimeComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        CMValidators,
        { provide: RulesService, useValue: mockRulesService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyDateTimeComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyDateTimeComponent);
    component = fixture.componentInstance;

    const dateTimeControl = new FormControl('');
    const parentGroup = new FormGroup({ testDateTime: dateTimeControl });

    const fieldProps = {
      label: 'Test DateTime',
      required: false,
      hideRequiredMarker: true,
    };

    component.field = {
      key: 'testDateTime',
      formControl: dateTimeControl,
      templateOptions: fieldProps,
      props: fieldProps,
      data: {
        fieldID: 'testDateTime',
        fieldType: 'CombinedDateTime',
        fieldWidth: '300px',
        promptWidth: 'col-2',
        field: { Column: 0 },
        inGrid: false,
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
    it('should set isLoading to false after init', () => {
      component.ngOnInit();
      expect(component.isLoading).toBeFalse();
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

    it('should parse initial value with date and time', () => {
      component.field.formControl.setValue('01/01/2024#10:30');
      component.ngOnInit();
      expect((component as any).dateFC.value).toBe('01/01/2024');
      expect((component as any).timeFC.value).toBe('10:30');
    });

    it('should parse initial value with date only', () => {
      component.field.formControl.setValue('01/01/2024');
      component.ngOnInit();
      expect((component as any).dateFC.value).toBe('01/01/2024');
    });

    it('should handle empty initial value', () => {
      component.field.formControl.setValue('');
      component.ngOnInit();
      expect((component as any).dateFC.value).toBe('');
    });

    it('should subscribe to formControl valueChanges', () => {
      component.ngOnInit();
      component.field.formControl.setValue('02/02/2024#14:00');
      expect((component as any).dateFC.value).toBe('02/02/2024');
      expect((component as any).timeFC.value).toBe('14:00');
    });

    it('should clear dateFC and timeFC when value becomes null', () => {
      component.field.formControl.setValue('01/01/2024#10:00');
      component.ngOnInit();
      component.field.formControl.setValue(null);
      expect((component as any).dateFC.value).toBeNull();
      expect((component as any).timeFC.value).toBeNull();
    });

    it('should also clear field.formControl if it still has a value when val is falsy (line 138)', () => {
      component.ngOnInit();
      // Set a value, then set to empty string (falsy) to trigger the !val branch
      component.field.formControl.setValue('01/01/2024#10:00');
      component.field.formControl.setValue('');
      expect((component as any).dateFC.value).toBeNull();
      expect((component as any).timeFC.value).toBeNull();
    });

    it('should call field.formControl.setValue(null) when val is falsy but formControl.value is still truthy (line 137-138)', () => {
      component.ngOnInit();
      // Set a truthy value on the formControl
      component.field.formControl.setValue('01/01/2024#10:00');

      // Now spy on setValue so subsequent calls do not actually change the value
      const setValueSpy = spyOn(component.field.formControl, 'setValue');

      // Emit a falsy value directly through valueChanges while formControl.value remains truthy
      (component.field.formControl.valueChanges as any).emit(null);

      // The subscription should have called setValue(null) at line 138
      // because val was falsy but this.field.formControl.value was still '01/01/2024#10:00'
      expect(setValueSpy).toHaveBeenCalledWith(null);
    });

    it('should handle mandatoryStatusChange$ for matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('testDateTime')).not.toThrow();
    });

    it('should ignore mandatoryStatusChange$ for non-matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('otherField')).not.toThrow();
    });
  });

  describe('ngDoCheck', () => {
    it('should set formParent from field.formControl.parent', () => {
      component.ngOnInit();
      component.ngDoCheck();
      expect((component as any).formParent).toBe(component.field.formControl.parent);
    });
  });

  describe('getDateValidators', () => {
    it('should include Validators.required when required and not inGrid and CombinedDateTime', () => {
      component.field.templateOptions.required = true;
      component.field.templateOptions.hideRequiredMarker = false;
      (component.field as any).data.inGrid = false;
      (component.field as any).data.fieldType = 'CombinedDateTime';
      component.ngOnInit();
      const validators = component.getDateValidators();
      expect(validators.length).toBe(2);
    });

    it('should only include dateSyntaxValidator when not required', () => {
      component.field.templateOptions.required = false;
      component.ngOnInit();
      const validators = component.getDateValidators();
      expect(validators.length).toBe(1);
    });

    it('should only include dateSyntaxValidator when hideRequiredMarker is true', () => {
      component.field.templateOptions.required = true;
      component.field.templateOptions.hideRequiredMarker = true;
      component.ngOnInit();
      const validators = component.getDateValidators();
      expect(validators.length).toBe(1);
    });
  });

  describe('getTimeValidators', () => {
    it('should include Validators.required when required and not inGrid and CombinedDateTime', () => {
      component.field.templateOptions.required = true;
      component.field.templateOptions.hideRequiredMarker = false;
      (component.field as any).data.inGrid = false;
      (component.field as any).data.fieldType = 'CombinedDateTime';
      component.ngOnInit();
      const validators = component.getTimeValidators();
      expect(validators.length).toBe(2);
    });

    it('should only include validateTime when not required', () => {
      component.field.templateOptions.required = false;
      component.ngOnInit();
      const validators = component.getTimeValidators();
      expect(validators.length).toBe(1);
    });
  });

  describe('setParentFC', () => {
    it('should combine date and time into parent formControl', () => {
      component.ngOnInit();
      (component as any).dateFC.setValue('01/01/2024');
      (component as any).timeFC.setValue('10:30');
      const parentGroup = new FormGroup({}) as UntypedFormGroup;
      (component as any).formParent = parentGroup;
      parentGroup.addControl('dt-testDateTime-time', new FormControl());
      parentGroup.addControl('dt-testDateTime-date', new FormControl());
      component.setParentFC();
      expect(component.field.formControl.value).toBe('01/01/2024#10:30');
    });

    it('should set date only when time is empty', () => {
      component.ngOnInit();
      (component as any).dateFC.setValue('01/01/2024');
      (component as any).timeFC.setValue(null);
      const parentGroup = new FormGroup({}) as UntypedFormGroup;
      (component as any).formParent = parentGroup;
      parentGroup.addControl('dt-testDateTime-time', new FormControl());
      parentGroup.addControl('dt-testDateTime-date', new FormControl());
      component.setParentFC();
      expect(component.field.formControl.value).toBe('01/01/2024');
    });

    it('should set time only with hash prefix when date is empty', () => {
      component.ngOnInit();
      (component as any).dateFC.setValue(null);
      (component as any).timeFC.setValue('10:30');
      const parentGroup = new FormGroup({}) as UntypedFormGroup;
      (component as any).formParent = parentGroup;
      parentGroup.addControl('dt-testDateTime-time', new FormControl());
      parentGroup.addControl('dt-testDateTime-date', new FormControl());
      component.setParentFC();
      expect(component.field.formControl.value).toBe('#10:30');
    });

    it('should set null when both date and time are empty', () => {
      component.ngOnInit();
      (component as any).dateFC.setValue(null);
      (component as any).timeFC.setValue(null);
      const parentGroup = new FormGroup({}) as UntypedFormGroup;
      (component as any).formParent = parentGroup;
      parentGroup.addControl('dt-testDateTime-time', new FormControl());
      parentGroup.addControl('dt-testDateTime-date', new FormControl());
      component.setParentFC();
      expect(component.field.formControl.value).toBeNull();
    });

    it('should NOT overwrite parent date/time slots with a string (keeps real controls)', () => {
      component.ngOnInit();
      (component as any).dateFC.setValue('01/01/2024');
      (component as any).timeFC.setValue('10:30');
      const parentGroup = new FormGroup({}) as UntypedFormGroup;
      (component as any).formParent = parentGroup;
      const timeCtrl = new FormControl();
      const dateCtrl = new FormControl();
      parentGroup.addControl('dt-testDateTime-time', timeCtrl);
      parentGroup.addControl('dt-testDateTime-date', dateCtrl);

      component.setParentFC();

      // The slots must still hold real AbstractControls, not the combined string.
      // Overwriting them with a string previously crashed Formly's changeHideState
      // when a TAB/GROUP with a CombinedDateTime was hidden by InvisibleAndDelete.
      expect(parentGroup.controls['dt-testDateTime-time']).toBe(timeCtrl);
      expect(parentGroup.controls['dt-testDateTime-date']).toBe(dateCtrl);
      expect(typeof parentGroup.controls['dt-testDateTime-time']).not.toBe('string');
    });
  });

  describe('checkDateValidation', () => {
    it('should return true when validationDisplayStatus is true and dateFC is INVALID', () => {
      component.ngOnInit();
      (component as any).dateFC.setErrors({ dateSyntax: true });
      expect(component.checkDateValidation(true)).toBeTrue();
    });

    it('should return true when dateFC has value and is INVALID', () => {
      component.ngOnInit();
      (component as any).dateFC.setValue('bad');
      (component as any).dateFC.setErrors({ dateSyntax: true });
      expect(component.checkDateValidation(false)).toBeTrue();
    });

    it('should return false when dateFC is valid and no validation display', () => {
      component.ngOnInit();
      (component as any).dateFC.setErrors(null);
      expect(component.checkDateValidation(false)).toBeFalse();
    });

    // AB#1804925: the dedicated `inGrid && yearTooHigh` early-display gate was removed (that error
    // key is never produced anymore) — a yearTooHigh-only error with no value and no
    // validationDisplayStatus no longer forces the row true on its own.
    it('should return false when inGrid and a (now-unreachable) yearTooHigh error exists with no value/display status', () => {
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      (component as any).dateFC.setErrors({ yearTooHigh: true });
      expect(component.checkDateValidation(false)).toBeFalse();
    });

    it('should still return true when inGrid and dateFC is INVALID with a value', () => {
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      (component as any).dateFC.setValue('bad');
      (component as any).dateFC.setErrors({ dateSyntax: true });
      expect(component.checkDateValidation(false)).toBeTrue();
    });

    it('should return true when inGrid and formControl has required error with showDateError', () => {
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      component.field.formControl.setErrors({ required: true });
      component.showDateError = true;
      expect(component.checkDateValidation(false)).toBeTrue();
    });
  });

  describe('markAsDirtyOnChange', () => {
    it('should mark formControl as touched and dirty', () => {
      component.ngOnInit();
      component.markAsDirtyOnChange();
      expect(component.field.formControl.touched).toBeTrue();
      expect(component.field.formControl.dirty).toBeTrue();
    });
  });

  describe('computeDateTimeValues', () => {
    it('should set dateFC and timeFC from dateTimeControl value', () => {
      component.ngOnInit();
      const ctrl = new FormControl('01/15/2024#14:30');
      component.computeDateTimeValues(ctrl);
      expect((component as any).dateFC.value).toBe('01/15/2024');
      expect((component as any).timeFC.value).toBe('14:30');
    });

    it('should handle date only value', () => {
      component.ngOnInit();
      const ctrl = new FormControl('01/15/2024');
      component.computeDateTimeValues(ctrl);
      expect((component as any).dateFC.value).toBe('01/15/2024');
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.gridName = '';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testDateTime', '');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });
  });

  describe('hasFocus', () => {
    it('should add display-none class to time element when date has focus', () => {
      component.ngOnInit();
      const mockChild = document.createElement('div');
      const mockElement = document.createElement('div');
      mockElement.id = `${component.field.id}-time`;
      mockElement.appendChild(document.createElement('span'));
      mockElement.appendChild(mockChild);
      document.body.appendChild(mockElement);

      (component as any).hasFocus('date');

      expect(mockChild.classList.contains('display-none')).toBeTrue();
      expect(component.showDateError).toBeTrue();
      mockElement.remove();
    });

    it('should add display-none class to date element when time has focus', () => {
      component.ngOnInit();
      const mockChild = document.createElement('div');
      const mockElement = document.createElement('div');
      mockElement.id = `${component.field.id}-date`;
      mockElement.appendChild(document.createElement('span'));
      mockElement.appendChild(mockChild);
      document.body.appendChild(mockElement);

      (component as any).hasFocus('time');

      expect(mockChild.classList.contains('display-none')).toBeTrue();
      mockElement.remove();
    });
  });

  describe('hasBlur', () => {
    it('should remove display-none class from time element when date blurs', () => {
      component.ngOnInit();
      const mockChild = document.createElement('div');
      mockChild.classList.add('display-none');
      const mockElement = document.createElement('div');
      mockElement.id = `${component.field.id}-time`;
      mockElement.appendChild(document.createElement('span'));
      mockElement.appendChild(mockChild);
      document.body.appendChild(mockElement);

      (component as any).hasBlur('date');

      expect(mockChild.classList.contains('display-none')).toBeFalse();
      mockElement.remove();
    });

    it('should remove display-none class from date element when time blurs', () => {
      component.ngOnInit();
      const mockChild = document.createElement('div');
      mockChild.classList.add('display-none');
      const mockElement = document.createElement('div');
      mockElement.id = `${component.field.id}-date`;
      mockElement.appendChild(document.createElement('span'));
      mockElement.appendChild(mockChild);
      document.body.appendChild(mockElement);

      (component as any).hasBlur('time');

      expect(mockChild.classList.contains('display-none')).toBeFalse();
      mockElement.remove();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should add validators when field has validation configuration', fakeAsync(() => {
      component.field.validators = { validation: ['required'] } as any;
      component.ngOnInit();
      spyOn((component as any).dateFC, 'addValidators');
      spyOn((component as any).dateFC, 'updateValueAndValidity');
      spyOn((component as any).timeFC, 'addValidators');
      spyOn((component as any).timeFC, 'updateValueAndValidity');

      component.ngAfterViewInit();
      tick();

      expect((component as any).dateFC.addValidators).toHaveBeenCalled();
      expect((component as any).dateFC.updateValueAndValidity).toHaveBeenCalled();
      expect((component as any).timeFC.addValidators).toHaveBeenCalled();
      expect((component as any).timeFC.updateValueAndValidity).toHaveBeenCalled();
    }));

    it('should not add validators when field has no validation configuration', fakeAsync(() => {
      component.field.validators = undefined;
      component.ngOnInit();
      spyOn((component as any).dateFC, 'addValidators');

      component.ngAfterViewInit();
      tick();

      expect((component as any).dateFC.addValidators).not.toHaveBeenCalled();
    }));
  });

  describe('checkDateValidation - inGrid with required and validationDisplayStatus', () => {
    it('should return true when inGrid, formControl required error, and validationDisplayStatus true', () => {
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      component.field.formControl.setErrors({ required: true });
      component.showDateError = false;
      expect(component.checkDateValidation(true)).toBeTrue();
    });
  });
});

// AB#1804925: both inline error spans (date sub-control and time sub-control) were removed outright —
// they duplicated the validation row `DateTimeWrapperComponent` (the `date-time-field-wrapper`) already
// renders below the whole field for both sub-controls, which produced two "Invalid date" lines for the
// same error (see the RCA screenshot). This suite now asserts the component renders NO inline
// `.text-invalid` span of its own under any condition, confirming the duplicate is gone for good. A
// separate top-level describe is used (not nested above) because that suite's TestBed overrides the
// template with a stub `<div></div>` — these tests need the real one, and dateFC/timeFC (private,
// created fresh in ngOnInit) are only accessible via `(component as any)` after ngOnInit has run.
describe('FormlyDateTimeComponent - error message rendering (real template)', () => {
  let component: FormlyDateTimeComponent;
  let fixture: ComponentFixture<FormlyDateTimeComponent>;
  let mockRulesService: any;

  beforeEach(async () => {
    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: new Subject<string>().asObservable(),
      gridNewRowFields: null,
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
      },
    };

    await TestBed.configureTestingModule({
      declarations: [FormlyDateTimeComponent, FakeCmDateComponent, FakeCmTimeComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [CMValidators, { provide: RulesService, useValue: mockRulesService }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyDateTimeComponent);
    component = fixture.componentInstance;

    const dateTimeControl = new FormControl('');
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const parentGroup = new FormGroup({ testDateTime: dateTimeControl });
    const fieldProps = { label: 'Test DateTime', required: false, hideRequiredMarker: true };

    component.field = {
      key: 'testDateTime',
      formControl: dateTimeControl,
      templateOptions: fieldProps,
      props: fieldProps,
      data: {
        fieldID: 'testDateTime',
        fieldType: 'CombinedDateTime',
        fieldWidth: '300px',
        promptWidth: 'col-2',
        field: { Column: 0 },
        inGrid: false,
      },
    } as FormlyFieldConfig;
    // ngOnInit creates dateFC/timeFC fresh and wires up ngDoCheck's formParent lookup; render once
    // before forcing errors so the [formControl] directives' initial setUpControl() has already run
    // (otherwise it recomputes validity and wipes a manually-set error back to null)
    fixture.detectChanges();
  });

  afterEach(() => {
    component.ngOnDestroy();
    fixture.destroy();
  });

  it('should NOT render its own date error span for a non-required error, even after a Save attempt', () => {
    (component as any).dateFC.setErrors({ dateSyntax: true });
    component.clikedsaveForm = true;
    mockRulesService.validationDisplayStatus$.next(true);
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeFalsy();
  });

  it('should NOT render its own time error span for a non-required error, even after a Save attempt', () => {
    (component as any).timeFC.setErrors({ invalidTime: true });
    component.clikedsaveForm = true;
    mockRulesService.validationDisplayStatus$.next(true);
    fixture.detectChanges();
    const spans = fixture.nativeElement.querySelectorAll('.text-invalid');
    expect(spans.length).toBe(0);
  });

  it('should NOT render a date error span when the error is required', () => {
    (component as any).dateFC.setErrors({ required: true });
    component.clikedsaveForm = true;
    mockRulesService.validationDisplayStatus$.next(true);
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeFalsy();
  });

  it('should not render either error span when the field is inGrid, even if invalid', () => {
    (component.field as any).data.inGrid = true;
    (component as any).dateFC.setErrors({ dateSyntax: true });
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeFalsy();
  });
});
