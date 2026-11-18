import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyTextComponent } from './formly-text.component';
import { Component, NO_ERRORS_SCHEMA, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';

/** Minimal `cm-text` test double providing a ControlValueAccessor so `[formControl]` in the real
 *  template resolves (the real `cm-text` control pulls in its full UIControlComponent dependency
 *  chain, which is out of scope for this template-rendering test). */
@Component({
  standalone: false,
  selector: 'cm-text',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => FakeCmTextComponent), multi: true }],
})
class FakeCmTextComponent implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

describe('FormlyTextComponent', () => {
  let component: FormlyTextComponent;
  let fixture: ComponentFixture<FormlyTextComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: any;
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

    mockFieldRulesService = {
      showRules$: new BehaviorSubject(false),
    };

    TestBed.configureTestingModule({
      declarations: [FormlyTextComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyTextComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyTextComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testText',
      formControl: new FormControl(''),
      templateOptions: {
        label: 'Test Text',
        required: false,
        type: 'text',
      },
      data: {
        fieldID: 'testText',
        fieldType: 'TextSingle',
        fieldWidth: '256px',
        promptWidth: 'col-2',
        field: { Column: 0 },
      },
    } as FormlyFieldConfig;
  });

  afterEach(() => {
    if (component) {
      component.ngOnDestroy();
    }
    if (fixture) {
      fixture.destroy();
    }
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
      expect(() => mandatorySubject.next('testText')).not.toThrow();
    });

    it('should ignore mandatoryStatusChange$ for non-matching fieldID', () => {
      component.ngOnInit();
      expect(() => mandatorySubject.next('otherField')).not.toThrow();
    });

    it('should not call markRequired when inGrid', () => {
      (component.field as any).data.inGrid = true;
      component.ngOnInit();
      mockRulesService.formsaveclickedStatus.next(true);
      // Should not throw - just verifying inGrid branch
      expect(component.clikedsaveForm).toBeTrue();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange with key and gridName when defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.gridName = 'myGrid';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testText', 'myGrid');
    });

    it('should not throw when fieldData.onChange is not defined', () => {
      (component.field as any).data.onChange = undefined;
      expect(() => component.onChange()).not.toThrow();
    });

    it('should pass empty gridName when not in grid', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component.field as any).data.onChange = onChangeSpy;
      component.gridName = '';
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testText', '');
    });
  });

  describe('onBlurField', () => {
    it('should call fieldData.onBlur with key and gridName when defined', () => {
      const onBlurSpy = jasmine.createSpy('onBlur');
      (component.field as any).data.onBlur = onBlurSpy;
      component.gridName = 'myGrid';
      component.onBlurField();
      expect(onBlurSpy).toHaveBeenCalledWith('testText', 'myGrid');
    });

    it('should not throw when fieldData.onBlur is not defined', () => {
      (component.field as any).data.onBlur = undefined;
      expect(() => component.onBlurField()).not.toThrow();
    });

    it('should pass empty gridName when not in grid', () => {
      const onBlurSpy = jasmine.createSpy('onBlur');
      (component.field as any).data.onBlur = onBlurSpy;
      component.gridName = '';
      component.onBlurField();
      expect(onBlurSpy).toHaveBeenCalledWith('testText', '');
    });

    it('should not call onChange logic when only onBlur is invoked', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      const onBlurSpy = jasmine.createSpy('onBlur');
      (component.field as any).data.onChange = onChangeSpy;
      (component.field as any).data.onBlur = onBlurSpy;
      component.onBlurField();
      expect(onBlurSpy).toHaveBeenCalled();
      expect(onChangeSpy).not.toHaveBeenCalled();
    });
  });

  describe('shouldShowIcons', () => {
    // `showRules$` is read through the one subscription `ngOnInit` opens, not on each call.
    beforeEach(() => component.ngOnInit());

    it('should not subscribe to showRules$ when called, however often change detection calls it', () => {
      const subscribeSpy = spyOn(mockFieldRulesService.showRules$, 'subscribe').and.callThrough();
      for (let pass = 0; pass < 100; pass++) {
        component.shouldShowIcons();
      }
      expect(subscribeSpy).not.toHaveBeenCalled();
    });

    it('should release its showRules$ subscription on destroy', () => {
      expect(mockFieldRulesService.showRules$.observed).toBeTrue();
      component.ngOnDestroy();
      expect(mockFieldRulesService.showRules$.observed).toBeFalse();
    });

    it('should return true when hasHelpText is true (not inGrid, no label, has helpText)', () => {
      (component.field as any).data.inGrid = false;
      (component.field as any).props = { label: undefined, helpText: 'Some help text' };
      mockFieldRulesService.showRules$.next(false);
      expect(component.shouldShowIcons()).toBeTrue();
    });

    it('should return false when inGrid is true even with helpText and no label', () => {
      (component.field as any).data.inGrid = true;
      (component.field as any).props = { label: undefined, helpText: 'Some help text' };
      mockFieldRulesService.showRules$.next(false);
      expect(component.shouldShowIcons()).toBeFalse();
    });

    it('should return false when label is set even without inGrid and with helpText', () => {
      (component.field as any).data.inGrid = false;
      (component.field as any).props = { label: 'Has a label', helpText: 'Some help text' };
      mockFieldRulesService.showRules$.next(false);
      expect(component.shouldShowIcons()).toBeFalse();
    });

    it('should return false when helpText is not set and no legacy HelpText and showRuleIcon is false', () => {
      (component.field as any).data.inGrid = false;
      (component.field as any).props = { label: undefined, helpText: undefined };
      mockFieldRulesService.showRules$.next(false);
      expect(component.shouldShowIcons()).toBeFalse();
    });

    it('should return true when legacy HelpText is present and field.data is falsy', () => {
      (component as any).field.data = undefined;
      (component.field as any).HelpText = 'Legacy help text';
      mockFieldRulesService.showRules$.next(false);
      expect(component.shouldShowIcons()).toBeTrue();
    });

    it('should return true when showRuleIcon is true via showRules$', () => {
      (component.field as any).data.inGrid = false;
      (component.field as any).props = { label: 'Has a label', helpText: undefined };
      mockFieldRulesService.showRules$.next(true);
      expect(component.shouldShowIcons()).toBeTrue();
    });
  });
});

