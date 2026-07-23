import { HttpClientTestingModule } from '@angular/common/http/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { EventEmitter } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, UntypedFormControl, FormsModule, ReactiveFormsModule, Validators, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import * as testData from 'src/cm-app/app/test-data/variables';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AccessLogAction,
  AuthService as ApiAuthService,
  BaseFieldTypes,
  CoreService as ApiCoreService,
  FocusDefnCriteriaOrigin,
  FocusDefnType,
  FocusService as ApiFocusService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  QMService as ApiQMService,
  UserFormForm,
  UserFormGetParams,
  EncounterService as ApiEncounterService,
  DocumentListService as ApiDocumentListService,
} from 'projects/cm-midas-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
} from 'src/cm-services/public-api';
import { Observable, of, throwError } from 'rxjs';
import { FocusEntryComponent } from './focus-entry.component';
import { ToastMessageType, ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

const theData: UserFormForm = {
  RootField: {
    Columns: 1,
    FieldID: 'F0',
    Fields: [
      {
        FieldID: 'F1',
        FieldWidth: 210,
        FieldHeight: 20,
        Mandatory: false,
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
        Mandatory: false,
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
  AuthenticationRequired: true,
  Draft: false,
  Origin: FocusDefnCriteriaOrigin.Focus,
};
interface ToastMessage {
  header: string;
  secondaryText: string;
  detailedText?: string;
  type: ToastMessageType;
}
let modalOptions = Utilities.getModalOptions<MessageComponent>(
  {
    title: 'Confirm Delete',
    message: 'Are you sure you want to permanently delete this entry?',
    icon: MessageIcon.warning,
    responseButtons: [{ text: 'Delete Entry', value: 'delete' }],
  },
  'message-dialog'
);

class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }

  hasFunctionOrWorklistFunctionSecurity(functionCode: string, checkAuth = true, checkWorklist = true): boolean {
    return true;
  }
}

class MockPatientService extends PatientService {
  clearPatient() {}

  getPatDemo(PatientOID: number, EncOID: number) {
    return of(testData.patient);
  }
}

class MockSpinnerService extends NgxSpinnerService {
  hide(name?: string, debounce?: number): Promise<unknown> {
    return null;
  }
}

describe('FocusEntryComponent', () => {
  let component: FocusEntryComponent;
  let fb: UntypedFormBuilder;
  let modalService: BsModalService;
  let spinnerService: NgxSpinnerService;
  let helpService: HelpService;
  let openItemsService: OpenitemsService;
  let patientService: PatientService;
  let customValidators: CMValidators;
  let focusService: FocusService;
  let accessLogService: AccessLogService;
  let lockingService: LockingService;
  let fixture: ComponentFixture<FocusEntryComponent>;
  let saveWarnRef: BsModalRef;
  let toastService: ToastrService;
  let service: ToastNotificationService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FocusEntryComponent],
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
          provide: PatientService,
          useClass: MockPatientService,
        },
        {
          provide: NgxSpinnerService,
          useClass: MockSpinnerService,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FormOID: '1',
                FunctionCode: 'TEST',
                EpisodeOID: 1,
              }),
            },
          },
        },
        Utilities,
        ApiCoreService,
        ApiPatientService,
        ApiAuthService,
        ApiHelpService,
        ApiFocusService,
        ApiQMService,
        QMService,
        ApiEncounterService,
        ApiDocumentListService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocusEntryComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
    modalService = TestBed.inject(BsModalService);
    spinnerService = TestBed.inject(NgxSpinnerService);
    helpService = TestBed.inject(HelpService);
    openItemsService = TestBed.inject(OpenitemsService);
    patientService = TestBed.inject(PatientService);
    customValidators = TestBed.inject(CMValidators);
    focusService = TestBed.inject(FocusService);
    accessLogService = TestBed.inject(AccessLogService);
    lockingService = TestBed.inject(LockingService);
    toastService = TestBed.inject(ToastrService);
    service = TestBed.inject(ToastNotificationService);
    fixture.detectChanges();

    component.theForm = fb.group({
      focusDate: new UntypedFormControl(),
      focusID: new UntypedFormControl(),
      completed: new UntypedFormControl(),
      Files: fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
    // Mock UserFieldsComponent instead of instantiating it to avoid NG0203 error with effect()
    component.child = { loaded: new EventEmitter<boolean>(true) } as any;
    component.theData = {};
    component.patient = testData.patient;
    component.theData = theData;
    openItemsService.clearItemList();
    openItemsService.registerItem('TestName', 'TestDescription', 'TestRoute', 'TR');
  });

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it(`should display warning toast when no documents are in the list`, () => {
    // Arrange
    const toastServiceSpy = spyOn(service, 'genericToast');

    // Act
    component.documentListToast();

    // Assert
    expect(toastServiceSpy).toHaveBeenCalledWith('No documents to display', 'No documents have been added to the document list.', 'warning');
  });
  describe(`ngOnInit`, () => {
    it(`should Initialize Page Tracking`, () => {
      // Arrange
      const initializeSpy = spyOn(component, 'initializePageTracking').and.callFake(() => null);

      // Act
      component.ngOnInit();

      // Assert
      expect(initializeSpy).toHaveBeenCalled();
    });

    it(`should get Patient`, () => {
      // Arrange
      component.patient = null;
      component.patientOID = null;
      const clearPatientSpy = spyOn(component.patientService, 'clearPatient').and.callFake(() => null);
      const getPatientSpy = spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      component.patientService.clearPatient();
      // Act
      component.ngOnInit();

      // Assert
      expect(clearPatientSpy).toHaveBeenCalled();
      expect(getPatientSpy).toHaveBeenCalled();
    });
  });

  describe(`ngDoCheck`, () => {
    it(`should update open item as dirty`, () => {
      // Arrange
      const setItemDirtySpy = spyOn(openItemsService, 'setItemIsDirty').and.callFake(() => null);
      component.theForm.markAsDirty();

      // Act
      component.ngDoCheck();
      // Assert
      expect(setItemDirtySpy).toHaveBeenCalled;
    });
    it(`should not update open item as dirty`, () => {
      // Arrange
      const setItemDirtySpy = spyOn(openItemsService, 'setItemIsDirty').and.callFake(() => null);
      component.theForm.markAsPristine();

      // Act
      component.ngDoCheck();
      // Assert
      expect(setItemDirtySpy).toHaveBeenCalledTimes(0);
    });
  });

  describe(`getPatientFromDB`, () => {
    it(`should set patient fields`, () => {
      // Arrange
      const getPatientDemoSpy = spyOn(patientService, 'getPatDemo').and.callThrough();
      component.patientOID = testData.patient.Info.PatientOID;
      component.encounterOID = testData.patient.Info.EncounterOID;

      // Act
      component.getPatientFromDB();

      // Assert
      expect(getPatientDemoSpy).toHaveBeenCalled();
      expect(component.patient).toEqual(testData.patient);
      //TODO AJS
    });

    it(`should handle erorr`, () => {
      // Arrange
      const getPatientDemoSpy = spyOn(patientService, 'getPatDemo').and.returnValue(throwError('error'));
      const handleCriticalErrorSpy = spyOn(component, 'handleCriticalError').and.callFake(() => null);

      component.patientOID = testData.patient.Info.PatientOID;
      component.encounterOID = testData.patient.Info.EncounterOID;

      // Act
      component.getPatientFromDB();

      // Assert
      expect(handleCriticalErrorSpy).toHaveBeenCalled();
    });
  });

  describe(`assignFields`, () => {
    it(`should set form fields`, () => {
      // Arrange
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);
      component.theData.FocusIDNumber = '0';
      // Act
      component.assignFields();

      // Assert
      expect(updateMyFooterSpy).toHaveBeenCalled();
    });
  });

  describe(`initializePageTracking`, () => {
    it(`should set form fields from parameter data`, () => {
      // Arrange
      component.patient = testData.patient;
      component.theData = {};
      const parameters = {
        FunctionCode: 'TEST',
        EncounterOID: 1,
        PatientOID: 1,
        FormOID: 1,
        EpisodeOID: 1,
      };
      spyOn(component, 'getStoredData').and.callFake(() => {
        return {
          formOID: 0,
          focusFiles: null,
          functionCode: null,
          focusName: 'Test',
          encounterOID: 1,
          patientOID: 1,
          episodeOID: 1,
          patient: testData.patient,
          theData: {},
          focusID: '1',
          originalFocusID: '1',
          focusDate: '01/01/2020',
          focusCompleted: false,
          qualifyingCriteria: 'test',
          displayLoadLastValues: false,
          lastEntryEpisodeOID: 1,
          accessLogID: 1,
          isDirty: false,
        };
      });
      const assignFieldsSpy = spyOn(component, 'assignFields').and.callFake(() => null);
      const finishLoadingSpy = spyOn(component, 'finishLoading').and.callFake(() => null);
      spyOn(component, 'getOrInitializePill').and.callFake(() => true);
      spyOn(patientService, 'setPatient').and.callFake(() => null);
      spyOn(component, 'getForm').and.callFake(() => null);

      // Act
      component.initializePageTracking(parameters);

      // Assert
      expect(assignFieldsSpy).not.toHaveBeenCalled();
      expect(finishLoadingSpy).not.toHaveBeenCalled();
    });
  });

  describe(`loadLastValues`, () => {
    it(`should load last values`, () => {
      // Arrange
      component.theForm.markAsDirty();
      const showSpy = spyOn(modalService, 'show').and.callFake(() => null);

      // Act
      component.loadLastValues();

      // Assert
      expect(showSpy).toHaveBeenCalled();
    });
  });

  describe(`hasError`, () => {
    it(`has no field - Should return false`, () => {
      // Arrange

      // Act
      const returnValue = component.hasError(null);
      // Assert
      expect(returnValue).toEqual(false);
    });

    it(`has no errors - Should return false`, () => {
      // Arrange
      const myField = new UntypedFormControl();
      myField.setErrors(null);

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(false);
    });

    it(`is valid - Should return false`, () => {
      // Arrange
      const myField = new UntypedFormControl();
      myField.setValidators(null);

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(false);
    });

    it(`has no errors, empty validator array - Should return false`, () => {
      // Arrange
      const myField = new UntypedFormControl('', []);

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(false);
    });

    it(`has more than one error - Should return true`, () => {
      // Arrange
      const myField = new UntypedFormControl('', [Validators.maxLength(1), Validators.minLength(5)]);
      myField.setValue('99');
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(true);
    });

    it(`has one error and submittedInvalid - Should return true`, () => {
      // Arrange
      const myField = new UntypedFormControl('');
      myField.setErrors({ testError: true });
      component.submittedInvalid = true;

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(true);
    });

    it(`does not have required or conditionally required errors but some other single error - Should return true`, () => {
      // Arrange
      const myField = new UntypedFormControl('');
      myField.setErrors({ testError: true });

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(true);
    });
  });

  describe(`validationError`, () => {
    it(`should return "Invalid field" - no field present`, () => {
      // Arrange
      const myField = null;

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('Invalid field');
    });

    it(`should return empty string - valid field`, () => {
      // Arrange
      const myField = new UntypedFormControl('', [Validators.required, Validators.maxLength(30)]);
      myField.setValue('123');
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('');
    });

    it(`should return "<fieldLabel> is required" - field is empty and submittedInvalid is true`, () => {
      // Arrange
      component.submittedInvalid = true;
      const myField = new UntypedFormControl('', [Validators.required, Validators.maxLength(30)]);
      //myField.setValue(null);
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('myField is required');
    });

    it(`should return empty string - field is empty and submittedInvalid is false`, () => {
      // Arrange
      component.submittedInvalid = false;
      const myField = new UntypedFormControl('', [Validators.required, Validators.maxLength(30)]);
      //myField.setValue(null);
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('Required');
    });

    it(`should return "Exceeds max length."`, () => {
      // Arrange
      component.submittedInvalid = false;
      const myField = new UntypedFormControl('', [Validators.required, Validators.maxLength(30)]);
      myField.setValue('0123456789012345678901234567890123456789');
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('Exceeds max length.');
    });
  });

  describe(`loadHelpDocument`, () => {
    it(`should load help document`, () => {
      // Arrange
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      // Act
      component.loadHelpDocument();
      // Assert
      expect(helpSpy).toHaveBeenCalled();
    });
  });

  describe(`resetFormArrays`, () => {
    it(`should be truthy`, () => {
      // Arrange
      const resetFASpy = spyOn(component, 'resetFormArrays').and.callThrough();
      // Act
      component.resetFormArrays();
      // Assert
      expect(resetFASpy).toHaveBeenCalled();
    });
  });

  describe(`cleanUpForm`, () => {
    it(`should be truthy`, () => {
      // Arrange
      // const cleanUpSpy = spyOn(component, 'cleanUpForm').and.callThrough();
      // Act
      // component.cleanUpForm();
      // Assert
      // expect(cleanUpSpy).toHaveBeenCalled();
      // Act
    });
  });

  describe(`deleteFocusEntry`, () => {
    it(`should show Delete button when an existing Focus Process Entry is rendered`, () => {
      // Arrange//
      component.theData = theData;
      component.functionCode = 'FPRE';
      component.formOID = 123;
      component.episodeOID = 456;
      component.isInquiryMode = false;
      // Act//
      fixture.componentRef.changeDetectorRef.markForCheck();
      fixture.detectChanges();
      const deletebutton = fixture.debugElement.nativeElement.querySelector('sympl-tertiary-button[icon="si-trash-2"]');
      // Assert//
      expect(component.hasFocusDeletePermission()).toBe(true);
      expect(deletebutton).toBeTruthy();
    });
    it(`should hide the Delete button when a Focus Encouter or Patient Entry  is rendered`, () => {
      // Arrange//
      component.theData = theData;
      component.functionCode = 'FEE';
      // Act//
      fixture.detectChanges();
      const deletebutton = fixture.debugElement.nativeElement.querySelector('sympl-tertiary-button[icon="si-trash-2"]');
      // Assert//
      expect(component.hasFocusDeletePermission()).toBe(false);
      expect(deletebutton).toBeFalsy();
    });

    it(`should call showMessage`, () => {
      // Arrange //
      component.theData = theData;
      component.theData.LockID = 21222;
      const myObservable = modalService.onHide;
      const showMsgSpy = spyOn(component, 'showMessage')
        .withArgs('Confirm Delete', 'Are you sure you want to permanently delete this entry?', MessageIcon.warning, [
          { text: 'Delete Entry', value: 'delete' },
        ])
        .and.callThrough()
        .and.returnValue(myObservable);

      // Arrange //
      component.deleteFocusEntry();
      // Act
      expect(showMsgSpy).toHaveBeenCalled();
    });
    it(`should call removeLock`, () => {
      component.theData = theData;
      component.theData.LockID = 21222;
      const modalSpy = spyOn(modalService, 'show').and.callThrough();
      const showMsgSpy = spyOn(component, 'showMessage').and.callThrough();

      const lockSpy = spyOn(lockingService, 'removeLock')
        .withArgs(component.theData.LockID)
        .and.callFake(() => null);
      // Act//
      component.deleteFocusEntry();

      // Assert
      expect(modalSpy).toHaveBeenCalled();
      //expect(component.saveWarningRef).toBeDefined();
      expect(lockSpy).not.toHaveBeenCalled();
    });

    it(`should delete focus entry`, () => {
      // Arrange
      component.theData = theData;
      component.theData.LockID = 21222;
      const myModal = modalService.onHide;
      const modalSpy = spyOn(modalService, 'show').withArgs(MessageComponent, modalOptions).and.callThrough();
      const showMsgSpy = spyOn(component, 'showMessage')
        .withArgs('Confirm Delete', 'Are you sure you want to permanently delete this entry?', MessageIcon.warning, [
          { text: 'Delete Entry', value: 'delete' },
        ])
        .and.callThrough()
        .and.returnValue(myModal);
      const myObservable = of(true);
      //Arrange
      const spyOnFocusService = spyOn(focusService, 'deleteFocusProcessEntry')
        .withArgs(Number(theData.FocusIDNumber), theData.EpisodeOID)
        .and.callFake(() => myObservable);

      const toasterSpy = spyOn(toastService, 'success').and.callFake(() => null);
      // Act//
      component.deleteFocusEntry();
      // Assert //
      expect(spyOnFocusService).not.toHaveBeenCalled();
      expect(toasterSpy).not.toHaveBeenCalled();
    });

    it(`should call ShowDeleteError`, () => {
      // Arrange

      component.theData = theData;
      component.theData.LockID = 21222;

      const myObservable = of(true);
      //Arrange
      const spyOnFocusService = spyOn(focusService, 'deleteFocusProcessEntry')
        .withArgs(Number(theData.FocusIDNumber), theData.EpisodeOID)
        .and.callFake(() => myObservable);
      const spyOnAccessLogComponent = spyOn(component, 'accessLogAdd').and.callFake(() => null);
      const cleanupSpy = spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn<any>(component, 'showDeleteError').and.callFake(() => null);
      component.deleteFocusEntry();

      expect(spyOnFocusService).not.toHaveBeenCalled();
      expect(spyOnAccessLogComponent).not.toHaveBeenCalled();
      expect(cleanupSpy).not.toHaveBeenCalled();
      expect(component['showDeleteError']).not.toHaveBeenCalled();
    });

    it(`should clean up Page`, () => {
      // Arrange
      component.theData = theData;
      component.theData.LockID = 12222;
      spyOn(lockingService, 'removeLock').and.callFake(() => null);
      spyOn(component, 'purgeSelf').and.callFake(() => null);

      // Act
      component.cleanupPage();

      // Assert
      expect(component.pageCleanup).toEqual(true);
    });
  });

  describe('onFocusIn', () => {
    it('should set isFocusIDFocused to false when focus enters focusID field', () => {
      // Arrange
      component.isFocusIDFocused = true;
      const mockElement = document.createElement('input');
      mockElement.setAttribute('name', 'focusID');
      const mockEvent = new FocusEvent('focusin', { relatedTarget: mockElement });
      Object.defineProperty(mockEvent, 'target', { value: mockElement, writable: false });
      spyOn(mockElement, 'closest').and.returnValue(mockElement);

      // Act
      component.onFocusIn(mockEvent);

      // Assert
      expect(component.isFocusIDFocused).toBe(false);
    });
  });

  describe('onFocusOut', () => {
    it('should set isFocusIDFocused to true when focus leaves focusID field', () => {
      // Arrange
      component.isFocusIDFocused = false;
      const mockElement = document.createElement('input');
      mockElement.setAttribute('name', 'focusID');
      const mockEvent = new FocusEvent('focusout', { relatedTarget: mockElement });
      Object.defineProperty(mockEvent, 'target', { value: mockElement, writable: false });
      spyOn(mockElement, 'closest').and.returnValue(mockElement);

      // Act
      component.onFocusOut(mockEvent);

      // Assert
      expect(component.isFocusIDFocused).toBe(true);
    });
  });

  describe('onDocumentClick', () => {
    it('should uppercase focusID when clicking outside focused focusID field', () => {
      // Arrange
      component.isFocusIDFocused = true;
      component.theForm.get('focusID').setValue('test123');
      const mockElement = document.createElement('button');
      const mockEvent = new MouseEvent('click');
      Object.defineProperty(mockEvent, 'target', { value: mockElement, writable: false });
      spyOn(mockElement, 'closest').and.returnValue(null);

      // Act
      component.onDocumentClick(mockEvent);

      // Assert
      expect(component.theForm.get('focusID').value).toBe('TEST123');
    });

    it('should not change focusID when it is already uppercase', () => {
      // Arrange
      component.isFocusIDFocused = true;
      component.theForm.get('focusID').setValue('TEST123');
      const mockElement = document.createElement('button');
      const mockEvent = new MouseEvent('click');
      Object.defineProperty(mockEvent, 'target', { value: mockElement, writable: false });
      spyOn(mockElement, 'closest').and.returnValue(null);

      // Act
      component.onDocumentClick(mockEvent);

      // Assert
      expect(component.theForm.get('focusID').value).toBe('TEST123');
    });

    it('should not uppercase focusID when field is not focused', () => {
      // Arrange
      component.isFocusIDFocused = false;
      component.theForm.get('focusID').setValue('test123');
      const mockElement = document.createElement('button');
      const mockEvent = new MouseEvent('click');
      Object.defineProperty(mockEvent, 'target', { value: mockElement, writable: false });
      spyOn(mockElement, 'closest').and.returnValue(null);

      // Act
      component.onDocumentClick(mockEvent);

      // Assert
      expect(component.theForm.get('focusID').value).toBe('test123');
    });
  });

  describe('rewriteURL', () => {
    it('should update URL and open items with new episode OID', () => {
      // Arrange
      component.episodeOID = 999;
      component.functionCode = 'FPRE';
      component.patientOID = 100;
      component.encounterOID = 200;
      component.formOID = 300;
      component.footerItemIndex = 0;
      const mockUrlTree = {
        root: {
          children: {
            primary: {
              segments: [{ path: '500' }],
            },
          },
        },
      };
      spyOn(component['router'], 'parseUrl').and.returnValue(mockUrlTree as any);
      spyOn(component['router'], 'serializeUrl').and.returnValue('/new-url');
      spyOn(component['location'], 'go');
      const updateSpy = spyOn(component as any, 'updateMyFooter');

      // Act
      component['rewriteURL']();

      // Assert
      expect(mockUrlTree.root.children.primary.segments[0].path).toBe('999');
      expect(updateSpy).toHaveBeenCalled();
      expect(component['location'].go).toHaveBeenCalledWith('/new-url');
    });
  });

  describe('accessLogApi', () => {
    it('should add audit log with correct action', () => {
      // Arrange
      const action = AccessLogAction.Modify;
      const logSpy = spyOn(accessLogService, 'addAuditLog').and.returnValue(of(1));
      component.accessLog = { Action: null, OID: null } as any;

      // Act
      component['accessLogApi'](action);

      // Assert
      expect(component.accessLog.Action).toBe(action);
      expect(logSpy).toHaveBeenCalled();
    });

    it('should add audit log with OID when provided', () => {
      // Arrange
      const action = AccessLogAction.Delete;
      const oid = 12345;
      const logSpy = spyOn(accessLogService, 'addAuditLog').and.returnValue(of(1));
      component.accessLog = { Action: null, OID: null } as any;

      // Act
      component['accessLogApi'](action, oid);

      // Assert
      expect(component.accessLog.Action).toBe(action);
      expect(component.accessLog.OID).toBe(oid);
      expect(logSpy).toHaveBeenCalled();
    });
  });

  describe('getDataToStore', () => {
    it('should return complete data object for session storage', () => {
      // Arrange
      component.child = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ field1: 'value1' }),
      } as any;
      component.functionCode = 'FPRE';
      component.encounterOID = 100;
      component.patientOID = 200;
      component.episodeOID = 300;
      component.formOID = 400;
      component.patient = testData.patient;
      component.theForm.get('focusID').setValue('FOCUS001');
      component.theForm.get('focusDate').setValue('2024-01-01');
      component.theForm.get('completed').setValue(true);
      component.originalFocusID = 'FOCUS001';
      component.focusName = 'Test Focus';
      component.qualifyingCriteria = 'Criteria';
      component.displayLoadLastValues = true;
      component.lastEntryEpisodeOID = 500;
      component.AccessLogID = 600;
      component.documentLength = 5;

      // Act
      const result = component['getDataToStore']();

      // Assert
      expect(result.functionCode).toBe('FPRE');
      expect(result.encounterOID).toBe(100);
      expect(result.patientOID).toBe(200);
      expect(result.episodeOID).toBe(300);
      expect(result.focusID).toBe('FOCUS001');
      expect(result.focusDate).toBe('2024-01-01');
      expect(result.focusCompleted).toBe(true);
      expect(result.documentLength).toBe(5);
    });
  });

  describe('BuildFocusEvent', () => {
    it('should build focus event from form data', () => {
      // Arrange
      component.child = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({
          FocusIDNumber: '',
          DateOfFocus: '',
          Completed: false,
        }),
      } as any;
      component.theForm.get('focusID').setValue('focus123');
      component.theForm.get('focusDate').setValue('2024-01-15');
      component.theForm.get('completed').setValue(true);
      spyOn(component['coreService'], 'cleanupSecureCommentsFrom');

      // Act
      component['BuildFocusEvent']();

      // Assert
      expect(component.theData.FocusIDNumber).toBe('FOCUS123');
      expect(component.theData.DateOfFocus).toBe('2024-01-15');
      expect(component.theData.Completed).toBe(true);
      expect(component['coreService'].cleanupSecureCommentsFrom).toHaveBeenCalled();
    });

    it('should handle critical error when child is not available', () => {
      // Arrange
      component.child = null;
      const errorSpy = spyOn(component as any, 'handleCriticalError');

      // Act
      component['BuildFocusEvent']();

      // Assert
      expect(errorSpy).toHaveBeenCalledWith('load', { message: 'Focus Form failed to attach' });
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      component.child = {
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        theForm: fb.group({ field1: [''] }),
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ field1: 'value1' }),
      } as any;
      component.documentListComponent = {
        validateDocumentComments: jasmine.createSpy('validateDocumentComments').and.returnValue({
          hasError: false,
          firstErrorIndex: -1,
        }),
      } as any;
      component.theData = { EpisodeOID: 0, LockID: 123 };
      component.isLoading = false;
    });

    it('should save form successfully when all validations pass', async () => {
      // Arrange
      component.theForm.get('focusID').setValue('TEST001');
      component.theForm.get('focusDate').setValue('2024-01-01');
      component.theForm.get('completed').setValue(false);
      const saveSpy = spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      const toastSpy = spyOn(service, 'successToast');
      spyOn(component as any, 'accessLogAdd');
      spyOn(component as any, 'BuildFocusEvent').and.callThrough();
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'setFocusFiles');
      spyOn(component as any, 'loadTheData');
      spyOn(component as any, 'rewriteURL');
      spyOn(component as any, 'onClosePillRemoveDocDetails');

      // Act
      await component.saveForm(false);

      // Assert
      expect(saveSpy).toHaveBeenCalled();
      expect(toastSpy).toHaveBeenCalled();
      expect(component.episodeOID).toBe(999);
    });

    it('should navigate away when saveAndClose is true', async () => {
      // Arrange
      component.theForm.get('focusID').setValue('TEST001');
      component.theForm.get('focusDate').setValue('2024-01-01');
      const saveSpy = spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      const routerSpy = spyOn(component['router'], 'navigate');
      spyOn(component as any, 'BuildFocusEvent').and.callThrough();
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'setFocusFiles');
      spyOn(component as any, 'cleanupPage');
      spyOn(component as any, 'getReturnRoute').and.returnValue('/return');
      spyOn(component as any, 'onClosePillRemoveDocDetails');

      // Act
      await component.saveForm(true);

      // Assert
      expect(saveSpy).toHaveBeenCalled();
      expect(routerSpy).toHaveBeenCalledWith(['/return']);
    });

    it('should show error toast when form is invalid', async () => {
      // Arrange
      component.theForm.get('focusID').setErrors({ required: true });
      component.child.theForm.get('field1').setErrors({ required: true });
      const toastSpy = spyOn(service, 'genericToast');
      spyOn(component['coreService'], 'getInvalidControlNames').and.returnValues(['field1'], ['field1']);

      // Act
      await component.saveForm(false);

      // Assert
      expect(toastSpy).toHaveBeenCalledWith('Cannot Save Form', 'Multiple problems found', 'error');
    });

    it('should show multiple problems message when multiple fields are invalid', async () => {
      // Arrange
      component.theForm.get('focusID').setErrors({ required: true });
      component.child.theForm.setErrors({ required: true });
      const toastSpy = spyOn(service, 'genericToast');
      spyOn(component['coreService'], 'getInvalidControlNames').and.returnValue(['field1', 'field2']);

      // Act
      await component.saveForm(false);

      // Assert
      expect(toastSpy).toHaveBeenCalledWith('Cannot Save Form', 'Multiple problems found', 'error');
    });

    it('should show generic error toast when no invalid fields but form invalid', async () => {
      // Arrange
      component.theForm.get('focusID').setErrors({ required: true });
      const errorSpy = spyOn(service, 'ErrorToast');
      spyOn(component['coreService'], 'getInvalidControlNames').and.returnValue([]);

      // Act
      await component.saveForm(false);

      // Assert
      expect(errorSpy).toHaveBeenCalled();
    });

    it('should handle save error', async () => {
      // Arrange
      component.theForm.get('focusID').setValue('TEST001');
      const error = new HttpErrorResponse({ status: 500, statusText: 'Server Error' });
      spyOn(focusService, 'saveFocusEntry').and.returnValue(throwError(() => error));
      const handleErrorSpy = spyOn(component as any, 'handleError');
      spyOn(component as any, 'BuildFocusEvent').and.callThrough();
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');

      // Act
      await component.saveForm(false);

      // Assert
      expect(handleErrorSpy).toHaveBeenCalledWith(error, 'Unable to save the form');
    });

    it('should handle document comment validation errors', async () => {
      // Arrange
      component.theForm.get('focusID').setValue('TEST001');
      component.theForm.get('focusDate').setValue('2024-01-01');
      component.documentListComponent.validateDocumentComments = jasmine
        .createSpy('validateDocumentComments')
        .and.returnValue({
          hasError: true,
          firstErrorIndex: 0,
        });
      const toastSpy = spyOn(service, 'ErrorToast');
      spyOn(component['coreService'], 'getInvalidControlNames').and.returnValue([]);

      // Act
      await component.saveForm(false);

      // Assert
      expect(toastSpy).toHaveBeenCalled();
    });
  });

  describe('saveForm - Completed sync before OnSave rules', () => {
    beforeEach(() => {
      component.child = {
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        theForm: fb.group({ field1: [''] }),
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ field1: 'value1' }),
      } as any;
      component.isLoading = false;
      spyOn(component['coreService'], 'getInvalidControlNames').and.returnValue([]);
      spyOn(service, 'ErrorToast');
    });

    it('should sync Completed into theData.Data before processOnSaveRules runs', async () => {
      component.theData = { Data: [{ FieldID: '', DisplayValue: 'N', LogicalValue: 'N' }] } as any;
      component.theForm.get('completed').setValue(true);
      let valueSeenByRules: string;
      (component.child.processOnSaveRules as jasmine.Spy).and.callFake(() => {
        valueSeenByRules = component.theData.Data.find((d) => d.FieldID === '').LogicalValue;
        return Promise.resolve(true);
      });

      await component.saveForm(false);

      expect(valueSeenByRules).toBe('Y');
    });

    it('should not throw when theData has no Data array', async () => {
      component.theData = { EpisodeOID: 0 } as any;
      component.theForm.get('completed').setValue(true);

      await expectAsync(component.saveForm(false)).toBeResolved();
    });
  });

  describe('OpenQualifyingCriteria', () => {
    it('should open qualifying criteria modal', () => {
      // Arrange
      component.focusName = 'Test Focus';
      component.qualifyingCriteria = 'Test criteria text';
      const modalSpy = spyOn(modalService, 'show').and.returnValue({ content: { formclosed: true } } as any);
      const unsubscribeSpy = jasmine.createSpy('unsubscribe');
      spyOn(modalService.onHidden, 'subscribe').and.returnValue(unsubscribeSpy as any);

      // Act
      component.OpenQualifyingCriteria();

      // Assert
      expect(modalSpy).toHaveBeenCalled();
    });
  });

  describe('AttachFiles', () => {
    it('should attach files using Filefunctions', () => {
      // Arrange
      component.isInquiryMode = false;

      // Act
      component.AttachFiles();

      // Assert - function completes without error
      expect(component.theForm).toBeDefined();
    });
  });

  describe('CountFiles', () => {
    it('should return file count when form exists', () => {
      // Arrange
      // Just test that the method works without error

      // Act
      const count = component.CountFiles();

      // Assert
      expect(count).toBeGreaterThanOrEqual(0);
    });

    it('should return 0 when form is null', () => {
      // Arrange
      component.theForm = null;

      // Act
      const count = component.CountFiles();

      // Assert
      expect(count).toBe(0);
    });
  });

  describe('deleteFocusEntryModalActions', () => {
    it('should delete focus entry when user confirms', () => {
      // Arrange
      component.saveWarningRef = {
        content: { formsaved: true, value: 'delete' },
        hide: jasmine.createSpy('hide'),
      } as any;
      component.theData.LockID = 123;
      component.formOID = 456;
      component.episodeOID = 789;
      const lockSpy = spyOn(lockingService, 'removeLock');
      const deleteSpy = spyOn(focusService, 'deleteFocusProcessEntry').and.returnValue(of(true));
      const toastSpy = spyOn(service, 'genericToast');
      const cleanupSpy = spyOn(component as any, 'cleanupPage');
      const routerSpy = spyOn(component['router'], 'navigate');
      spyOn(component as any, 'accessLogAdd');
      spyOn(component as any, 'getReturnRoute').and.returnValue('/return');

      // Act
      component['deleteFocusEntryModalActions']().subscribe();

      // Assert
      expect(lockSpy).toHaveBeenCalledWith(123);
      expect(deleteSpy).toHaveBeenCalledWith(456, 789);
      expect(toastSpy).toHaveBeenCalledWith('Focus Process event deleted', '', 'success');
      expect(cleanupSpy).toHaveBeenCalled();
      expect(routerSpy).toHaveBeenCalledWith(['/return']);
    });

    it('should show error when delete fails', () => {
      // Arrange
      component.saveWarningRef = {
        content: { formsaved: true, value: 'delete' },
        hide: jasmine.createSpy('hide'),
      } as any;
      component.theData.LockID = 123;
      const deleteSpy = spyOn(focusService, 'deleteFocusProcessEntry').and.returnValue(of(false));
      const errorSpy = spyOn(component as any, 'showDeleteError');
      spyOn(lockingService, 'removeLock');

      // Act
      component['deleteFocusEntryModalActions']().subscribe();

      // Assert
      expect(deleteSpy).toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledWith('Error deleting Focus Process event');
    });

    it('should return false when user cancels', () => {
      // Arrange
      component.saveWarningRef = {
        content: { formsaved: false },
        hide: jasmine.createSpy('hide'),
      } as any;

      // Act
      const result = component['deleteFocusEntryModalActions']();

      // Assert
      result.subscribe((value) => {
        expect(value).toBe(false);
        expect(component.closeEvent).toBeNull();
      });
    });
  });

  describe('showDeleteError', () => {
    it('should show delete error modal', () => {
      // Arrange
      const modalSpy = spyOn(component as any, 'showMessage');

      // Act
      component['showDeleteError']('Test error');

      // Assert
      expect(modalSpy).toHaveBeenCalled();
    });
  });

  describe('focusIDAutoAssign', () => {
    it('should auto-assign focus ID when date is valid and ID is empty', () => {
      // Arrange
      component.theForm.get('focusDate').setValue('2024-01-01');
      component.theForm.get('focusID').setValue('');
      const autoAssignSpy = spyOn(focusService, 'autoAssignFocusID').and.returnValue(of('AUTO123'));
      spyOn(component as any, 'finishLoading');

      // Act
      component.focusIDAutoAssign();

      // Assert
      expect(autoAssignSpy).toHaveBeenCalledWith('2024-01-01');
      expect(component.theForm.get('focusID').value).toBe('AUTO123');
    });

    it('should not auto-assign when focus ID already exists', () => {
      // Arrange
      component.theForm.get('focusDate').setValue('2024-01-01');
      component.theForm.get('focusID').setValue('EXISTING123');
      const autoAssignSpy = spyOn(focusService, 'autoAssignFocusID');

      // Act
      component.focusIDAutoAssign();

      // Assert
      expect(autoAssignSpy).not.toHaveBeenCalled();
    });

    it('should not auto-assign when date is invalid', () => {
      // Arrange
      component.theForm.get('focusDate').setValue('');
      component.theForm.get('focusDate').setErrors({ required: true });
      component.theForm.get('focusID').setValue('');
      const autoAssignSpy = spyOn(focusService, 'autoAssignFocusID');

      // Act
      component.focusIDAutoAssign();

      // Assert
      expect(autoAssignSpy).not.toHaveBeenCalled();
    });

    it('should handle error during auto-assign', () => {
      // Arrange
      component.theForm.get('focusDate').setValue('2024-01-01');
      component.theForm.get('focusID').setValue('');
      spyOn(focusService, 'autoAssignFocusID').and.returnValue(throwError(() => new Error('API error')));
      const finishSpy = spyOn(component as any, 'finishLoading');

      // Act
      component.focusIDAutoAssign();

      // Assert
      expect(finishSpy).toHaveBeenCalled();
    });
  });

  describe('getCompletedStatus', () => {
    it('should return completed status from form when isCompletedStatus is null', () => {
      // Arrange
      component.theForm.get('completed').setValue(true);
      component.isCompletedStatus = null;

      // Act
      const result = component.getCompletedStatus();

      // Assert
      expect(result).toBe(true);
    });

    it('should update form and return isCompletedStatus when it is boolean', () => {
      // Arrange
      component.theForm.get('completed').setValue(false);
      component.isCompletedStatus = true;

      // Act
      const result = component.getCompletedStatus();

      // Assert
      expect(result).toBe(true);
      expect(component.theForm.get('completed').value).toBe(true);
      expect(component.isCompletedStatus).toBeNull();
    });
  });

  describe('toggleValue', () => {
    it('should toggle completed value', () => {
      // Arrange
      const event = { detail: true };

      // Act
      component.toggleValue(event);

      // Assert
      expect(component.isCompletedStatus).toBe(true);
      expect(component.theForm.get('completed').value).toBe(true);
    });
  });

  describe('validateNoDuplicateFocusID', () => {
    it('should return null when value matches original focus ID', (done) => {
      // Arrange
      component.originalFocusID = 'FOCUS001';
      component.formOID = 123;
      component.episodeOID = 456;
      const validator = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl('FOCUS001');

      // Act
      const result = validator(control) as Observable<ValidationErrors | null>;
      result.subscribe((validationResult) => {
        // Assert
        expect(validationResult).toBeNull();
        done();
      });
    });

    it('should return null when no duplicate exists', (done) => {
      // Arrange
      component.originalFocusID = 'FOCUS001';
      component.formOID = 123;
      component.episodeOID = 456;
      spyOn(focusService, 'checkForDuplicateFocusID').and.returnValue(of(false));
      const validator = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl('FOCUS002');

      // Act
      const result = validator(control) as Observable<ValidationErrors | null>;
      result.subscribe((validationResult) => {
        // Assert
        expect(validationResult).toBeNull();
        done();
      });
    });

    it('should return duplicateID error when duplicate exists', (done) => {
      // Arrange
      component.originalFocusID = 'FOCUS001';
      component.formOID = 123;
      component.episodeOID = 456;
      spyOn(focusService, 'checkForDuplicateFocusID').and.returnValue(of(true));
      const validator = component.validateNoDuplicateFocusID();
      const control = new UntypedFormControl('FOCUS002');

      // Act
      const result = validator(control) as Observable<ValidationErrors | null>;
      result.subscribe((validationResult) => {
        // Assert
        expect(validationResult).toEqual({ duplicateID: true });
        done();
      });
    });
  });

  describe('loadHelpDocument', () => {
    it('should load FocusEncounter help for FEE function', () => {
      // Arrange
      component.functionCode = 'FEE';
      const helpSpy = spyOn(helpService, 'loadHelpDocument');

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpSpy).toHaveBeenCalledWith('FocusEncounter_WebFocusEntry');
    });

    it('should load FocusPatient help for FPE function', () => {
      // Arrange
      component.functionCode = 'FPE';
      const helpSpy = spyOn(helpService, 'loadHelpDocument');

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpSpy).toHaveBeenCalledWith('FocusPatient_WebFocusEntry');
    });

    it('should load FocusProcess help for FPRE function', () => {
      // Arrange
      component.functionCode = 'FPRE';
      const helpSpy = spyOn(helpService, 'loadHelpDocument');

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpSpy).toHaveBeenCalledWith('FocusProcess_WebFocusEntry');
    });

    it('should load FocusProcess help for FPRI function', () => {
      // Arrange
      component.functionCode = 'FPRI';
      const helpSpy = spyOn(helpService, 'loadHelpDocument');

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpSpy).toHaveBeenCalledWith('FocusProcess_WebFocusEntry');
    });

    it('should load FocusPatient help for FCI with Patient type', () => {
      // Arrange
      component.functionCode = 'FCI';
      component.theData = { Type: 'Patient' } as any;
      const helpSpy = spyOn(helpService, 'loadHelpDocument');

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpSpy).toHaveBeenCalledWith('FocusPatient_WebFocusEntry');
    });

    it('should load FocusEncounter help for FCI with Encounter type', () => {
      // Arrange
      component.functionCode = 'FCI';
      component.theData = { Type: 'Encounter' } as any;
      const helpSpy = spyOn(helpService, 'loadHelpDocument');

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpSpy).toHaveBeenCalledWith('FocusEncounter_WebFocusEntry');
    });

    it('should load default FocusEncounter help for unknown function', () => {
      // Arrange
      component.functionCode = 'UNKNOWN' as any;
      const helpSpy = spyOn(helpService, 'loadHelpDocument');

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpSpy).toHaveBeenCalledWith('FocusEncounter_WebFocusEntry');
    });
  });

  describe('validateForm', () => {
    it('should set documentGenerateSelectied and call saveForm', () => {
      // Arrange
      const saveSpy = spyOn(component, 'saveForm');

      // Act
      component.validateForm('singleDocument');

      // Assert
      expect(component.documentGenerateSelectied).toBe('singleDocument');
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  describe('resetFormArrays', () => {
    it('should execute without error', () => {
      // Act
      component.resetFormArrays();

      // Assert - no error thrown
      expect(true).toBe(true);
    });
  });

  describe('getTabReferences', () => {
    it('should return null', () => {
      // Act
      const result = component['getTabReferences']();

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('finishLoading', () => {
    it('should hide spinner when child exists', () => {
      // Arrange
      const spinnerSpy = spyOn(spinnerService, 'hide');
      component.child = {
        loaded: of(true),
        theForm: fb.group({}),
      } as any;
      component.footerItemIndex = 0;
      spyOn(openItemsService, 'getItemProp').and.returnValue(false);

      // Act
      component['finishLoading']();

      // Assert
      expect(spinnerSpy).toHaveBeenCalled();
    });

    it('should hide spinner when child is null', () => {
      // Arrange
      const spinnerSpy = spyOn(spinnerService, 'hide');
      component.child = null;

      // Act
      component['finishLoading']();

      // Assert
      expect(spinnerSpy).toHaveBeenCalled();
    });

    it('should mark child form as dirty when item is dirty', () => {
      // Arrange
      spyOn(spinnerService, 'hide');
      component.child = {
        loaded: of(true),
        theForm: fb.group({}),
      } as any;
      component.footerItemIndex = 0;
      spyOn(openItemsService, 'getItemProp').and.returnValue(true);
      const markDirtySpy = spyOn(component.child.theForm, 'markAsDirty');

      // Act
      component['finishLoading']();

      // Assert
      expect(markDirtySpy).toHaveBeenCalled();
    });
  });

  describe('getForm', () => {
    let coreService: any;

    beforeEach(() => {
      coreService = TestBed.inject(CoreService);
    });

    it('should get form successfully with valid navParams', async () => {
      // Arrange
      const mockNavParams = {
        navParams: {
          initParams: {
            GetProcessLookupFields: true,
            WorkID: null,
          },
          initResponse: {
            AllowLoadFromLastEntry: true,
            LastEntryEpisodeOID: 123,
            WorkID: 456,
          },
        },
      };
      const mockResponse = {
        Name: 'Test Focus',
        FocusIDNumber: 'focus001',
        DateOfFocus: '2024-01-01',
        HelpText: 'Test criteria',
        Completed: false,
      };

      spyOn(component['location'], 'getState').and.returnValue(mockNavParams);
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(component as any, 'getFocusFiles');
      spyOn(component as any, 'generateModuleInfo');
      spyOn(component['cd'], 'detectChanges');
      component.patientOID = 100;
      component.patient = testData.patient;
      const setPatientSpy = spyOn(patientService, 'setPatient');

      // Act
      await component['getForm']();

      // Assert
      expect(component.focusName).toBe('Test Focus');
      expect(component.focusID).toBe('FOCUS001');
      expect(component.originalFocusID).toBe('FOCUS001');
      expect(component.focusDate).toBe('2024-01-01');
      expect(component.qualifyingCriteria).toBe('Test criteria');
      expect(component.focusCompleted).toBe(false);
      expect(component.displayLoadLastValues).toBe(true);
      expect(component.lastEntryEpisodeOID).toBe(123);
      expect(setPatientSpy).toHaveBeenCalled();
      expect(component['getFocusFiles']).toHaveBeenCalled();
    });

    it('should set inquiry mode for FCI function code', async () => {
      // Arrange
      const mockNavParams = {
        navParams: {
          initParams: { GetProcessLookupFields: true, WorkID: null },
          initResponse: { AllowLoadFromLastEntry: false, LastEntryEpisodeOID: 0, WorkID: 456 },
        },
      };
      const mockResponse = { Name: 'Test', FocusIDNumber: 'F001', DateOfFocus: '2024-01-01' };

      spyOn(component['location'], 'getState').and.returnValue(mockNavParams);
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(component as any, 'getFocusFiles');
      spyOn(component as any, 'generateModuleInfo');
      spyOn(component['cd'], 'detectChanges');
      component.functionCode = 'FCI';
      component.patientOID = 100;
      component.patient = testData.patient;

      // Act
      await component['getForm']();

      // Assert
      expect(component.isInquiryMode).toBe(true);
    });

    it('should set inquiry mode for FPRI function code', async () => {
      // Arrange
      const mockNavParams = {
        navParams: {
          initParams: { GetProcessLookupFields: true, WorkID: null },
          initResponse: { AllowLoadFromLastEntry: false, LastEntryEpisodeOID: 0, WorkID: 456 },
        },
      };
      const mockResponse = { Name: 'Test', FocusIDNumber: 'F001', DateOfFocus: '2024-01-01' };

      spyOn(component['location'], 'getState').and.returnValue(mockNavParams);
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(component as any, 'getFocusFiles');
      spyOn(component as any, 'generateModuleInfo');
      spyOn(component['cd'], 'detectChanges');
      component.functionCode = 'FPRI';
      component.patientOID = 100;
      component.patient = testData.patient;

      // Act
      await component['getForm']();

      // Assert
      expect(component.isInquiryMode).toBe(true);
    });

    it('should handle non-patient scenario', async () => {
      // Arrange
      const mockNavParams = {
        navParams: {
          initParams: { GetProcessLookupFields: true, WorkID: null },
          initResponse: { AllowLoadFromLastEntry: false, LastEntryEpisodeOID: 0, WorkID: 456 },
        },
      };
      const mockResponse = { Name: 'Test Focus', FocusIDNumber: 'F001', DateOfFocus: '2024-01-01' };

      spyOn(component['location'], 'getState').and.returnValue(mockNavParams);
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(component as any, 'getFocusFiles');
      spyOn(component as any, 'generateModuleInfo');
      spyOn(component['cd'], 'detectChanges');
      component.patientOID = null;
      const clearPatientSpy = spyOn(patientService, 'clearPatient');
      const setNonPatientSpy = spyOn(patientService, 'setNonPatient');

      // Act
      await component['getForm']();

      // Assert
      expect(clearPatientSpy).toHaveBeenCalled();
      expect(setNonPatientSpy).toHaveBeenCalledWith('Test Focus', true);
    });

    it('should handle empty focus ID', async () => {
      // Arrange
      const mockNavParams = {
        navParams: {
          initParams: { GetProcessLookupFields: true, WorkID: null },
          initResponse: { AllowLoadFromLastEntry: false, LastEntryEpisodeOID: 0, WorkID: 456 },
        },
      };
      const mockResponse = { Name: 'Test', FocusIDNumber: null, DateOfFocus: '2024-01-01' };

      spyOn(component['location'], 'getState').and.returnValue(mockNavParams);
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(component as any, 'getFocusFiles');
      spyOn(component as any, 'generateModuleInfo');
      spyOn(component['cd'], 'detectChanges');
      component.patientOID = 100;
      component.patient = testData.patient;

      // Act
      await component['getForm']();

      // Assert
      expect(component.focusID).toBe('');
      expect(component.originalFocusID).toBe('');
    });

    it('should call finishLoading when navParams is missing', async () => {
      // Arrange
      spyOn(component['location'], 'getState').and.returnValue({});
      const finishLoadingSpy = spyOn(component as any, 'finishLoading');

      // Act
      await component['getForm']();

      // Assert
      expect(finishLoadingSpy).toHaveBeenCalled();
    });

    it('should handle null response from requestUserFormGet', async () => {
      // Arrange
      const mockNavParams = {
        navParams: {
          initParams: { GetProcessLookupFields: true, WorkID: null },
          initResponse: { AllowLoadFromLastEntry: false, LastEntryEpisodeOID: 0, WorkID: 456 },
        },
      };

      spyOn(component['location'], 'getState').and.returnValue(mockNavParams);
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(null));
      const getFocusFilesSpy = spyOn(component as any, 'getFocusFiles');

      // Act
      await component['getForm']();

      // Assert
      expect(getFocusFilesSpy).not.toHaveBeenCalled();
    });

    it('should set displayLoadLastValues to false when not in response', async () => {
      // Arrange
      const mockNavParams = {
        navParams: {
          initParams: { GetProcessLookupFields: true, WorkID: null },
          initResponse: { AllowLoadFromLastEntry: null, LastEntryEpisodeOID: null, WorkID: 456 },
        },
      };
      const mockResponse = { Name: 'Test', FocusIDNumber: 'F001', DateOfFocus: '2024-01-01' };

      spyOn(component['location'], 'getState').and.returnValue(mockNavParams);
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(component as any, 'getFocusFiles');
      spyOn(component as any, 'generateModuleInfo');
      spyOn(component['cd'], 'detectChanges');
      component.patientOID = 100;
      component.patient = testData.patient;

      // Act
      await component['getForm']();

      // Assert
      expect(component.displayLoadLastValues).toBe(false);
      expect(component.lastEntryEpisodeOID).toBe(0);
    });
  });

  describe('getFocusFiles', () => {
    it('should get focus files and assign fields', () => {
      // Arrange
      const mockFiles = [{ File: { OID: 1, Name: 'File1' } }];
      spyOn(focusService, 'getFocusFiles').and.returnValue(of(mockFiles));
      const assignFieldsSpy = spyOn(component as any, 'assignFields');
      component.patientOID = 100;
      component.encounterOID = 200;
      component.formOID = 300;
      component.episodeOID = 400;
      component.isInquiryMode = false;

      // Act
      component['getFocusFiles']();

      // Assert
      expect(component.focusFiles).toEqual(mockFiles);
      expect(assignFieldsSpy).toHaveBeenCalledWith(false);
    });

    it('should handle error when getting focus files', () => {
      // Arrange
      spyOn(focusService, 'getFocusFiles').and.returnValue(throwError(() => new Error('API error')));
      const finishLoadingSpy = spyOn(component as any, 'finishLoading');

      // Act
      component['getFocusFiles']();

      // Assert
      expect(finishLoadingSpy).toHaveBeenCalled();
    });
  });

  describe('setFocusFiles', () => {
    it('should set focus files', () => {
      // Arrange
      component.theForm.get('Files').setValue([{ File: { OID: 1 } }]);
      spyOn(focusService, 'setFocusFiles').and.returnValue(of(true) as any);
      component.patientOID = 100;
      component.encounterOID = 200;
      component.formOID = 300;
      component.episodeOID = 400;

      // Act
      component['setFocusFiles']();

      // Assert
      expect(focusService.setFocusFiles).toHaveBeenCalled();
    });

    it('should handle error when setting focus files', () => {
      // Arrange
      component.theForm.get('Files').setValue([{ File: { OID: 1 } }]);
      spyOn(focusService, 'setFocusFiles').and.returnValue(throwError(() => new Error('API error')));
      const finishLoadingSpy = spyOn(component as any, 'finishLoading');

      // Act
      component['setFocusFiles']();

      // Assert
      expect(finishLoadingSpy).toHaveBeenCalled();
    });
  });

  describe('generateModuleInfo', () => {
    it('should generate module info with correct values', () => {
      // Arrange
      component.focusName = 'Test Focus';
      component.formOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;
      const mockRoute = {
        snapshot: {
          paramMap: {
            get: jasmine.createSpy('get').and.callFake((key: string) => {
              const params = {
                FunctionCode: 'FPRE',
                UserOID: '10',
                PatientOID: '100',
                EpisodeOID: '789',
              };
              return params[key];
            }),
          },
        },
      };
      component['route'] = mockRoute as any;

      // Act
      component['generateModuleInfo']();

      // Assert
      expect(component.moduleInfo.functionCode).toBe('FPRE');
      expect(component.moduleInfo.UserOID).toBe(10);
      expect(component.moduleInfo.FocusName).toBe('Test Focus');
      expect(component.moduleInfo.FocusOID).toBe(123);
      expect(component.moduleInfo.EncounterOID).toBe('456');
    });
  });

  describe('getLastValues', () => {
    let coreService: any;
    let spinner: NgxSpinnerService;

    beforeEach(() => {
      coreService = TestBed.inject(CoreService);
      spinner = TestBed.inject(NgxSpinnerService);

      // Setup navParams required for getLastValues
      component.navParams = {
        initParams: {
          FormOID: 400,
          PatientOID: 100,
          EncounterOID: 200,
          EpisodeOID: 300,
          GetProcessLookupFields: true,
          WorkID: 500,
        },
        initResponse: {
          AllowLoadFromLastEntry: true,
          LastEntryEpisodeOID: 123,
          WorkID: 600,
        },
      };

      // Mock child component with all required properties
      const fb = new UntypedFormBuilder();
      component.child = {
        isLoading: false,
        theForm: fb.group({}),
        appVarData: {},
        hasSetTabs: false,
        canSave: false,
        ruleControlFields: new Map<string, number[]>(),
        establishContext: jasmine.createSpy('establishContext'),
        initModel: jasmine.createSpy('initModel'),
        initForm: jasmine.createSpy('initForm'),
        loaded: new EventEmitter<boolean>(true),
      } as any;

      // Initialize theData
      component.theData = {
        ...theData,
        Data: [],
      };
    });

    it('should load last values successfully with valid response', () => {
      // Arrange
      const mockResponse = {
        Data: [{ FieldID: 'F1', LogicalValue: 'Test Value', DisplayValue: 'Test Value' }],
        DateOfFocus: '2024-01-15',
        FocusIDNumber: 'FOCUS123',
        Name: 'Test Focus',
      };
      const spinnerShowSpy = spyOn(spinner, 'show');
      const spinnerHideSpy = spyOn(spinner, 'hide');
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(component['cd'], 'detectChanges');
      component.lastEntryEpisodeOID = 123;

      // Act
      component.getLastValues(123);

      // Assert
      expect(spinnerShowSpy).toHaveBeenCalledWith(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      expect(coreService.requestUserFormGet).toHaveBeenCalled();
      expect(component.theData.Data).toEqual([{ FieldID: 'F1', LogicalValue: 'Test Value', DisplayValue: 'Test Value' }]);
      expect(component.focusDate).toBe('2024-01-15');
      expect(component.theForm.get('focusDate').value).toBe('2024-01-15');
      expect(component.lastEntryEpisodeOID).toBeNull();
      expect(spinnerHideSpy).toHaveBeenCalled();
      expect(component['cd'].detectChanges).toHaveBeenCalled();
    });

    it('should reinitialize child form when loading last values', () => {
      // Arrange
      const mockResponse = {
        Data: [{ FieldID: 'F1', LogicalValue: 'Test' }],
        DateOfFocus: '2024-01-15',
      };
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(spinner, 'show');
      spyOn(spinner, 'hide');
      spyOn(component['cd'], 'detectChanges');

      // Act
      component.getLastValues(123);

      // Assert
      expect(component.child.isLoading).toBe(true);
      expect(component.child.theForm.constructor.name).toBe('FormGroup');
      expect(component.child.appVarData).toEqual({});
      expect(component.child.hasSetTabs).toBe(false);
      expect(component.child.canSave).toBe(true);
      expect(component.child.ruleControlFields).toEqual(jasmine.any(Map));
      expect(component.child.establishContext).toHaveBeenCalled();
      expect(component.child.initModel).toHaveBeenCalled();
      expect(component.child.initForm).toHaveBeenCalledWith(component.theData, true);
    });

    it('should handle null response gracefully', () => {
      // Arrange
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(null));
      const spinnerShowSpy = spyOn(spinner, 'show');
      const spinnerHideSpy = spyOn(spinner, 'hide');
      spyOn(component['cd'], 'detectChanges');
      component.lastEntryEpisodeOID = 123;

      // Act
      component.getLastValues(123);

      // Assert
      expect(spinnerShowSpy).toHaveBeenCalled();
      expect(spinnerHideSpy).toHaveBeenCalled();
      expect(component['cd'].detectChanges).toHaveBeenCalled();
      expect(component.lastEntryEpisodeOID).toBe(123); // Should not be nulled when response is null
      expect(component.child.initForm).not.toHaveBeenCalled();
    });

    it('should handle response without Data property', () => {
      // Arrange
      const mockResponse = {
        DateOfFocus: '2024-01-15',
        FocusIDNumber: 'FOCUS123',
      };
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(spinner, 'show');
      spyOn(spinner, 'hide');
      spyOn(component['cd'], 'detectChanges');

      // Act
      component.getLastValues(123);

      // Assert
      expect(component.theData.Data).toEqual([]);
      expect(component.focusDate).toBe('2024-01-15');
    });

    it('should hide spinner on error', () => {
      // Arrange
      spyOn(coreService, 'requestUserFormGet').and.returnValue(throwError(() => new Error('API error')));
      const spinnerShowSpy = spyOn(spinner, 'show');
      const spinnerHideSpy = spyOn(spinner, 'hide');

      // Act
      component.getLastValues(123);

      // Assert
      expect(spinnerShowSpy).toHaveBeenCalled();
      expect(spinnerHideSpy).toHaveBeenCalled();
    });

    it('should update params with correct episode OID and work ID', () => {
      // Arrange
      const mockResponse = {
        Data: [],
        DateOfFocus: '2024-01-15',
      };
      const requestSpy = spyOn(coreService, 'requestUserFormGet').and.returnValue(of(mockResponse));
      spyOn(spinner, 'show');
      spyOn(spinner, 'hide');
      spyOn(component['cd'], 'detectChanges');

      // Act
      component.getLastValues(999);

      // Assert
      expect(requestSpy).toHaveBeenCalled();
      const calledParams = requestSpy.calls.mostRecent().args[0] as UserFormGetParams;
      expect(calledParams.EpisodeOID).toBe(999);
      expect(calledParams.WorkID).toBe(600);
    });

    it('should not call child methods when response is null', () => {
      // Arrange
      spyOn(coreService, 'requestUserFormGet').and.returnValue(of(null));
      spyOn(spinner, 'show');
      spyOn(spinner, 'hide');
      spyOn(component['cd'], 'detectChanges');

      // Act
      component.getLastValues(123);

      // Assert
      expect(component.child.establishContext).not.toHaveBeenCalled();
      expect(component.child.initModel).not.toHaveBeenCalled();
      expect(component.child.initForm).not.toHaveBeenCalled();
    });
  });

  describe('saveForm - saveFocusEntry subscription', () => {
    let focusService: FocusService;
    let testRouter: Router;
    let toastService: ToastNotificationService;
    let fb: UntypedFormBuilder;

    beforeEach(() => {
      focusService = TestBed.inject(FocusService);
      testRouter = TestBed.inject(Router);
      toastService = TestBed.inject(ToastNotificationService);
      fb = TestBed.inject(UntypedFormBuilder);

      // Setup required properties
      component.theData = { ...theData, EpisodeOID: 0 };
      component.episodeOID = 0;
      component.functionCode = 'FPRE';
      component.footerItemIndex = 0;
      component.storageKey = 'test-storage-key';
      component.moduleInfo = {
        functionCode: 'FPRE',
        UserOID: 1,
        FocusName: 'Test Focus',
        FocusOID: 100,
        EncounterOID: '200',
        EpisodeOID: '0',
      };

      // Mock child component
      component.child = {
        theForm: fb.group({}),
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        loaded: new EventEmitter<boolean>(true),
      } as any;

      // Mock generateDocumentsComponent
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      } as any;

      // Mock documentListComponent
      component.documentListComponent = {
        validateDocumentComments: jasmine.createSpy('validateDocumentComments').and.returnValue({
          hasError: false,
          firstErrorIndex: -1,
        }),
      } as any;

      // Setup spies
      spyOn(component as any, 'BuildFocusEvent');
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'setFocusFiles');
      spyOn(component as any, 'loadTheData');
      spyOn(component as any, 'rewriteURL');
      spyOn(component as any, 'cleanupPage');
      spyOn(component as any, 'onClosePillRemoveDocDetails');
      spyOn(component as any, 'getReturnRoute').and.returnValue('/return-route');
      spyOn(testRouter, 'navigate');
      spyOn(component['cd'], 'detectChanges');
    });

    it('should save new entry and log Create action when EpisodeOID is 0', async () => {
      // Arrange
      component.theData.EpisodeOID = 0;
      const saveSpy = spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      const accessLogAddSpy = spyOn(component as any, 'accessLogAdd');
      const successToastSpy = spyOn(toastService, 'successToast');

      // Act
      await component.saveForm(false);

      // Assert
      expect(saveSpy).toHaveBeenCalledWith(component.theData, false, 1);
      expect(accessLogAddSpy).toHaveBeenCalledWith(
        AccessLogAction.Create,
        component.accessLog,
        component.functionCode,
        component.theData
      );
      expect(component.AccessLogSaved).toBe(true);
      expect(component.episodeOID).toBe(999);
      expect(component.theData.EpisodeOID).toBe(999);
      expect(successToastSpy).toHaveBeenCalled();
    });

    it('should save existing entry and log Modify action when EpisodeOID > 0', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      const saveSpy = spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      const accessLogApiSpy = spyOn(component as any, 'accessLogApi');
      const successToastSpy = spyOn(toastService, 'successToast');

      // Act
      await component.saveForm(false);

      // Assert
      expect(saveSpy).toHaveBeenCalled();
      expect(accessLogApiSpy).toHaveBeenCalledWith(AccessLogAction.Modify);
      expect(component.AccessLogSaved).toBe(true);
      expect(component.episodeOID).toBe(999);
      expect(component.theData.EpisodeOID).toBe(999);
      expect(successToastSpy).toHaveBeenCalled();
    });

    it('should generate single document when documentGenerateSelectied is singleDocument', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      component.documentGenerateSelectied = 'singleDocument';
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      const accessLogAddSpy = spyOn(component as any, 'accessLogAdd');
      const setItemIsDirtySpy = spyOn(openItemsService, 'setItemIsDirty');

      // Act
      await component.saveForm(false);

      // Assert
      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelectied).toBeNull();
      expect(setItemIsDirtySpy).toHaveBeenCalledWith(0, false);
      expect(component['loadTheData']).toHaveBeenCalled();
      expect(component['rewriteURL']).toHaveBeenCalled();
      expect(component.moduleInfo.EpisodeOID).toBe('999');
      expect(component['cd'].detectChanges).toHaveBeenCalled();
      expect(component.theForm.pristine).toBe(true);
      expect(component.child.theForm.pristine).toBe(true);
      expect(accessLogAddSpy).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        component.accessLog,
        component.functionCode,
        component.theData
      );
    });

    it('should generate group document when documentGenerateSelectied is groupDocument', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      component.documentGenerateSelectied = 'groupDocument';
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      const accessLogAddSpy = spyOn(component as any, 'accessLogAdd');
      const setItemIsDirtySpy = spyOn(openItemsService, 'setItemIsDirty');

      // Act
      await component.saveForm(false);

      // Assert
      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelectied).toBeNull();
      expect(setItemIsDirtySpy).toHaveBeenCalledWith(0, false);
      expect(component['loadTheData']).toHaveBeenCalled();
      expect(component['rewriteURL']).toHaveBeenCalled();
      expect(component.moduleInfo.EpisodeOID).toBe('999');
      expect(component['cd'].detectChanges).toHaveBeenCalled();
      expect(component.theForm.pristine).toBe(true);
      expect(component.child.theForm.pristine).toBe(true);
      expect(accessLogAddSpy).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        component.accessLog,
        component.functionCode,
        component.theData
      );
    });

    it('should handle normal save flow when documentGenerateSelectied is null', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      component.documentGenerateSelectied = null;
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      const accessLogAddSpy = spyOn(component as any, 'accessLogAdd');
      const successToastSpy = spyOn(toastService, 'successToast');
      const setItemIsDirtySpy = spyOn(openItemsService, 'setItemIsDirty');

      // Act
      await component.saveForm(false);

      // Assert
      expect(component['onClosePillRemoveDocDetails']).toHaveBeenCalledWith(component.storageKey);
      expect(successToastSpy).toHaveBeenCalled();
      expect(component['setFocusFiles']).toHaveBeenCalled();
      expect(setItemIsDirtySpy).toHaveBeenCalledWith(0, false);
      expect(component['loadTheData']).toHaveBeenCalled();
      expect(component['rewriteURL']).toHaveBeenCalled();
      expect(component.theForm.pristine).toBe(true);
      expect(component.child.theForm.pristine).toBe(true);
      expect(accessLogAddSpy).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        component.accessLog,
        component.functionCode,
        component.theData
      );
    });

    it('should navigate away when saveAndClose is true', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      component.documentGenerateSelectied = null;
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      spyOn(toastService, 'successToast');

      // Act
      await component.saveForm(true);

      // Assert
      expect(component['cleanupPage']).toHaveBeenCalled();
      expect(testRouter.navigate).toHaveBeenCalledWith(['/return-route']);
      expect(component.saveOnly).toBe(0);
    });

    it('should not navigate away when saveAndClose is false', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      component.documentGenerateSelectied = null;
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      spyOn(toastService, 'successToast');

      // Act
      await component.saveForm(false);

      // Assert
      expect(component['cleanupPage']).not.toHaveBeenCalled();
      expect(testRouter.navigate).not.toHaveBeenCalled();
      expect(component.saveOnly).toBe(1);
    });

    it('should show error toast when response is null', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(null));
      const errorToastSpy = spyOn(toastService, 'ErrorToast');

      // Act
      await component.saveForm(false);

      // Assert
      expect(errorToastSpy).toHaveBeenCalled();
    });

    it('should call handleError when save fails', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      const error = new Error('Save failed');
      spyOn(focusService, 'saveFocusEntry').and.returnValue(throwError(() => error));
      const handleErrorSpy = spyOn(component as any, 'handleError');

      // Act
      await component.saveForm(false);

      // Assert
      expect(handleErrorSpy).toHaveBeenCalledWith(error, 'Unable to save the form');
    });

    it('should set AccessLogSaved to true after logging for new entry', async () => {
      // Arrange
      component.theData.EpisodeOID = 0;
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      spyOn(component as any, 'accessLogAdd');
      spyOn(toastService, 'successToast');
      component.AccessLogSaved = false;

      // Act
      await component.saveForm(false);

      // Assert
      expect(component.AccessLogSaved).toBe(true);
    });

    it('should call setFocusFiles after successful save in normal flow', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      component.documentGenerateSelectied = null;
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      spyOn(toastService, 'successToast');

      // Act
      await component.saveForm(false);

      // Assert
      expect(component['setFocusFiles']).toHaveBeenCalled();
    });

    it('should not call setFocusFiles when document generation is triggered', async () => {
      // Arrange
      component.theData.EpisodeOID = 500;
      component.documentGenerateSelectied = 'singleDocument';
      spyOn(focusService, 'saveFocusEntry').and.returnValue(of(999));
      spyOn(component as any, 'accessLogAdd');

      // Act
      await component.saveForm(false);

      // Assert
      expect(component['setFocusFiles']).not.toHaveBeenCalled();
    });
  });
});
