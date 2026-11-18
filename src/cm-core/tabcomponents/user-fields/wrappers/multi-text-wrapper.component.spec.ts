import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject } from 'rxjs';
import { MultiTextWrapperComponent } from './multi-text-wrapper.component';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('MultiTextWrapperComponent', () => {
  let component: MultiTextWrapperComponent;
  let fixture: ComponentFixture<MultiTextWrapperComponent>;
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let mockSanitizer: jasmine.SpyObj<DomSanitizer>;

  beforeEach(async () => {
    mockRulesService = jasmine.createSpyObj('RulesService', ['getHelpTextClass', 'getTooltipPlacement'], {
      validationDisplayStatus$: new BehaviorSubject(false),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
        theModel: {
          isDisabled: new Map(),
        },
      } as any,
    });

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['showHideFieldRulesIcon']);

    mockSanitizer = jasmine.createSpyObj('DomSanitizer', ['bypassSecurityTrustHtml']);
    mockSanitizer.bypassSecurityTrustHtml.and.returnValue('sanitized' as any);

    await TestBed.configureTestingModule({
      declarations: [MultiTextWrapperComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: DomSanitizer, useValue: mockSanitizer },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(MultiTextWrapperComponent, { set: { template: '<div></div>' } })
      .compileComponents();

    fixture = TestBed.createComponent(MultiTextWrapperComponent);
    component = fixture.componentInstance;

    // Setup basic field configuration
    component.field = {
      key: 'testField',
      formControl: new FormControl([]),
      templateOptions: {
        label: 'Test Multi-Text',
        required: false,
        helpText: '',
      },
      data: {
        fieldID: 'testField',
        fieldType: 'TextMultiple',
        fieldWidth: '300px',
        promptWidth: 'col-2',
        field: {
          MaxLength: 255,
          Column: 0,
        },
      },
    } as FormlyFieldConfig;

    // Initialize the 'to' property to reference templateOptions
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize field data on ngOnInit', () => {
    component.ngOnInit();
    expect(component.fieldData).toBeDefined();
    expect(component.fieldData.fieldID).toBe('testField');
  });

  it('should set default prompt width if not specified', () => {
    (component.field as any).data.promptWidth = undefined;
    (component.field as any).data.inGroup = false;
    component.ngOnInit();
    expect(component.fieldData.promptWidth).toBe('col-2');
  });

  it('should set group prompt width for fields in groups', () => {
    (component.field as any).data.promptWidth = undefined;
    (component.field as any).data.inGroup = true;
    component.ngOnInit();
    expect(component.fieldData.promptWidth).toBe('col-4');
  });

  it('should call showHideFieldRulesIcon on init', () => {
    component.ngOnInit();
    expect(mockFieldRulesService.showHideFieldRulesIcon).toHaveBeenCalledWith(component.fieldData);
  });

  it('should sanitize label HTML', () => {
    const label = '<span>Test Label</span>';
    component.getLabel(label);
    expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith(label);
  });

  it('should parse BR tags to newlines', () => {
    const input = 'Line 1<br>Line 2<br/>Line 3';
    const result = component.parseBrString(input);
    expect(result).toBe('Line 1\nLine 2\nLine 3');
  });

  it('should handle null input in parseBrString', () => {
    const result = component.parseBrString(null as any);
    expect(result).toBe('');
  });

  it('should calculate width correctly for non-column fields', () => {
    component.fieldData = {
      field: { Column: 0 } as any,
      promptWidth: 'col-4',
      fieldID: 'test',
      model: {},
    };
    const width = component.calcWidth('300px');
    expect(width).toBe('col-4');
  });

  it('should calculate width correctly for column fields', () => {
    component.fieldData = {
      field: { Column: 1 } as any,
      promptWidth: 'col-4',
      fieldID: 'test',
      model: {},
    };
    const width = component.calcWidth('300px');
    expect(width).toBe('280px');
  });

  it('should respect max width of 280px', () => {
    component.fieldData = {
      field: { Column: 1 } as any,
      promptWidth: 'col-4',
      fieldID: 'test',
      model: {},
    };
    const width = component.calcWidth('500px');
    expect(width).toBe('280px');
  });

  it('should get tooltip placement from rulesService', () => {
    mockRulesService.getTooltipPlacement.and.returnValue('top');
    component.field.templateOptions.helpText = '';
    (component.field as any).props = { ...component.field.templateOptions };
    (component as any).tooltipPosition = undefined;
    const placement = component.getTooltipPlacement();
    expect(placement).toBe('top');
    expect(mockRulesService.getTooltipPlacement).toHaveBeenCalledWith('testField');
  });

  it('should return right placement when helpText is provided', () => {
    mockRulesService.getTooltipPlacement.and.returnValue('top');
    component.field.templateOptions.helpText = 'Help text';
    (component.field as any).props = { ...component.field.templateOptions };
    (component as any).tooltipPosition = undefined;
    const placement = component.getTooltipPlacement();
    expect(placement).toBe('right');
  });

  it('should cache tooltip position', () => {
    mockRulesService.getTooltipPlacement.and.returnValue('top');
    component.field.templateOptions.helpText = '';
    (component.field as any).props = { ...component.field.templateOptions };
    (component as any).tooltipPosition = undefined;

    const placement1 = component.getTooltipPlacement();
    const placement2 = component.getTooltipPlacement();

    expect(placement1).toBe('top');
    expect(placement2).toBe('top');
    expect(mockRulesService.getTooltipPlacement).toHaveBeenCalledTimes(1);
  });

  it('should have isIOSDevice function', () => {
    expect(component.isIOSDevice).toBeDefined();
  });

  it('should have hasValidationError observable', () => {
    expect(component.hasValidationError).toBeDefined();
  });

  it('should check if field is disabled from model', () => {
    const isDisabledMap = new Map([['testField', true]]);
    mockRulesService.context.theModel.isDisabled = isDisabledMap;
    expect(component.isFieldDisabled).toBeTruthy();
  });

  it('should check if field is disabled from templateOptions', () => {
    component.field.templateOptions.disabled = true;
    (component.field as any).props = { ...component.field.templateOptions, disabled: true };
    expect(component.isFieldDisabled).toBeTruthy();
  });

  it('should initialize with correct field type', () => {
    component.ngOnInit();
    expect(component.fieldData.fieldType).toBe('TextMultiple');
  });

  it('should identify TextMultiple fields in showErrMsgForTextMultiple', () => {
    component.ngOnInit();
    expect(component.showErrMsgForTextMultiple()).toBeTruthy();
  });

  it('should not identify non-TextMultiple fields in showErrMsgForTextMultiple', () => {
    (component.field as any).data.fieldType = 'TextSingle';
    component.ngOnInit();
    expect(component.showErrMsgForTextMultiple()).toBeFalsy();
  });

  describe('hasValidationError observable (line 198)', () => {
    it('should emit true when TextMultiple field has required error and validationDisplayStatus is true', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = 'TextMultiple';
      component.fieldData.isDisplayValidation = false;
      component.field.formControl.setErrors({ required: true });
      (mockRulesService.validationDisplayStatus$ as BehaviorSubject<boolean>).next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeTrue();
        done();
      });
    });

    it('should emit false when showErrMsgForTextMultiple returns false', (done) => {
      (component.field as any).data.fieldType = 'TextSingle';
      component.ngOnInit();
      component.field.formControl.setErrors({ required: true });
      (mockRulesService.validationDisplayStatus$ as BehaviorSubject<boolean>).next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeFalse();
        done();
      });
    });

    it('should emit true when field has value and isDisplayValidation is true with validationDisplayStatus false', (done) => {
      component.ngOnInit();
      component.fieldData.fieldType = 'TextMultiple';
      component.fieldData.isDisplayValidation = true;
      component.field.formControl.setValue(['some value']);
      component.field.formControl.setErrors({ required: true });
      (mockRulesService.validationDisplayStatus$ as BehaviorSubject<boolean>).next(false);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeTrue();
        done();
      });
    });
  });

  describe('isSelectControl', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should return false when field is in grid', () => {
      component.fieldData.inGrid = true;
      component.fieldData.fieldType = component.baseFieldTypes.SelectSingleFromLookup;
      expect(component.isSelectControl()).toBeFalse();
    });

    it('should return true for SelectSingleFromLookup', () => {
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = component.baseFieldTypes.SelectSingleFromLookup;
      expect(component.isSelectControl()).toBeTrue();
    });

    it('should return true for SelectMultipleFromLookup', () => {
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = component.baseFieldTypes.SelectMultipleFromLookup;
      expect(component.isSelectControl()).toBeTrue();
    });

    it('should return true for SelectSingleFromList', () => {
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = component.baseFieldTypes.SelectSingleFromList;
      expect(component.isSelectControl()).toBeTrue();
    });

    it('should return true for SelectMultipleFromList', () => {
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = component.baseFieldTypes.SelectMultipleFromList;
      expect(component.isSelectControl()).toBeTrue();
    });

    it('should return false for non-select field type', () => {
      component.fieldData.inGrid = false;
      component.fieldData.fieldType = component.baseFieldTypes.TextSingle;
      expect(component.isSelectControl()).toBeFalse();
    });
  });

  describe('isFieldDisabled', () => {
    it('should return false when field is not disabled and not in model disabled map', () => {
      component.field.templateOptions.disabled = false;
      (component.field as any).props = { ...component.field.templateOptions, disabled: false };
      (mockRulesService.context as any).theModel.isDisabled = new Map();
      expect(component.isFieldDisabled).toBeFalse();
    });

    it('should handle null context gracefully', () => {
      component.field.templateOptions.disabled = false;
      (component.field as any).props = { ...component.field.templateOptions, disabled: false };
      (mockRulesService as any).context = null;
      expect(component.isFieldDisabled).toBeFalsy();
    });
  });

  describe('hasValidationError observable - realtime validation branches', () => {
    it('should emit true when hasRealTimeValidation is true and field has required error', (done) => {
      component.ngOnInit();
      // Override fieldType to one that has realtime validation, but spy on showErrMsgForTextMultiple to return true
      spyOn(component, 'showErrMsgForTextMultiple').and.returnValue(true);
      component.fieldData.fieldType = 'TextSingle';
      component.field.formControl.setErrors({ required: true });
      (mockRulesService.validationDisplayStatus$ as BehaviorSubject<boolean>).next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeTrue();
        done();
      });
    });

    // AB#1804925: the previous implementation accidentally read `formControl.hasError` as a
    // property (the method reference itself, never invoked) instead of calling it — always truthy
    // whenever formControl existed, which silently defeated the hasRealTimeValidation gate for every
    // real-time field type (this is what let a non-required error duplicate alongside the field's
    // own inline message). That dead branch was removed; a non-required error on a real-time field
    // must now defer entirely to the field's own message.
    it('should emit false when hasRealTimeValidation is true, the error is non-required, even with a stray hasError property', (done) => {
      component.ngOnInit();
      spyOn(component, 'showErrMsgForTextMultiple').and.returnValue(true);
      component.fieldData.fieldType = 'TextSingle';
      // Set a non-required error and a stray truthy hasError property (the removed dead branch)
      component.field.formControl.setErrors({ minlength: true });
      (component.field.formControl as any).hasError = true;
      (mockRulesService.validationDisplayStatus$ as BehaviorSubject<boolean>).next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeFalsy();
        done();
      });
    });

    it('should emit false when hasRealTimeValidation is true but no required error and no hasError', (done) => {
      component.ngOnInit();
      spyOn(component, 'showErrMsgForTextMultiple').and.returnValue(true);
      component.fieldData.fieldType = 'TextSingle';
      // No errors at all, and hasError is falsy
      component.field.formControl.setErrors(null);
      (component.field.formControl as any).hasError = false;
      (mockRulesService.validationDisplayStatus$ as BehaviorSubject<boolean>).next(true);
      component.hasValidationError.subscribe((result) => {
        expect(result).toBeFalsy();
        done();
      });
    });
  });

  describe('ngOnInit - promptWidth with Column', () => {
    it('should not set default promptWidth when Column is non-zero', () => {
      (component.field as any).data.promptWidth = undefined;
      (component.field as any).data.field.Column = 1;
      component.ngOnInit();
      expect(component.fieldData.promptWidth).toBeUndefined();
    });

    it('should not override existing promptWidth', () => {
      (component.field as any).data.promptWidth = 'col-6';
      component.ngOnInit();
      expect(component.fieldData.promptWidth).toBe('col-6');
    });
  });
});
