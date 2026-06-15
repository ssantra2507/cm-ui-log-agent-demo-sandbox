import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule, Validators, UntypedFormGroup } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CMValidators } from '../../classes/validators';
import { OutcomesComponent } from './outcomes.component';

describe('OutcomesComponent', () => {
  let component: OutcomesComponent;
  let fixture: ComponentFixture<OutcomesComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  function createIntervention(overrides: any = {}) {
    return formBuilder.group({
      Intervention: [overrides.Intervention || { OID: 0, Code: '', Name: '' }],
      InterventionDate: [overrides.InterventionDate || '', [customValidators.dateSyntaxValidator()]],
    });
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [OutcomesComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        RouterTestingModule,
        ModalModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }, BsModalService],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(OutcomesComponent);
    component = fixture.componentInstance;
    component.theModel = {} as any;
    const intervention = createIntervention();
    component.theForm = formBuilder.group({
      Outcomes: new UntypedFormArray([]),
      Treatment: '',
      Comment: '',
      Interventions: new UntypedFormArray([intervention]),
    });
    // Do not call fixture.detectChanges() to avoid NG01203 with custom form controls
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call setDateInterventionCurrentRow with 0', () => {
      spyOn(component, 'setDateInterventionCurrentRow');
      component.ngOnInit();
      expect(component.setDateInterventionCurrentRow).toHaveBeenCalledWith(0);
    });
  });

  describe('ngOnChanges', () => {
    it('should call errorCheckInterventions when submittedInvalid changes', () => {
      spyOn(component, 'errorCheckInterventions');
      component.ngOnChanges({ submittedInvalid: { currentValue: true, previousValue: false } } as any);
      expect(component.errorCheckInterventions).toHaveBeenCalled();
    });

    it('should not call errorCheckInterventions when submittedInvalid is not in changes', () => {
      spyOn(component, 'errorCheckInterventions');
      component.ngOnChanges({} as any);
      expect(component.errorCheckInterventions).not.toHaveBeenCalled();
    });
  });

  describe('interventionDateValidationError', () => {
    it('should return true and set error when dateSyntax error exists', () => {
      const controls = component.getControls(component.theForm, 'Interventions');
      controls[0].get('InterventionDate').setErrors({ dateSyntax: true });
      const result = component.interventionDateValidationError(0);
      expect(result).toBeTrue();
      expect(component.interventionError).toBe('Invalid date');
    });

    it('should return false and clear error when no dateSyntax error', () => {
      const controls = component.getControls(component.theForm, 'Interventions');
      controls[0].get('InterventionDate').setErrors(null);
      const result = component.interventionDateValidationError(0);
      expect(result).toBeFalse();
      expect(component.interventionError).toBe('');
    });
  });

  describe('errorCheckInterventions', () => {
    it('should set empty interventionError when no errors', () => {
      const controls = component.getControls(component.theForm, 'Interventions');
      const item = controls[0] as UntypedFormGroup;
      component.errorCheckInterventions(item, component.interventionTemplate);
      expect(component.interventionError).toBe('');
    });

    it('should set interventionError for invalid date on InterventionDate (lines 105-106)', () => {
      const controls = component.getControls(component.theForm, 'Interventions');
      const item = controls[0] as UntypedFormGroup;
      // Spy on updateValueAndValidity to prevent clearing manually set errors
      spyOn(item, 'updateValueAndValidity').and.callFake(() => {});
      spyOn(item.get('Intervention'), 'updateValueAndValidity').and.callFake(() => {});
      spyOn(item.get('InterventionDate'), 'updateValueAndValidity').and.callFake(() => {});
      item.get('InterventionDate').setErrors({ dateSyntax: true });
      component.errorCheckInterventions(item, component.interventionTemplate);
      expect(component.interventionError).toBe('Invalid date');
    });

    it('should set interventionError for conditionallyRequired when submittedInvalid', () => {
      component.submittedInvalid = true;
      const controls = component.getControls(component.theForm, 'Interventions');
      const item = controls[0] as UntypedFormGroup;
      // Spy on updateValueAndValidity to prevent it from clearing manually set errors
      spyOn(item, 'updateValueAndValidity').and.callFake(() => {});
      spyOn(item.get('Intervention'), 'updateValueAndValidity').and.callFake(() => {});
      spyOn(item.get('InterventionDate'), 'updateValueAndValidity').and.callFake(() => {});
      item.get('Intervention').setErrors({ conditionallyRequired: true });
      component.errorCheckInterventions(item, component.interventionTemplate);
      expect(component.interventionError).toBe('Intervention is required when the row has data');
    });
  });

  describe('toggleViewMoreLessButton', () => {
    it('should toggle isOutcomesTabBtnClicked from false to true', () => {
      component.isOutcomesTabBtnClicked = false;
      component.toggleViewMoreLessButton();
      expect(component.isOutcomesTabBtnClicked).toBeTrue();
    });

    it('should toggle isOutcomesTabBtnClicked from true to false', () => {
      component.isOutcomesTabBtnClicked = true;
      component.toggleViewMoreLessButton();
      expect(component.isOutcomesTabBtnClicked).toBeFalse();
    });

    it('should emit toggleViewMoreLessBtn', () => {
      spyOn(component.toggleViewMoreLessBtn, 'emit');
      component.toggleViewMoreLessButton();
      expect(component.toggleViewMoreLessBtn.emit).toHaveBeenCalled();
    });
  });

  describe('setOutcomesGridLength', () => {
    it('should set outcomesTypeGridLength', () => {
      component.setOutcomesGridLength();
      expect(component.outcomesTypeGridLength).toBe(1);
    });

    it('should reset isOutcomesTabBtnClicked when grid length matches intialNumofRows', () => {
      component.isOutcomesTabBtnClicked = true;
      component.intialNumofRows = 1;
      component.setOutcomesGridLength();
      expect(component.isOutcomesTabBtnClicked).toBeFalse();
    });

    it('should emit event when resetting isOutcomesTabBtnClicked', () => {
      spyOn(component.toggleViewMoreLessBtn, 'emit');
      component.isOutcomesTabBtnClicked = true;
      component.intialNumofRows = 1;
      component.setOutcomesGridLength();
      expect(component.toggleViewMoreLessBtn.emit).toHaveBeenCalledWith(false);
    });
  });

  describe('setDateInterventionCurrentRow', () => {
    it('should set currentRow to the given index', () => {
      component.setDateInterventionCurrentRow(3);
      expect(component.currentRow).toBe(3);
    });
  });
});
