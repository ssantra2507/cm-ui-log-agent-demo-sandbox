import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { BaseFieldTypes, CoreService, FocusDefnCriteriaOrigin, FocusDefnType, FocusService, HelpService, PatientService, RDEService, UserFormForm } from 'projects/cm-midas-api';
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
  FocusService as ApiFocusService
} from 'projects/cm-midas-api';
import { FormDefinitionComponent } from './form-definition.component';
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
describe('FormDefinitionComponent', () => {
  let component: FormDefinitionComponent;
  let fixture: ComponentFixture<FormDefinitionComponent>;
  let toastr: ToastrService;
  let modalService: BsModalService;
  let coreService: CoreService;
  let patientService: PatientService;
  let router: Router;
  let route: ActivatedRoute;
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FormDefinitionComponent ],
      imports: [
        ReactiveFormsModule,
        BrowserAnimationsModule,
        HttpClientTestingModule,
        RouterTestingModule,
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
        }
      ],
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormDefinitionComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
    modalService = TestBed.inject(BsModalService);
    spinner = TestBed.inject(NgxSpinnerService);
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
  })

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
      const initializeSpy = spyOn(component, 'initializePageTracking').and.callFake(() => null);

      // Act
      component.ngOnInit();

      // Assert
      expect(initializeSpy).toHaveBeenCalled();
    });
  })
});
