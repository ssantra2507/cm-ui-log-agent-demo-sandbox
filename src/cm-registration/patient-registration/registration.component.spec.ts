import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Directive, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { ToastrModule } from 'ngx-toastr';
import * as testData from 'src/cm-app/app/test-data/variables';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  RegistrationService as ApiRegistrationService,
} from 'projects/cm-midas-api';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AuthenticationService,
  OpenitemsService,
  PatientService,
  RegistrationService,
} from 'src/cm-services/public-api';
import { of } from 'rxjs';
import { RegistrationComponent } from './registration.component';
import { HomeService as ApiHomeService } from 'projects/cm-midas-api';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { HomeService } from 'src/cm-services/public-api';
@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

class TestingComponent {}

xdescribe('RegistrationComponent', () => {
  let patientService: PatientService;
  let ruleService: RulesService;
  let registrationService: RegistrationService;
  let openItemsService: OpenitemsService;
  let fb: UntypedFormBuilder;
  let component: RegistrationComponent;
  let homeService: HomeService;

  let fixture: ComponentFixture<RegistrationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RegistrationComponent],
      imports: [
        ReactiveFormsModule,
        RouterTestingModule.withRoutes([
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
          { path: 'rde/home', component: TestingComponent },
        ]),
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TabsModule.forRoot(),
        ModalModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        CMValidators,
        BsModalService,
        BsModalRef,
        HelpService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        RulesService,
        ApiHomeService,
        HttpClient,
        HttpHandler,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RegistrationComponent);
    component = fixture.componentInstance;
    homeService = TestBed.inject(HomeService);

    patientService = TestBed.inject(PatientService);
    registrationService = TestBed.inject(RegistrationService);
    openItemsService = TestBed.inject(OpenitemsService);
    fb = TestBed.inject(UntypedFormBuilder);
    ruleService = TestBed.inject(RulesService);

    openItemsService.initializeItemList();

    fixture.detectChanges();
  });

  beforeEach(() => {
    component.patient = { Info: {}, PrivacyProfileInfo: {} };
    component.patRegForm = fb.group({
      /** Demographic Tab */
      OID: '',
      Name: [''],
      UNVID: [''],
      PatientIDNumbers: fb.array([
        fb.group({
          Facility: [{ OID: 0, Code: '', Name: '' }],
          PatientIDNumber: ['', []],
          PatientIDType: [{ OID: 0, Code: '', Name: '' }, []],
        }),
      ]),
      DOB: ['', []],
      Age: '',
      Sex: [''],
      DateOfDeath: [''],
      Hispanic: '',
      MaritalStatus: '',
      Language: '',
      Citizenship: '',
      Religion: '',
      Races: fb.array([
        fb.group({
          Race: { OID: 0, Code: '', Name: '' },
        }),
      ]),
      /** PhysiciansDirectives Tab */
      Physicians: fb.array([
        fb.group({
          Physicians: { OID: 0, Code: '', Name: '' },
          PrimaryPhysicianFlag: '',
        }),
      ]),
      AdvanceDirective: fb.array([
        fb.group({
          AdvanceDirective: { OID: 0, Code: '', Name: '' },
          Designee: [''],
          DocumentLocation: [''],
        }),
      ]),
      /** Home Tab */
      Address1: [''],
      Address2: [''],
      City: [''],
      HomeCounty: '',
      State: '',
      ZIP: [''],
      HomeCountry: '',
      HomePhoneNumber: [''],
      HomeEmail: [''],
      /** Work Tab */
      WorkAddress1: [''],
      WorkAddress2: [''],
      WorkCity: [''],
      WorkCounty: '',
      WorkState: '',
      WorkZIP: [''],
      WorkCountry: '',
      WorkPhoneNumber: [''],
      WorkEmail: [''],
      Organization: '',
      Occupation: [''],
      VocationalEffort: '',
      /** Contacts Tab */
      Contacts: fb.array([
        fb.group({
          ContactAddress1: [''],
          ContactAddress2: [''],
          ContactCity: [''],
          ContactHomePhoneNumber: [''],
          ContactName: [''],
          ContactState: { OID: 0, Code: '', Name: '' },
          ContactType: { OID: 0, Code: '', Name: '' },
          ContactWorkPhoneNumber: [''],
          ContactZIP: [''],
          Relationship: { OID: 0, Code: '', Name: '' },
        }),
      ]),
      /** Insurance Tab */
      Payer: fb.array([
        fb.group({
          CoverageOption: { OID: 0, Code: '', Name: '' },
          DateEffective: [''],
          DateOfTermination: [''],
          GroupID: { OID: 0, Code: '', Name: '' },
          Payer: [{ OID: 0, Code: '', Name: '' }],
          PolicyNumber: [''],
          ReimbursementType: { OID: 0, Code: '', Name: '' },
          RelationshipOfSubscriber: { OID: 0, Code: '', Name: '' },
          Status: [{ OID: 0, Code: '', Name: '' }],
          Subscriber: [''],
          SubscribersSSN: [''],
          HiddenSSN: [''],
        }),
      ]),
      /** Other Names Tab */
      PreviousPatientName: fb.array([
        fb.group({
          DateNameEntered: '',
          PreviousPatientName: '',
        }),
      ]),
    });
    component.child = new UserFieldsComponent(null, null, null, null, null, null, null, null, null, null, null, null);
    component.child.theForm = component.patRegForm;
  });

  it('should create', () => {
    // const getIDTypesSpy = spyOn(registrationService, 'getIDTypes').and.callFake(() => of({ Result: [] }));
    expect(component).toBeTruthy();
  });

  describe(`getPatientData`, () => {
    it(`should return reference to http service that obtains patient information`, () => {
      // Arrange
      const getPatientRegistrationSpy = spyOn(registrationService, 'getPatientRegistration').and.callFake(() =>
        of({ Data: testData.patReg })
      );
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      // Act
      component.getPatientData();

      // Assert
      expect(updateMyFooterSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getPatientFromDB`, () => {
    it(`should ret patient from Database`, () => {
      // Arrange
      const getPatDemoSpy = spyOn(patientService, 'getPatDemo').and.callFake(() =>
        of({
          Info: {},
          PrivacyProfileInfo: {},
        })
      );

      // Act
      // component.getPatientFromDB();

      // Assert
      expect(getPatDemoSpy).not.toHaveBeenCalled();
    });

    it(`should ret patient from Database`, () => {
      // Arrange
      component.patientOID = 7;
      const getPatDemoSpy = spyOn(patientService, 'getPatDemo').and.callFake(() =>
        of({
          Info: {},
          PrivacyProfileInfo: {},
        })
      );

      // Act
      // component.getPatientFromDB();

      // Assert
      expect(getPatDemoSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`assignFields`, () => {
    it(`should assign fields`, () => {
      // Arrange
      component.patientData = {};
      component.patientData.PatientIDNumbers = [
        {
          /** Facility */
          Facility: { OID: 1, Name: 'Test' },
          /** Patient ID Number */
          PatientIDNumber: '1',
          /** Patient ID Type */
          PatientIDType: { OID: 1, Name: 'Test' },
        },
      ];
      // const setFormStatusSpy = spyOn(component, 'setInquiryMode').and.callFake(() => null);
      component.hasUNVID = true;
      component.navParams = { firstName: 'test', lastName: 'test' };

      // Act
      component.assignFields();

      // Assert
      // expect(setFormStatusSpy).toHaveBeenCalled();
    });
  });

  describe(`updateFacilityState`, () => {
    it(`should set the enabled / disabled state for facilities in the PatientIDNumbers after the hasFacility has been loaded`, () => {
      // Arrange
      const getSpy = spyOn(component.patRegForm, 'get').and.callThrough();
      component.patient = { Info: {}, PrivacyProfileInfo: {} };

      // Act
      component.updateFacilityState();

      // Assert
      expect(getSpy).toHaveBeenCalled();
    });
  });

  describe(`validateTab`, () => {
    it(`should return whether tab is valid or not`, () => {
      // Arrange
      component.submittedInvalid = true;
      component.activeTabHeading = 'test';

      // Act
      component.validateTab();

      // Assert
      expect(component.validateTab()).toBeTruthy();
    });
  });

  describe(`setFormStatus`, () => {
    it(`should set Form Status`, () => {
      // Arrange
      component.isDirty = false;
      const markAsPristineSpy = spyOn(component.patRegForm, 'markAsPristine').and.callFake(() => null);

      // Act
      component.setFormStatus();

      // Assert
      expect(markAsPristineSpy).toHaveBeenCalled();
    });

    it(`should set Form Status 2`, () => {
      // Arrange
      component.isDirty = true;
      const markAsDirtySpy = spyOn(component.patRegForm, 'markAsDirty').and.callFake(() => null);

      // Act
      component.setFormStatus();

      // Assert
      expect(markAsDirtySpy).toHaveBeenCalled();
    });
  });

  describe(`initializePageTracking`, () => {
    it(`should update open items tabs, gather data from session, and set up local variables`, () => {
      // Arrange
      const parameters = { OpenItemsIndex: 0, FunctionCode: 'TEST', PatientOID: 1 };
      const GetOrInitializePillSpy = spyOn(component, 'getOrInitializePill').and.callFake(() => null);

      // Act
      component.initializePageTracking(parameters);

      // Assert
      expect(GetOrInitializePillSpy).toHaveBeenCalled();
    });
  });

  describe(`buildPatientData`, () => {
    it(`should description`, () => {
      // Arrange

      // Act
      component.buildPatientData();

      // Assert
    });
  });

  describe(`filterOutUNV`, () => {
    it(`should return idType array without UNV (Universal ID)`, () => {
      // Arrange
      const idTypeArray = [
        { OID: 1, Code: 'SSN', Name: 'SSN' },
        { OID: 2, Code: 'MRN', Name: 'MRN' },
        { OID: 7, Code: 'UNV', Name: 'Universal ID' },
      ];

      // Assert
      expect(component.filterOutUNV(idTypeArray).length).toEqual(2);
    });
  });

  describe(`invalidIDs`, () => {
    it(`should determine if there are invalid IDs`, () => {
      // Arrange
      const idValidationResp = [
        {
          PatientIDNumber: 'd',
          PatientIDType: {
            OID: 30,
            Name: 'ARS',
            Code: '9',
          },
          Valid: '',
        },
        {
          Facility: {
            OID: 1,
            Name: 'Midas General Hospital',
            Code: 'MGH',
          },
          PatientIDNumber: '4645',
          PatientIDType: {
            OID: 2,
            Name: 'MRN',
            Code: 'MRN',
          },
          Valid: 'This is not a valid number for this ID Type.',
        },
      ];

      // Assert
      expect(component.invalidIDs(idValidationResp)).toEqual(true);
    });

    it(`should determine if there are invalid IDs`, () => {
      // Arrange
      const idValidationResp = [
        {
          PatientIDNumber: 'd',
          PatientIDType: {
            OID: 30,
            Name: 'ARS',
            Code: '9',
          },
          Valid: '',
        },
      ];

      // Assert
      expect(component.invalidIDs(idValidationResp)).toEqual(false);
    });
  });
});
