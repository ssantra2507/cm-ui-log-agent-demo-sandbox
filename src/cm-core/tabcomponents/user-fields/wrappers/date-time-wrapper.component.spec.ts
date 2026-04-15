import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { DateTimeWrapperComponent } from './date-time-wrapper.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';

describe('DateTimeWrapperComponent', () => {
  let component: DateTimeWrapperComponent;
  let fixture: ComponentFixture<DateTimeWrapperComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;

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

    TestBed.configureTestingModule({
      declarations: [DateTimeWrapperComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(DateTimeWrapperComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DateTimeWrapperComponent);
    component = fixture.componentInstance;

    const parentGroup = new FormGroup({
      testField: new FormControl(''),
      'dt-testField-time': new FormControl(''),
      'dt-testField-date': new FormControl(''),
    });

    const fieldProps = {
      label: 'Test Field',
      required: false,
      helpText: '',
      disabled: false,
    };

    component.field = {
      key: 'testField',
      formControl: parentGroup.get('testField'),
      templateOptions: fieldProps,
      props: fieldProps,
      data: {
        fieldID: 'testField',
        fieldType: 'CombinedDateTime',
        fieldWidth: '300px',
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
    it('should set fieldData from field.data', () => {
      component.ngOnInit();
      expect(component.fieldData).toBeDefined();
      expect(component.fieldData.fieldType).toBe('CombinedDateTime');
    });

    it('should subscribe to validationDisplayStatus$', () => {
      component.ngOnInit();
      mockRulesService.validationDisplayStatus$.next(true);
      expect((component as any).validationDisplayStatus).toBeTrue();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should set formTimeID and formDateID', () => {
      component.ngOnInit();
      component.ngAfterViewInit();
      expect(component.formTimeID).toBe('dt-testField-time');
      expect(component.formDateID).toBe('dt-testField-date');
    });

    it('should set timeFC and dateFC from parent formGroup', () => {
      component.ngOnInit();
      component.ngAfterViewInit();
      expect(component.timeFC).toBeDefined();
      expect(component.dateFC).toBeDefined();
    });

    it('should call showHideFieldRulesIcon', () => {
      component.ngOnInit();
      component.ngAfterViewInit();
      expect(mockFieldRulesService.showHideFieldRulesIcon).toHaveBeenCalledWith(component.fieldData);
    });

    it('should set isInGroup from fieldData', () => {
      (component.field as any).data.inGroup = true;
      component.ngOnInit();
      component.ngAfterViewInit();
      expect(component.isInGroup).toBeTrue();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe displaySubscription', () => {
      component.ngOnInit();
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should not throw when displaySubscription is null', () => {
      (component as any).displaySubscription = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('isErrorRowVisible', () => {
    it('should return true when dateFC has value and is invalid and not disabled', () => {
      component.ngOnInit();
      component.ngAfterViewInit();
      component.dateFC.setValue('bad');
      component.dateFC.setErrors({ dateSyntax: true });
      expect(component.isErrorRowVisible()).toBeTrue();
    });

    it('should return true when timeFC has value and is invalid and not disabled', () => {
      component.ngOnInit();
      component.ngAfterViewInit();
      component.timeFC.setValue('bad');
      component.timeFC.setErrors({ invalidTime: true });
      expect(component.isErrorRowVisible()).toBeTrue();
    });

    it('should return true when dateFC has no value, not disabled, validationDisplayStatus, and required', () => {
      component.field.templateOptions.required = true;
      component.ngOnInit();
      mockRulesService.validationDisplayStatus$.next(true);
      component.ngAfterViewInit();
      component.dateFC.setValue('');
      expect(component.isErrorRowVisible()).toBeTrue();
    });

    it('should return false when all controls are valid and no validation display', () => {
      component.ngOnInit();
      component.ngAfterViewInit();
      component.dateFC.setValue('');
      component.dateFC.setErrors(null);
      component.timeFC.setValue('');
      component.timeFC.setErrors(null);
      expect(component.isErrorRowVisible()).toBeFalse();
    });

    it('should return false when disabled', () => {
      component.field.templateOptions.disabled = true;
      component.ngOnInit();
      component.ngAfterViewInit();
      component.dateFC.setValue('bad');
      component.dateFC.setErrors({ dateSyntax: true });
      expect(component.isErrorRowVisible()).toBeFalse();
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

  describe('calcWidth', () => {
    it('should return promptWidth when Column is 0', () => {
      component.ngOnInit();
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

  describe('getFieldWidthValue', () => {
    it('should return auto when inGrid is true', () => {
      component.ngOnInit();
      const result = component.getFieldWidthValue({ ...component.fieldData, inGrid: true });
      expect(result).toBe('auto');
    });

    it('should return default width when fieldWidthDefined is less than default', () => {
      component.ngOnInit();
      const result = component.getFieldWidthValue({
        fieldType: 'CombinedDateTime',
        fieldWidth: '100px',
        field: { Column: 0 },
        inGrid: false,
      } as any);
      expect(result).toBe('300px');
    });

    it('should return fieldWidth when larger than default', () => {
      component.ngOnInit();
      const result = component.getFieldWidthValue({
        fieldType: 'CombinedDateTime',
        fieldWidth: '500px',
        field: { Column: 0 },
        inGrid: false,
      } as any);
      expect(result).toBe('500px');
    });

    it('should return default width for Row with Column > 1', () => {
      component.ngOnInit();
      const result = component.getFieldWidthValue({
        fieldType: 'CombinedDateTime',
        fieldWidth: '500px',
        field: { Row: 1, Column: 2 },
        inGrid: false,
      } as any);
      expect(result).toBe('300px');
    });
  });

  describe('utility references', () => {
    it('should have validationError from Utilities', () => {
      expect(component.validationError).toBeDefined();
    });

    it('should have hasError from Utilities', () => {
      expect(component.hasError).toBeDefined();
    });

    it('should have isIOSDevice function', () => {
      expect(component.isIOSDevice).toBeDefined();
    });
  });
});
