import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { HorizontalWrapperComponent } from './horizontal-wrapper.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { DomSanitizer } from '@angular/platform-browser';
import { BaseFieldTypes } from 'projects/cm-midas-api';

describe('HorizontalWrapperComponent', () => {
  let component: HorizontalWrapperComponent;
  let fixture: ComponentFixture<HorizontalWrapperComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let mockSanitizer: jasmine.SpyObj<DomSanitizer>;

  beforeEach(waitForAsync(() => {
    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      getHelpTextClass: jasmine.createSpy('getHelpTextClass').and.returnValue(''),
      getTooltipPlacement: jasmine.createSpy('getTooltipPlacement').and.returnValue('top'),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
        theModel: { isDisabled: new Map() },
      },
    };

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['showHideFieldRulesIcon']);
    mockSanitizer = jasmine.createSpyObj('DomSanitizer', ['bypassSecurityTrustHtml']);
    mockSanitizer.bypassSecurityTrustHtml.and.returnValue('sanitized' as any);

    TestBed.configureTestingModule({
      declarations: [HorizontalWrapperComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: DomSanitizer, useValue: mockSanitizer },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(HorizontalWrapperComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(HorizontalWrapperComponent);
    component = fixture.componentInstance;

    const fieldProps = {
      label: 'Test Field:',
      required: false,
      helpText: '',
    };

    component.field = {
      key: 'testField',
      formControl: new FormControl(''),
      templateOptions: fieldProps,
      props: fieldProps,
      data: {
        fieldID: 'testField',
        fieldType: 'TextSingle',
        fieldWidth: '300px',
        promptWidth: 'col-2',
        field: { Column: 0 },
      },
    } as FormlyFieldConfig;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set fieldData from field.data', () => {
      component.ngOnInit();
      expect(component.fieldData).toBeDefined();
      expect(component.fieldData.fieldID).toBe('testField');
    });

    it('should call showHideFieldRulesIcon', () => {
      component.ngOnInit();
      expect(mockFieldRulesService.showHideFieldRulesIcon).toHaveBeenCalledWith(component.fieldData);
    });

    it('should set default promptWidth to col-2 when not specified and not in group', () => {
      (component.field as any).data.promptWidth = undefined;
      (component.field as any).data.field = { Column: null };
      (component.field as any).data.inGroup = false;
      component.ngOnInit();
      expect(component.fieldData.promptWidth).toBe('col-2');
    });

    it('should set default promptWidth to col-4 when not specified and in group', () => {
      (component.field as any).data.promptWidth = undefined;
      (component.field as any).data.field = { Column: null };
      (component.field as any).data.inGroup = true;
      component.ngOnInit();
      expect(component.fieldData.promptWidth).toBe('col-4');
    });

    it('should not override promptWidth when already set', () => {
      (component.field as any).data.promptWidth = 'col-3';
      component.ngOnInit();
      expect(component.fieldData.promptWidth).toBe('col-3');
    });
  });

  describe('offsetValue', () => {
    it('should return offset class when label exists and Column is falsy', () => {
      component.ngOnInit();
      component.field.templateOptions.label = 'Test';
      const result = component.offsetValue();
      expect(result).toContain('offset-sm-');
    });

    it('should return mt-3 when label is empty', () => {
      component.ngOnInit();
      component.field.templateOptions.label = '';
      const result = component.offsetValue();
      expect(result).toBe('mt-3');
    });

    it('should return mt-3 when field has Column', () => {
      component.ngOnInit();
      component.fieldData.field = { Column: 1 } as any;
      const result = component.offsetValue();
      expect(result).toBe('mt-3');
    });

    it('should set default promptWidth when not set', () => {
      (component.field as any).data.promptWidth = undefined;
      (component.field as any).data.field = { Column: null };
      component.ngOnInit();
      component.offsetValue();
      expect(component.fieldData.promptWidth).toBeDefined();
    });
  });

  describe('showErrMsgForCommentAndWordProcessing', () => {
    it('should return true for non-Comments fieldType', () => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.TextSingle;
      expect(component.showErrMsgForCommentAndWordProcessing()).toBeTrue();
    });

    it('should return true for Comments without invalidCacheCharacters', () => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.Comments;
      component.field.formControl.setErrors(null);
      expect(component.showErrMsgForCommentAndWordProcessing()).toBeTrue();
    });
  });

  describe('parseBrString', () => {
    it('should replace br tags with newlines', () => {
      expect(component.parseBrString('Hello<br>World')).toBe('Hello\nWorld');
    });

    it('should handle self-closing br tags', () => {
      expect(component.parseBrString('Hello<br/>World')).toBe('Hello\nWorld');
    });

    it('should handle br tags with space', () => {
      expect(component.parseBrString('Hello<br />World')).toBe('Hello\nWorld');
    });
  });

  describe('getTooltipPlacement', () => {
    it('should return placement from rulesService', () => {
      mockRulesService.getTooltipPlacement.and.returnValue('top');
      component.field.templateOptions.helpText = '';
      (component as any).tooltipPosition = undefined;
      const result = component.getTooltipPlacement();
      expect(result).toBe('top');
    });

    it('should return right when helpText is provided', () => {
      mockRulesService.getTooltipPlacement.and.returnValue('top');
      component.field.templateOptions.helpText = 'Help text';
      (component as any).tooltipPosition = undefined;
      const result = component.getTooltipPlacement();
      expect(result).toBe('right');
    });

    it('should cache tooltip position', () => {
      mockRulesService.getTooltipPlacement.and.returnValue('top');
      component.field.templateOptions.helpText = '';
      (component as any).tooltipPosition = undefined;
      component.getTooltipPlacement();
      component.getTooltipPlacement();
      expect(mockRulesService.getTooltipPlacement).toHaveBeenCalledTimes(1);
    });
  });

  describe('getLabel', () => {
    it('should call bypassSecurityTrustHtml with label', () => {
      component.getLabel('<b>Test</b>');
      expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith('<b>Test</b>');
    });

    it('should return the same instance for an unchanged label, so [innerHTML] is not rewritten each pass', () => {
      mockSanitizer.bypassSecurityTrustHtml.and.callFake((value: string) => ({ value }) as never);
      const first = component.getLabel('<b>Test</b>');
      expect(component.getLabel('<b>Test</b>')).toBe(first);
      expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledTimes(1);
    });

    it('should re-wrap when the label changes', () => {
      mockSanitizer.bypassSecurityTrustHtml.and.callFake((value: string) => ({ value }) as never);
      const first = component.getLabel('<b>Before</b>');
      const second = component.getLabel('<b>After</b>');
      expect(second).not.toBe(first);
      expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith('<b>After</b>');
    });
  });

  describe('isRadioControl', () => {
    it('should return false when inGrid', () => {
      component.ngOnInit();
      component.fieldData.inGrid = true;
      expect(component.isRadioControl()).toBeFalse();
    });

    it('should return true for YesNo fieldType', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.YesNo;
      expect(component.isRadioControl()).toBeTrue();
    });

    it('should return true for YesNoBlank fieldType', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.YesNoBlank;
      expect(component.isRadioControl()).toBeTrue();
    });

    it('should return true for RadioGroup fieldType', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.RadioGroup;
      expect(component.isRadioControl()).toBeTrue();
    });

    it('should return false for TextSingle fieldType', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.TextSingle;
      expect(component.isRadioControl()).toBeFalse();
    });
  });

  describe('isSelectControl', () => {
    it('should return false when inGrid', () => {
      component.ngOnInit();
      component.fieldData.inGrid = true;
      expect(component.isSelectControl()).toBeFalse();
    });

    it('should return true for SelectSingleFromLookup', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.SelectSingleFromLookup;
      expect(component.isSelectControl()).toBeTrue();
    });

    it('should return true for SelectMultipleFromLookup', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.SelectMultipleFromLookup;
      expect(component.isSelectControl()).toBeTrue();
    });

    it('should return false for TextSingle', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.TextSingle;
      expect(component.isSelectControl()).toBeFalse();
    });
  });

  describe('isSelectMultiple', () => {
    it('should return false when inGrid', () => {
      component.ngOnInit();
      component.fieldData.inGrid = true;
      expect(component.isSelectMultiple()).toBeFalse();
    });

    it('should return true for SelectMultipleFromLookup', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.SelectMultipleFromLookup;
      expect(component.isSelectMultiple()).toBeTrue();
    });

    it('should return false for SelectSingleFromLookup', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.SelectSingleFromLookup;
      expect(component.isSelectMultiple()).toBeFalse();
    });
  });

  describe('hasValidationError observable', () => {
    it('should emit true when validationDisplayStatus is true and field is not Comments/WordProcessing', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.TextSingle;
      component.fieldData.isDisplayValidation = false;
      component.field.formControl.setErrors({ required: true });
      mockRulesService.validationDisplayStatus$.next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeTrue();
        done();
      });
    });

    it('should emit false when validationDisplayStatus is false and no value', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.TextSingle;
      component.fieldData.isDisplayValidation = false;
      component.field.formControl.setValue('');
      mockRulesService.validationDisplayStatus$.next(false);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeFalsy();
        done();
      });
    });

    it('should emit true when validationDisplayStatus is false but field has value and isDisplayValidation is true', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.TextSingle;
      component.fieldData.isDisplayValidation = true;
      component.field.formControl.setValue('some value');
      component.field.formControl.setErrors({ required: true });
      mockRulesService.validationDisplayStatus$.next(false);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeTrue();
        done();
      });
    });

    it('should emit true for non-real-time-validation field types when validationDisplayStatus is true', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.Categorical;
      component.fieldData.isDisplayValidation = false;
      component.field.formControl.setErrors({ someError: true });
      mockRulesService.validationDisplayStatus$.next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeTrue();
        done();
      });
    });

    // AB#1804925: DateField was added to hasRealTimeValidation() (FormlyDateComponent already renders
    // its own inline error span, same as TextSingle/Numeric/TimeField) — a non-required error on a
    // real-time-validation field type must now defer to that field's own message instead of also
    // showing the generic wrapper text, or the same error renders twice (the exact duplicate-"Invalid
    // date" bug this covers).
    it('should emit false for a non-required error on a real-time-validation field type (no duplicate message)', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.DateField;
      component.fieldData.isDisplayValidation = false;
      component.field.formControl.setErrors({ dateSyntax: true });
      mockRulesService.validationDisplayStatus$.next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeFalsy();
        done();
      });
    });

    it('should still emit true for a required error on a real-time-validation field type', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.DateField;
      component.fieldData.isDisplayValidation = false;
      component.field.formControl.setErrors({ required: true });
      mockRulesService.validationDisplayStatus$.next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeTrue();
        done();
      });
    });

    // The previous implementation accidentally read `formControl.hasError` as a property (the
    // method reference itself, never invoked) instead of calling it — always truthy whenever
    // formControl existed, which silently defeated the hasRealTimeValidation gate above for every
    // field type. That dead branch was removed; a stray `hasError` property on the control must no
    // longer influence the result.
    it('should ignore a stray truthy hasError property on the control (removed dead branch)', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.TextSingle;
      component.fieldData.isDisplayValidation = false;
      component.field.formControl.setErrors({ someError: true });
      (component.field.formControl as any).hasError = true;
      mockRulesService.validationDisplayStatus$.next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeFalsy();
        done();
      });
    });
  });

  describe('showErrMsgForCommentAndWordProcessing - additional cases', () => {
    it('should return true for Comments with invalidCacheCharacters error', () => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.Comments;
      component.field.formControl.setErrors({ invalidCacheCharacters: true });
      expect(component.showErrMsgForCommentAndWordProcessing()).toBeTrue();
    });

    it('should return true for WordProcessing fieldType', () => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.WordProcessing;
      expect(component.showErrMsgForCommentAndWordProcessing()).toBeTrue();
    });

    it('should return true for WordProcessing with invalidCacheCharacters', () => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.WordProcessing;
      component.field.formControl.setErrors({ invalidCacheCharacters: true });
      expect(component.showErrMsgForCommentAndWordProcessing()).toBeTrue();
    });
  });

  describe('offsetValue - additional cases', () => {
    it('should set promptWidth to col-4 when inGroup and promptWidth not set', () => {
      (component.field as any).data.promptWidth = undefined;
      (component.field as any).data.field = { Column: null };
      (component.field as any).data.inGroup = true;
      component.ngOnInit();
      const result = component.offsetValue();
      expect(component.fieldData.promptWidth).toBe('col-4');
      expect(result).toContain('offset-sm-4');
    });

    it('should set promptWidth to col-2 when not inGroup and promptWidth not set', () => {
      (component.field as any).data.promptWidth = undefined;
      (component.field as any).data.field = { Column: null };
      (component.field as any).data.inGroup = false;
      component.ngOnInit();
      const result = component.offsetValue();
      expect(component.fieldData.promptWidth).toBe('col-2');
      expect(result).toContain('offset-sm-2');
    });
  });

  describe('isRadioControl - additional field types', () => {
    it('should return true for YesNoNABlank fieldType', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.YesNoNABlank;
      expect(component.isRadioControl()).toBeTrue();
    });

    it('should return true for YesNoUnknown fieldType', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.YesNoUnknown;
      expect(component.isRadioControl()).toBeTrue();
    });

    it('should return true for YesNoUnknownBlank fieldType', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.YesNoUnknownBlank;
      expect(component.isRadioControl()).toBeTrue();
    });
  });

  describe('isSelectControl - additional field types', () => {
    it('should return true for SelectSingleFromList', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.SelectSingleFromList;
      expect(component.isSelectControl()).toBeTrue();
    });

    it('should return true for SelectMultipleFromList', () => {
      component.ngOnInit();
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = BaseFieldTypes.SelectMultipleFromList;
      expect(component.isSelectControl()).toBeTrue();
    });
  });

  describe('getTooltipPlacement - additional cases', () => {
    it('should return cached value on subsequent calls without re-computing', () => {
      (component as any).tooltipPosition = 'bottom';
      const result = component.getTooltipPlacement();
      expect(result).toBe('bottom');
      expect(mockRulesService.getTooltipPlacement).not.toHaveBeenCalled();
    });
  });

  describe('offsetValue - promptWidth set inside offsetValue (line 229)', () => {
    it('should set promptWidth inside offsetValue when promptWidth was cleared after ngOnInit', () => {
      component.ngOnInit();
      // Clear promptWidth after ngOnInit to force line 229 in offsetValue
      component.fieldData.promptWidth = undefined;
      component.fieldData.field = { Column: null } as any;
      component.fieldData.inGroup = false;
      const result = component.offsetValue();
      expect(component.fieldData.promptWidth).toBe('col-2');
      expect(result).toContain('offset-sm-2');
    });

    it('should set promptWidth to col-4 inside offsetValue when inGroup and promptWidth was cleared', () => {
      component.ngOnInit();
      component.fieldData.promptWidth = undefined;
      component.fieldData.field = { Column: null } as any;
      component.fieldData.inGroup = true;
      const result = component.offsetValue();
      expect(component.fieldData.promptWidth).toBe('col-4');
      expect(result).toContain('offset-sm-4');
    });
  });

  describe('calcWidth', () => {
    it('should return promptWidth when Column is 0', () => {
      component.ngOnInit();
      component.fieldData.field = { Column: 0 } as any;
      expect(component.calcWidth('300px')).toBe('col-2');
    });

    it('should return min of 280 and parsed width when Column is non-zero', () => {
      component.ngOnInit();
      component.fieldData.field = { Column: 1 } as any;
      expect(component.calcWidth('300px')).toBe('280px');
    });

    it('should use actual width when less than 280', () => {
      component.ngOnInit();
      component.fieldData.field = { Column: 1 } as any;
      expect(component.calcWidth('200px')).toBe('200px');
    });
  });

  describe('showErrMsgForCommentAndWordProcessing - WordProcessing branch coverage', () => {
    it('should return true for WordProcessing without invalidCacheCharacters error', () => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.WordProcessing;
      component.field.formControl.setErrors(null);
      expect(component.showErrMsgForCommentAndWordProcessing()).toBeTrue();
    });

    it('should return true for WordProcessing with invalidCacheCharacters error', () => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.WordProcessing;
      component.field.formControl.setErrors({ invalidCacheCharacters: true });
      expect(component.showErrMsgForCommentAndWordProcessing()).toBeTrue();
    });

    it('should return true for Comments with only non-invalidCacheCharacters errors', () => {
      component.ngOnInit();
      component.fieldData.fieldType = BaseFieldTypes.Comments;
      component.field.formControl.setErrors({ required: true });
      expect(component.showErrMsgForCommentAndWordProcessing()).toBeTrue();
    });
  });
});
