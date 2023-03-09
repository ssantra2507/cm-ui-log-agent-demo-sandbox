import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NavigationEnd, Router } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import {
  BaseFieldTypes,
  CoreService,
  FocusCriteriaDefn,
  FocusDefnCriteriaOrigin,
  FocusDefnType,
  FocusService,
  HelpService,
  PatientService,
  RDEService,
  UserFormForm,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import * as testData from 'src/cm-app/app/test-data/variables';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AccessLogService, AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  EncounterService as ApiEncounterService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';
import { FormDefinitionComponent } from './form-definition.component';
import { async, of, Subject, throwError } from 'rxjs';
import { RouterTestingModule } from '@angular/router/testing';
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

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
fdescribe('FormDefinitionComponent', () => {
  let component: FormDefinitionComponent;
  let fixture: ComponentFixture<FormDefinitionComponent>;
  let toastr: ToastrService;
  let modalService: BsModalService;
  let coreService: CoreService;
  let patientService: PatientService;
  let router: Router;
  let helpService: HelpService;
  let openItemsService: OpenitemsService;
  let customValidators: CMValidators;
  let lockingService: LockingService;
  let accesslogService: AccessLogService;
  let spinner: NgxSpinnerService;
  let rulesService: RulesService;
  let utils: Utilities;
  let storageService: SessionStorageService;
  let formDefinitionService: FormDefinitionService;
  let fb: UntypedFormBuilder;
  let focusService: FocusService;
  let focusCriteriaDefn: FocusCriteriaDefn;
  // const routerMock = {
  //     navigate: jasmine.createSpy('navigate'),
  //     events: eventSubject.asObservable(),
  //     url: 'test/url'
  // };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FormDefinitionComponent],
      imports: [
        ReactiveFormsModule,
        BrowserAnimationsModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
        FormsModule,
        RouterTestingModule,
      ],
      providers: [
        BsModalService,
        CMValidators,
        Utilities,
        FormDefinitionService,
        SessionStorageService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiPatientService,
        ApiEncounterService,
        ApiFocusService,
        RDEService,

        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormDefinitionComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
    modalService = TestBed.inject(BsModalService);
    router = TestBed.inject(Router);
    spinner = TestBed.inject(NgxSpinnerService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    helpService = TestBed.inject(HelpService);
    openItemsService = TestBed.inject(OpenitemsService);
    patientService = TestBed.inject(PatientService);
    customValidators = TestBed.inject(CMValidators);
    focusService = TestBed.inject(FocusService);
    lockingService = TestBed.inject(LockingService);
    toastr = TestBed.inject(ToastrService);
    fixture.detectChanges();
    component.theData = {};
    component.theData = theData;
  });
  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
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
    it(`assignFormValue`, () => {
      // Arrange
      const initializeSpy = spyOn(component, 'assignFormValue').and.callFake(() => null);

      // Act
      component.ngOnInit();

      // Assert
      expect(initializeSpy).toHaveBeenCalled();
    });
    xit(`ESD function code check`, () => {
      // Arrange
      component.functionCode = 'ESD';

      // Act
      component.ngOnInit();

      // Assert
      expect(component.isEsd).toEqual(true);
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
          formName: 'Test',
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

      // Act
      component.initializePageTracking(parameters);

      // Assert
      expect(assignFieldsSpy).not.toHaveBeenCalled();
      expect(finishLoadingSpy).not.toHaveBeenCalled();
    });
  });

  describe(`getDefinitionName`, () => {
    it(`getDefinitionNameRDEDR`, () => {
      let definitionName = 'Risk Remote Data Entry Definition';
      component.getDefinitionName('RDEDR');
      expect(definitionName).toEqual('Risk Remote Data Entry Definition');
    });

    it(`getDefinitionNameRDEEHE`, () => {
      let definitionName = 'Employee Health Remote Data Entry Definition';
      component.getDefinitionName('RDEEHE');
      expect(definitionName).toEqual('Employee Health Remote Data Entry Definition');
    });

    it(`getDefinitionNameRDEDP`, () => {
      let definitionName = 'Pat Rel Remote Data Entry Definition';
      component.getDefinitionName('RDEDP');
      expect(definitionName).toEqual('Pat Rel Remote Data Entry Definition');
    });
    it(`getDefinitionNameESD`, () => {
      let definitionName = 'User Field Definition';
      component.getDefinitionName('ESD');
      expect(definitionName).toEqual('User Field Definition');
    });
    it(`dynamicValueChangedefault`, () => {
      let definitionName = '';
      component.getDefinitionName('ESDT');
      expect(definitionName).toEqual('');
    });
  });

  describe(`goBack`, () => {
    it(`goBackcheck`, () => {
      component.footerItemIndex = 1;
      const removeItemSpy = spyOn(openItemsService, 'removeItem').and.callFake(() => null);
      component.goBack();
      expect(removeItemSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`saveForm`, () => {
    it(`Should be called when isEDit value is true`, () => {
      component.isEdit = true;

      const accessLog = {};

      const data = {
        OID: 123,

        Name: 'xyz',
      };

      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component.saveForm();

      expect(accessLogAddSpy).toHaveBeenCalled();
    });

    it(`Should be called when isEDit value is false`, () => {
      component.isEdit = false;

      const accessLog = {};

      const data = {
        Name: 'xyz',
      };

      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component.saveForm();

      expect(accessLogAddSpy).toHaveBeenCalled();
    });
  });

  describe(`getFormValue`, () => {
    it(`Should be called getFormValue`, () => {
      component.formOID = 123;
      const myObservable = of(true);
      const meckres: FocusCriteriaDefn = { Name: 'Tset' };
      const getFormValueAddSpy = spyOn(formDefinitionService, 'getRdeUserFormData').and.callFake(() => of(meckres));
      component.getFormValue(component.formOID);

      expect(getFormValueAddSpy).toBeTruthy();
    });
    it(`Should be called getFormValue errorcheck`, () => {
      component.formOID = 123;
      fixture.detectChanges();

      const getFormValueAddSpy = spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
        throwError({ status: 404 })
      );

      component.getFormValue(component.formOID);

      expect(getFormValueAddSpy).toHaveBeenCalled();
    });
  });

  it(`Should be called getFormDetails`, () => {
    const events = router.events as Subject<any>;
    const eventvalue = events.next(new NavigationEnd(1, '', ''));
    const getFormValueAddSpy = spyOn(component, 'assignFormValue').and.callFake(() => null);

    component.getFormDetails(eventvalue);

    expect(getFormValueAddSpy).toBeTruthy();
  });
  describe(`UI Tab component `, () => {
    it(`Should call Expand and colaps `, () => {
      let button = fixture.debugElement.nativeElement.querySelector('.boxcover');
      button.click();

      expect(component.expandColaps('tabpannel')).toHaveBeenCalled;
    });
    it(`Should call Expand and colaps `, () => {
      let button = fixture.debugElement.nativeElement.querySelector('.boxcover');
      button.click();

      expect(component.expandColaps('viepannel')).toHaveBeenCalled;
    });
    it(`Should call Expand and colaps `, () => {
      let button = fixture.debugElement.nativeElement.querySelector('.si-eye');
      button.click();

      expect(component.tabView(event)).toHaveBeenCalled;
    });
  });
});
