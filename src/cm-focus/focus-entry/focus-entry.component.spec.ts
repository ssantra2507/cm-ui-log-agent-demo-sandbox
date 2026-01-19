import { HttpClientTestingModule } from '@angular/common/http/testing';
import { EventEmitter } from '@angular/core';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, UntypedFormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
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
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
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
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import {
  AccessLogService,
  AuthenticationService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
} from 'src/cm-services/public-api';
import { of, throwError } from 'rxjs';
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

xdescribe('FocusEntryComponent', () => {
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
    component.child = new UserFieldsComponent(null, null, null, null, null, null, null, null, null, null, null, null);
    component.child.loaded = new EventEmitter<boolean>(true);
    component.theData = {};
    component.patient = testData.patient;
    component.theData = theData;
    openItemsService.clearItemList();
    openItemsService.registerItem('TestName', 'TestDescription', 'TestRoute', 'TR');

    component.child.loaded = new EventEmitter(true);
  });

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
  it(`should display warning toast when no documents are in the list`, () => {
    // Arrange
    const toastServiceSpy = spyOn(service, 'genericToast');

    // Act
    component.documentListToast();

    // Assert
    expect(toastServiceSpy).toHaveBeenCalledWith('No document has been added to the document list', '', 'warning');
  });
  xdescribe(`ngOnInit`, () => {
    it(`should Initialize Page Tracking`, () => {
      // Arrange
      const initializeSpy = spyOn(component, 'initializePageTracking').and.callFake(() => null);

      // Act
      component.ngOnInit();

      // Assert
      expect(initializeSpy).toHaveBeenCalled();
    });

    xit(`should get Patient`, () => {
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

  xdescribe(`ngDoCheck`, () => {
    xit(`should update open item as dirty`, () => {
      // Arrange
      const setItemDirtySpy = spyOn(openItemsService, 'setItemIsDirty').and.callFake(() => null);
      component.theForm.markAsDirty();

      // Act
      component.ngDoCheck();
      // Assert
      expect(setItemDirtySpy).toHaveBeenCalled;
    });
    xit(`should not update open item as dirty`, () => {
      // Arrange
      const setItemDirtySpy = spyOn(openItemsService, 'setItemIsDirty').and.callFake(() => null);
      component.theForm.markAsPristine();

      // Act
      component.ngDoCheck();
      // Assert
      expect(setItemDirtySpy).toHaveBeenCalledTimes(0);
    });
  });

  xdescribe(`getPatientFromDB`, () => {
    xit(`should set patient fields`, () => {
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

    xit(`should handle erorr`, () => {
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

  xdescribe(`assignFields`, () => {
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

  xdescribe(`initializePageTracking`, () => {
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

  xdescribe(`loadLastValues`, () => {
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

  xdescribe(`hasError`, () => {
    xit(`has no field - Should return false`, () => {
      // Arrange

      // Act
      const returnValue = component.hasError(null);
      // Assert
      expect(returnValue).toEqual(false);
    });

    xit(`has no errors - Should return false`, () => {
      // Arrange
      const myField = new UntypedFormControl();
      myField.setErrors(null);

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(false);
    });

    xit(`is valid - Should return false`, () => {
      // Arrange
      const myField = new UntypedFormControl();
      myField.setValidators(null);

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(false);
    });

    xit(`has no errors, empty validator array - Should return false`, () => {
      // Arrange
      const myField = new UntypedFormControl('', []);

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(false);
    });

    xit(`has more than one error - Should return true`, () => {
      // Arrange
      const myField = new UntypedFormControl('', [Validators.maxLength(1), Validators.minLength(5)]);
      myField.setValue('99');
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(true);
    });

    xit(`has one error and submittedInvalid - Should return true`, () => {
      // Arrange
      const myField = new UntypedFormControl('');
      myField.setErrors({ testError: true });
      component.submittedInvalid = true;

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(true);
    });

    xit(`does not have required or conditionally required errors but some other single error - Should return true`, () => {
      // Arrange
      const myField = new UntypedFormControl('');
      myField.setErrors({ testError: true });

      // Act
      const returnValue = component.hasError(myField);

      // Assert
      expect(returnValue).toEqual(true);
    });
  });

  xdescribe(`validationError`, () => {
    xit(`should return "Invalid field" - no field present`, () => {
      // Arrange
      const myField = null;

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('Invalid field');
    });

    xit(`should return empty string - valid field`, () => {
      // Arrange
      const myField = new UntypedFormControl('', [Validators.required, Validators.maxLength(30)]);
      myField.setValue('123');
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('');
    });

    xit(`should return "<fieldLabel> is required" - field is empty and submittedInvalid is true`, () => {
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

    xit(`should return empty string - field is empty and submittedInvalid is false`, () => {
      // Arrange
      component.submittedInvalid = false;
      const myField = new UntypedFormControl('', [Validators.required, Validators.maxLength(30)]);
      //myField.setValue(null);
      myField.updateValueAndValidity();

      // Act
      const returnValue = component.validationError(myField, 'myField');

      // Assert
      expect(returnValue).toEqual('');
    });

    xit(`should return "Exceeds max length."`, () => {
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

  xdescribe(`loadHelpDocument`, () => {
    xit(`should load help document`, () => {
      // Arrange
      const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      // Act
      component.loadHelpDocument();
      // Assert
      expect(helpSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`resetFormArrays`, () => {
    xit(`should be truthy`, () => {
      // Arrange
      const resetFASpy = spyOn(component, 'resetFormArrays').and.callThrough();
      // Act
      component.resetFormArrays();
      // Assert
      expect(resetFASpy).toHaveBeenCalled();
    });
  });

  xdescribe(`cleanUpForm`, () => {
    xit(`should be truthy`, () => {
      // Arrange
      // const cleanUpSpy = spyOn(component, 'cleanUpForm').and.callThrough();
      // Act
      // component.cleanUpForm();
      // Assert
      // expect(cleanUpSpy).toHaveBeenCalled();
      // Act
    });
  });

  xdescribe(`deleteFocusEntry`, () => {
    xit(`should show Delete button when an existing Focus Process Entry is rendered`, () => {
      // Arrange//
      component.theData = theData;
      component.functionCode = 'FPRE';
      const focusPermSpy = spyOn(component, 'hasFocusDeletePermission').and.callThrough();
      // Act//
      fixture.detectChanges();
      const deletebutton = fixture.debugElement.nativeElement.querySelector('#Delete');
      // Assert//
      expect(focusPermSpy).toHaveBeenCalled();
      expect(deletebutton).toBeTruthy();
    });
    xit(`should hide the Delete button when a Focus Encouter or Patient Entry  is rendered`, () => {
      // Arrange//
      component.theData = theData;
      component.functionCode = 'FEE';
      const focusPermSpy = spyOn(component, 'hasFocusDeletePermission').and.callThrough();
      // Act//
      fixture.detectChanges();
      const deletebutton = fixture.debugElement.nativeElement.querySelector('#Delete');
      // Assert//
      expect(focusPermSpy).toHaveBeenCalled();
      expect(deletebutton).toBeFalsy();
    });

    xit(`should call showMessage`, () => {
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
    xit(`should call removeLock`, () => {
      component.theData = theData;
      component.theData.LockID = 21222;
      const myObservable = modalService.onHide;
      const modalSpy = spyOn(modalService, 'show').withArgs(MessageComponent, modalOptions).and.callThrough();
      const showMsgSpy = spyOn(component, 'showMessage')
        .withArgs('Confirm Delete', 'Are you sure you want to permanently delete this entry?', MessageIcon.warning, [
          { text: 'Delete Entry', value: 'delete' },
        ])
        .and.callThrough()
        .and.returnValue(myObservable);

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

    xit(`should delete focus entry`, () => {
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

    xit(`should call ShowDeleteError`, () => {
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

    xit(`should clean up Page`, () => {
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
});
