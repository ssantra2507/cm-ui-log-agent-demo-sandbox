import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { FormEntryComponent } from './form-entry.component';

import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormControl, Validators } from '@angular/forms';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  AuthenticationService,
  PatientService,
  LockingService,
  CoreService,
  QMService,
  LogoutReason,
} from 'src/cm-services/public-api';
import * as testData from 'src/cm-app/app/test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import { of, Subject, throwError } from 'rxjs';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Injectable } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { HttpErrorResponse } from '@angular/common/http';
import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
  RDEService as ApiRDEService,
  FocusService as ApiFocusService,
  FocusDefnType,
  QMService as ApiQMService,
  RiskService,
  FocusDefnCriteriaOrigin,
  BaseFieldTypes,
} from 'projects/cm-midas-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

const theData = {
  RootField: {
    Columns: 1,
    FieldID: 'F0',
    Fields: [
      {
        FieldID: 'F1',
        FieldWidth: 210,
        FieldHeight: 20,
        Name: 'DJH Text Box',
        ProcessFocusColumnHeader: 'DJH Text Box',
        Prompt: 'DJH Text Box:',
        PromptWidth: 120,
        RuleDisplayName: 'DJH Text Box',
        Type: BaseFieldTypes.TextSingle,
      },
      {
        FieldID: 'F2',
        FieldWidth: 70,
        FieldHeight: 20,
        Name: 'DJH adding a new time field',
        ProcessFocusColumnHeader: 'DJH adding a new time field',
        Prompt: 'DJH adding a new time field:',
        PromptWidth: 120,
        RuleDisplayName: 'DJH adding a new time field',
        Type: BaseFieldTypes.TextMultiple,
      },
    ],
    Type: BaseFieldTypes.Group,
  },
  PatientOID: 19231,
  EncounterOID: 250301,
  EpisodeOID: 2,
  ProviderOID: 0,
  OrganizationOID: 0,
  FocusIDNumber: '20-175',
  OID: 336,
  Name: 'DJH IE11 TEXT BOX TEST',
  HasSpecialValidation: false,
  SessionID: 101379,
  WorkID: 2,
  DateOfFocus: '07/28/2020',
  Completed: false,
  Type: FocusDefnType.Encounter,
  LockID: 0,
  FocusOID: 336,
  AuthenticationRequired: true,
  Draft: false,
  Origin: FocusDefnCriteriaOrigin.Focus,
};

const formItem = {
  OID: 1213,
  Name: 'TLB FOCUS PATIENT',
  HasSpecialValidation: false,
  SessionID: 104094,
  WorkID: 1,
  HelpText: 'Help Text for Patient Focus',
  Type: FocusDefnType.Patient,
  FocusOID: 1213,
  AuthenticationRequired: false,
  Draft: false,
  Origin: FocusDefnType.Patient,
};

@Injectable()
class MockAuthenticationService extends AuthenticationService {
  showSwitchSitesMenu = true;
  getUser() {
    return testData.midasUser;
  }
  logout() {}
  setSideBarState(a: boolean, b: boolean) {}
}

