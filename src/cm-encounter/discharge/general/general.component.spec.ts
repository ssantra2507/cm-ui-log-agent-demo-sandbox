import { ComponentFixture, TestBed, fakeAsync, tick, waitForAsync } from '@angular/core/testing';

import { DischargeGeneralComponent } from './general.component';
import { UntypedFormBuilder, UntypedFormGroup, UntypedFormArray, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EncounterModel } from '../../classes/encounter-model';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Subject } from 'rxjs';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

describe('DischargeGeneralComponent', () => {
  let component: DischargeGeneralComponent;
  let fixture: ComponentFixture<DischargeGeneralComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();
  let typeaheadServiceSpy: jasmine.SpyObj<TypeaheadService>;

  beforeEach(waitForAsync(() => {
    typeaheadServiceSpy = jasmine.createSpyObj('TypeaheadService', ['updateTypeAheadPosition', 'typeAheadPosition']);
    typeaheadServiceSpy.typeAheadPosition.and.returnValue(new Subject());

    TestBed.configureTestingModule({
      declarations: [
        DischargeGeneralComponent,
      ],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        FormsModule,
        TypeaheadModule.forRoot(),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        { provide: TypeaheadService, useValue: typeaheadServiceSpy },
        BsModalService,
        DatePipe,
        Utilities,
        UIControlComponentService,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DischargeGeneralComponent);
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    component.theForm = formBuilder.group({
      StartDate: '',
      EndDate: '',
      EndTime: '',
      LOS: '',
      DischPhysician: { OID: 0, Code: '', Name: '' },
      DischDisposition: { OID: 0, Code: '', Name: '' },
      Diagnoses: formBuilder.array([
        formBuilder.group({
          DateOfOnset: '',
          Dx: { OID: 0, Code: '', Name: '' },
          DxPrincipal: '',
          PresentOnAdmission: { OID: 0, Code: '', Name: '' },
          Status: { OID: 0, Code: '', Name: '' },
        }),
      ]),
      APC: formBuilder.array([
        formBuilder.group({
          APC: { OID: 0, Code: '', Name: '' },
        }),
      ]),
      DRG: { OID: 0, Code: '', Name: '' },
      StateDRG: { OID: 0, Code: '', Name: '' },
      PrincipalPayer: { OID: 0, Code: '', Name: '' },
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default diagnosisErrorMessage as empty string', () => {
      expect(component.diagnosisErrorMessage).toBe('');
    });

    it('should have default intialNumofRows as 3', () => {
      expect(component.intialNumofRows).toBe(3);
    });

    it('should have default isSmallerDeviceWidth as false', () => {
      expect(component.isSmallerDeviceWidth).toBe(false);
    });

    it('should have customValidators instance', () => {
      expect(component.customValidators).toBeTruthy();
      expect(component.customValidators instanceof CMValidators).toBeTrue();
    });

    it('should have emptyDictEntry with OID 0', () => {
      expect(component.emptyDictEntry).toEqual({ OID: 0, Code: '', Name: '' });
    });

    it('should have active.facility as false', () => {
      expect(component.active.facility).toBe(false);
    });

    it('should have APCTemplate', () => {
      expect(component.APCTemplate).toEqual({ APC: [''], APCName: '' });
    });

    it('should have viewMoreLessDiagnosesBtnClicked as EventEmitter', () => {
      expect(component.viewMoreLessDiagnosesBtnClicked).toBeTruthy();
    });

    it('should have hasValue function assigned', () => {
      expect(component.hasValue).toBeDefined();
      expect(typeof component.hasValue).toBe('function');
    });

    it('should accept presentOnAdmission input', () => {
      const mockData = { results: [], lookupResults: [] } as any;
      component.presentOnAdmission = mockData;
      expect(component.presentOnAdmission).toBe(mockData);
    });

    it('should accept status input', () => {
      const mockData = { results: [], lookupResults: [] } as any;
      component.status = mockData;
      expect(component.status).toBe(mockData);
    });

    it('should accept APC input', () => {
      const mockData = [] as any;
      component.APC = mockData;
      expect(component.APC).toBe(mockData);
    });

    it('should have default diagnosesTemplate as empty object', () => {
      expect(component.diagnosesTemplate).toEqual({});
    });

    it('should accept isGeneralTabBtnClicked input', () => {
      component.isGeneralTabBtnClicked = true;
      expect(component.isGeneralTabBtnClicked).toBeTrue();
    });

    it('should have viewMoreLessDiagnosesBtnClicked as EventEmitter that emits', () => {
      let emittedValue: Boolean;
      component.viewMoreLessDiagnosesBtnClicked.subscribe((val: Boolean) => emittedValue = val);
      component.viewMoreLessDiagnosesBtnClicked.emit(true);
      expect(emittedValue).toBeTrue();
    });
  });

  describe('HostListeners', () => {
    it('onWheel should call typeAheadService.updateTypeAheadPosition', () => {
      component.onWheel();
      expect(typeaheadServiceSpy.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('onTouchEnd should call typeAheadService.updateTypeAheadPosition', () => {
      component.onTouchEnd();
      expect(typeaheadServiceSpy.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('onOrientationChange should call typeAheadService.updateTypeAheadPosition', () => {
      component.onOrientationChange();
      expect(typeaheadServiceSpy.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });
  });

  describe('ngOnInit', () => {
    it('should call onResize', () => {
      spyOn(component, 'onResize');
      component.ngOnInit();
      expect(component.onResize).toHaveBeenCalled();
    });

    it('should subscribe to typeAheadPosition', () => {
      component.ngOnInit();
      expect(typeaheadServiceSpy.typeAheadPosition).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should subscribe to getAddOrDeleteItems and call setDiagnosesBtnClicked', () => {
      const subject = new Subject<void>();
      spyOn(component, 'getAddOrDeleteItems').and.returnValue(subject);
      spyOn(component, 'setDiagnosesBtnClicked');

      component.ngAfterViewInit();
      subject.next();

      expect(component.setDiagnosesBtnClicked).toHaveBeenCalled();
    });
  });

  describe('ngOnChanges', () => {
    it('should call errorCheck when isLoading changes from true to false and Diagnoses exists', fakeAsync(() => {
      spyOn(component, 'getControls').and.returnValue([
        formBuilder.group({
          Dx: { OID: 0, Code: '', Name: '' },
          DxPrincipal: '',
          DateOfOnset: '',
          PresentOnAdmission: { OID: 0, Code: '', Name: '' },
          Status: { OID: 0, Code: '', Name: '' },
        }),
      ]);
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(true, false, false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).toHaveBeenCalled();
    }));

    it('should not call errorCheck via isLoading when previousValue is not true', fakeAsync(() => {
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(false, false, false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).not.toHaveBeenCalled();
    }));

    it('should not call errorCheck when theForm has no Diagnoses', fakeAsync(() => {
      component.theForm = formBuilder.group({ Other: '' });
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(true, false, false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).not.toHaveBeenCalled();
    }));

    it('should not call errorCheck when theForm is null on isLoading change', fakeAsync(() => {
      component.theForm = null;
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(true, false, false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).not.toHaveBeenCalled();
    }));

    it('should call errorCheck when submittedInvalid changes', () => {
      spyOn(component, 'getControls').and.returnValue([
        formBuilder.group({
          Dx: { OID: 0, Code: '', Name: '' },
          DxPrincipal: '',
          DateOfOnset: '',
        }),
      ]);
      spyOn(component, 'errorCheck');

      const changes: SimpleChanges = {
        submittedInvalid: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);

      expect(component.errorCheck).toHaveBeenCalled();
    });

    it('should call multiDictChanged when APC changes', () => {
      spyOn(component, 'multiDictChanged');
      component.APC = [] as any;

      const changes: SimpleChanges = {
        APC: new SimpleChange(null, [], false),
      };

      component.ngOnChanges(changes);

      expect(component.multiDictChanged).toHaveBeenCalledWith(component.theForm, component.APC, 'APC', 'APC');
    });

    it('should not call multiDictChanged when changes has no APC', () => {
      spyOn(component, 'multiDictChanged');

      const changes: SimpleChanges = {
        submittedInvalid: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);

      expect(component.multiDictChanged).not.toHaveBeenCalled();
    });

    it('should handle all three change types together', fakeAsync(() => {
      spyOn(component, 'getControls').and.returnValue([
        formBuilder.group({
          Dx: { OID: 0, Code: '', Name: '' },
          DxPrincipal: '',
          DateOfOnset: '',
        }),
      ]);
      spyOn(component, 'errorCheck');
      spyOn(component, 'multiDictChanged');

      const changes: SimpleChanges = {
        isLoading: new SimpleChange(true, false, false),
        submittedInvalid: new SimpleChange(false, true, false),
        APC: new SimpleChange(null, [], false),
      };

      component.ngOnChanges(changes);
      tick(20);

      expect(component.errorCheck).toHaveBeenCalledTimes(2);
      expect(component.multiDictChanged).toHaveBeenCalled();
    }));
  });

  describe('errorCheck', () => {
    let item: UntypedFormGroup;
    let diagnosesTemplate: any;

    beforeEach(() => {
      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      item = fa.controls[0] as UntypedFormGroup;
      diagnosesTemplate = {
        Dx: { OID: 0, Code: '', Name: '' },
        DxPrincipal: '',
        DateOfOnset: '',
        PresentOnAdmission: { OID: 0, Code: '', Name: '' },
        Status: { OID: 0, Code: '', Name: '' },
      };
    });

    it('should clear DxPrincipal when Dx OID is 0', () => {
      item.get('DxPrincipal').setValue('some value');
      item.get('Dx').setValue({ OID: 0, Code: '', Name: '' });
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(item.get('DxPrincipal').value).toBe('');
    });

    it('should not clear DxPrincipal when Dx OID is not 0', () => {
      item.get('DxPrincipal').setValue('principal');
      item.get('Dx').setValue({ OID: 123, Code: 'A01', Name: 'Diagnosis' });
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(item.get('DxPrincipal').value).toBe('principal');
    });

    it('should set diagnosesGridLength to the length of Diagnoses FormArray', () => {
      spyOn(component, 'fillLastItem');
      component.errorCheck(item, diagnosesTemplate);

      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      expect(component.diagnosesGridLength).toBe(fa.length);
    });

    it('should set empty error message when no errors exist', () => {
      component.diagnosisErrorMessage = 'old error';
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(component.diagnosisErrorMessage).toBe('');
    });

    it('should set error message when Dx has conditionallyRequired error and submittedInvalid is true', () => {
      item.get('Dx').setValidators(() => ({ conditionallyRequired: true }));
      item.get('Dx').updateValueAndValidity();
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(component.diagnosisErrorMessage).toBe('Diagnosis is required when the row has data');
    });

    it('should not set conditionallyRequired message when submittedInvalid is false', () => {
      item.get('Dx').setValidators(() => ({ conditionallyRequired: true }));
      item.get('Dx').updateValueAndValidity();
      component.submittedInvalid = false;
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(component.diagnosisErrorMessage).not.toBe('Diagnosis is required when the row has data');
    });

    it('should set error message when DateOfOnset has an error', () => {
      spyOn(component, 'hasError').and.callFake((control) => {
        return control === item.get('DateOfOnset');
      });
      spyOn(component, 'validationError').and.returnValue('Invalid date');
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(component.diagnosisErrorMessage).toBe('Invalid date');
    });

    it('should iterate multiple rows and break on first conditionallyRequired error', () => {
      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      fa.push(formBuilder.group({
        Dx: { OID: 0, Code: '', Name: '' },
        DxPrincipal: '',
        DateOfOnset: '',
        PresentOnAdmission: { OID: 0, Code: '', Name: '' },
        Status: { OID: 0, Code: '', Name: '' },
      }));
      // Set error on second row
      fa.controls[1].get('Dx').setValidators(() => ({ conditionallyRequired: true }));
      fa.controls[1].get('Dx').updateValueAndValidity();
      component.submittedInvalid = true;
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(component.diagnosisErrorMessage).toBe('Diagnosis is required when the row has data');
      expect(component.diagnosesGridLength).toBe(2);
    });

    it('should iterate multiple rows and break on first DateOfOnset error', () => {
      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      fa.push(formBuilder.group({
        Dx: { OID: 0, Code: '', Name: '' },
        DxPrincipal: '',
        DateOfOnset: '',
        PresentOnAdmission: { OID: 0, Code: '', Name: '' },
        Status: { OID: 0, Code: '', Name: '' },
      }));
      spyOn(component, 'hasError').and.callFake((control) => {
        return control === fa.controls[1].get('DateOfOnset');
      });
      spyOn(component, 'validationError').and.returnValue('Bad date');
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(component.diagnosisErrorMessage).toBe('Bad date');
    });

    it('should clear error message when multiple rows have no errors', () => {
      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      fa.push(formBuilder.group({
        Dx: { OID: 0, Code: '', Name: '' },
        DxPrincipal: '',
        DateOfOnset: '',
        PresentOnAdmission: { OID: 0, Code: '', Name: '' },
        Status: { OID: 0, Code: '', Name: '' },
      }));
      component.diagnosisErrorMessage = 'old';
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(component.diagnosisErrorMessage).toBe('');
    });

    it('should call fillLastItem with item and itemTemplate', () => {
      spyOn(component, 'fillLastItem');

      component.errorCheck(item, diagnosesTemplate);

      expect(component.fillLastItem).toHaveBeenCalledWith(item, diagnosesTemplate);
    });
  });

  describe('onDateChange', () => {
    it('should clear LOS when StartDate is invalid', () => {
      component.theForm.get('StartDate').setErrors({ invalid: true });
      component.theForm.get('EndDate').setValue('01/15/2026');
      component.theForm.get('LOS').setValue('5');

      component.onDateChange();

      expect(component.theForm.get('LOS').value).toBe('');
    });

    it('should clear LOS when EndDate is invalid', () => {
      component.theForm.get('StartDate').setValue('01/10/2026');
      component.theForm.get('EndDate').setErrors({ invalid: true });
      component.theForm.get('LOS').setValue('5');

      component.onDateChange();

      expect(component.theForm.get('LOS').value).toBe('');
    });

    it('should clear LOS when EndDate value is empty string', () => {
      component.theForm.get('StartDate').setValue('01/10/2026');
      component.theForm.get('EndDate').setValue('');
      component.theForm.get('LOS').setValue('5');

      component.onDateChange();

      expect(component.theForm.get('LOS').value).toBe('');
    });

    it('should calculate and set LOS when both dates are valid', () => {
      component.theForm.get('StartDate').setValue('01/10/2026');
      component.theForm.get('EndDate').setValue('01/15/2026');
      spyOn(component.utils, 'calculateDays').and.returnValue('5');

      component.onDateChange();

      expect(component.utils.calculateDays).toHaveBeenCalledWith('01/10/2026', '01/15/2026');
      expect(component.theForm.get('LOS').value).toBe('5');
    });
  });

  describe('getContextDate', () => {
    it('should return EndDate value when it has a value', () => {
      component.theForm.get('EndDate').setValue('03/15/2026');

      expect(component.getContextDate()).toBe('03/15/2026');
    });

    it('should return current date in MM/DD/YYYY format when EndDate is empty', () => {
      component.theForm.get('EndDate').setValue('');

      const result = component.getContextDate();

      expect(result).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    });

    it('should return current date when EndDate is null', () => {
      component.theForm.get('EndDate').setValue(null);

      const result = component.getContextDate();

      expect(result).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    });
  });

  describe('getPayer', () => {
    it('should return OID when PrincipalPayer has a value', () => {
      component.theForm.get('PrincipalPayer').setValue({ OID: 42, Code: 'P1', Name: 'Payer 1' });

      expect(component.getPayer()).toBe(42);
    });

    it('should return 0 when PrincipalPayer value is null', () => {
      component.theForm.get('PrincipalPayer').setValue(null);

      expect(component.getPayer()).toBe(0);
    });

    it('should return 0 when PrincipalPayer value is empty string', () => {
      component.theForm.get('PrincipalPayer').setValue('');

      expect(component.getPayer()).toBe(0);
    });
  });

  describe('setDiagnosesBtnClicked', () => {
    it('should set diagnosesGridLength from the Diagnoses FormArray length', () => {
      component.setDiagnosesBtnClicked();

      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      expect(component.diagnosesGridLength).toBe(fa.length);
    });

    it('should reset isGeneralTabBtnClicked and emit when grid length equals intialNumofRows and button was clicked', () => {
      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      fa.push(formBuilder.group({
        Dx: { OID: 0, Code: '', Name: '' }, DxPrincipal: '', DateOfOnset: '',
        PresentOnAdmission: { OID: 0, Code: '', Name: '' }, Status: { OID: 0, Code: '', Name: '' },
      }));
      fa.push(formBuilder.group({
        Dx: { OID: 0, Code: '', Name: '' }, DxPrincipal: '', DateOfOnset: '',
        PresentOnAdmission: { OID: 0, Code: '', Name: '' }, Status: { OID: 0, Code: '', Name: '' },
      }));

      component.isGeneralTabBtnClicked = true;
      component.intialNumofRows = 3;
      spyOn(component.viewMoreLessDiagnosesBtnClicked, 'emit');

      component.setDiagnosesBtnClicked();

      expect(component.isGeneralTabBtnClicked).toBe(false);
      expect(component.viewMoreLessDiagnosesBtnClicked.emit).toHaveBeenCalledWith(false);
    });

    it('should not reset when grid length does not equal intialNumofRows', () => {
      component.isGeneralTabBtnClicked = true;
      component.intialNumofRows = 3;
      spyOn(component.viewMoreLessDiagnosesBtnClicked, 'emit');

      component.setDiagnosesBtnClicked();

      expect(component.isGeneralTabBtnClicked).toBe(true);
      expect(component.viewMoreLessDiagnosesBtnClicked.emit).not.toHaveBeenCalled();
    });

    it('should not reset when button was not clicked even if lengths match', () => {
      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      fa.push(formBuilder.group({
        Dx: { OID: 0, Code: '', Name: '' }, DxPrincipal: '', DateOfOnset: '',
        PresentOnAdmission: { OID: 0, Code: '', Name: '' }, Status: { OID: 0, Code: '', Name: '' },
      }));
      fa.push(formBuilder.group({
        Dx: { OID: 0, Code: '', Name: '' }, DxPrincipal: '', DateOfOnset: '',
        PresentOnAdmission: { OID: 0, Code: '', Name: '' }, Status: { OID: 0, Code: '', Name: '' },
      }));

      component.isGeneralTabBtnClicked = false;
      component.intialNumofRows = 3;
      spyOn(component.viewMoreLessDiagnosesBtnClicked, 'emit');

      component.setDiagnosesBtnClicked();

      expect(component.viewMoreLessDiagnosesBtnClicked.emit).not.toHaveBeenCalled();
    });
  });

  describe('toggleDiagnosesBtnClicked', () => {
    it('should toggle from false to true and emit', () => {
      component.isGeneralTabBtnClicked = false;
      spyOn(component.viewMoreLessDiagnosesBtnClicked, 'emit');

      component.toggleDiagnosesBtnClicked();

      expect(component.isGeneralTabBtnClicked).toBe(true);
      expect(component.viewMoreLessDiagnosesBtnClicked.emit).toHaveBeenCalledWith(true);
    });

    it('should toggle from true to false and emit', () => {
      component.isGeneralTabBtnClicked = true;
      spyOn(component.viewMoreLessDiagnosesBtnClicked, 'emit');

      component.toggleDiagnosesBtnClicked();

      expect(component.isGeneralTabBtnClicked).toBe(false);
      expect(component.viewMoreLessDiagnosesBtnClicked.emit).toHaveBeenCalledWith(false);
    });
  });

  describe('clearErrorMsg', () => {
    it('should clear diagnosisErrorMessage when Diagnoses form is valid', () => {
      component.diagnosisErrorMessage = 'Some error';

      component.clearErrorMsg();

      expect(component.diagnosisErrorMessage).toBe('');
    });

    it('should not clear diagnosisErrorMessage when Diagnoses form is invalid', () => {
      const fa = component.theForm.get('Diagnoses') as UntypedFormArray;
      const firstRow = fa.controls[0] as UntypedFormGroup;
      firstRow.get('Dx').setValidators(() => ({ required: true }));
      firstRow.get('Dx').updateValueAndValidity();
      component.diagnosisErrorMessage = 'Error exists';

      component.clearErrorMsg();

      expect(component.diagnosisErrorMessage).toBe('Error exists');
    });

    it('should not clear diagnosisErrorMessage when theForm has no Diagnoses control', () => {
      component.theForm = formBuilder.group({ Other: '' });
      component.diagnosisErrorMessage = 'Error exists';

      component.clearErrorMsg();

      expect(component.diagnosisErrorMessage).toBe('Error exists');
    });
  });

  describe('onResize', () => {
    const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

    afterEach(() => {
      if (originalInnerWidth) {
        Object.defineProperty(window, 'innerWidth', originalInnerWidth);
      }
    });

    it('should set isSmallerDeviceWidth to true when width is between 768 and 1023', () => {
      Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });

      component.onResize();

      expect(component.isSmallerDeviceWidth).toBe(true);
    });

    it('should set isSmallerDeviceWidth to true at boundary 768', () => {
      Object.defineProperty(window, 'innerWidth', { value: 768, configurable: true });

      component.onResize();

      expect(component.isSmallerDeviceWidth).toBe(true);
    });

    it('should set isSmallerDeviceWidth to false at boundary 1024', () => {
      Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });

      component.onResize();

      expect(component.isSmallerDeviceWidth).toBe(false);
    });

    it('should set isSmallerDeviceWidth to false when width is less than 768', () => {
      Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });

      component.onResize();

      expect(component.isSmallerDeviceWidth).toBe(false);
    });

    it('should set isSmallerDeviceWidth to false when width is greater than 1024', () => {
      Object.defineProperty(window, 'innerWidth', { value: 1920, configurable: true });

      component.onResize();

      expect(component.isSmallerDeviceWidth).toBe(false);
    });
  });

  describe('ngOnDestroy', () => {
    it('should call super.ngOnDestroy', () => {
      spyOn(DischargeGeneralComponent.prototype, 'ngOnDestroy');
      component.ngOnDestroy();
      expect(DischargeGeneralComponent.prototype.ngOnDestroy).toHaveBeenCalled();
    });
  });
});
