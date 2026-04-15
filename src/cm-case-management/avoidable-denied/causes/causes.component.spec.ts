import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { GridComponent } from '../grid/grid.component';
import { SimpleChange, SimpleChanges } from '@angular/core';
import { CausesComponent } from './causes.component';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('CausesComponent', () => {
  let component: CausesComponent;
  let fixture: ComponentFixture<CausesComponent>;
  let httpMock: HttpTestingController;

  const mockCmCaseManagementService = {
    customGridState: {
      Causes: { ID: -1, Status: false },
    },
    calculateTotalDays: jasmine.createSpy('calculateTotalDays').and.returnValue(10),
  };

  const mockCMValidators = {
    dictionaryRequiredValidator: jasmine.createSpy('dictionaryRequiredValidator').and.returnValue(() => null),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [],
      imports: [CausesComponent, CmCoreModule, CommonModule, GridComponent, ReactiveFormsModule, HttpClientTestingModule],
      providers: [
        { provide: CmCaseManagementService, useValue: mockCmCaseManagementService },
        { provide: CMValidators, useValue: mockCMValidators },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(CausesComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Department: new FormControl(''),
      DepartmentDays: new FormControl(''),
      FieldID: new FormControl(''),
    });
    httpMock = TestBed.inject(HttpTestingController);

    mockCmCaseManagementService.calculateTotalDays.calls.reset();
    mockCMValidators.dictionaryRequiredValidator.calls.reset();
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should initialize tableData with 5 columns', () => {
      expect(component.tableData.length).toBe(5);
      expect(component.tableData[0].formControl).toBe('causesType');
      expect(component.tableData[1].formControl).toBe('Physician');
      expect(component.tableData[2].formControl).toBe('Department');
      expect(component.tableData[3].formControl).toBe('NonAttributedCause');
      expect(component.tableData[4].formControl).toBe('Days');
    });

    it('should initialize tableParam with correct values', () => {
      expect(component.tableParam.id).toBe('Causes');
      expect(component.tableParam.lazy).toBeTrue();
      expect(component.tableParam.addText).toBe('Add cause');
      expect(component.tableParam.editText).toBe('Edit cause');
      expect(component.tableParam.deleteText).toBe('cause');
      expect(component.tableParam.deleteTitle).toBe('cause?');
    });

    it('should initialize causesTypeOptions with 3 options', () => {
      expect(component.causesTypeOptions.length).toBe(3);
      expect(component.causesTypeOptions[0]).toEqual({ name: 'Physician', code: 'Physician' });
      expect(component.causesTypeOptions[1]).toEqual({ name: 'Department', code: 'Department' });
      expect(component.causesTypeOptions[2]).toEqual({ name: 'Non-attributed', code: 'NonAttributed' });
    });

    it('should have default totalNumber as 0', () => {
      expect(component.totalNumber).toBe(0);
    });

    it('should have default isNotEmptyForm as false', () => {
      expect(component.isNotEmptyForm).toBeFalse();
    });
  });

  describe('INPUT / OUTPUT BINDINGS', () => {
    it('should accept theForm input', () => {
      const form = new FormGroup({ test: new FormControl('') });
      component.theForm = form;
      expect(component.theForm).toBe(form);
    });

    it('should accept isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept isNotEmptyForm input', () => {
      component.isNotEmptyForm = true;
      expect(component.isNotEmptyForm).toBeTrue();
    });

    it('should have updateDaysCount output emitter', () => {
      const spy = jasmine.createSpy('updateDaysCount');
      component.updateDaysCount.subscribe(spy);
      component.updateDaysCount.emit(5);
      expect(spy).toHaveBeenCalledWith(5);
    });
  });

  describe('ngOnChanges', () => {
    it('should set expandedRowIndex from service customGridState', () => {
      mockCmCaseManagementService.customGridState.Causes = { ID: 2, Status: true };
      const simpleChanges: SimpleChanges = {
        theForm: new SimpleChange(null, component.theForm, true),
      };
      component.ngOnChanges(simpleChanges);
      expect(component.expandedRowIndex).toEqual({ ID: 2, Status: true });
    });

    it('should call getTotalDays, getUpdatedDaysCount, updateFormMandatoryStatus when theForm changes', () => {
      spyOn(component, 'getTotalDays');
      spyOn(component, 'getUpdatedDaysCount');
      spyOn(component, 'updateFormMandatoryStatus');

      const oldForm = new FormGroup({}) as any;
      const newForm = new FormGroup({ test: new FormControl('') }) as any;
      const simpleChanges: SimpleChanges = {
        theForm: new SimpleChange(oldForm, newForm, false),
      };
      component.ngOnChanges(simpleChanges);

      expect(component.getTotalDays).toHaveBeenCalled();
      expect(component.getUpdatedDaysCount).toHaveBeenCalled();
      expect(component.updateFormMandatoryStatus).toHaveBeenCalled();
    });

    it('should NOT call getTotalDays when theForm currentValue equals previousValue', () => {
      spyOn(component, 'getTotalDays');
      const sameForm = component.theForm;
      const simpleChanges: SimpleChanges = {
        theForm: new SimpleChange(sameForm, sameForm, false),
      };
      component.ngOnChanges(simpleChanges);
      expect(component.getTotalDays).not.toHaveBeenCalled();
    });

    it('should NOT call getTotalDays when simpleChanges has no theForm property', () => {
      spyOn(component, 'getTotalDays');
      const simpleChanges: SimpleChanges = {
        isInquiry: new SimpleChange(false, true, false),
      };
      component.ngOnChanges(simpleChanges);
      expect(component.getTotalDays).not.toHaveBeenCalled();
    });

    it('should handle null customGridState gracefully', () => {
      const original = mockCmCaseManagementService.customGridState;
      (mockCmCaseManagementService as any).customGridState = null;
      const simpleChanges: SimpleChanges = {
        isInquiry: new SimpleChange(false, true, false),
      };
      expect(() => component.ngOnChanges(simpleChanges)).not.toThrow();
      mockCmCaseManagementService.customGridState = original as any;
    });
  });

  describe('updateFormMandatoryStatus', () => {
    it('should set validators when controls have causesType value', () => {
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({
          causesType: new UntypedFormControl('Physician'),
          Physician: new UntypedFormControl(''),
        }),
      ]);
      (component as any).theForm = formArray;
      component.updateFormMandatoryStatus();
      expect(mockCMValidators.dictionaryRequiredValidator).toHaveBeenCalled();
    });

    it('should set validators for Department causesType', () => {
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({
          causesType: new UntypedFormControl('Department'),
          Department: new UntypedFormControl(''),
        }),
      ]);
      (component as any).theForm = formArray;
      component.updateFormMandatoryStatus();
      expect(mockCMValidators.dictionaryRequiredValidator).toHaveBeenCalled();
    });

    it('should set validators for NonAttributed causesType', () => {
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({
          causesType: new UntypedFormControl('NonAttributed'),
          NonAttributedCause: new UntypedFormControl(''),
        }),
      ]);
      (component as any).theForm = formArray;
      component.updateFormMandatoryStatus();
      expect(mockCMValidators.dictionaryRequiredValidator).toHaveBeenCalled();
    });

    it('should skip controls without causesType value', () => {
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({
          causesType: new UntypedFormControl(''),
          Physician: new UntypedFormControl(''),
        }),
      ]);
      (component as any).theForm = formArray;
      mockCMValidators.dictionaryRequiredValidator.calls.reset();
      component.updateFormMandatoryStatus();
      expect(mockCMValidators.dictionaryRequiredValidator).not.toHaveBeenCalled();
    });

    it('should not iterate when theForm controls length is falsy', () => {
      component.theForm = new FormGroup({});
      expect(() => component.updateFormMandatoryStatus()).not.toThrow();
    });

    it('should handle undefined theForm gracefully', () => {
      component.theForm = undefined;
      expect(() => component.updateFormMandatoryStatus()).not.toThrow();
    });
  });

  describe('setExpandedRowFromStore', () => {
    it('should set customGridState.Causes to provided status', () => {
      component.setExpandedRowFromStore({ ID: 3, Status: true });
      expect(mockCmCaseManagementService.customGridState.Causes).toEqual({ ID: 3, Status: true });
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      spyOn(Utilities, 'validationError').and.returnValue('Field is required');
      const control = new FormControl('');
      const result = component.validationError(control);
      expect(Utilities.validationError).toHaveBeenCalledWith(control);
      expect(result).toBe('Field is required');
    });

    it('should return false when field is valid', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = new FormControl('valid');
      const result = component.validationError(control);
      expect(result).toBe(false);
    });
  });

  describe('getUpdatedDaysCount', () => {
    it('should subscribe to theForm valueChanges and call getTotalDays on change', () => {
      spyOn(component, 'getTotalDays');
      component.getUpdatedDaysCount();
      component.theForm.get('Department').setValue('newValue');
      expect(component.getTotalDays).toHaveBeenCalled();
    });
  });

  describe('getTotalDays', () => {
    it('should call calculateTotalDays and emit the result', () => {
      mockCmCaseManagementService.calculateTotalDays.and.returnValue(15);
      const emitSpy = spyOn(component.updateDaysCount, 'emit');
      component.getTotalDays();
      expect(mockCmCaseManagementService.calculateTotalDays).toHaveBeenCalledWith(component.theForm, 'Days');
      expect(component.totalNumber).toBe(15);
      expect(emitSpy).toHaveBeenCalledWith(15);
    });

    it('should emit 0 when calculateTotalDays returns 0', () => {
      mockCmCaseManagementService.calculateTotalDays.and.returnValue(0);
      const emitSpy = spyOn(component.updateDaysCount, 'emit');
      component.getTotalDays();
      expect(component.totalNumber).toBe(0);
      expect(emitSpy).toHaveBeenCalledWith(0);
    });
  });

  describe('causeTypeChange', () => {
    it('should call disableControl when event code differs from grid causesType', () => {
      const event = { value: { code: 'Department' } };
      const grid = new FormGroup({
        causesType: new FormControl('Physician'),
      });
      spyOn(component, 'disableControl');
      component.causeTypeChange(event, grid);
      expect(grid.get('causesType').value).toBe('Department');
      expect(component.disableControl).toHaveBeenCalledWith('Department', grid);
    });

    it('should NOT call disableControl when event code matches grid causesType', () => {
      const event = { value: { code: 'Physician' } };
      const grid = new FormGroup({
        causesType: new FormControl('Physician'),
      });
      spyOn(component, 'disableControl');
      component.causeTypeChange(event, grid);
      expect(component.disableControl).not.toHaveBeenCalled();
    });

    it('should call disableControl with undefined when event is null', () => {
      const grid = new FormGroup({
        causesType: new FormControl('Physician'),
      });
      spyOn(component, 'disableControl');
      component.causeTypeChange(null, grid);
      // null?.value?.code => undefined !== 'Physician' => true, so disableControl is called
      expect(component.disableControl).toHaveBeenCalledWith(undefined, grid);
    });

    it('should call disableControl with undefined when event value is null', () => {
      const event = { value: null };
      const grid = new FormGroup({
        causesType: new FormControl('Physician'),
      });
      spyOn(component, 'disableControl');
      component.causeTypeChange(event, grid);
      expect(component.disableControl).toHaveBeenCalledWith(undefined, grid);
    });
  });

  describe('disableControl', () => {
    let grid: FormGroup;

    beforeEach(() => {
      grid = new FormGroup({
        causesType: new FormControl(''),
        NonAttributedCause: new FormControl('someValue'),
        NonAttributedCauseDays: new FormControl('3'),
        Department: new FormControl('someValue'),
        DepartmentDays: new FormControl('2'),
        Physician: new FormControl('someValue'),
        PhysicianDays: new FormControl('1'),
        Days: new FormControl('5'),
      });
    });

    it('should disable non-matching controls and enable matching one for Department', () => {
      component.disableControl('Department', grid);

      // Days should be cleared
      expect(grid.get('Days').value).toBe('');

      // NonAttributedCause and Physician should be disabled and cleared
      expect(grid.get('NonAttributedCause').disabled).toBeFalse(); // re-enabled in matching block
      expect(grid.get('Physician').disabled).toBeTrue();
      expect(grid.get('Physician').value).toBe('');

      // Department should be enabled
      expect(grid.get('Department').disabled).toBeFalse();
    });

    it('should disable non-matching controls and enable matching one for Physician', () => {
      component.disableControl('Physician', grid);

      expect(grid.get('Days').value).toBe('');
      expect(grid.get('NonAttributedCause').disabled).toBeFalse();
      expect(grid.get('Department').disabled).toBeTrue();
      expect(grid.get('Department').value).toBe('');
      expect(grid.get('Physician').disabled).toBeFalse();
    });

    it('should enable NonAttributedCause and NOT clear its validators for NonAttributed type', () => {
      spyOn(component, 'enableRequiredField');
      component.disableControl('NonAttributed', grid);

      expect(grid.get('Days').value).toBe('');
      expect(grid.get('Physician').disabled).toBeTrue();
      expect(grid.get('Department').disabled).toBeTrue();
      expect(grid.get('NonAttributedCause').disabled).toBeFalse();
      expect(component.enableRequiredField).toHaveBeenCalledWith(grid, 'NonAttributedCause');
    });

    it('should clear NonAttributedCause validators when causesType is not NonAttributed', () => {
      const clearSpy = spyOn(grid.get('NonAttributedCause'), 'clearValidators');
      const updateSpy = spyOn(grid.get('NonAttributedCause'), 'updateValueAndValidity');
      component.disableControl('Physician', grid);

      // For the matching 'Physician' block, causesType !== 'NonAttributed' => clear NonAttributedCause validators
      expect(clearSpy).toHaveBeenCalled();
      expect(updateSpy).toHaveBeenCalled();
    });

    it('should clear DaysKey values for non-matching controls', () => {
      component.disableControl('Department', grid);
      expect(grid.get('NonAttributedCauseDays').value).toBe('');
      expect(grid.get('PhysicianDays').value).toBe('');
    });

    it('should clear DaysKey value for matching control too', () => {
      component.disableControl('Department', grid);
      expect(grid.get('DepartmentDays').value).toBe('');
    });

    it('should call clearValidator for non-matching controls', () => {
      spyOn(component, 'clearValidator');
      component.disableControl('Department', grid);
      expect(component.clearValidator).toHaveBeenCalledWith(grid, 'NonAttributedCause');
      expect(component.clearValidator).toHaveBeenCalledWith(grid, 'Physician');
    });

    it('should call enableRequiredField for matching control', () => {
      spyOn(component, 'enableRequiredField');
      component.disableControl('Physician', grid);
      expect(component.enableRequiredField).toHaveBeenCalledWith(grid, 'Physician');
    });

    it('should handle null grid gracefully', () => {
      expect(() => component.disableControl('Physician', null)).not.toThrow();
    });
  });

  describe('clearValidator', () => {
    it('should clear validators and update validity on the control', () => {
      const grid = new FormGroup({
        testCtrl: new FormControl('', Validators.required),
      });
      const clearSpy = spyOn(grid.get('testCtrl'), 'clearValidators');
      const updateSpy = spyOn(grid.get('testCtrl'), 'updateValueAndValidity');
      component.clearValidator(grid, 'testCtrl');
      expect(clearSpy).toHaveBeenCalled();
      expect(updateSpy).toHaveBeenCalled();
    });

    it('should handle null grid gracefully', () => {
      expect(() => component.clearValidator(null, 'testCtrl')).not.toThrow();
    });
  });

  describe('enableRequiredField', () => {
    it('should set required and dictionaryRequiredValidator on the control', () => {
      const grid = new FormGroup({
        testCtrl: new FormControl(''),
      });
      const setSpy = spyOn(grid.get('testCtrl'), 'setValidators');
      component.enableRequiredField(grid, 'testCtrl');
      expect(setSpy).toHaveBeenCalled();
      expect(mockCMValidators.dictionaryRequiredValidator).toHaveBeenCalled();
    });

    it('should handle null grid gracefully', () => {
      expect(() => component.enableRequiredField(null, 'testCtrl')).not.toThrow();
    });
  });

  describe('daysChange', () => {
    it('should copy the value of formKey control to Days control', () => {
      const grid = new FormGroup({
        DepartmentDays: new FormControl('7'),
        Days: new FormControl(''),
      });
      component.daysChange('DepartmentDays', grid);
      expect(grid.get('Days').value).toBe('7');
    });

    it('should set Days to empty when formKey value is empty', () => {
      const grid = new FormGroup({
        PhysicianDays: new FormControl(''),
        Days: new FormControl('5'),
      });
      component.daysChange('PhysicianDays', grid);
      expect(grid.get('Days').value).toBe('');
    });

    it('should handle null grid gracefully', () => {
      expect(() => component.daysChange('DepartmentDays', null)).not.toThrow();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe subSink', () => {
      const unsubSpy = spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should not throw when subSink is falsy', () => {
      component['subSink'] = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
