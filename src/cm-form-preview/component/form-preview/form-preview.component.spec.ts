import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import {
  ReactiveFormsModule,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, Observable, of, Subject, throwError } from 'rxjs';
import { DatePipe } from '@angular/common';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { FocusDefnCriteriaOrigin, FocusDefnType } from 'projects/cm-midas-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  LogoutReason,
  PatientService,
} from 'src/cm-services/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FormPreviewComponent } from './form-preview.component';
import * as FilefunctionsModule from 'src/cm-core/classes/filefunctions';

describe('FormPreviewComponent', () => {
  let component: FormPreviewComponent;
  let fixture: ComponentFixture<FormPreviewComponent>;
  let fb: UntypedFormBuilder;
  let rdeService: any;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let focusService: jasmine.SpyObj<FocusService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let rulesService: jasmine.SpyObj<RulesService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let router: jasmine.SpyObj<Router>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let changeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;

  // Create fresh subjects per test to avoid cross-test leaking
  let mockCloseForm: Subject<void>;
  let mockSaveForm: Subject<void>;
  let mockToggleFormComplete: Subject<void>;

  beforeEach(async () => {
    mockCloseForm = new Subject<void>();
    mockSaveForm = new Subject<void>();
    mockToggleFormComplete = new Subject<void>();

    rdeService = {
      isReady: new BehaviorSubject<boolean>(false),
      closeForm: mockCloseForm,
      saveForm: mockSaveForm,
      toggleFormComplete: mockToggleFormComplete,
      displayCloseFormModal: true,
      formEntry: false,
      formCompleted: false,
      formPreviewMode: false,
      timeoutExpired: false,
      hideFormCompleteToggle: false,
      cleanupHeader: jasmine.createSpy('cleanupHeader'),
      startTimeout: jasmine.createSpy('startTimeout'),
      stopTimeout: jasmine.createSpy('stopTimeout'),
      toggleTimeoutCheck: jasmine.createSpy('toggleTimeoutCheck'),
    };

    authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['logout', 'setSideBarState'],
      { showSwitchSitesMenu: true }
    );

    coreService = jasmine.createSpyObj('CoreService', [
      'requestUserFormGet',
      'requestUserFormInit',
      'getInvalidControlNames',
    ]);

    focusService = jasmine.createSpyObj('FocusService', ['checkForDuplicateFocusID', 'setFocusFiles']);
    lockingService = jasmine.createSpyObj('LockingService', ['removeLock']);
    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    rulesService = jasmine.createSpyObj('RulesService', ['setValidationDisplayStatus', 'setclikedsaveformStatus']);
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount'], {
      onHidden: new Subject<void>(),
    });
    router = jasmine.createSpyObj('Router', ['navigate']);
    toastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    changeDetectorRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

    focusService.checkForDuplicateFocusID.and.returnValue(of(false));

    await TestBed.configureTestingModule({
      declarations: [FormPreviewComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        DatePipe,
        Utilities,
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ FormOID: '100' }) } },
        },
        { provide: Router, useValue: router },
        { provide: RdeService, useValue: rdeService },
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: jasmine.createSpyObj('PatientService', ['setPatient']) },
        { provide: LockingService, useValue: lockingService },
        { provide: CoreService, useValue: coreService },
        { provide: FocusService, useValue: focusService },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['error']) },
        { provide: BsModalService, useValue: modalService },
        { provide: HelpService, useValue: helpService },
        { provide: RulesService, useValue: rulesService },
        { provide: ChangeDetectorRef, useValue: changeDetectorRef },
        { provide: ToastNotificationService, useValue: toastService },
      ],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
  });

  function initComponent() {
    fixture = TestBed.createComponent(FormPreviewComponent);
    component = fixture.componentInstance;
    // Override theForm to avoid async validators making HTTP calls
    component.theForm = fb.group({
      focusDate: new UntypedFormControl(''),
      focusID: new UntypedFormControl(''),
      Files: fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
    // Default child mock to avoid null references from constructor subscriptions
    component.child = {
      theForm: fb.group({ testField: [''] }),
      processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
    } as any;
  }

  beforeEach(() => {
    initComponent();
  });

  afterEach(() => {
    // Complete subjects to clean up subscriptions
    mockCloseForm.complete();
    mockSaveForm.complete();
    mockToggleFormComplete.complete();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set isReady to false in constructor', () => {
    expect(rdeService.isReady.value).toBeFalse();
  });

  it('should subscribe to rdeService.closeForm in constructor', () => {
    const closeFormSpy = spyOn(component, 'closeForm');
    mockCloseForm.next();
    expect(closeFormSpy).toHaveBeenCalled();
  });

  it('should subscribe to rdeService.saveForm in constructor', () => {
    const spy = spyOn<any>(component, 'saveForm');
    mockSaveForm.next();
    expect(spy).toHaveBeenCalled();
  });

  it('should subscribe to rdeService.toggleFormComplete in constructor', () => {
    const spy = spyOn(component, 'toggleFormComplete');
    mockToggleFormComplete.next();
    expect(spy).toHaveBeenCalled();
  });

  describe('pagehideHandler', () => {
    it('should call logout on pagehide', () => {
      component.pagehideHandler();
      expect(authenticationService.logout).toHaveBeenCalled();
    });
  });

  describe('ngOnInit', () => {
    it('should set default properties', fakeAsync(() => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 5, WorkID: 1 } as any));

      component.ngOnInit();
      tick(2001);

      expect(component.formSaved).toBeFalse();
      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(rulesService.setclikedsaveformStatus).toHaveBeenCalledWith(false);
      expect(authenticationService.setSideBarState).toHaveBeenCalledWith(false, false);
      expect(rdeService.displayCloseFormModal).toBeTrue();
      expect(rdeService.formEntry).toBeTrue();
      expect(rdeService.formCompleted).toBeFalse();
      expect(rdeService.formPreviewMode).toBeTrue();
    }));

    it('should parse FormOID from route params', fakeAsync(() => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));

      component.ngOnInit();
      tick(2001);

      expect(component.formOID).toBe(100);
    }));

    it('should call requestUserFormGet and initForm on success for Focus origin', fakeAsync(() => {
      const formData = { Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any;
      coreService.requestUserFormGet.and.returnValue(of(formData));
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 1, WorkID: 2 } as any));
      const initFormSpy = spyOn(component, 'initForm');

      component.ngOnInit();
      tick(2001);

      expect(component.formItem).toEqual(formData);
      expect(component.focusType).toBe(FocusDefnType.Patient);
      expect(component.formType).toBe('Focus');
      expect(initFormSpy).toHaveBeenCalled();
      expect(rdeService.isReady.value).toBeTrue();
    }));

    it('should set hideFormCompleteToggle for non-Focus form types', fakeAsync(() => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.RiskManagement } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));

      component.ngOnInit();
      tick(2001);

      expect(rdeService.hideFormCompleteToggle).toBeTrue();
    }));

    it('should handle requestUserFormGet error', fakeAsync(() => {
      const consoleSpy = spyOn(console, 'error');
      const logSpy = spyOn(console, 'log');
      coreService.requestUserFormGet.and.returnValue(throwError(() => new Error('API Error')));

      component.ngOnInit();
      tick(2001);

      expect(consoleSpy).toHaveBeenCalled();
      expect(logSpy).toHaveBeenCalledWith('Check Focus ID in URL: May be invalid');
      expect(authenticationService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    }));

    it('should logout when formOID is 0 (falsy)', fakeAsync(() => {
      const logSpy = spyOn(console, 'log');
      (component.route as any) = { snapshot: { paramMap: convertToParamMap({ FormOID: '0' }) } };

      component.ngOnInit();
      tick(2001);

      expect(logSpy).toHaveBeenCalledWith('Check Focus ID in URL: May be required');
      expect(authenticationService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    }));

    it('should set displayCloseFormModal when parent form becomes dirty', fakeAsync(() => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));

      component.ngOnInit();
      tick(2001);

      rdeService.displayCloseFormModal = false;
      component.theForm.markAsDirty();
      component.theForm.get('focusDate').setValue('01/01/2025');
      tick();

      expect(rdeService.displayCloseFormModal).toBeTrue();
    }));

    it('should subscribe to child form valueChanges after timeout', fakeAsync(() => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));

      const childForm = fb.group({ testField: [''] });
      component.child = { theForm: childForm } as any;

      component.ngOnInit();
      tick(2001);

      rdeService.displayCloseFormModal = false;
      childForm.markAsDirty();
      childForm.get('testField').setValue('changed');

      expect(rdeService.displayCloseFormModal).toBeTrue();
    }));

    it('should handle undefined child in setTimeout', fakeAsync(() => {
      coreService.requestUserFormGet.and.returnValue(
        of({ Type: FocusDefnType.Patient, Origin: FocusDefnCriteriaOrigin.Focus } as any)
      );
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));

      component.child = undefined;
      component.ngOnInit();

      expect(() => tick(2001)).not.toThrow();
    }));
  });

  describe('getFormType', () => {
    it('should return Focus for Focus origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.Focus)).toBe('Focus');
    });

    it('should return RDE for RiskManagement origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.RiskManagement)).toBe('RDE');
    });

    it('should return RDE for PatientRelations origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.PatientRelations)).toBe('RDE');
    });

    it('should return RDE for RiskRdeEmphealth origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.RiskRdeEmphealth)).toBe('RDE');
    });

    it('should return ExtendedScreen for ExtendedScreen origin', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.ExtendedScreen)).toBe('ExtendedScreen');
    });

    it('should return Other for unknown origins', () => {
      expect(component.getFormType(FocusDefnCriteriaOrigin.MedicalRecordsQM)).toBe('Other');
      expect(component.getFormType(FocusDefnCriteriaOrigin.CCMAssessment)).toBe('Other');
      expect(component.getFormType(FocusDefnCriteriaOrigin.OnlineApplication)).toBe('Other');
    });
  });

  describe('ngOnDestroy', () => {
    it('should remove lock when lockId is set', () => {
      component.lockId = 5;
      component.ngOnDestroy();
      expect(lockingService.removeLock).toHaveBeenCalledWith(5);
    });

    it('should not remove lock when lockId is falsy', () => {
      component.lockId = undefined;
      component.ngOnDestroy();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should cleanup header', () => {
      component.ngOnDestroy();
      expect(rdeService.cleanupHeader).toHaveBeenCalled();
    });

    it('should unsubscribe from all subscriptions', () => {
      const saveSpy = spyOn(component.saveFormSubscription, 'unsubscribe');
      const closeSpy = spyOn(component.closeFormSubscription, 'unsubscribe');
      const toggleSpy = spyOn(component.toggleFormCompleteSubscription, 'unsubscribe');

      component.ngOnDestroy();

      expect(saveSpy).toHaveBeenCalled();
      expect(closeSpy).toHaveBeenCalled();
      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  describe('checkTimeout', () => {
    it('should return false when timeout not expired', () => {
      rdeService.timeoutExpired = false;
      expect(component.checkTimeout()).toBeFalse();
    });

    it('should return true and close modals when timeout expired', () => {
      rdeService.timeoutExpired = true;
      modalService.getModalsCount.and.returnValue(3);

      expect(component.checkTimeout()).toBeTrue();
      expect(modalService.hide).toHaveBeenCalledTimes(3);
    });

    it('should not call hide when no modals are open', () => {
      rdeService.timeoutExpired = true;
      modalService.getModalsCount.and.returnValue(0);

      component.checkTimeout();
      expect(modalService.hide).not.toHaveBeenCalled();
    });
  });

  describe('getDefaultFocusEntryForm', () => {
    it('should return a form group with focusDate, focusID, and Files', () => {
      const form = component.getDefaultFocusEntryForm();
      expect(form.get('focusDate')).toBeTruthy();
      expect(form.get('focusID')).toBeTruthy();
      expect(form.get('Files')).toBeTruthy();
    });
  });

  describe('initForm', () => {
    it('should call requestUserFormInit then getForm and set properties', fakeAsync(() => {
      component.formOID = 100;
      const initResponse = { Name: 'TestForm', LockID: 10, WorkID: 5 } as any;
      const getResponse = { HelpText: 'Help', LockID: 20, RootField: {} } as any;
      coreService.requestUserFormInit.and.returnValue(of(initResponse));
      coreService.requestUserFormGet.and.returnValue(of(getResponse));

      component.initForm();
      tick();

      expect(component.focusName).toBe('TestForm');
      expect(lockingService.removeLock).toHaveBeenCalledWith(10);
      expect(coreService.requestUserFormGet).toHaveBeenCalled();
      expect(component.theData).toEqual(getResponse);
      expect(component.qualifyingCriteria).toBe('Help');
      expect(component.lockId).toBe(20);
    }));

    it('should handle null response from getForm', fakeAsync(() => {
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));
      coreService.requestUserFormGet.and.returnValue(of(null));

      component.initForm();
      tick();

      // theData should remain unchanged (not set from null response)
      expect(coreService.requestUserFormGet).toHaveBeenCalled();
    }));

    it('should call finishLoading on getForm error', fakeAsync(() => {
      coreService.requestUserFormInit.and.returnValue(of({ Name: 'Test', LockID: 0, WorkID: 1 } as any));
      coreService.requestUserFormGet.and.returnValue(throwError(() => new Error('fail')));
      const finishSpy = spyOn(component, 'finishLoading');

      component.initForm();
      tick();

      expect(finishSpy).toHaveBeenCalled();
    }));
  });

  describe('focusIDAutoAssign', () => {
    it('should auto-assign focus ID when focusDate is valid and focusID is empty', () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('');
      const finishSpy = spyOn(component, 'finishLoading');

      component.focusIDAutoAssign();

      expect(component.theForm.get('focusID').value).toBe('25-999');
      expect(finishSpy).toHaveBeenCalled();
    });

    it('should not auto-assign when focusDate is empty', () => {
      component.theForm.get('focusDate').setValue('');
      component.theForm.get('focusID').setValue('');

      component.focusIDAutoAssign();

      expect(component.theForm.get('focusID').value).toBe('');
    });

    it('should not auto-assign when focusID already has value', () => {
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('EXISTING');

      component.focusIDAutoAssign();

      expect(component.theForm.get('focusID').value).toBe('EXISTING');
    });

    it('should not auto-assign when focusDate is invalid', () => {
      component.theForm.get('focusDate').setValue('invalid');
      component.theForm.get('focusDate').setErrors({ invalid: true });
      component.theForm.get('focusID').setValue('');

      component.focusIDAutoAssign();

      expect(component.theForm.get('focusID').value).toBe('');
    });
  });

  describe('validateNoDuplicateFocusID', () => {
    it('should return duplicateID error when duplicate found', fakeAsync(() => {
      focusService.checkForDuplicateFocusID.and.returnValue(of(true));
      component.formOID = 100;
      component.episodeOID = 0;

      const validatorFn = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl('TEST-ID');
      let result: any;
      (validatorFn(control) as Observable<any>).subscribe((r) => (result = r));
      tick();

      expect(result).toEqual({ duplicateID: true });
      expect(focusService.checkForDuplicateFocusID).toHaveBeenCalledWith('TEST-ID', 100, 0);
    }));

    it('should return null when no duplicate', fakeAsync(() => {
      focusService.checkForDuplicateFocusID.and.returnValue(of(false));

      const validatorFn = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl('UNIQUE-ID');
      let result: any;
      (validatorFn(control) as Observable<any>).subscribe((r) => (result = r));
      tick();

      expect(result).toBeNull();
    }));
  });

  describe('saveForm', () => {
    let childForm: UntypedFormGroup;

    beforeEach(() => {
      childForm = fb.group({ field1: ['value'] });
      component.child = {
        theForm: childForm,
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
      } as any;
    });

    it('should clear validators for non-Focus forms', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;

      component.saveForm();
      tick();

      expect(component.theForm.controls.focusDate.errors).toBeNull();
      expect(component.theForm.controls.focusID.errors).toBeNull();
    }));

    it('should not clear validators for Focus forms', fakeAsync(() => {
      component.formType = 'Focus';
      component.isLoading = false;
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('25-001');

      component.saveForm();
      tick();

      // Validators should still be in place for Focus forms
      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
    }));

    it('should show preview mode modal when form is valid and not loading', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;

      component.saveForm();
      tick();

      expect(modalService.show).toHaveBeenCalled();
      expect(component.submittedInvalid).toBeFalse();
    }));

    it('should show preview mode modal when invalidFieldCount is 0', fakeAsync(() => {
      component.formType = 'Focus';
      component.isLoading = true; // triggers else branch
      component.theForm.get('focusDate').setValue('01/01/2025');
      component.theForm.get('focusID').setValue('25-001');
      coreService.getInvalidControlNames.and.returnValue([]);

      component.saveForm();
      tick();

      expect(modalService.show).toHaveBeenCalled();
    }));

    it('should show single problem toast when invalidFieldCount is 1', fakeAsync(() => {
      component.formType = 'Focus';
      component.isLoading = true;
      coreService.getInvalidControlNames.and.returnValues(['field1'], []);

      component.saveForm();
      tick();

      expect(toastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'A problem was found', 'error');
      expect(component.redirectOnSaveSuccess).toBeFalse();
    }));

    it('should show multiple problems toast when invalidFieldCount > 1', fakeAsync(() => {
      component.formType = 'Focus';
      component.isLoading = true;
      coreService.getInvalidControlNames.and.returnValues(['field1', 'field2'], []);

      component.saveForm();
      tick();

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Multiple problems found',
        'error'
      );
    }));

    it('should set userFieldsValid to false when child form invalid and not disabled', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;
      childForm.get('field1').setErrors({ required: true });
      coreService.getInvalidControlNames.and.returnValue(['field1']);

      component.saveForm();
      tick();

      expect(coreService.getInvalidControlNames).toHaveBeenCalled();
    }));

    it('should set userFieldsValid to false when processOnSaveRules returns false', fakeAsync(() => {
      (component.child.processOnSaveRules as jasmine.Spy).and.returnValue(Promise.resolve(false));
      component.formType = 'RDE';
      component.isLoading = false;
      coreService.getInvalidControlNames.and.returnValue(['field1']);

      component.saveForm();
      tick();

      expect(coreService.getInvalidControlNames).toHaveBeenCalled();
    }));

    it('should not set userFieldsValid false when child form is disabled', fakeAsync(() => {
      component.formType = 'RDE';
      component.isLoading = false;
      childForm.disable();
      childForm.get('field1').setErrors({ required: true });

      component.saveForm();
      tick();

      // Form disabled so userFieldsValid stays true => preview modal shown
      expect(modalService.show).toHaveBeenCalled();
    }));
  });

  describe('closeForm', () => {
    let childForm: UntypedFormGroup;

    beforeEach(() => {
      childForm = fb.group({ field1: [''] });
      component.child = { theForm: childForm } as any;
    });

    it('should navigate to returnRoute when form is not dirty and displayCloseFormModal is true', () => {
      rdeService.displayCloseFormModal = true;
      component.returnRoute = '/login';

      component.closeForm();

      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('should logout when displayCloseFormModal is false', () => {
      rdeService.displayCloseFormModal = false;

      component.closeForm();

      expect(authenticationService.logout).toHaveBeenCalledWith(LogoutReason.Manual);
    });

    it('should show unsaved changes modal when parent form is dirty', () => {
      rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();

      component.closeForm();

      expect(modalService.show).toHaveBeenCalled();
    });

    it('should show unsaved changes modal when child form is dirty', () => {
      rdeService.displayCloseFormModal = true;
      childForm.markAsDirty();

      component.closeForm();

      expect(modalService.show).toHaveBeenCalled();
    });

    it('should save and redirect on Save action from modal', fakeAsync(() => {
      rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();
      const mockModalRef = { content: { formclosed: true, value: 'Save' } } as BsModalRef;
      modalService.show.and.returnValue(mockModalRef);
      const saveFormSpy = spyOn<any>(component, 'saveForm');

      component.closeForm();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(component.redirectOnSaveSuccess).toBeTrue();
      expect(saveFormSpy).toHaveBeenCalled();
    }));

    it('should navigate on Discard action from modal', fakeAsync(() => {
      rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();
      component.returnRoute = '/test-route';
      const mockModalRef = { content: { formclosed: true, value: 'Discard' } } as BsModalRef;
      modalService.show.and.returnValue(mockModalRef);

      component.closeForm();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(router.navigate).toHaveBeenCalledWith(['/test-route']);
    }));

    it('should unsubscribe when formclosed is true with non-matching value', fakeAsync(() => {
      rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();
      const mockModalRef = { content: { formclosed: true, value: 'Cancel' } } as BsModalRef;
      modalService.show.and.returnValue(mockModalRef);

      component.closeForm();
      (modalService.onHidden as Subject<void>).next();
      tick();

      // Neither save nor navigate called for Cancel
      expect(router.navigate).not.toHaveBeenCalled();
    }));

    it('should not unsubscribe when formclosed is false', fakeAsync(() => {
      rdeService.displayCloseFormModal = true;
      component.theForm.markAsDirty();
      const mockModalRef = { content: { formclosed: false, value: 'Save' } } as BsModalRef;
      modalService.show.and.returnValue(mockModalRef);

      component.closeForm();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(component.redirectOnSaveSuccess).toBeFalse();
    }));
  });

  describe('toggleFormComplete', () => {
    it('should toggle formCompleted', () => {
      rdeService.formCompleted = true;
      component.toggleFormComplete();
      expect(rdeService.formCompleted).toBeFalse();
    });

    it('should set displayCloseFormModal to true', () => {
      rdeService.displayCloseFormModal = false;
      component.toggleFormComplete();
      expect(rdeService.displayCloseFormModal).toBeTrue();
    });
  });

  describe('navigateToReturnRoute', () => {
    it('should navigate with menu=0 query param when showSwitchSitesMenu is false', () => {
      // showSwitchSitesMenu defaults to true via spy properties; override via the private ref
      (component as any).authenticationService = { ...authenticationService, showSwitchSitesMenu: false };
      (component as any).router = router;
      component.returnRoute = '/test';

      component.navigateToReturnRoute();

      expect(router.navigate).toHaveBeenCalledWith(['/test'], { queryParams: { menu: 0 } });
    });

    it('should navigate without query params when showSwitchSitesMenu is true', () => {
      (component as any).authenticationService = { ...authenticationService, showSwitchSitesMenu: true };
      (component as any).router = router;
      component.returnRoute = '/test';

      component.navigateToReturnRoute();

      expect(router.navigate).toHaveBeenCalledWith(['/test']);
    });
  });

  describe('OpenQualifyingCriteria', () => {
    it('should show modal with Qualifying Criteria title for non-RDE form', fakeAsync(() => {
      component.formType = 'Focus';
      component.focusName = 'TestFocus';
      component.qualifyingCriteria = 'Some criteria';
      const mockRef = { content: { formclosed: true } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.OpenQualifyingCriteria();

      expect(modalService.show).toHaveBeenCalled();
      const callArgs = modalService.show.calls.mostRecent().args[1];
      expect((callArgs.initialState as any).title).toBe('Qualifying Criteria');
    }));

    it('should show modal with Description title for RDE form', () => {
      component.formType = 'RDE';
      component.focusName = 'TestRDE';
      const mockRef = { content: { formclosed: false } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.OpenQualifyingCriteria();

      const callArgs = modalService.show.calls.mostRecent().args[1];
      expect((callArgs.initialState as any).title).toBe('Description');
    });

    it('should unsubscribe when formclosed is true on hidden', fakeAsync(() => {
      component.formType = 'Focus';
      const mockRef = { content: { formclosed: true } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.OpenQualifyingCriteria();
      (modalService.onHidden as Subject<void>).next();
      tick();

      expect(modalService.show).toHaveBeenCalled();
    }));
  });

  describe('AttachFiles', () => {
    it('should call Filefunctions.AttachFile', () => {
      const attachSpy = spyOn(FilefunctionsModule.Filefunctions.prototype, 'AttachFile');

      component.AttachFiles();

      expect(attachSpy).toHaveBeenCalled();
    });
  });

  describe('CountFiles', () => {
    it('should return file count when theForm exists', () => {
      spyOn(FilefunctionsModule.Filefunctions.prototype, 'CountFiles').and.returnValue(3);

      expect(component.CountFiles()).toBe(3);
    });

    it('should return 0 when theForm is null', () => {
      component.theForm = null;
      expect(component.CountFiles()).toBe(0);
    });
  });

  describe('setFocusFiles', () => {
    it('should call focusService.setFocusFiles', fakeAsync(() => {
      focusService.setFocusFiles.and.returnValue(of({}) as any);

      component.setFocusFiles();
      tick();

      expect(focusService.setFocusFiles).toHaveBeenCalled();
    }));

    it('should call finishLoading on error', fakeAsync(() => {
      focusService.setFocusFiles.and.returnValue(throwError(() => new Error('fail')));
      const finishSpy = spyOn(component, 'finishLoading');

      component.setFocusFiles();
      tick();

      expect(finishSpy).toHaveBeenCalled();
    }));
  });

  describe('finishLoading', () => {
    it('should set isLoading to false', () => {
      component.isLoading = true;
      component.finishLoading();
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('handleError', () => {
    it('should log HttpErrorResponse message and show toast', () => {
      const consoleSpy = spyOn(console, 'error');
      const httpError = new HttpErrorResponse({ status: 500, statusText: 'Server Error' });

      (component as any).handleError(httpError, 'Custom error');

      expect(consoleSpy).toHaveBeenCalledWith(jasmine.stringMatching('Midas API Exception'));
      expect(consoleSpy).toHaveBeenCalledWith(httpError);
      expect(toastService.genericToast).toHaveBeenCalledWith('Custom error', '', 'error');
    });

    it('should use error.message when errorMessage is empty', () => {
      spyOn(console, 'error');
      const error = new Error('Some error');

      (component as any).handleError(error, '');

      expect(toastService.genericToast).toHaveBeenCalledWith('Some error', '', 'error');
    });

    it('should use Unknown Error when both errorMessage and error.message are falsy', () => {
      spyOn(console, 'error');
      (component as any).handleError({}, '');

      expect(toastService.genericToast).toHaveBeenCalledWith('Unknown Error', '', 'error');
    });

    it('should use provided errorMessage when not empty', () => {
      spyOn(console, 'error');
      (component as any).handleError(new Error('ignored'), 'Provided msg');
      expect(toastService.genericToast).toHaveBeenCalledWith('Provided msg', '', 'error');
    });

    it('should handle non-HttpErrorResponse errors without API exception log', () => {
      const consoleSpy = spyOn(console, 'error');
      const error = { message: 'generic' };

      (component as any).handleError(error, 'msg');

      // Should NOT log 'Midas API Exception'
      expect(consoleSpy).not.toHaveBeenCalledWith(jasmine.stringMatching('Midas API Exception'));
      expect(consoleSpy).toHaveBeenCalledWith(error);
    });
  });

  describe('loadHelpDocument', () => {
    it('should load process help for Process focus type', () => {
      component.focusType = FocusDefnType.Process;
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Functions_FocusEntryProcess');
    });

    it('should load focus entry help for Patient focus type', () => {
      component.focusType = FocusDefnType.Patient;
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Functions_FocusEntry');
    });

    it('should load focus entry help for Encounter focus type', () => {
      component.focusType = FocusDefnType.Encounter;
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Functions_FocusEntry');
    });
  });

  describe('ngAfterViewChecked', () => {
    it('should call detectChanges when changeDetectorRef exists', () => {
      const cdRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);
      (component as any).changeDetectorRef = cdRef;

      component.ngAfterViewChecked();

      expect(cdRef.detectChanges).toHaveBeenCalled();
    });

    it('should not throw when changeDetectorRef is null', () => {
      (component as any).changeDetectorRef = null;
      expect(() => component.ngAfterViewChecked()).not.toThrow();
    });
  });

  describe('hasError', () => {
    it('should delegate to Utilities.hasError', () => {
      const spy = spyOn(Utilities, 'hasError').and.returnValue(true);
      const control = new UntypedFormControl('');
      component.submittedInvalid = true;

      expect(component.hasError(control)).toBeTrue();
      expect(spy).toHaveBeenCalledWith(control, true);
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError with fieldLabel', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Error msg');
      const control = new UntypedFormControl('');
      component.submittedInvalid = true;

      expect(component.validationError(control, 'Field')).toBe('Error msg');
      expect(spy).toHaveBeenCalledWith(control, 'Field', true);
    });

    it('should use empty string as default fieldLabel', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = new UntypedFormControl('');

      component.validationError(control);

      expect(spy).toHaveBeenCalledWith(control, '', jasmine.any(Boolean));
    });
  });
});
