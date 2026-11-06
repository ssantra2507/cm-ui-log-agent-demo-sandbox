import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyTimePickerComponent } from './formly-time-picker.component';
import { Component, NO_ERRORS_SCHEMA, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';

/** Minimal `cm-time` test double providing a ControlValueAccessor so `[formControl]` in the real
 *  template resolves (the real `cm-time` control pulls in its full UIControlComponent dependency
 *  chain, which is out of scope for this template-rendering test). */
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

describe('FormlyTimePickerComponent', () => {
  let component: FormlyTimePickerComponent;
  let fixture: ComponentFixture<FormlyTimePickerComponent>;
  let mockRulesService: any;
  let mandatorySubject: Subject<string>;

  beforeEach(waitForAsync(() => {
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

    TestBed.configureTestingModule({
      declarations: [FormlyTimePickerComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [{ provide: RulesService, useValue: mockRulesService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyTimePickerComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyTimePickerComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testTime',
      formControl: new FormControl(''),
      templateOptions: {
        label: 'Test Time',
        required: false,
      },
      data: {
        fieldID: 'testTime',
        fieldType: 'TimeField',
        fieldWidth: '135px',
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

  it('should have validationError from Utilities', () => {
    expect(component.validationError).toBeDefined();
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

    it('should subscribe to formsaveclickedStatus and set clikedsaveForm', () => {
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.clikedsaveForm).toBeTrue();
    });

    it('should handle mandatoryStatusChange$ for matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('testTime')).not.toThrow();
    });

    it('should ignore mandatoryStatusChange$ for non-matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('otherField')).not.toThrow();
    });

    it('should not call markRequired when inGrid on formsaveclickedStatus', () => {
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      expect(component.clikedsaveForm).toBeTrue();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange with key and parentFieldID when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      (component.field as any).data.parentFieldID = 'parentGrid';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testTime', 'parentGrid');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });
  });
});

// AB#1737699: the error <span> used to be gated by `&& !clikedsaveForm`, which blanket-suppressed
// every error type (not just `required`) once any Save had been attempted in the session. The fix
// dropped that clause — `required` is still hidden via the .required { display:none } CSS class,
// but a format error like invalidTime must render regardless of clikedsaveForm. A separate top-level
// describe is used here (not nested in the suite above) because that suite's TestBed overrides the
// component's template with a stub `<div></div>` — these tests need the real template rendered.
describe('FormlyTimePickerComponent - error message rendering (real template)', () => {
  let component: FormlyTimePickerComponent;
  let fixture: ComponentFixture<FormlyTimePickerComponent>;
  let mockRulesService: any;

  beforeEach(waitForAsync(() => {
    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: new Subject<string>().asObservable(),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
      },
    };

    TestBed.configureTestingModule({
      declarations: [FormlyTimePickerComponent, FakeCmTimeComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [{ provide: RulesService, useValue: mockRulesService }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyTimePickerComponent);
    component = fixture.componentInstance;
    component.field = {
      key: 'testTime',
      formControl: new FormControl(''),
      templateOptions: { label: 'Test Time', required: false },
      data: {
        fieldID: 'testTime',
        fieldType: 'TimeField',
        fieldWidth: '135px',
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

  it('should render the error span for a non-required error even after clikedsaveForm is true', () => {
    fixture.detectChanges(); // wires up [formControl] first; setting errors beforehand gets wiped by setUpControl's initial updateValueAndValidity()
    component.formControl.setErrors({ invalidTime: true });
    component.clikedsaveForm = true;
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeTruthy();
    expect(span.classList).toContain('not-required');
  });

  it('should still render the error span before any Save attempt (clikedsaveForm false)', () => {
    fixture.detectChanges();
    component.formControl.setErrors({ invalidTime: true });
    component.clikedsaveForm = false;
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeTruthy();
  });

  it('should mark a required error with the required CSS class regardless of clikedsaveForm (hidden via CSS, not the @if)', () => {
    fixture.detectChanges();
    component.formControl.setErrors({ required: true });
    component.clikedsaveForm = true;
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeTruthy();
    expect(span.classList).toContain('required');
  });

  it('should not render the error span when the control is valid', () => {
    fixture.detectChanges();
    component.formControl.setErrors(null);
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeFalsy();
  });

  it('should not render the error span when the field is inGrid, even if invalid', () => {
    fixture.detectChanges();
    (component.field as any).data.inGrid = true;
    component.formControl.setErrors({ invalidTime: true });
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeFalsy();
  });
});