describe('FormEntryComponent', () => {
  let component: FormEntryComponent;
  let fb: UntypedFormBuilder;
  let modalService: BsModalService;
  let helpService: HelpService;
  let patientService: PatientService;
  let lockingService: LockingService;
  let coreService: CoreService;
  let customValidators: CMValidators;
  let fixture: ComponentFixture<FormEntryComponent>;
  let focusService: FocusService;
  let rulesService: RulesService;
  let toastService: ToastNotificationService;
  let authenticationService: AuthenticationService;
  let router: Router;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormEntryComponent],
      imports: [
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        CMValidators,
        HelpService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                FormOID: '1',
              }),
            },
          },
        },
        Utilities,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
        ApiRDEService,
        ApiFocusService,
        ApiQMService,
        QMService,
        RiskService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormEntryComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
    modalService = TestBed.inject(BsModalService);
    helpService = TestBed.inject(HelpService);
    coreService = TestBed.inject(CoreService);
    patientService = TestBed.inject(PatientService);
    lockingService = TestBed.inject(LockingService);
    customValidators = TestBed.inject(CMValidators);
    focusService = TestBed.inject(FocusService);
    rulesService = TestBed.inject(RulesService);
    toastService = TestBed.inject(ToastNotificationService);
    authenticationService = TestBed.inject(AuthenticationService);
    router = TestBed.inject(Router);
    fixture.detectChanges();
    component.theForm = fb.group({
      focusDate: new UntypedFormControl(),
      focusID: new UntypedFormControl(),
      completed: new UntypedFormControl(),
      Files: fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
    component.theData = theData as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── INITIAL STATE ───
  describe('INITIAL STATE', () => {
    it('should have default property values', () => {
      expect(component.encounterOID).toEqual(0);
      expect(component.patientOID).toEqual(0);
      expect(component.episodeOID).toEqual(0);
      expect(component.focusName).toEqual('');
      expect(component.focusID).toEqual('');
      expect(component.focusDate).toEqual('');
      expect(component.qualifyingCriteria).toEqual('');
      expect(component.submittedInvalid).toEqual(false);
      expect(component.redirectOnSaveSuccess).toEqual(false);
      expect(component.formSaved).toEqual(false);
      expect(component.returnRoute).toEqual('/focus');
      expect(component.isInquiryMode).toEqual(false);
      expect(component.isFocusIDFocused).toEqual(false);
    });

    it('should have subscriptions initialized from constructor', () => {
      expect(component.saveFormSubscription).toBeDefined();
      expect(component.closeFormSubscription).toBeDefined();
      expect(component.toggleFormCompleteSubscription).toBeDefined();
    });
  });

  // ─── HOST LISTENERS ───
  describe('HOST LISTENERS', () => {
    describe('pagehideHandler', () => {
      it('should call logout on pagehide', () => {
        const logoutSpy = spyOn(authenticationService, 'logout').and.callFake(() => {});
        component.pagehideHandler();
        expect(logoutSpy).toHaveBeenCalled();
      });
    });

    describe('onFocusIn', () => {
      it('should set isFocusIDFocused to false when target matches focusID field', () => {
        component.isFocusIDFocused = true;
        const mockTarget = document.createElement('input');
        mockTarget.setAttribute('name', 'focusID');
        const wrapper = document.createElement('div');
        wrapper.appendChild(mockTarget);
        const event = new FocusEvent('focusin');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onFocusIn(event);
        expect(component.isFocusIDFocused).toEqual(false);
      });

      it('should not change isFocusIDFocused when target does not match focusID field', () => {
        component.isFocusIDFocused = true;
        const mockTarget = document.createElement('input');
        mockTarget.setAttribute('name', 'otherField');
        const event = new FocusEvent('focusin');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onFocusIn(event);
        expect(component.isFocusIDFocused).toEqual(true);
      });
    });

    describe('onFocusOut', () => {
      it('should set isFocusIDFocused to true when target matches focusID field', () => {
        component.isFocusIDFocused = false;
        const mockTarget = document.createElement('input');
        mockTarget.setAttribute('name', 'focusID');
        const wrapper = document.createElement('div');
        wrapper.appendChild(mockTarget);
        const event = new FocusEvent('focusout');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onFocusOut(event);
        expect(component.isFocusIDFocused).toEqual(true);
      });

      it('should not change isFocusIDFocused when target does not match focusID field', () => {
        component.isFocusIDFocused = false;
        const mockTarget = document.createElement('input');
        mockTarget.setAttribute('name', 'otherField');
        const event = new FocusEvent('focusout');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onFocusOut(event);
        expect(component.isFocusIDFocused).toEqual(false);
      });
    });

    describe('onDocumentClick', () => {
      it('should uppercase focusID value when focused and clicking away', () => {
        component.isFocusIDFocused = true;
        component.theForm.get('focusID').setValue('abc123');
        const mockTarget = document.createElement('div');
        const event = new MouseEvent('click');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onDocumentClick(event);
        expect(component.theForm.get('focusID').value).toEqual('ABC123');
      });

      it('should not change focusID when already uppercase', () => {
        component.isFocusIDFocused = true;
        component.theForm.get('focusID').setValue('ABC123');
        const mockTarget = document.createElement('div');
        const event = new MouseEvent('click');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onDocumentClick(event);
        expect(component.theForm.get('focusID').value).toEqual('ABC123');
      });

      it('should not uppercase when isFocusIDFocused is false', () => {
        component.isFocusIDFocused = false;
        component.theForm.get('focusID').setValue('abc');
        const mockTarget = document.createElement('div');
        const event = new MouseEvent('click');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onDocumentClick(event);
        expect(component.theForm.get('focusID').value).toEqual('abc');
      });

      it('should not uppercase when focusID value is empty', () => {
        component.isFocusIDFocused = true;
        component.theForm.get('focusID').setValue('');
        const mockTarget = document.createElement('div');
        const event = new MouseEvent('click');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onDocumentClick(event);
        expect(component.theForm.get('focusID').value).toEqual('');
      });

      it('should not uppercase when clicking on focusID field itself', () => {
        component.isFocusIDFocused = true;
        component.theForm.get('focusID').setValue('abc');
        const mockTarget = document.createElement('input');
        mockTarget.setAttribute('name', 'focusID');
        const wrapper = document.createElement('div');
        wrapper.appendChild(mockTarget);
        const event = new MouseEvent('click');
        Object.defineProperty(event, 'target', { value: mockTarget });
        component.onDocumentClick(event);
        expect(component.theForm.get('focusID').value).toEqual('abc');
      });
    });
  });

  // ─── ngOnInit ───
  describe('ngOnInit', () => {
    it('should initialize default properties for rde-app-footer controls', () => {
      component.ngOnInit();
      expect(component.formSaved).toEqual(false);
      expect(component.rdeService.displayCloseFormModal).toEqual(true);
      expect(component.rdeService.formEntry).toEqual(true);
      expect(component.rdeService.formCompleted).toEqual(false);
      expect(component.formOID).toEqual(1);
    });

    it('should get url parameters', () => {
      component.ngOnInit();
      expect(component.formOID).toEqual(1);
    });

    it('should start timeout', () => {
      const timeoutSpy = spyOn(component.rdeService, 'startTimeout').and.callThrough();
      component.ngOnInit();
      expect(timeoutSpy).toHaveBeenCalledWith('FOCUS');
    });

    it('should request user form item (get)', () => {
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callThrough();
      component.ngOnInit();
      expect(userFormGetSpy).toHaveBeenCalled();
    });

    it('should validate form oid', () => {
      const validateFormSpy = spyOn(component, 'validateFormOID').and.callFake(() => true);
      spyOn(coreService, 'requestUserFormGet').and.callFake(() =>
        of({ AuthenticationRequired: true, Type: FocusDefnType.Patient })
      );
      component.ngOnInit();
      expect(validateFormSpy).toHaveBeenCalled();
    });

    it('should set patient/encounter data when patient/encounter is selected', () => {
      component.rdeService.selectedPatient = testData.patient;
      spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({ Type: 'Process' }));
      const setPatientSpy = spyOn(component.patientService, 'setPatient').and.callFake(() => of(null));
      spyOn(component, 'validateFormOID').and.callFake(() => true);
      component.ngOnInit();
      expect(component.validateFormOID()).toBeTruthy();
      expect(setPatientSpy).toHaveBeenCalled();
    });

    it('should not set patient/encounter data when patient/encounter is not selected', () => {
      const setPatientSpy = spyOn(component.patientService, 'setPatient').and.callThrough();
      component.ngOnInit();
      expect(setPatientSpy).toHaveBeenCalledTimes(0);
    });

    it('should initialize form', () => {
      component.rdeService.selectedPatient = testData.patient;
      spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({ Type: 'Process' }));
      const initFormSpy = spyOn(component, 'initForm').and.callThrough();
      component.ngOnInit();
      expect(component.validateFormOID()).toBeTruthy();
      expect(initFormSpy).toHaveBeenCalled();
    });

    it('should logout when formOID is falsy (0)', () => {
      (component.route.snapshot as any).paramMap = convertToParamMap({ FormOID: '0' });
      const logoutSpy = spyOn(authenticationService, 'logout').and.callFake(() => {});
      component.ngOnInit();
      expect(logoutSpy).toHaveBeenCalled();
    });

    it('should logout on requestUserFormGet error', () => {
      const logoutSpy = spyOn(authenticationService, 'logout').and.callFake(() => {});
      spyOn(coreService, 'requestUserFormGet').and.returnValue(throwError(() => new Error('API error')));
      component.ngOnInit();
      expect(logoutSpy).toHaveBeenCalled();
    });

    it('should set displayCloseFormModal to true when theForm becomes dirty', () => {
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of({ Type: FocusDefnType.Process, AuthenticationRequired: false }));
      spyOn(component, 'validateFormOID').and.returnValue(true);
      spyOn(component, 'initForm').and.callFake(() => {});
      component.ngOnInit();
      component.rdeService.displayCloseFormModal = false;
      component.theForm.markAsDirty();
      component.theForm.get('focusDate').setValue('01/01/2025');
      expect(component.rdeService.displayCloseFormModal).toEqual(true);
    });

    it('should call setValidationDisplayStatus and setclikedsaveformStatus on init', () => {
      const validationSpy = spyOn(rulesService, 'setValidationDisplayStatus');
      const clickedSpy = spyOn(rulesService, 'setclikedsaveformStatus');
      component.ngOnInit();
      expect(validationSpy).toHaveBeenCalledWith(false);
      expect(clickedSpy).toHaveBeenCalledWith(false);
    });

    it('should call setSideBarState with false, false', () => {
      const sidebarSpy = spyOn(authenticationService, 'setSideBarState').and.callFake(() => {});
      component.ngOnInit();
      expect(sidebarSpy).toHaveBeenCalledWith(false, false);
    });
  });

  // ─── ngOnDestroy ───
  describe('ngOnDestroy', () => {
    it('should remove lock when lock is set', () => {
      component.lockId = 1;
      const removeLockSpy = spyOn(lockingService, 'removeLock').and.callThrough();
      component.ngOnDestroy();
      expect(removeLockSpy).toHaveBeenCalled();
    });

    it('should not remove lock when lock is not set', () => {
      const removeLockSpy = spyOn(lockingService, 'removeLock').and.callThrough();
      component.ngOnDestroy();
      expect(removeLockSpy).toHaveBeenCalledTimes(0);
    });

    it('should cleanup header', () => {
      const cleanupHeaderSpy = spyOn(component.rdeService, 'cleanupHeader').and.callThrough();
      component.ngOnDestroy();
      expect(cleanupHeaderSpy).toHaveBeenCalled();
    });

    it('should stop timeout', () => {
      const stopTimeoutSpy = spyOn(component.rdeService, 'stopTimeout').and.callThrough();
      component.ngOnDestroy();
      expect(stopTimeoutSpy).toHaveBeenCalled();
    });

    it('should unsubscribe from saveFormSubscription', () => {
      const spy = spyOn(component.saveFormSubscription, 'unsubscribe').and.callThrough();
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should unsubscribe from closeFormSubscription', () => {
      const spy = spyOn(component.closeFormSubscription, 'unsubscribe').and.callThrough();
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should unsubscribe from toggleFormCompleteSubscription', () => {
      const spy = spyOn(component.toggleFormCompleteSubscription, 'unsubscribe').and.callThrough();
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });
  });

  // ─── checkTimeout ───
  describe('checkTimeout', () => {
    it('should return false when rde service is not timed out', () => {
      component.rdeService.timeoutExpired = false;
      expect(component.checkTimeout()).toEqual(false);
    });

    it('should return true when rde service is timed out', () => {
      component.rdeService.timeoutExpired = true;
      expect(component.checkTimeout()).toEqual(true);
    });

    it('should close modals when rde service is timed out', () => {
      component.rdeService.timeoutExpired = true;
      component.focusName = 'test';
      component.qualifyingCriteria = 'test';
      const hideSpy = spyOn(component.modalService, 'hide').and.callThrough();
      component.OpenQualifyingCriteria();
      component.checkTimeout();
      expect(hideSpy).toHaveBeenCalledTimes(1);
    });

    it('should not hide modals when timeout is not expired', () => {
      component.rdeService.timeoutExpired = false;
      const hideSpy = spyOn(component.modalService, 'hide').and.callThrough();
      component.checkTimeout();
      expect(hideSpy).not.toHaveBeenCalled();
    });
  });

  // ─── validateFormOID ───
  describe('validateFormOID', () => {
    it('should return false and logout when AuthenticationRequired is true', () => {
      component.formItem = { AuthenticationRequired: true } as any;
      const logoutSpy = spyOn(authenticationService, 'logout').and.callFake(() => {});
      const result = component.validateFormOID();
      expect(result).toEqual(false);
      expect(logoutSpy).toHaveBeenCalledWith(LogoutReason.CodeFlow);
    });

    it('should return false and logout when focusType is not Patient, Encounter, or Process', () => {
      component.formItem = { AuthenticationRequired: false } as any;
      component.focusType = 'InvalidType' as any;
      const logoutSpy = spyOn(authenticationService, 'logout').and.callFake(() => {});
      const result = component.validateFormOID();
      expect(result).toEqual(false);
      expect(logoutSpy).toHaveBeenCalledWith(LogoutReason.CodeFlow);
    });

    it('should redirect user to patient select if form is of type Patient and no patient selected', () => {
      component.focusType = FocusDefnType.Patient;
      component.rdeService.selectedPatient = null;
      component.formItem = { AuthenticationRequired: false } as any;
      const navigateSpy = spyOn(router, 'navigate').and.callFake(() => null);
      const result = component.validateFormOID();
      expect(result).toEqual(false);
      expect(navigateSpy).toHaveBeenCalled();
    });

    it('should redirect user to patient select if form is of type Encounter and no patient selected', () => {
      component.focusType = FocusDefnType.Encounter;
      component.rdeService.selectedPatient = null;
      component.formItem = { AuthenticationRequired: false } as any;
      const navigateSpy = spyOn(router, 'navigate').and.callFake(() => null);
      const result = component.validateFormOID();
      expect(result).toEqual(false);
      expect(navigateSpy).toHaveBeenCalled();
    });

    it('should remove selected patient and cleanup header if form is of type Process and patient is selected', () => {
      component.focusType = FocusDefnType.Process;
      component.rdeService.selectedPatient = testData.patient;
      component.formItem = { AuthenticationRequired: false } as any;
      const cleanupHeaderSpy = spyOn(component.rdeService, 'cleanupHeader').and.callThrough();
      const result = component.validateFormOID();
      expect(result).toEqual(true);
      expect(component.rdeService.selectedPatient).toBeNull();
      expect(cleanupHeaderSpy).toHaveBeenCalledTimes(1);
    });

    it('should return true for valid Patient type with patient selected', () => {
      component.focusType = FocusDefnType.Patient;
      component.rdeService.selectedPatient = testData.patient;
      component.formItem = { AuthenticationRequired: false } as any;
      const result = component.validateFormOID();
      expect(result).toEqual(true);
    });

    it('should return true for valid Process type with no patient selected', () => {
      component.focusType = FocusDefnType.Process;
      component.rdeService.selectedPatient = null;
      component.formItem = { AuthenticationRequired: false } as any;
      const result = component.validateFormOID();
      expect(result).toEqual(true);
    });
  });

  // ─── getDefaultFocusEntryForm ───
  describe('getDefaultFocusEntryForm', () => {
    it('should return a form group with focusDate, focusID, and Files controls', () => {
      const form = component.getDefaultFocusEntryForm();
      expect(form).toBeDefined();
      expect(form.get('focusDate')).toBeDefined();
      expect(form.get('focusID')).toBeDefined();
      expect(form.get('Files')).toBeDefined();
    });

    it('should have required validator on focusDate', () => {
      const form = component.getDefaultFocusEntryForm();
      form.get('focusDate').setValue('');
      expect(form.get('focusDate').valid).toBeFalse();
    });

    it('should have required validator on focusID', () => {
      const form = component.getDefaultFocusEntryForm();
      form.get('focusID').setValue('');
      form.get('focusID').markAsTouched();
      expect(form.get('focusID').hasError('required')).toBeTrue();
    });
  });

  // ─── initForm ───
  describe('initForm', () => {
    it('should call requestUserFormInit and set focusName and lockId', () => {
      const initResponse = { Name: 'Test Focus', LockID: 42, WorkID: 5, LockMessage: null };
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(initResponse));
      spyOn<any>(component, 'getForm').and.callFake(() => {});
      component.formOID = 1;
      component.initForm();
      expect(component.focusName).toEqual('Test Focus');
      expect(component.lockId).toEqual(42);
    });

    it('should show locked form modal when LockMessage is present', () => {
      const initResponse = { Name: 'Test Focus', LockID: 42, WorkID: 5, LockMessage: 'Locked by user' };
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(initResponse));
      spyOn<any>(component, 'getForm').and.callFake(() => {});
      const showLockedSpy = spyOn(component, 'showLockedFormModal').and.callFake(() => {});
      component.formOID = 1;
      component.initForm();
      expect(showLockedSpy).toHaveBeenCalledWith('Locked by user');
    });

    it('should not show locked form modal when LockMessage is null', () => {
      const initResponse = { Name: 'Test Focus', LockID: 0, WorkID: 5, LockMessage: null };
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(initResponse));
      spyOn<any>(component, 'getForm').and.callFake(() => {});
      const showLockedSpy = spyOn(component, 'showLockedFormModal').and.callFake(() => {});
      component.formOID = 1;
      component.initForm();
      expect(showLockedSpy).not.toHaveBeenCalled();
    });

    it('should call getForm with correct params including WorkID', () => {
      const initResponse = { Name: 'Test', LockID: 0, WorkID: 99, LockMessage: null };
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(initResponse));
      const getFormSpy = spyOn<any>(component, 'getForm').and.callFake(() => {});
      component.formOID = 10;
      component.patientOID = 1;
      component.encounterOID = 2;
      component.initForm();
      expect(getFormSpy).toHaveBeenCalledWith(jasmine.objectContaining({ WorkID: 99, FormOID: 10 }));
    });
  });

  // ─── getForm (private) ───
  describe('getForm (private)', () => {
    it('should set theData and qualifyingCriteria on success', () => {
      const response = { HelpText: 'Test Help', LockID: 5, RootField: {} };
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(response));
      component['getForm']({ FormOID: 1, PatientOID: 0, EncounterOID: 0, EpisodeOID: 0, ProviderOID: 0, OrganizationOID: 0, WorkID: 1 } as any);
      expect(component.theData).toEqual(response as any);
      expect(component.qualifyingCriteria).toEqual('Test Help');
      expect(component.lockId).toEqual(5);
      expect(component.isLoading).toEqual(false);
    });

    it('should call finishLoading when response is falsy', () => {
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(null));
      const finishSpy = spyOn(component, 'finishLoading').and.callThrough();
      component['getForm']({ FormOID: 1 } as any);
      expect(finishSpy).toHaveBeenCalled();
    });

    it('should call finishLoading on error', () => {
      spyOn(coreService, 'requestUserFormGet').and.returnValue(throwError(() => new Error('fail')));
      const finishSpy = spyOn(component, 'finishLoading').and.callThrough();
      component['getForm']({ FormOID: 1 } as any);
      expect(finishSpy).toHaveBeenCalled();
    });
  });

  // ─── focusIDAutoAssign ───
  describe('focusIDAutoAssign', () => {
    it('should auto-assign focus ID when date is valid and focusID is empty', () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setValue('');
      spyOn(focusService, 'autoAssignFocusID').and.returnValue(of('focus-123'));
      component.focusIDAutoAssign();
      expect(component.focusID).toEqual('FOCUS-123');
      expect(component.theForm.get('focusID').value).toEqual('FOCUS-123');
    });

    it('should not auto-assign when focusDate is invalid', () => {
      component.theForm.get('focusDate').setValue('invalid');
      component.theForm.controls['focusDate'].setErrors({ dateSyntax: true });
      const autoAssignSpy = spyOn(focusService, 'autoAssignFocusID');
      component.focusIDAutoAssign();
      expect(autoAssignSpy).not.toHaveBeenCalled();
    });

    it('should not auto-assign when focusID already has a value', () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setValue('EXISTING');
      const autoAssignSpy = spyOn(focusService, 'autoAssignFocusID');
      component.focusIDAutoAssign();
      expect(autoAssignSpy).not.toHaveBeenCalled();
    });

    it('should not auto-assign when focusDate is empty', () => {
      component.theForm.get('focusDate').setValue('');
      component.theForm.get('focusDate').setErrors(null);
      const autoAssignSpy = spyOn(focusService, 'autoAssignFocusID');
      component.focusIDAutoAssign();
      expect(autoAssignSpy).not.toHaveBeenCalled();
    });

    it('should call finishLoading when autoAssignFocusID response is falsy', () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setValue('');
      spyOn(focusService, 'autoAssignFocusID').and.returnValue(of(null));
      const finishSpy = spyOn(component, 'finishLoading').and.callThrough();
      component.focusIDAutoAssign();
      expect(finishSpy).toHaveBeenCalled();
    });

    it('should call finishLoading on autoAssignFocusID error', () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setValue('');
      spyOn(focusService, 'autoAssignFocusID').and.returnValue(throwError(() => new Error('fail')));
      const finishSpy = spyOn(component, 'finishLoading').and.callThrough();
      component.focusIDAutoAssign();
      expect(finishSpy).toHaveBeenCalled();
    });
  });

  // ─── validateNoDuplicateFocusID ───
  describe('validateNoDuplicateFocusID', () => {
    it('should return duplicateID error when service returns truthy', () => {
      spyOn(focusService, 'checkForDuplicateFocusID').and.returnValue(of(true));
      const validator = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl('TEST-ID');
      (validator(control) as any).subscribe((result: any) => {
        expect(result).toEqual({ duplicateID: true });
      });
    });

    it('should return null when service returns falsy', () => {
      spyOn(focusService, 'checkForDuplicateFocusID').and.returnValue(of(false));
      const validator = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl('TEST-ID');
      (validator(control) as any).subscribe((result: any) => {
        expect(result).toBeNull();
      });
    });

    it('should send uppercased value for case-insensitive check', () => {
      const checkSpy = spyOn(focusService, 'checkForDuplicateFocusID').and.returnValue(of(false));
      component.formOID = 5;
      component.episodeOID = 10;
      const validator = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl('lower-case');
      (validator(control) as any).subscribe(() => {});
      expect(checkSpy).toHaveBeenCalledWith('LOWER-CASE', 5, 10);
    });

    it('should handle null control value', () => {
      const checkSpy = spyOn(focusService, 'checkForDuplicateFocusID').and.returnValue(of(false));
      const validator = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl(null);
      (validator(control) as any).subscribe(() => {});
      expect(checkSpy).toHaveBeenCalledWith('', jasmine.any(Number), jasmine.any(Number));
    });
  });

  // ─── saveForm ───
  describe('saveForm', () => {
    let mockChild: any;

    beforeEach(() => {
      mockChild = {
        theForm: fb.group({ field1: [''] }),
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ ...theData }),
      };
      component.child = mockChild;
      component.isLoading = false;
    });

    it('should save form successfully when valid', async () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('TEST-ID');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setErrors(null);
      spyOn(component, 'BuildFocusEvent').and.callFake(() => {});
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(123));
      const successSpy = spyOn(toastService, 'successToast').and.callFake(() => {});
      spyOn(component, 'setFocusFiles').and.callFake(() => {});

      await component.saveForm();

      expect(component.episodeOID).toEqual(123);
      expect(component.formSaved).toEqual(true);
      expect(successSpy).toHaveBeenCalled();
      expect(component.rdeService.displayCloseFormModal).toEqual(false);
    });

    it('should redirect on save success when redirectOnSaveSuccess is true', async () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('TEST-ID');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setErrors(null);
      component.redirectOnSaveSuccess = true;
      spyOn(component, 'BuildFocusEvent').and.callFake(() => {});
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(456));
      spyOn(toastService, 'successToast').and.callFake(() => {});
      spyOn(component, 'setFocusFiles').and.callFake(() => {});
      const navigateSpy = spyOn(router, 'navigate').and.callFake(() => null);

      await component.saveForm();

      expect(navigateSpy).toHaveBeenCalledWith([component.returnRoute]);
    });

    it('should show error toast when save response is falsy', async () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('TEST-ID');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setErrors(null);
      component.redirectOnSaveSuccess = true;
      spyOn(component, 'BuildFocusEvent').and.callFake(() => {});
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(null));
      const errorSpy = spyOn(toastService, 'ErrorToast').and.callFake(() => {});

      await component.saveForm();

      expect(errorSpy).toHaveBeenCalled();
      expect(component.redirectOnSaveSuccess).toEqual(false);
    });

    it('should call handleError on save error', async () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('TEST-ID');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setErrors(null);
      component.redirectOnSaveSuccess = true;
      spyOn(component, 'BuildFocusEvent').and.callFake(() => {});
      spyOn(focusService, 'saveFocusEntry').and.returnValue(throwError(() => new Error('save error')));
      const handleErrorSpy = spyOn<any>(component, 'handleError').and.callFake(() => {});

      await component.saveForm();

      expect(handleErrorSpy).toHaveBeenCalled();
      expect(component.redirectOnSaveSuccess).toEqual(false);
    });

    it('should show error toast with single problem when one invalid field', async () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setErrors({ required: true });
      mockChild.theForm.setErrors(null);
      spyOn(coreService, 'getInvalidControlNames').and.returnValues(['focusID'], []);
      const genericSpy = spyOn(toastService, 'genericToast').and.callFake(() => {});

      await component.saveForm();

      expect(genericSpy).toHaveBeenCalledWith('Cannot Save Form', 'A problem was found', 'error');
    });

    it('should show error toast with multiple problems when multiple invalid fields', async () => {
      component.theForm.get('focusDate').setErrors({ required: true });
      component.theForm.get('focusID').setErrors({ required: true });
      mockChild.theForm.setErrors(null);
      spyOn(coreService, 'getInvalidControlNames').and.returnValues(['focusDate'], ['focusID']);
      const genericSpy = spyOn(toastService, 'genericToast').and.callFake(() => {});

      await component.saveForm();

      expect(genericSpy).toHaveBeenCalledWith('Cannot Save Form', 'Multiple problems found', 'error');
    });

    it('should show error toast when invalidFieldCount is 0', async () => {
      component.theForm.get('focusDate').setErrors({ required: true });
      mockChild.theForm.setErrors(null);
      spyOn(coreService, 'getInvalidControlNames').and.returnValues([], []);
      const errorSpy = spyOn(toastService, 'ErrorToast').and.callFake(() => {});

      await component.saveForm();

      expect(errorSpy).toHaveBeenCalled();
    });

    it('should not save when isLoading is true', async () => {
      component.isLoading = true;
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('TEST-ID');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setErrors(null);
      const saveSpy = spyOn(focusService, 'saveFocusEntry');
      spyOn(coreService, 'getInvalidControlNames').and.returnValue([]);

      await component.saveForm();

      expect(saveSpy).not.toHaveBeenCalled();
    });

    it('should not save when userFieldsValid is false', async () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('TEST-ID');
      component.theForm.get('focusDate').setErrors(null);
      component.theForm.get('focusID').setErrors(null);
      mockChild.processOnSaveRules.and.returnValue(Promise.resolve(false));
      mockChild.theForm = fb.group({ field1: [''] });
      mockChild.theForm.setErrors({ invalid: true });
      const saveSpy = spyOn(focusService, 'saveFocusEntry');
      spyOn(coreService, 'getInvalidControlNames').and.returnValue([]);

      await component.saveForm();

      expect(saveSpy).not.toHaveBeenCalled();
    });

    it('should uppercase focusID when isFocusIDFocused and value is lowercase', async () => {
      component.isFocusIDFocused = true;
      component.theForm.get('focusID').setValue('abc');
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusDate').setErrors(null);
      // The form will be invalid due to async validator, so we'll just check the uppercase logic
      spyOn(coreService, 'getInvalidControlNames').and.returnValue([]);
      spyOn(toastService, 'ErrorToast').and.callFake(() => {});

      await component.saveForm();

      expect(component.theForm.get('focusID').value).toEqual('ABC');
    });

    it('should call setValidationDisplayStatus and setclikedsaveformStatus on save', async () => {
      const validationSpy = spyOn(rulesService, 'setValidationDisplayStatus');
      const clickedSpy = spyOn(rulesService, 'setclikedsaveformStatus');
      component.theForm.get('focusDate').setErrors({ required: true });
      spyOn(coreService, 'getInvalidControlNames').and.returnValue([]);
      spyOn(toastService, 'ErrorToast').and.callFake(() => {});

      await component.saveForm();

      expect(validationSpy).toHaveBeenCalledWith(true);
      expect(clickedSpy).toHaveBeenCalledWith(true);
    });

    it('should sync formCompleted into theData.Data before processOnSaveRules runs', async () => {
      component.theData = { Data: [{ FieldID: '', DisplayValue: 'N', LogicalValue: 'N' }] } as any;
      component.rdeService.formCompleted = true;
      spyOn(coreService, 'getInvalidControlNames').and.returnValue([]);
      spyOn(toastService, 'ErrorToast').and.callFake(() => {});
      let valueSeenByRules: string;
      (component.child.processOnSaveRules as jasmine.Spy).and.callFake(() => {
        valueSeenByRules = component.theData.Data.find((d) => d.FieldID === '').LogicalValue;
        return Promise.resolve(true);
      });

      await component.saveForm();

      expect(valueSeenByRules).toBe('Y');
    });

    it('should not throw when theData has no Data array', async () => {
      component.theData = {} as any;
      component.rdeService.formCompleted = true;
      spyOn(coreService, 'getInvalidControlNames').and.returnValue([]);
      spyOn(toastService, 'ErrorToast').and.callFake(() => {});

      await expectAsync(component.saveForm()).toBeResolved();
    });
  });

  // ─── BuildFocusEvent ───
  describe('BuildFocusEvent', () => {
    it('should build focus event from child user fields data when child exists', () => {
      const mockChild = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ ...theData }),
        theForm: fb.group({}),
      };
      component.child = mockChild as any;
      component.theForm.get('focusID').setValue('test-id');
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.rdeService.formCompleted = true;
      spyOn(coreService, 'cleanupSecureCommentsFrom').and.callFake(() => {});

      component.BuildFocusEvent();

      expect(mockChild.userFieldsData).toHaveBeenCalled();
      expect(component.theData.FocusIDNumber).toEqual('TEST-ID');
      expect(component.theData.DateOfFocus).toEqual('01/01/2025');
      expect(component.theData.Completed).toEqual(true);
    });

    it('should call cleanupSecureCommentsFrom when child exists', () => {
      const mockChild = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ ...theData }),
        theForm: fb.group({}),
      };
      component.child = mockChild as any;
      const cleanupSpy = spyOn(coreService, 'cleanupSecureCommentsFrom').and.callFake(() => {});

      component.BuildFocusEvent();

      expect(cleanupSpy).toHaveBeenCalled();
    });

    it('should handle null focusID value', () => {
      const mockChild = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ ...theData }),
        theForm: fb.group({}),
      };
      component.child = mockChild as any;
      component.theForm.get('focusID').setValue(null);
      spyOn(coreService, 'cleanupSecureCommentsFrom').and.callFake(() => {});

      component.BuildFocusEvent();

      expect(component.theData.FocusIDNumber).toEqual('');
    });

    it('should call handleError when child is not defined', () => {
      component.child = null;
      const handleErrorSpy = spyOn<any>(component, 'handleError').and.callFake(() => {});

      component.BuildFocusEvent();

      expect(handleErrorSpy).toHaveBeenCalledWith('', 'Unable to save the form');
    });
  });

  // ─── closeForm ───
  describe('closeForm', () => {
    let mockChild: any;

    beforeEach(() => {
      mockChild = {
        theForm: fb.group({ field1: [''] }),
      };
      component.child = mockChild as any;
    });

    it('should navigate to returnRoute when displayCloseFormModal is true and form is not dirty', () => {
      component.rdeService.displayCloseFormModal = true;
      component.theForm.markAsPristine();
      mockChild.theForm.markAsPristine();
      const navigateSpy = spyOn(router, 'navigate').and.callFake(() => null);

      component.closeForm();

      expect(navigateSpy).toHaveBeenCalledWith([component.returnRoute]);
    });

    it('should show unsaved changes modal when displayCloseFormModal is true and form is dirty', () => {
      component.rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();
      const showSpy = spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: false, value: '' },
      } as any);

      component.closeForm();

      expect(showSpy).toHaveBeenCalled();
    });

    it('should save form and redirect when user clicks Save in unsaved changes modal', () => {
      component.rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<any>();
      spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: true, value: 'Save' },
      } as any);
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const saveSpy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component.closeForm();
      onHiddenSubject.next({});

      expect(component.redirectOnSaveSuccess).toEqual(true);
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should navigate to returnRoute when user clicks Discard in unsaved changes modal', () => {
      component.rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<any>();
      spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: true, value: 'Discard' },
      } as any);
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const navigateSpy = spyOn(router, 'navigate').and.callFake(() => null);

      component.closeForm();
      onHiddenSubject.next({});

      expect(navigateSpy).toHaveBeenCalledWith([component.returnRoute]);
    });

    it('should logout when displayCloseFormModal is false (Done button)', () => {
      component.rdeService.displayCloseFormModal = false;
      const logoutSpy = spyOn(authenticationService, 'logout').and.callFake(() => {});

      component.closeForm();

      expect(logoutSpy).toHaveBeenCalledWith(LogoutReason.Manual);
    });

    it('should not take action when modal is closed via Cancel (formclosed is false)', () => {
      component.rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();
      const onHiddenSubject = new Subject<any>();
      spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: false, value: 'Cancel' },
      } as any);
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const navigateSpy = spyOn(router, 'navigate');
      const saveSpy = spyOn(component, 'saveForm');

      component.closeForm();
      onHiddenSubject.next({});

      expect(navigateSpy).not.toHaveBeenCalled();
      expect(saveSpy).not.toHaveBeenCalled();
    });
  });

  // ─── getReturnRoute ───
  describe('getReturnRoute', () => {
    it('should return route for process focus studies', () => {
      component.returnRoute = '/focus';
      component.focusType = FocusDefnType.Process;
      expect(component.getReturnRoute()).toEqual(component.returnRoute);
    });

    it('should return route for non-process focus studies', () => {
      component.returnRoute = '/focus';
      component.focusType = FocusDefnType.Patient;
      expect(component.getReturnRoute()).toEqual('/focus/home/1');
    });

    it('should return route for Encounter type', () => {
      component.returnRoute = '/focus';
      component.focusType = FocusDefnType.Encounter;
      component.formOID = 42;
      expect(component.getReturnRoute()).toEqual('/focus/home/42');
    });
  });

  // ─── toggleFormComplete ───
  describe('toggleFormComplete', () => {
    it('should set formCompleted flag to opposite of current boolean value', () => {
      component.rdeService.formCompleted = true;
      component.toggleFormComplete();
      expect(component.rdeService.formCompleted).toEqual(false);
    });

    it('should toggle from false to true', () => {
      component.rdeService.formCompleted = false;
      component.toggleFormComplete();
      expect(component.rdeService.formCompleted).toEqual(true);
    });

    it('should act as dirtying form by setting displayCloseFormModal to true', () => {
      component.rdeService.displayCloseFormModal = false;
      component.toggleFormComplete();
      expect(component.rdeService.displayCloseFormModal).toEqual(true);
    });
  });

  // ─── showLockedFormModal ───
  describe('showLockedFormModal', () => {
    it('should show modal with lock title and message', () => {
      spyOn(lockingService, 'getFocusLockedTitle').and.returnValue('Locked Title');
      spyOn(lockingService, 'getFocusLockedMessage').and.returnValue('Locked Message');
      const showSpy = spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: false },
      } as any);

      component.showLockedFormModal('Lock msg');

      expect(showSpy).toHaveBeenCalled();
      expect(lockingService.getFocusLockedTitle).toHaveBeenCalledWith('Lock msg');
      expect(lockingService.getFocusLockedMessage).toHaveBeenCalledWith('Lock msg');
    });

    it('should navigate to return route when modal is closed and formclosed is true', () => {
      spyOn(lockingService, 'getFocusLockedTitle').and.returnValue('Locked');
      spyOn(lockingService, 'getFocusLockedMessage').and.returnValue('Msg');
      const onHiddenSubject = new Subject<any>();
      spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: true },
      } as any);
      (modalService as any).onHidden = onHiddenSubject.asObservable();
      const navSpy = spyOn(component, 'navigateToReturnRoute').and.callFake(() => {});

      component.showLockedFormModal('Lock msg');
      onHiddenSubject.next({});

      expect(navSpy).toHaveBeenCalled();
    });
  });

  // ─── navigateToReturnRoute ───
  describe('navigateToReturnRoute', () => {
    it('should navigate with queryParams when showSwitchSitesMenu is false', () => {
      const routerSpy = spyOn(router, 'navigate').and.callFake(() => null);
      (authenticationService as any).showSwitchSitesMenu = false;
      component.returnRoute = '/focus';
      component.navigateToReturnRoute();
      expect(routerSpy).toHaveBeenCalledWith(['/focus'], { queryParams: { menu: 0 } });
    });

    it('should navigate without queryParams when showSwitchSitesMenu is true', () => {
      const routerSpy = spyOn(router, 'navigate').and.callFake(() => null);
      (authenticationService as any).showSwitchSitesMenu = true;
      component.returnRoute = '/focus';
      component.navigateToReturnRoute();
      expect(routerSpy).toHaveBeenCalledWith(['/focus']);
    });
  });

  // ─── OpenQualifyingCriteria ───
  describe('OpenQualifyingCriteria', () => {
    it('should open qualifying criteria modal', () => {
      component.focusName = 'Test Focus';
      component.qualifyingCriteria = 'Test criteria';
      const showSpy = spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: false },
      } as any);

      component.OpenQualifyingCriteria();

      expect(showSpy).toHaveBeenCalled();
    });

    it('should unsubscribe from onHidden when form is closed', () => {
      component.focusName = 'Test Focus';
      component.qualifyingCriteria = 'Test criteria';
      const onHiddenSubject = new Subject<any>();
      spyOn(modalService, 'show').and.returnValue({
        content: { formclosed: true },
      } as any);
      (modalService as any).onHidden = onHiddenSubject.asObservable();

      component.OpenQualifyingCriteria();
      // Should not throw
      onHiddenSubject.next({});
    });
  });

  // ─── AttachFiles ───
  describe('AttachFiles', () => {
    it('should call Filefunctions.AttachFile', () => {
      const attachSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.callFake(() => {});
      component.AttachFiles();
      expect(attachSpy).toHaveBeenCalled();
    });
  });

  // ─── CountFiles ───
  describe('CountFiles', () => {
    it('should return file count when theForm exists', () => {
      spyOn(Filefunctions.prototype, 'CountFiles').and.returnValue(3);
      expect(component.CountFiles()).toEqual(3);
    });

    it('should return 0 when theForm is null', () => {
      component.theForm = null;
      expect(component.CountFiles()).toEqual(0);
    });
  });

  // ─── setFocusFiles ───
  describe('setFocusFiles', () => {
    it('should call focusService.setFocusFiles with correct params', () => {
      component.patientOID = 1;
      component.encounterOID = 2;
      component.formOID = 3;
      component.episodeOID = 4;
      const setFilesSpy = spyOn(focusService, 'setFocusFiles').and.returnValue(of(true));
      component.setFocusFiles();
      expect(setFilesSpy).toHaveBeenCalled();
    });

    it('should call finishLoading on setFocusFiles error', () => {
      spyOn(focusService, 'setFocusFiles').and.returnValue(throwError(() => new Error('fail')));
      const finishSpy = spyOn(component, 'finishLoading').and.callThrough();
      component.setFocusFiles();
      expect(finishSpy).toHaveBeenCalled();
    });
  });

  // ─── finishLoading ───
  describe('finishLoading', () => {
    it('should set isLoading to false', () => {
      component.isLoading = true;
      component.finishLoading();
      expect(component.isLoading).toEqual(false);
    });
  });

  // ─── handleError (private) ───
  describe('handleError (private)', () => {
    it('should log HttpErrorResponse message', () => {
      const httpError = new HttpErrorResponse({ error: 'test', status: 500, statusText: 'Error' });
      const consoleSpy = spyOn(console, 'error');
      spyOn(toastService, 'genericToast').and.callFake(() => {});
      component['handleError'](httpError, 'Error message');
      expect(consoleSpy).toHaveBeenCalled();
    });

    it('should show error toast with provided errorMessage', () => {
      const genericSpy = spyOn(toastService, 'genericToast').and.callFake(() => {});
      spyOn(console, 'error');
      component['handleError']('some error', 'Custom error');
      expect(genericSpy).toHaveBeenCalledWith('Custom error', '', 'error');
    });

    it('should use error.message when errorMessage is empty', () => {
      const genericSpy = spyOn(toastService, 'genericToast').and.callFake(() => {});
      spyOn(console, 'error');
      component['handleError']({ message: 'From error object' }, '');
      expect(genericSpy).toHaveBeenCalledWith('From error object', '', 'error');
    });

    it('should use Unknown Error when both errorMessage and error.message are empty', () => {
      const genericSpy = spyOn(toastService, 'genericToast').and.callFake(() => {});
      spyOn(console, 'error');
      component['handleError']({}, '');
      expect(genericSpy).toHaveBeenCalledWith('Unknown Error', '', 'error');
    });
  });

  // ─── loadHelpDocument ───
  describe('loadHelpDocument', () => {
    it('should load process help document when focusType is Process', () => {
      component.focusType = FocusDefnType.Process;
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('Functions_FocusEntryProcess');
    });

    it('should load focus entry help document when focusType is not Process', () => {
      component.focusType = FocusDefnType.Patient;
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('Functions_FocusEntry');
    });

    it('should load focus entry help document for Encounter type', () => {
      component.focusType = FocusDefnType.Encounter;
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('Functions_FocusEntry');
    });
  });

  // ─── ngAfterViewChecked ───
  describe('ngAfterViewChecked', () => {
    it('should call changeDetectorRef.detectChanges when changeDetectorRef exists', () => {
      const cdrSpy = spyOn(component['changeDetectorRef'], 'detectChanges').and.callFake(() => {});
      component.ngAfterViewChecked();
      expect(cdrSpy).toHaveBeenCalled();
    });

    it('should not throw when changeDetectorRef is null', () => {
      component['changeDetectorRef'] = null;
      expect(() => component.ngAfterViewChecked()).not.toThrow();
    });
  });

  // ─── hasError ───
  describe('hasError', () => {
    it('should return true when field has error and submittedInvalid is true', () => {
      const control = new UntypedFormControl('', Validators.required);
      control.markAsTouched();
      component.submittedInvalid = true;
      spyOn(Utilities, 'hasError').and.returnValue(true);
      expect(component.hasError(control)).toBeTrue();
    });

    it('should return false when field has no error', () => {
      const control = new UntypedFormControl('valid value', Validators.required);
      component.submittedInvalid = false;
      spyOn(Utilities, 'hasError').and.returnValue(false);
      expect(component.hasError(control)).toBeFalse();
    });

    it('should call Utilities.hasError with correct parameters', () => {
      const control = new UntypedFormControl('');
      component.submittedInvalid = true;
      const hasErrorSpy = spyOn(Utilities, 'hasError').and.returnValue(false);
      component.hasError(control);
      expect(hasErrorSpy).toHaveBeenCalledWith(control, true);
    });
  });

  // ─── validationError ───
  describe('validationError', () => {
    it('should call Utilities.validationError with correct parameters', () => {
      const control = new UntypedFormControl('');
      component.submittedInvalid = true;
      const validationSpy = spyOn(Utilities, 'validationError').and.returnValue('Required');
      const result = component.validationError(control, 'Test Field');
      expect(validationSpy).toHaveBeenCalledWith(control, 'Test Field', true);
      expect(result).toEqual('Required');
    });

    it('should use empty string as default fieldLabel', () => {
      const control = new UntypedFormControl('');
      const validationSpy = spyOn(Utilities, 'validationError').and.returnValue(false);
      component.validationError(control);
      expect(validationSpy).toHaveBeenCalledWith(control, '', jasmine.any(Boolean));
    });

    it('should return false when no validation error exists', () => {
      const control = new UntypedFormControl('valid');
      spyOn(Utilities, 'validationError').and.returnValue(false);
      expect(component.validationError(control)).toBeFalse();
    });
  });
});
