import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormBuilder,
} from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NavigationEnd, Router, ActivatedRoute, convertToParamMap } from '@angular/router';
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
import { ChangeDetectorRef } from '@angular/core';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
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
  let modalService: BsModalService;
  let formDefinitionService: FormDefinitionService;
  let route: ActivatedRoute;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  let toastr: ToastrService;
  let coreService: CoreService;
  let patientService: PatientService;
  let router: Router;

  let openItemsService: OpenitemsService;
  let lockingService: LockingService;
  let accesslogService: AccessLogService;
  let spinner: NgxSpinnerService;
  let rulesService: RulesService;
  let fb: FormBuilder;
  let focusService: FocusService;

  let fieldRulesService: FieldRulesService;
  let loaderService: LoaderService;
  let accessLogService: AccessLogService;
  // const routerMock = {
  //     navigate: jasmine.createSpy('navigate'),
  //     events: eventSubject.asObservable(),
  //     url: 'test/url'
  // };

  //beforeEach(async () => { await TestBed.configureTestingModule({ declarations: [DeviceComponent] }).compileComponents(); });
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
      ],
      providers: [
        BsModalService,
        CMValidators,
        Utilities,
        FormDefinitionService,
        SessionStorageService,
        ChangeDetectorRef,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiPatientService,
        ApiEncounterService,
        ApiFocusService,
        RDEService,
        FormBuilder,

        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        { provide: UntypedFormBuilder, useValue: formBuilder },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: 1,
              }),
            },
          },
        },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormDefinitionComponent);
    const customValidators = new CMValidators();
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    route = TestBed.get(ActivatedRoute);
    component.previewScreen = formBuilder.group({
      reviewDate: ['', [customValidators.dateSyntaxValidator()]],
    });
    //     fb = TestBed.inject(FormBuilder);
    //   coreService= TestBed.inject(CoreService);
    //     router = TestBed.inject(Router);
    //     spinner = TestBed.inject(NgxSpinnerService);
    // accesslogService= TestBed.inject(AccessLogService);
    //     openItemsService = TestBed.inject(OpenitemsService);
    //     patientService = TestBed.inject(PatientService);
    //     accessLogService = TestBed.inject(AccessLogService);
    //   fieldRulesService= TestBed.inject( FieldRulesService);
    //     focusService = TestBed.inject(FocusService);
    //     lockingService = TestBed.inject(LockingService);
    //     toastr = TestBed.inject(ToastrService);
    //     rulesService = TestBed.inject(RulesService);
    //     loaderService = TestBed.inject(LoaderService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    spyOn(formDefinitionService, 'updateClassNamefield');
    spyOn(formDefinitionService, 'updateClassNameprev');
    component.previewScreen = formBuilder.group({
      reviewDate: ['', [customValidators.dateSyntaxValidator()]],
    });
    fixture.detectChanges();
    component.theData = {};
    component.theData = theData;
    component.theForm = new FormGroup({ name: new FormControl(''), completed: new FormControl(false) });
  });
  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`UI Tab component `, () => {
    it(`Should call Expand and colaps `, () => {
      let button = fixture.debugElement.nativeElement.querySelector('.boxcover');
      button.click();
      expect(component.togglePanel(false, true)).toHaveBeenCalled;
    });
    it(`Should call Expand and colaps `, () => {
      let button = fixture.debugElement.nativeElement.querySelector('.boxcover');
      button.click();
      expect(component.togglePanel(true, false)).toHaveBeenCalled;
    });

    it('should set tabPanelContentValue to "Preview" and viewPanelContentValue to "Fields" when isTabDevice is true', () => {
      component.isTabDevice = true;
      component.ngOnInit(); // Assuming the code is in ngOnInit or constructor
      expect(component.tabPanelContentValue).toBe('Preview');
      expect(component.viewPanelContentValue).toBe('Fields');
    });
  });

  it('should have the default form values', () => {
    expect(component.theForm.get('name').value).toBe('');
    expect(component.theForm.get('draft').value).toBe(true);
    expect(component.theForm.get('authentication').value).toBe(false);
    expect(component.theForm.get('displayDeactivatedItems').value).toBe(false);
    expect(component.theForm.get('preview').value).toBe(false);
  });

  it('should apply changes when applyChange() is called', () => {
    const originalName = 'Original Form Name';

    // Set the initial form values
    component.theForm.get('name').setValue(originalName);
    component.theForm.get('draft').setValue(true);
    component.theForm.get('authentication').setValue(false);
    component.theForm.get('displayDeactivatedItems').setValue(false);
    component.theForm.get('preview').setValue(false);

    // Call applyChange() to apply changes
    component.applyChange();

    // Check if the values are updated
    expect(component.name).toBe(originalName);
    expect(component.draft).toBe(true);
    expect(component.authentication).toBe(false);
    expect(component.displayDeactivatedItems).toBe(false);
    expect(component.preview).toBe(false);
    expect(component.isEditBInfo).toBe(false);
  });

  it('should enable editBInfo correctly', () => {
    // Mock the behavior of getDefinitionType()
    spyOn(component, 'getDefinitionType').and.returnValue(/* Mocked return value here */);

    // Call the method to enable editBInfo
    component.enableEditBInfo();

    // Check if the properties are updated correctly
    expect(component.isEditBInfo).toEqual(true);
    expect(component.containerClass).toEqual('container-height-small');

    // Check if the service methods are called with the correct arguments
    expect(formDefinitionService.updateClassNamefield).toHaveBeenCalledWith('field-wrapper-small');
    expect(formDefinitionService.updateClassNameprev).toHaveBeenCalledWith(
      'main-content-pt-header-expanded-without-patient-small'
    );

    // Check if getDefinitionType() was called
    expect(component.getDefinitionType).toHaveBeenCalled();
  });

  it('should enable edit mode when enableEditBInfo() is called', () => {
    // Call enableEditBInfo() to enable edit mode
    component.enableEditBInfo();

    // Check if edit mode is enabled
    expect(component.isEditBInfo).toBe(true);
  });

  //
  it('should trigger the addtopRow method when menuItemKey is "AddTop"', () => {
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'triggerAddtopRow');
    component.onbuttonMenuClick('AddTop');
    expect(formDefinitionServiceSpy).toHaveBeenCalled();
  });
  it('should trigger the addaboveselectedRow method when menuItemKey is "AddSelected"', () => {
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'triggerAddaboveselectedRow');
    component.onbuttonMenuClick('AddSelected');
    expect(formDefinitionServiceSpy).toHaveBeenCalled();
  });
  it('should not trigger any methods when menuItemKey is not recognized', () => {
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'triggerAddtopRow');
    component.onbuttonMenuClick('UnknownKey');
    expect(formDefinitionServiceSpy).not.toHaveBeenCalled();
  });
  it('should trigger the addbottomRow method when menuItemKey is "AddBottom"', () => {
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'triggerAddbottomRow');
    component.onbuttonMenuClick('AddBottom');
    expect(formDefinitionServiceSpy).toHaveBeenCalled();
  });

  //
  it('should toggle tabstatus when tabView is called', () => {
    // Initialize the initial value of tabstatus
    component.tabstatus = false;

    // Create a mock event object
    const mockEvent = {
      stopPropagation: jasmine.createSpy('stopPropagation'),
    };

    // Call tabView function
    component.tabView(mockEvent);

    // Verify that stopPropagation is called on the event
    expect(mockEvent.stopPropagation).toHaveBeenCalled();

    // Verify that tabstatus is toggled
    expect(component.tabstatus).toBeTrue();
  });
});
