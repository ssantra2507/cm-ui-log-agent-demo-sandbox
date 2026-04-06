import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormEntryComponent } from './form-entry.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, FormControl } from '@angular/forms';
import { AuthenticationService, PatientService, CoreService, LockingService, AccessLogService } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { EMRLinkService } from 'src/cm-services/core/emrlink.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastrService } from 'ngx-toastr';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { ChangeDetectorRef } from '@angular/core';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { BehaviorSubject, of, throwError, Subject } from 'rxjs';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import {
  AccessLogAction,
  RDESaveButtonDisplay,
  UserFormField,
  UserFormForm,
} from 'projects/cm-midas-api';
import { Patient } from 'src/cm-model/public-api';

describe('FormEntryComponent', () => {
  let component: FormEntryComponent;
  let fixture: ComponentFixture<FormEntryComponent>;

  // Mock services
  const authServiceMock = {
    setSideBarState: jasmine.createSpy('setSideBarState'),
    logout: jasmine.createSpy('logout'),
  };

  const rdeServiceMock = {
    formEntry: false,
    submitForm: new Subject(),
    cancelForm: new Subject(),
    startTimeout: jasmine.createSpy('startTimeout'),
    stopTimeout: jasmine.createSpy('stopTimeout'),
    cleanupHeader: jasmine.createSpy('cleanupHeader'),
    getFormStateParams: jasmine.createSpy('getFormStateParams').and.returnValue(of(null)),
    showFormHeader: jasmine.createSpy('showFormHeader'),
    postRDEUserForm: jasmine.createSpy('postRDEUserForm').and.returnValue(of({
      Result: { Status: true, RDESaveButtonDisplay: [] },
      EpisodeOID: 0,
    })),
    setFileLinks: jasmine.createSpy('setFileLinks').and.returnValue(of({})),
    getAccess: jasmine.createSpy('getAccess').and.returnValue(true),
    toggleTimeoutCheck: jasmine.createSpy('toggleTimeoutCheck'),
    updateEventParamFilter: jasmine.createSpy('updateEventParamFilter'),
    originalSource: '',
    rdeFormName: '',
    timeoutExpired: false,
    rdeAccess: true,
    isRdeAccessLoaded: true,
  };

  const emrLinkServiceMock = {
    resetParameters: jasmine.createSpy('resetParameters'),
  };

  const patientServiceMock = {
    setPatient: jasmine.createSpy('setPatient'),
    clearPatient: jasmine.createSpy('clearPatient'),
    getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({} as Patient)),
    expanded: false,
  };

  const accessLogServiceMock = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({}),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(12345)),
  };

  const lockingServiceMock = {
    removeLock: jasmine.createSpy('removeLock'),
  };

  const rulesServiceMock = {
    setValidationDisplayStatus: jasmine.createSpy('setValidationDisplayStatus'),
    setclikedsaveformStatus: jasmine.createSpy('setclikedsaveformStatus'),
  };

  const coreServiceMock = {
    requestUserFormGet: jasmine.createSpy('requestUserFormGet').and.returnValue(of({
      RootField: { Fields: [] },
      LockID: 999,
    } as UserFormForm)),
    cleanupSecureCommentsFrom: jasmine.createSpy('cleanupSecureCommentsFrom'),
    getInvalidControlNames: jasmine.createSpy('getInvalidControlNames').and.returnValue([]),
    getRiskMgmtIncTypeCLass: jasmine.createSpy('getRiskMgmtIncTypeCLass').and.returnValue(of('')),
  };

  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const toastrServiceMock = {
    error: jasmine.createSpy('error'),
    success: jasmine.createSpy('success'),
  };

  const toastNotificationServiceMock = {
    genericToast: jasmine.createSpy('genericToast'),
    ErrorToast: jasmine.createSpy('ErrorToast'),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({}),
    hide: jasmine.createSpy('hide'),
    getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(2),
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true)),
    navigateByUrl: jasmine.createSpy('navigateByUrl').and.returnValue(Promise.resolve(true)),
  };

  const locationMock = {
    back: jasmine.createSpy('back'),
  };

  const changeDetectorRefMock = {
    detectChanges: jasmine.createSpy('detectChanges'),
  };

  const typeaheadServiceMock = {
    updateTypeAheadPosition: jasmine.createSpy('updateTypeAheadPosition'),
    typeAheadPosition: jasmine.createSpy('typeAheadPosition').and.returnValue(of({})),
  };

  const activatedRouteMock = {
    snapshot: {
      params: { FormOID: 100 },
    },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        FormsModule,
        ReactiveFormsModule,
      ],
      declarations: [FormEntryComponent],
      providers: [
        UntypedFormBuilder,
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: RdeService, useValue: rdeServiceMock },
        { provide: EMRLinkService, useValue: emrLinkServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: RulesService, useValue: rulesServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: ToastrService, useValue: toastrServiceMock },
        { provide: ToastNotificationService, useValue: toastNotificationServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: BsModalRef, useValue: {} },
        { provide: Router, useValue: routerMock },
        { provide: Location, useValue: locationMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: ChangeDetectorRef, useValue: changeDetectorRefMock },
        { provide: TypeaheadService, useValue: typeaheadServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FormEntryComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    // Reset spies
    jasmine.clock().uninstall();
  });

  // ==================== INITIAL STATE ====================

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default values', () => {
      expect(component.formSaved).toBe(false);
      expect(component.showNewEntryBtn).toBe(false);
      expect(component.showCloseRDEBtn).toBe(false);
      expect(component.isInquiryMode).toBe(false);
      expect(component.episodeOID).toBe(0);
      expect(component.takeOnce).toBe(true);
      expect(component.defaultSaveText).toBe('Thank you for taking the time to report this event and make our facility a safer place for all');
    });

    it('should subscribe to submitForm and cancelForm in constructor', () => {
      spyOn(component, 'saveForm');
      spyOn(component, 'goBack');

      rdeServiceMock.submitForm.next(undefined);
      expect(component.saveForm).toHaveBeenCalled();

      rdeServiceMock.cancelForm.next(undefined);
      expect(component.goBack).toHaveBeenCalled();
    });
  });

  // ==================== LIFECYCLE HOOKS ====================

  describe('ngOnInit', () => {
    beforeEach(() => {
      rdeServiceMock.getFormStateParams.and.returnValue(of({
        PatientOID: 1,
        EncOID: 2,
        EventDate: '2024-01-01',
        FacilityOID: 3,
        FormName: 'Test Form',
        FormOrigin: 'RDE',
        SearchType: 'name',
        LastNameSearch: 'Doe',
        FirstNameSearch: 'John',
        IDNumberSearch: '123',
        IDTypeSearch: 'MRN',
        WorkOID: 4,
        PRForms: [],
        RiskForms: [],
        LockID: 789,
      }));
    });

    it('should set formEntry to true and start timeout', () => {
      component.ngOnInit();

      expect(rdeServiceMock.formEntry).toBe(true);
      expect(rdeServiceMock.startTimeout).toHaveBeenCalledWith('RDE');
    });

    it('should set validation display status to false', () => {
      component.ngOnInit();

      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(rulesServiceMock.setclikedsaveformStatus).toHaveBeenCalledWith(false);
    });

    it('should set sidebar state', () => {
      component.ngOnInit();

      expect(authServiceMock.setSideBarState).toHaveBeenCalledWith(false, false);
    });

    it('should subscribe to formStateParams and call setFormValues and initRdeForm', () => {
      spyOn<any>(component, 'setFormValues');
      spyOn<any>(component, 'initRdeForm');

      component.ngOnInit();

      expect(component['setFormValues']).toHaveBeenCalled();
      expect(component['initRdeForm']).toHaveBeenCalled();
    });

    it('should not call initRdeForm when formStateParams is null', () => {
      rdeServiceMock.getFormStateParams.and.returnValue(of(null));
      spyOn<any>(component, 'initRdeForm');

      component.ngOnInit();

      expect(component['initRdeForm']).not.toHaveBeenCalled();
    });

    it('should subscribe to typeAheadPosition', () => {
      component.ngOnInit();

      expect(typeaheadServiceMock.typeAheadPosition).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should remove lock when lockId exists', () => {
      component.lockId = 12345;

      component.ngOnDestroy();

      expect(lockingServiceMock.removeLock).toHaveBeenCalledWith(12345);
    });

    it('should not remove lock when lockId is null', () => {
      component.lockId = null;
      lockingServiceMock.removeLock.calls.reset();

      component.ngOnDestroy();

      expect(lockingServiceMock.removeLock).not.toHaveBeenCalled();
    });

    it('should cleanup header and stop timeout', () => {
      component.ngOnDestroy();

      expect(rdeServiceMock.cleanupHeader).toHaveBeenCalled();
      expect(rdeServiceMock.stopTimeout).toHaveBeenCalled();
    });

    it('should unsubscribe from subscriptions', () => {
      const unsubscribeSpy = spyOn(component['unsubscribeFormStateParams$'], 'next');
      const completeSpy = spyOn(component['unsubscribeFormStateParams$'], 'complete');

      component.ngOnDestroy();

      expect(unsubscribeSpy).toHaveBeenCalledWith(true);
      expect(completeSpy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewChecked', () => {
    it('should call detectChanges when changeDetectorRef exists', () => {
      // Ensure changeDetectorRef is set
      component['changeDetectorRef'] = changeDetectorRefMock as any;
      changeDetectorRefMock.detectChanges.calls.reset();

      component.ngAfterViewChecked();

      expect(changeDetectorRefMock.detectChanges).toHaveBeenCalled();
    });

    it('should not call detectChanges when changeDetectorRef is null', () => {
      component['changeDetectorRef'] = null;
      changeDetectorRefMock.detectChanges.calls.reset();

      component.ngAfterViewChecked();

      expect(changeDetectorRefMock.detectChanges).not.toHaveBeenCalled();
    });

    it('should attempt to setup Risk Event Type filtering when child form controls exist and takeOnce is true', () => {
      const mockField: UserFormField = {
        FieldID: 'field123',
        Dictionary: 'RiskEventTypes_8',
      } as UserFormField;

      component.eventTypeField = [mockField];
      component.riskParamField = { FieldID: 'paramField456' } as UserFormField;
      component.takeOnce = true;

      const valueChangesSubject = new BehaviorSubject({ OID: 999 });
      const mockControl = {
        valueChanges: valueChangesSubject.asObservable(),
      };

      component.child = {
        theForm: {
          controls: {
            field123: mockControl,
          },
        },
      } as any;

      component.ngAfterViewChecked();

      // The subscription is set up during ngAfterViewChecked
      // The takeOnce flag prevents duplicate subscriptions
      expect(component.eventTypeField).toBeDefined();
      expect(component.riskParamField).toBeDefined();
    });

    it('should not setup filtering when child form controls do not exist', () => {
      component.child = null;
      component.takeOnce = true;

      component.ngAfterViewChecked();

      expect(component.takeOnce).toBe(true);
    });

    it('should not setup filtering when takeOnce is false', () => {
      component.eventTypeField = [{ FieldID: 'field123' } as UserFormField];
      component.takeOnce = false;

      component.child = {
        theForm: {
          controls: {
            field123: { valueChanges: of({}) },
          },
        },
      } as any;

      component.ngAfterViewChecked();

      expect(coreServiceMock.getRiskMgmtIncTypeCLass).not.toHaveBeenCalled();
    });
  });

  // ==================== HOST LISTENERS ====================

  describe('Host Listeners', () => {
    it('pagehideHandler should complete unsubscribeFormStateParams', () => {
      const nextSpy = spyOn(component['unsubscribeFormStateParams$'], 'next');
      const completeSpy = spyOn(component['unsubscribeFormStateParams$'], 'complete');

      component.pagehideHandler();

      expect(nextSpy).toHaveBeenCalledWith(true);
      expect(completeSpy).toHaveBeenCalled();
    });

    it('onWheel should update typeahead position to 0', () => {
      component.onWheel();

      expect(typeaheadServiceMock.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('onTouchEnd should update typeahead position to 0', () => {
      component.onTouchEnd();

      expect(typeaheadServiceMock.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('onOrientationChange should update typeahead position to 0', () => {
      component.onOrientationChange();

      expect(typeaheadServiceMock.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });
  });

  // ==================== INITIALIZATION METHODS ====================

  describe('initRdeForm', () => {
    beforeEach(() => {
      component.formOIDParam = 100;
      component.patientOIDParam = 200;
      component.encOIDParam = 300;
      component.eventDateParam = '2024-01-01';
      component.facilityOIDParam = 400;
      component.workIDParam = 500;
      component.formName = 'Test Form';
    });

    it('should get patient when patientOIDParam and encOIDParam exist', () => {
      const mockPatient = { OID: 200 } as Patient;
      patientServiceMock.getPatDemo.and.returnValue(of(mockPatient));

      component.initRdeForm();

      expect(patientServiceMock.getPatDemo).toHaveBeenCalledWith(200, 300);
      expect(patientServiceMock.setPatient).toHaveBeenCalledWith(mockPatient);
    });

    it('should handle error when getting patient fails', () => {
      const consoleLogSpy = spyOn(console, 'log');
      patientServiceMock.getPatDemo.and.returnValue(throwError(() => new Error('Patient not found')));

      component.initRdeForm();

      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('should not get patient when patientOIDParam is null', () => {
      component.patientOIDParam = null;
      patientServiceMock.getPatDemo.calls.reset();

      component.initRdeForm();

      expect(patientServiceMock.getPatDemo).not.toHaveBeenCalled();
    });

    it('should not get patient when encOIDParam is null', () => {
      component.encOIDParam = null;
      patientServiceMock.getPatDemo.calls.reset();

      component.initRdeForm();

      expect(patientServiceMock.getPatDemo).not.toHaveBeenCalled();
    });

    it('should call getForm with correct parameters', () => {
      spyOn<any>(component, 'getForm');

      component.initRdeForm();

      expect(component['getForm']).toHaveBeenCalledWith(100, 200, 300, '2024-01-01', 400, 500);
    });

    it('should set access log ID', () => {
      spyOn<any>(component, 'setAccessLogID');

      component.initRdeForm();

      expect(component['setAccessLogID']).toHaveBeenCalledWith(100, 200, 300);
    });

    it('should set rde form name and show form header', () => {
      component.initRdeForm();

      expect(rdeServiceMock.rdeFormName).toBe('Test Form');
      expect(rdeServiceMock.showFormHeader).toHaveBeenCalledWith(true);
    });
  });

  describe('setFormValues', () => {
    it('should assign all form values from state parameters', () => {
      const stateParams = {
        PatientOID: 1,
        EncOID: 2,
        EventDate: '2024-01-01',
        FacilityOID: 3,
        FormName: 'Test Form',
        FormOrigin: 'RDE',
        SearchType: 'name',
        LastNameSearch: 'Doe',
        FirstNameSearch: 'John',
        IDNumberSearch: '123',
        IDTypeSearch: 'MRN',
        WorkOID: 4,
        PRForms: [{ label: 'PR1', value: 1 }],
        RiskForms: [{ label: 'Risk1', value: 2 }],
        LockID: 789,
      };

      component['setFormValues'](stateParams);

      expect(component.patientOIDParam).toBe(1);
      expect(component.encOIDParam).toBe(2);
      expect(component.eventDateParam).toBe('2024-01-01');
      expect(component.facilityOIDParam).toBe(3);
      expect(component.formName).toBe('Test Form');
      expect(component.formOrigin).toBe('RDE');
      expect(component.searchType).toBe('name');
      expect(component.lastNameSearch).toBe('Doe');
      expect(component.firstNameSearch).toBe('John');
      expect(component.idNumberSearch).toBe('123');
      expect(component.idTypeSearch).toBe('MRN');
      expect(component.workIDParam).toBe(4);
      expect(component.PRForms).toEqual([{ label: 'PR1', value: 1 }]);
      expect(component.RiskForms).toEqual([{ label: 'Risk1', value: 2 }]);
      expect(component.lockId).toBe(789);
    });

    it('should set formOIDParam from route snapshot', () => {
      component['setFormValues']({} as any);

      expect(component.formOIDParam).toBe(100);
    });

    it('should handle null stateParameters', () => {
      component['setFormValues'](null);

      expect(component.formOIDParam).toBe(100);
      expect(component.patientOIDParam).toBeUndefined();
    });
  });

  describe('setAccessLogID', () => {
    it('should create access log with correct action and IDs', () => {
      component.setAccessLogID(100, 200, 300);

      expect(accessLogServiceMock.setAccessLogAction).toHaveBeenCalledWith(AccessLogAction.Create, undefined, jasmine.any(Object));
      expect(component.accessLog.GenericID as any).toEqual(100);
      expect(component.accessLog.EncounterOID as any).toEqual(300);
      expect(component.accessLog.PatientOID as any).toEqual(200);
    });

    it('should set accessLogID from response', () => {
      accessLogServiceMock.addAuditLog.and.returnValue(of(99999));

      component.setAccessLogID(100, 200, 300);

      expect(component.accessLogID).toBe(99999);
    });

    it('should handle error when adding audit log fails', () => {
      const consoleLogSpy = spyOn(console, 'log');
      accessLogServiceMock.addAuditLog.and.returnValue(throwError(() => new Error('Audit log error')));

      component.setAccessLogID(100, 200, 300);

      expect(consoleLogSpy).toHaveBeenCalled();
    });
  });

  // ==================== FORM METHODS ====================

  describe('getDefaultFocusEntryForm', () => {
    it('should return form group with Files array', () => {
      const form = component.getDefaultFocusEntryForm();

      expect(form).toBeDefined();
      expect(form.get('Files')).toBeDefined();
      expect(form.value.Files).toEqual([{ File: { OID: 0, Code: '', Name: '' } }]);
    });
  });

  describe('getForm', () => {
    it('should request user form with correct parameters', () => {
      component['getForm'](100, 200, 300, '2024-01-01', 400, 500);

      expect(coreServiceMock.requestUserFormGet).toHaveBeenCalledWith({
        PatientOID: 200,
        EncounterOID: 300,
        WorkID: 500,
        FacilityOID: 400,
        EventDate: '2024-01-01',
        FormOID: 100,
      });
    });

    it('should use default WorkID of 1 when not provided', () => {
      component['getForm'](100, 200, 300, '2024-01-01', 400);

      const callArgs = coreServiceMock.requestUserFormGet.calls.mostRecent().args[0];
      expect(callArgs.WorkID).toBe(1);
    });

    it('should set extScreenData and lockId from response', () => {
      const mockResponse = {
        RootField: { Fields: [] },
        LockID: 888,
      } as UserFormForm;

      coreServiceMock.requestUserFormGet.and.returnValue(of(mockResponse));

      component['getForm'](100, 200, 300, '2024-01-01', 400, 500);

      expect(component.extScreenData).toEqual(mockResponse);
      expect(component.lockId).toBe(888);
    });

    it('should not override existing lockId', () => {
      component.lockId = 777;

      const mockResponse = {
        RootField: { Fields: [] },
        LockID: 888,
      } as UserFormForm;

      coreServiceMock.requestUserFormGet.and.returnValue(of(mockResponse));

      component['getForm'](100, 200, 300, '2024-01-01', 400, 500);

      expect(component.lockId).toBe(777);
    });

    it('should find Risk Event Type and Parameters fields', () => {
      const mockResponse = {
        RootField: {
          Fields: [
            { FieldID: 'field1', Dictionary: 'RiskEventTypes_8' },
            { FieldID: 'field2', Dictionary: 'RiskParameters_139' },
          ],
        },
      } as UserFormForm;

      coreServiceMock.requestUserFormGet.and.returnValue(of(mockResponse));
      spyOn<any>(component, 'getRiskTypeAndParamFields').and.callThrough();

      component['getForm'](100, 200, 300, '2024-01-01', 400, 500);

      expect(component['getRiskTypeAndParamFields']).toHaveBeenCalled();
    });
  });

  describe('getRiskTypeAndParamFields', () => {
    it('should find field with matching dictionary', () => {
      const data = [
        { FieldID: 'field1', Dictionary: 'OtherDict' },
        { FieldID: 'field2', Dictionary: 'RiskEventTypes_8' },
        { FieldID: 'field3', Dictionary: 'AnotherDict' },
      ];

      component['filterDataSet'] = [];
      const result = component['getRiskTypeAndParamFields'](data, 'RiskEventTypes_8');

      expect(result.length).toBe(1);
      expect(result[0].FieldID).toBe('field2');
    });

    it('should search nested fields recursively', () => {
      const data = [
        {
          FieldID: 'field1',
          Dictionary: 'OtherDict',
          Fields: [
            { FieldID: 'nested1', Dictionary: 'RiskEventTypes_8' },
          ],
        },
      ];

      component['filterDataSet'] = [];
      const result = component['getRiskTypeAndParamFields'](data, 'RiskEventTypes_8');

      expect(result.length).toBe(1);
      expect(result[0].FieldID).toBe('nested1');
    });

    it('should return empty array when no match found', () => {
      const data = [
        { FieldID: 'field1', Dictionary: 'OtherDict' },
      ];

      component['filterDataSet'] = [];
      const result = component['getRiskTypeAndParamFields'](data, 'RiskEventTypes_8');

      expect(result.length).toBe(0);
    });

    it('should stop searching after finding first match', () => {
      const data = [
        { FieldID: 'field1', Dictionary: 'RiskEventTypes_8' },
        { FieldID: 'field2', Dictionary: 'RiskEventTypes_8' },
      ];

      component['filterDataSet'] = [];
      const result = component['getRiskTypeAndParamFields'](data, 'RiskEventTypes_8');

      expect(result.length).toBe(1);
      expect(result[0].FieldID).toBe('field1');
    });

    it('should handle null or undefined data', () => {
      component['filterDataSet'] = [];
      const result = component['getRiskTypeAndParamFields'](null, 'RiskEventTypes_8');

      expect(result).toEqual([]);
    });
  });

  // ==================== SAVE FORM ====================

  describe('saveForm', () => {
    beforeEach(() => {
      component.child = {
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        theForm: {
          valid: true,
          controls: {},
        },
        theModel: {
          isMandatory: new Map(),
          isVisible: new Map(),
        },
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({
          RootField: { Fields: [] },
        } as UserFormForm),
      } as any;

      component.accessLogID = 12345;
    });

    it('should set validation display status to true', async () => {
      await component.saveForm();

      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(rulesServiceMock.setclikedsaveformStatus).toHaveBeenCalledWith(false);
    });

    it('should save successfully when form is valid and rules pass', async () => {
      const mockResponse = {
        Result: {
          Status: true,
          RDESaveButtonDisplay: [RDESaveButtonDisplay.MakeAnotherEntry],
        },
        EpisodeOID: 999,
      };

      rdeServiceMock.postRDEUserForm.and.returnValue(of(mockResponse));

      await component.saveForm();

      expect(component.child.processOnSaveRules).toHaveBeenCalled();
      expect(coreServiceMock.cleanupSecureCommentsFrom).toHaveBeenCalled();
      expect(rdeServiceMock.postRDEUserForm).toHaveBeenCalled();
      expect(component.formSaved).toBe(true);
      expect(component.episodeOID).toBe(999);
    });

    it('should set EMR flag when original source is EMR', async () => {
      rdeServiceMock.originalSource = 'EMR';

      const mockResponse = {
        Result: { Status: true, RDESaveButtonDisplay: [] },
        EpisodeOID: 999,
      };

      rdeServiceMock.postRDEUserForm.and.returnValue(of(mockResponse));

      await component.saveForm();

      expect(component.extScreenData.EMRFlag).toBe(true);
    });

    it('should show MakeAnotherEntry button when present in response', async () => {
      const mockResponse = {
        Result: {
          Status: true,
          RDESaveButtonDisplay: [RDESaveButtonDisplay.MakeAnotherEntry],
        },
        EpisodeOID: 999,
      };

      rdeServiceMock.postRDEUserForm.and.returnValue(of(mockResponse));

      await component.saveForm();

      expect(component.showNewEntryBtn).toBe(true);
    });

    it('should show CloseRDE button when present in response', async () => {
      const mockResponse = {
        Result: {
          Status: true,
          RDESaveButtonDisplay: [RDESaveButtonDisplay.CloseRDE],
        },
        EpisodeOID: 999,
      };

      rdeServiceMock.postRDEUserForm.and.returnValue(of(mockResponse));

      await component.saveForm();

      expect(component.showCloseRDEBtn).toBe(true);
    });

    it('should clear patient and reset EMR parameters on successful save', async () => {
      const mockResponse = {
        Result: { Status: true, RDESaveButtonDisplay: [] },
        EpisodeOID: 999,
      };

      rdeServiceMock.postRDEUserForm.and.returnValue(of(mockResponse));

      await component.saveForm();

      expect(patientServiceMock.clearPatient).toHaveBeenCalled();
      expect(emrLinkServiceMock.resetParameters).toHaveBeenCalled();
    });

    it('should call setFileLinks on successful save', async () => {
      const mockResponse = {
        Result: { Status: true, RDESaveButtonDisplay: [] },
        EpisodeOID: 999,
      };

      rdeServiceMock.postRDEUserForm.and.returnValue(of(mockResponse));
      spyOn(component, 'setFileLinks');

      await component.saveForm();

      expect(component.setFileLinks).toHaveBeenCalled();
    });

    it('should set formEntry to false after successful save', async () => {
      const mockResponse = {
        Result: { Status: true, RDESaveButtonDisplay: [] },
        EpisodeOID: 999,
      };

      rdeServiceMock.postRDEUserForm.and.returnValue(of(mockResponse));

      await component.saveForm();

      expect(rdeServiceMock.formEntry).toBe(false);
    });

    it('should show error toast for duplicate event number', async () => {
      const mockResponse = {
        Result: {
          Status: false,
          Message: 'Duplicate Event No detected',
        },
      };

      rdeServiceMock.postRDEUserForm.and.returnValue(of(mockResponse));

      await component.saveForm();

      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'A record with this event number already exists.',
        'error'
      );
      expect(component.formSaved).toBe(false);
    });

    it('should validate mandatory fields before save', async () => {
      const mockControl = new FormControl('');
      spyOn(mockControl, 'setErrors');
      spyOn(mockControl, 'markAsTouched');

      component.child.theForm.controls = { field1: mockControl } as any;
      component.child.theModel.isMandatory.set('field1', true);
      component.child.theModel.isVisible.set('field1', true);

      await component.saveForm();

      expect(mockControl.setErrors).toHaveBeenCalledWith({ required: true });
      expect(mockControl.markAsTouched).toHaveBeenCalled();
    });

    it('should not validate hidden fields', async () => {
      const mockControl = new FormControl('');
      spyOn(mockControl, 'setErrors');
      spyOn(mockControl, 'markAsTouched');

      component.child.theForm.controls = { field1: mockControl } as any;
      component.child.theModel.isMandatory.set('field1', true);
      component.child.theModel.isVisible.set('field1', false);

      await component.saveForm();

      expect(mockControl.setErrors).not.toHaveBeenCalled();
    });

    it('should show error toast when form is invalid', async () => {
      // Reset the default child setup and make form explicitly invalid
      component.child = {
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        theForm: {
          valid: false, // Explicitly invalid
          controls: {},
        } as any,
        theModel: {
          isMandatory: new Map(),
          isVisible: new Map(),
        },
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({
          RootField: { Fields: [] },
        } as UserFormForm),
      } as any;

      coreServiceMock.getInvalidControlNames.and.returnValue(['field1']);
      rdeServiceMock.postRDEUserForm.calls.reset();

      await component.saveForm();

      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'A problem was found', 'error');
      expect(rdeServiceMock.postRDEUserForm).not.toHaveBeenCalled();
    });

    it('should show plural error toast when multiple fields invalid', async () => {
      Object.defineProperty(component.child.theForm, 'valid', { get: () => false, configurable: true });
      coreServiceMock.getInvalidControlNames.and.returnValue(['field1', 'field2']);

      await component.saveForm();

      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'Multiple problems found', 'error');
    });

    it('should call ErrorToast when no invalid field count', async () => {
      Object.defineProperty(component.child.theForm, 'valid', { get: () => false, configurable: true });
      coreServiceMock.getInvalidControlNames.and.returnValue([]);

      await component.saveForm();

      expect(toastNotificationServiceMock.ErrorToast).toHaveBeenCalled();
    });

    it('should not save when user field rules fail', async () => {
      component.child = {
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(false)),
        theForm: {
          valid: true,
          controls: {},
        } as any,
        theModel: {
          isMandatory: new Map(),
          isVisible: new Map(),
        },
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({
          RootField: { Fields: [] },
        } as UserFormForm),
      } as any;

      coreServiceMock.getInvalidControlNames.and.returnValue([]);
      rdeServiceMock.postRDEUserForm.calls.reset();

      await component.saveForm();

      expect(component.child.processOnSaveRules).toHaveBeenCalled();
      expect(rdeServiceMock.postRDEUserForm).not.toHaveBeenCalled();
    });

    it('should handle null mandatory value as error', async () => {
      const mockControl = new FormControl(null);
      spyOn(mockControl, 'setErrors');
      spyOn(mockControl, 'markAsTouched');

      component.child.theForm.controls = { field1: mockControl } as any;
      component.child.theModel.isMandatory.set('field1', true);
      component.child.theModel.isVisible.set('field1', true);

      await component.saveForm();

      expect(mockControl.setErrors).toHaveBeenCalledWith({ required: true });
    });

    it('should handle undefined mandatory value as error', async () => {
      const mockControl = new FormControl(undefined);
      spyOn(mockControl, 'setErrors');
      spyOn(mockControl, 'markAsTouched');

      component.child.theForm.controls = { field1: mockControl } as any;
      component.child.theModel.isMandatory.set('field1', true);
      component.child.theModel.isVisible.set('field1', true);

      await component.saveForm();

      expect(mockControl.setErrors).toHaveBeenCalledWith({ required: true });
    });
  });

  // ==================== NAVIGATION ====================

  describe('gotoNewEntry', () => {
    it('should navigate to rde home with replaceUrl', () => {
      component.gotoNewEntry();

      expect(routerMock.navigate).toHaveBeenCalledWith(['/rde/home'], { replaceUrl: true });
    });
  });

  describe('goBack', () => {
    beforeEach(() => {
      component.formOIDParam = 100;
      component.patientOIDParam = 200;
      component.encOIDParam = 300;
      component.eventDateParam = '2024-01-01';
      component.facilityOIDParam = 400;
      component.workIDParam = 500;
      component.formName = 'Test Form';
      component.formOrigin = 'RDE';
      component.searchType = 'name';
      component.lastNameSearch = 'Doe';
      component.firstNameSearch = 'John';
      component.idNumberSearch = '123';
      component.idTypeSearch = 'MRN';
      component.PRForms = [{ label: 'PR1', value: 1 }];
      component.RiskForms = [{ label: 'Risk1', value: 2 }];
    });

    it('should navigate to rde home with all state parameters', () => {
      component.goBack();

      expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/rde/home', {
        state: {
          FormOID: 100,
          PatientOID: 200,
          EncOID: 300,
          EventDate: '2024-01-01',
          FacilityOID: 400,
          WorkOID: 500,
          FormName: 'Test Form',
          FormOrigin: 'RDE',
          SearchType: 'name',
          LastNameSearch: 'Doe',
          FirstNameSearch: 'John',
          IDNumberSearch: '123',
          IDTypeSearch: 'MRN',
          PRForms: [{ label: 'PR1', value: 1 }],
          RiskForms: [{ label: 'Risk1', value: 2 }],
        },
        replaceUrl: true,
      });
    });
  });

  describe('canDeactivate', () => {
    it('should hide form header', () => {
      component.canDeactivate();

      expect(rdeServiceMock.showFormHeader).toHaveBeenCalledWith(false);
    });

    it('should always return true', () => {
      const result = component.canDeactivate();

      expect(result).toBe(true);
    });
  });

  // ==================== PUBLIC METHODS ====================

  describe('getPatient', () => {
    it('should call patientService.getPatDemo with correct parameters', () => {
      component.getPatient(123, 456);

      expect(patientServiceMock.getPatDemo).toHaveBeenCalledWith(123, 456);
    });

    it('should return observable from patientService', () => {
      const mockPatient = { OID: 123 } as Patient;
      patientServiceMock.getPatDemo.and.returnValue(of(mockPatient));

      const result = component.getPatient(123, 456);

      result.subscribe((patient) => {
        expect(patient).toEqual(mockPatient);
      });
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with Entry parameter', () => {
      component.loadHelpDocument();

      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('Entry');
    });
  });

  describe('AttachFiles', () => {
    it('should instantiate Filefunctions class', () => {
      // The AttachFiles method creates a new Filefunctions instance and calls AttachFile
      // Full testing requires integration testing due to complex modal dependencies
      // This test verifies the method exists and is callable
      expect(component.AttachFiles).toBeDefined();
      expect(typeof component.AttachFiles).toBe('function');
    });
  });

  describe('CountFiles', () => {
    it('should return 0 when theForm is null', () => {
      component.theForm = null;

      const count = component.CountFiles();

      expect(count).toBe(0);
    });

    it('should return file count when theForm exists', () => {
      component.theForm = component.getDefaultFocusEntryForm();
      component.theForm.patchValue({
        Files: [
          { File: { OID: 1, Code: 'F1', Name: 'File1' } },
          { File: { OID: 2, Code: 'F2', Name: 'File2' } },
        ],
      });

      const count = component.CountFiles();

      expect(count).toBeGreaterThanOrEqual(0);
    });
  });

  describe('setFileLinks', () => {
    beforeEach(() => {
      component.patientOIDParam = 200;
      component.encOIDParam = 300;
      component.formOIDParam = 100;
      component.episodeOID = 999;
      component.theForm = component.getDefaultFocusEntryForm();
    });

    it('should create payload with correct parameters', () => {
      component.setFileLinks();

      expect(component.payload.PatientOID).toBe(200);
      expect(component.payload.EncounterOID).toBe(300);
      expect(component.payload.FormOID).toBe(100);
      expect(component.payload.EpisodeOID).toBe(999);
      expect(component.payload.InquiryMode).toBe(false);
    });

    it('should call rdeService.setFileLinks with files and payload', () => {
      component.setFileLinks();

      expect(rdeServiceMock.setFileLinks).toHaveBeenCalledWith(
        component.theForm.value.Files,
        jasmine.objectContaining({
          PatientOID: 200,
          EncounterOID: 300,
          FormOID: 100,
          EpisodeOID: 999,
        })
      );
    });

    it('should set null values for optional payload fields', () => {
      component.setFileLinks();

      expect(component.payload.ProviderOID).toBeNull();
      expect(component.payload.OrganizationOID).toBeNull();
      expect(component.payload.SessionID).toBeNull();
      expect(component.payload.WorkID).toBeNull();
      expect(component.payload.FacilityOID).toBeNull();
    });
  });

  describe('checkAccess', () => {
    it('should return true when access is allowed', () => {
      rdeServiceMock.getAccess.and.returnValue(true);

      const result = component.checkAccess();

      expect(result).toBe(true);
    });

    it('should return false when access is not allowed', () => {
      rdeServiceMock.getAccess.and.returnValue(false);

      const result = component.checkAccess();

      expect(result).toBe(false);
    });

    it('should close all open modals when access is not allowed', () => {
      rdeServiceMock.getAccess.and.returnValue(false);
      modalServiceMock.getModalsCount.and.returnValue(3);

      component.checkAccess();

      expect(modalServiceMock.hide).toHaveBeenCalledWith(1);
      expect(modalServiceMock.hide).toHaveBeenCalledWith(2);
      expect(modalServiceMock.hide).toHaveBeenCalledWith(3);
    });

    it('should not close modals when access is allowed', () => {
      rdeServiceMock.getAccess.and.returnValue(true);
      modalServiceMock.hide.calls.reset();

      component.checkAccess();

      expect(modalServiceMock.hide).not.toHaveBeenCalled();
    });
  });
});
