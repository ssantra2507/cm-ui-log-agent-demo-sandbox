import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { fakeAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { TestHarness } from 'src/cm-core/classes/testharness';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { CmCoreModule } from 'src/cm-core/public_api';
import { HelpService } from 'src/cm-help/service/help.service';
import { AuthService } from 'projects/cm-midas-api';
import { MidasUser } from 'src/cm-model/user';
import { RulesService } from 'src/cm-services/core/rules.service';
import { PatientRelationsService } from 'src/cm-services/risk-mgmt/patient-relations.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { Observable, of, throwError } from 'rxjs';
import * as testData from 'src/cm-app/app/test-data/variables';
import { PatientRelationsGeneralComponent } from './general/general.component';
import { PatientRelationsComponent } from './patient-relations.component';

class TestingComponent {}

class MockUserFieldsComponent extends UserFieldsComponent {
  userFieldsData() {
    return null;
  }
}

xdescribe('PatientRelationsComponent', () => {
  let component: PatientRelationsComponent;
  let patientService: PatientService;
  let riskEventService: RiskEventService;
  let patientRelationsService: PatientRelationsService;
  let fb: UntypedFormBuilder;
  let router: Router;
  let dictionaryService: DictionaryService;
  let toastr: ToastrService;
  let coreService: CoreService;
  let rulesService: RulesService;
  let customValidators: CMValidators;
  let authenticationService: AuthenticationService;
  let fixture: ComponentFixture<PatientRelationsComponent>;

  beforeEach(fakeAsync(() => {
    TestBed.configureTestingModule({
      declarations: [PatientRelationsComponent, PatientRelationsGeneralComponent],
      imports: [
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
        FormsModule,
        RouterTestingModule.withRoutes([
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
          { path: 'rde/home', component: TestingComponent },
        ]),
        HttpClientTestingModule,
        TypeaheadModule.forRoot(),
        BsDatepickerModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        CmCoreModule,
        PopoverModule.forRoot(),
        BrowserAnimationsModule,
      ],
      providers: [
        BsModalService,
        DatePipe,
        BsModalRef,
        CMValidators,
        AuthenticationService,
        PatientService,
        RiskEventService,
        PatientRelationsService,
        ToastrService,
        DictionaryService,
        OpenitemsService,
        LockingService,
        CoreService,
        AccessLogService,
        AuthService,
        HelpService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    const th = new TestHarness();
    const mUser: MidasUser = th.getDefaultUser();
    fixture = TestBed.createComponent(PatientRelationsComponent);
    component = fixture.componentInstance;
    patientService = TestBed.inject(PatientService);
    riskEventService = TestBed.inject(RiskEventService);
    patientRelationsService = TestBed.inject(PatientRelationsService);
    fb = TestBed.inject(UntypedFormBuilder);
    router = TestBed.inject(Router);
    dictionaryService = TestBed.inject(DictionaryService);
    toastr = TestBed.inject(ToastrService);
    coreService = TestBed.inject(CoreService);
    rulesService = TestBed.inject(RulesService);
    authenticationService = TestBed.inject(AuthenticationService);
    customValidators = TestBed.inject(CMValidators);
    fixture.detectChanges();
  });

  beforeEach(() => {
    component.formTabs = new TabsetComponent(null, null, null);
    component.patientOID = 1;
    component.encounterOID = 1;
    component.patientRelationsEvent = {
      /** OID */
      OID: 1,
      /** Lock ID */
      LockID: 1,
      /** Lock Message */
      LockMessage: 'test',
      /** Ext Screen ID */
      ExtScreenID: 'test',
      /** Abstract */
      _Abstract: 'test',
      /** Comment */
      Comment: 'test',
      /** Date Closed */
      DateClosed: 'test',
      /** Date of Event */
      DateOfEvent: 'test',
      /** Date Received */
      DateReceived: 'test',
      /** Departments */
      Departments: [],
      /** Employees */
      Employees: [],
      /** Encounter ID */
      EncID: 'test',
      /** Encounter OID */
      EncounterOID: 1,
      /** Entered By */
      EnteredBy: { OID: 1, Name: 'test' },
      /** Event Number */
      EventNo: 'test',
      /** Extended */
      Extended: { OID: 1, Name: 'test' },
      /** Facility */
      Facility: { OID: 1, Name: 'test' },
      /** FollowUpDate */
      FollowUpDate: 'test',
      /** Info Source */
      InfoSource: { OID: 1, Name: 'test' },
      /** Interventions */
      Interviews: [],
      /** Last Update */
      LastUpdate: 'test',
      /** Location */
      Loc: { OID: 1, Name: 'test' },
      /** Non Patient Age */
      NonPTAge: 'test',
      /** Non Patient ID */
      NonPTID: { OID: 1, Name: 'test' },
      /** Non Patient Name */
      NonPTName: 'test',
      /** Non Patient Date of Birth */
      NonPTDOB: 'test',
      /** Non Patient Sex */
      NonPTSex: 'test',
      /** Non Patient Address 1 */
      NonPTAddress1: 'test',
      /** Non Patient Address 2 */
      NonPTAddress2: 'test',
      /** Non Patient City */
      NonPTCity: 'test',
      /** Non Patient State */
      NonPTState: { OID: 1, Name: 'test' },
      /** Non Patient Zip Code */
      NonPTZIP: 'test',
      /** Non Patient Home Phone */
      NonPTHomePhone: 'test',
      /** Non Patient Work Phone */
      NonPTWorkPhone: 'test',
      /** Non Patient Cell Phone */
      NonPTCellPhone: 'test',
      /** Non Patient Occupation */
      NonPTOccupation: 'test',
      /** Notified Physician */
      NotifiedPhysician: { OID: 1, Name: 'test' },
      /** Outcomes */
      Outcomes: [],
      /** Patient OID */
      PatientOID: 1,
      /** Patient Relations Parameters */
      PatientRelationsParameters: [],
      /** Physician */
      Physicians: [],
      /** Physician Notified */
      PhysNotified: true,
      /** Referrals */
      Referrals: [],
      /** Reviewer */
      Reviewer: { OID: 1, Name: 'test' },
      /** RiskMgmt */
      RiskMgmt: true,
      /** Room */
      Room: 'test',
      /** Shift */
      Shift: 'test',
      /** Significance */
      Significance: { OID: 1, Name: 'test' },
      /** Status */
      Status: { OID: 1, Name: 'test' },
      /** Time */
      Time: 'test',
      /** Treatment */
      Treatment: 'test',
      /** Type */
      Types: [],
      /** Update By */
      UpdateBy: { OID: 1, Name: 'test' },
      /** Files */
      Files: [],
    };
    component.patientRelationsForm = component.getDefaultPatientRelationsForm();
    component.child = new UserFieldsComponent(null, null, null, null, null, null, null, null, null, null,null,null);
    component.child.theForm = component.patientRelationsForm;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnDestroy`, () => {
    it(`should hide modal`, () => {
      // Arrange
      component.attachModalRef = new BsModalRef();
      const hideSpy = spyOn(component.attachModalRef, 'hide').and.callThrough();

      // Act
      component.ngOnDestroy();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`getPatientFromDB`, () => {
    it(`should get Patient From DB`, () => {
      // Arrange
      spyOn(patientService, 'getPatDemo').and.callFake(() =>
        of({
          Info: {
            Name: 'test',
          },
        })
      );
      const setPatientSpy = spyOn(patientService, 'setPatient').and.callThrough();

      // Act
      component.getPatientFromDB();

      // Assert
      expect(setPatientSpy).toHaveBeenCalled();
    });

    it(`should handle error`, () => {
      // Arrange
      spyOn(patientService, 'getPatDemo').and.callFake(() => throwError('error'));
      const logSpy = spyOn(console, 'log').and.callThrough();

      // Act
      component.getPatientFromDB();

      // Assert
      expect(logSpy).toHaveBeenCalled();
    });
  });

  describe(`getSecureComments`, () => {
    it(`should get secure comments`, () => {
      // Arrange
      const getSecureCommentSpy = spyOn(coreService, 'getSecureComment').and.callFake(() => of({ Secured: false }));

      // Act
      component.getSecureComments();

      // Assert
      expect(getSecureCommentSpy).toHaveBeenCalled();
    });
  });

  describe(`getPatientRelationsFromDB`, () => {
    it(`should description`, () => {
      // Arrange
      spyOn(patientRelationsService, 'getPatientRelations').and.callFake(() =>
        of({
          Data: {},
          ExtScreenData: {},
        })
      );
      const assignFieldsSpy = spyOn(component, 'assignFields').and.callFake(() => null);

      // Act
      component.getPatientRelationsFromDB();

      // Assert
      expect(assignFieldsSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`assignFields`, () => {
    it(`should assign fields`, () => {
      // Arrange
      // const setInquiryModeSpy = spyOn(component, 'setInquiryMode').and.callFake(() => null);
      component.patientRelationsEvent = {
        /** OID */
        OID: 1,
        /** Lock ID */
        LockID: 1,
        /** Lock Message */
        LockMessage: 'test',
        /** Ext Screen ID */
        ExtScreenID: 'test',
        /** Abstract */
        _Abstract: 'test',
        /** Comment */
        Comment: 'test',
        /** Date Closed */
        DateClosed: 'test',
        /** Date of Event */
        DateOfEvent: 'test',
        /** Date Received */
        DateReceived: 'test',
        /** Departments */
        Departments: [],
        /** Employees */
        Employees: [],
        /** Encounter ID */
        EncID: 'test',
        /** Encounter OID */
        EncounterOID: 1,
        /** Entered By */
        EnteredBy: { OID: 1, Name: 'test' },
        /** Event Number */
        EventNo: 'test',
        /** Extended */
        Extended: { OID: 1, Name: 'test' },
        /** Facility */
        Facility: { OID: 1, Name: 'test' },
        /** FollowUpDate */
        FollowUpDate: 'test',
        /** Info Source */
        InfoSource: { OID: 1, Name: 'test' },
        /** Interventions */
        Interviews: [],
        /** Last Update */
        LastUpdate: 'test',
        /** Location */
        Loc: { OID: 1, Name: 'test' },
        /** Non Patient Age */
        NonPTAge: 'test',
        /** Non Patient ID */
        NonPTID: { OID: 1, Name: 'test' },
        /** Non Patient Name */
        NonPTName: 'test',
        /** Non Patient Date of Birth */
        NonPTDOB: 'test',
        /** Non Patient Sex */
        NonPTSex: 'test',
        /** Non Patient Address 1 */
        NonPTAddress1: 'test',
        /** Non Patient Address 2 */
        NonPTAddress2: 'test',
        /** Non Patient City */
        NonPTCity: 'test',
        /** Non Patient State */
        NonPTState: { OID: 1, Name: 'test' },
        /** Non Patient Zip Code */
        NonPTZIP: 'test',
        /** Non Patient Home Phone */
        NonPTHomePhone: 'test',
        /** Non Patient Work Phone */
        NonPTWorkPhone: 'test',
        /** Non Patient Cell Phone */
        NonPTCellPhone: 'test',
        /** Non Patient Occupation */
        NonPTOccupation: 'test',
        /** Notified Physician */
        NotifiedPhysician: { OID: 1, Name: 'test' },
        /** Outcomes */
        Outcomes: [],
        /** Patient OID */
        PatientOID: 1,
        /** Patient Relations Parameters */
        PatientRelationsParameters: [],
        /** Physician */
        Physicians: [],
        /** Physician Notified */
        PhysNotified: true,
        /** Referrals */
        Referrals: [],
        /** Reviewer */
        Reviewer: { OID: 1, Name: 'test' },
        /** RiskMgmt */
        RiskMgmt: true,
        /** Room */
        Room: 'test',
        /** Shift */
        Shift: 'test',
        /** Significance */
        Significance: { OID: 1, Name: 'test' },
        /** Status */
        Status: { OID: 1, Name: 'test' },
        /** Time */
        Time: 'test',
        /** Treatment */
        Treatment: 'test',
        /** Type */
        Types: [],
        /** Update By */
        UpdateBy: { OID: 1, Name: 'test' },
        /** Files */
        Files: [],
      };
      component.eventNoCached = '1';
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      // spyOn(this.patientRelationsForm.get('EventNo'), 'valueChanges').and.callFake(() => null);

      // Act
      component.assignFields();

      // Assert
      // expect(setInquiryModeSpy).toHaveBeenCalled();
    });
  });

  describe(`setUserTabProfile`, () => {
    it(`should set User Tab Profile`, () => {
      // Arrange

      // Act
      component.setUserTabProfile();

      // Assert
    });
  });

  describe(`setUserTabProfile`, () => {
    it(`should set User Tab Profile`, () => {
      // Arrange
      component.formTabs.tabs = [];
      const isTabReadOnlySpy = spyOn(component, 'isTabReadOnly').and.callThrough();

      // Act
      component.setUserTabProfile();

      // Assert
      expect(isTabReadOnlySpy).not.toHaveBeenCalled();
    });
  });

  describe(`removeTab`, () => {
    it(`should remove a tab if the user has netiher edit nor read only access to it`, () => {
      // Arrange
      component.formTabs.tabs = [];

      // Act
      component.isTabReadOnly(testData.midasUser, '', 'PETG', 'PITG');

      // Assert
      expect(component.formTabs.tabs).toBeTruthy();
    });
  });

  describe(`isTabReadOnly`, () => {
    it(`should check to see if a user does not have access to edit data on a tab, but has read only access`, () => {
      // Assert
      expect(component.isTabReadOnly(testData.midasUser, '', 'PETG', 'PITG')).toEqual(true);
    });
  });

  describe(`handleNonPatientFields`, () => {
    it(`should update the patientRelationsForm for non-patient data`, () => {
      // Arrange
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      // Act
      component.handleNonPatientFields();

      // Assert
      expect(updateMyFooterSpy).not.toHaveBeenCalled();
    });

    it(`should update the patientRelationsForm for non-patient data for new non patient`, () => {
      // Arrange
      component.patientOID = 0;
      component.encounterOID = 0;
      component.episodeOID = 0;
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      // Act
      component.handleNonPatientFields();

      // Assert
      expect(updateMyFooterSpy).toHaveBeenCalled();
      expect(component.disableFacilityField).toEqual(false);
    });

    it(`should update the patientRelationsForm for non-patient data for existing non-patient`, () => {
      // Arrange
      component.patientOID = 0;
      component.encounterOID = 0;
      component.episodeOID = 1;
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      // Act
      component.handleNonPatientFields();

      // Assert
      expect(updateMyFooterSpy).toHaveBeenCalled();
      expect(component.disableFacilityField).toEqual(true);
    });
  });

  describe(`setFormStatus`, () => {
    it(`should description`, () => {
      // Arrange
      component.isDirty = true;
      const markAsTouchedSpy = spyOn(component.patientRelationsForm, 'markAsTouched').and.callFake(() => null);

      // Act
      component.setFormStatus();

      // Assert
      expect(markAsTouchedSpy).toHaveBeenCalled();
    });
  });

  describe(`saveForm`, () => {
    it(`should save form`, () => {
      // Arrange
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      component.child = new UserFieldsComponent(null, null, null, null, null, null, null, null, null, null,null,null);
      component.child.theForm = component.patientRelationsForm;
      spyOn(component, 'updateFormValidity').and.callFake(() => null);
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      // Act
      component.saveForm();

      // Assert
      expect(processInvalidSaveSpy).toHaveBeenCalled();
    });
  });

  describe(`validateTab`, () => {
    it(`should validate Tab`, () => {
      // Assert
      expect(component.validateTab()).not.toEqual(null);
    });
  });

  describe(`isEventNumberDuplicated`, () => {
    it(`should update the duplicate EventNo`, () => {
      // Arrange
      component.patientRelationsForm = fb.group({
        EventNo: '111',
        OID: 1,
      });
      spyOn(patientRelationsService, 'isPatientRelIncidentUnique').and.callFake(() => of(true));

      // Act
      component.isEventNumberDuplicated();

      // Assert
      expect(component.duplicateEventNo).toEqual(true);
    });
  });

  describe(`deleteEntry`, () => {
    it(`should delete Relationship Entry`, () => {
      // Arrange
      const errorSpy = spyOn(console, 'error').and.callThrough();

      // Act
      component.deleteEntry();

      // Assert
      expect(errorSpy).not.toHaveBeenCalled();
    });
  });

  describe(`resetFormArrays`, () => {
    it(`should reset all arrays inside risk event form when the page is refreshed`, () => {
      // Arrange

      // Act
      component.resetFormArrays();

      // Assert
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      expect(faRef.length).toEqual(1);
    });
  });

  describe(`isTabValid`, () => {
    it(`should check the validity of the tab in question`, () => {
      // Arrange
      // Act
      component.isTabValid('test');
      // Assert
      expect(component.extScreenData).not.toEqual(null);
    });
  });

  describe(`buildExtScreenData`, () => {
    it(`should map User Fields values to ExtScreenData`, () => {
      // Arrange
      component.patientRelationsModel = {};
      component.patientRelationsModel.ExtScreen = { Data: null };

      // Act
      // component.buildExtScreenData();

      // Assert
    });
  });
});