// AB#1737699: this component was cited as the "reference" pattern other fields should copy for their
// own save-click gating, but it carried the exact same latent bug — `!(clikedsaveForm &&
// validationDisplayStatus$.value)` still suppressed every non-required error right after Save, since
// every Save handler app-wide sets both flags true together. Fixed by dropping that clause from the
// @if, same as date.component.ts / date-time.component.ts. A separate top-level describe is used
// (not nested above) because that suite's TestBed overrides the template with a stub `<div></div>`.
describe('FormlyTextComponent - error message rendering (real template)', () => {
  let component: FormlyTextComponent;
  let fixture: ComponentFixture<FormlyTextComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: any;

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
    mockFieldRulesService = { showRules$: new BehaviorSubject(false) };

    TestBed.configureTestingModule({
      declarations: [FormlyTextComponent, FakeCmTextComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyTextComponent);
    component = fixture.componentInstance;
    component.field = {
      key: 'testText',
      formControl: new FormControl(''),
      templateOptions: { label: 'Test Text', required: false, type: 'text' },
      data: {
        fieldID: 'testText',
        fieldType: 'TextSingle',
        fieldWidth: '256px',
        promptWidth: 'col-2',
        field: { Column: 0 },
        inGrid: false,
      },
    } as FormlyFieldConfig;
    // wire up [formControl] before forcing errors — the directive's initial setUpControl() call
    // recomputes validity and would otherwise wipe a manually-set error back to null
    fixture.detectChanges();
  });

  afterEach(() => {
    component.ngOnDestroy();
    fixture.destroy();
  });

  it('should render a non-required format error even after a Save attempt', () => {
    component.formControl.setErrors({ invalidCacheCharacters: '^' });
    component.formControl.markAsTouched();
    component.clikedsaveForm = true;
    mockRulesService.validationDisplayStatus$.next(true);
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeTruthy();
  });

  it('should NOT render a required error (always excluded here, left to the wrapper)', () => {
    component.formControl.setErrors({ required: true });
    component.formControl.markAsTouched();
    component.clikedsaveForm = true;
    mockRulesService.validationDisplayStatus$.next(true);
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeFalsy();
  });

  it('should not render the error span when the control has not been touched yet', () => {
    component.formControl.setErrors({ invalidCacheCharacters: '^' });
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeFalsy();
  });

  it('should not render the error span when the field is inGrid, even if invalid and touched', () => {
    (component.field as any).data.inGrid = true;
    component.formControl.setErrors({ invalidCacheCharacters: '^' });
    component.formControl.markAsTouched();
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('.text-invalid');
    expect(span).toBeFalsy();
  });
});
