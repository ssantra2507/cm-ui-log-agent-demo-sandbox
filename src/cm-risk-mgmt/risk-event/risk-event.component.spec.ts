import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Directive, NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { FormlyModule } from '@ngx-formly/core';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthenticationService,
  DictionaryService,
  LockingService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { of } from 'rxjs';
import * as testData from 'src/cm-app/app/test-data/variables';
import { RiskEventComponent } from './risk-event.component';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }

  hasFunctionOrWorklistFunctionSecurity(functionCode: string, checkAuth = true, checkWorklist = true): boolean {
    return true;
  }
}

xdescribe('RiskEventComponent', () => {
  let component: RiskEventComponent;
  let patientService: PatientService;
  let fb: UntypedFormBuilder;
  let riskEventService: RiskEventService;
  let router: Router;
  let toastr: ToastrService;
  let modalService: BsModalService;
  let dictionaryService: DictionaryService;
  let customValidators: CMValidators;
  let lockingService: LockingService;
  let fixture: ComponentFixture<RiskEventComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [RiskEventComponent],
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
        ModalModule.forRoot(),
        FormlyModule,
        BrowserAnimationsModule,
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
        AuthenticationService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RiskEventComponent);
    component = fixture.componentInstance;
    patientService = TestBed.inject(PatientService);
    router = TestBed.inject(Router);
    toastr = TestBed.inject(ToastrService);
    modalService = TestBed.inject(BsModalService);
    dictionaryService = TestBed.inject(DictionaryService);
    fb = TestBed.inject(UntypedFormBuilder);
    riskEventService = TestBed.inject(RiskEventService);
    customValidators = TestBed.inject(CMValidators);
    lockingService = TestBed.inject(LockingService);
    fixture.detectChanges();
  });

  beforeEach(() => {
    component.riskEvent = testData.riskEvent;
    component.riskEventForm = fb.group(
      {
        NonPTName: ['', Validators.required],
        NonPTID: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
        NonPTDOB: [
          '',
          [
            customValidators.noFutureDateValidator(),
            customValidators.notAfterOtherDateValidator('DateOfEvent', 'Event Date'),
            customValidators.dateSyntaxValidator(),
          ],
        ],
        CurrentAge: null,
        NonPTAge: null,
        NonPTOccupation: ['', customValidators.noInvalidCacheCharacters()],
        NonPTSex: null,
        NonPTAddress1: ['', customValidators.noInvalidCacheCharacters()],
        NonPTAddress2: ['', customValidators.noInvalidCacheCharacters()],
        NonPTCity: ['', customValidators.noInvalidCacheCharacters()],
        NonPTState: null,
        NonPTZIP: ['', customValidators.zipCodeValidator()],
        NonPTHomePhone: ['', customValidators.noInvalidCacheCharacters()],
        NonPTWorkPhone: ['', customValidators.noInvalidCacheCharacters()],
        NonPTCellPhone: ['', customValidators.noInvalidCacheCharacters()],
        OID: ['', Validators.required],
        PatientOID: ['', Validators.required],
        EncounterOID: ['', Validators.required],
        Facility: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
        DateReceived: [
          '',
          [
            Validators.required,
            customValidators.noFutureDateValidator(),
            customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date'),
            customValidators.dateSyntaxValidator(),
          ],
        ],
        DateOfEvent: [
          '',
          [
            Validators.required,
            customValidators.noFutureDateValidator(),
            customValidators.dateSyntaxValidator(),
            customValidators.notBeforeOtherDateValidator('NonPTDOB', ' Birth Date'),
            customValidators.isBeforeBirthDate(patientService),
          ],
        ],
        EventNo: [
          '',
          {
            validators: [
              Validators.required,
              customValidators.noInvalidCacheCharacters(),
              component.eventNumberDuplicate(),
            ],
            updateOn: 'blur',
          },
        ],
        // event number needs an async validator but it isn't working with the overall form validation:
        //  [customValidators.eventNumberDuplicate(component.riskEventService)]]
        // May need to make this run on form field changed, and on the subscription set a local variable that can be checked synchronously.

        Location: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
        Type: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
        EnteredBy: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
        RiskParameters: [fb.array([]), customValidators.noDuplicateValidator('Parameter')], // Validator requires the dict key field. (Name of Dict object)
        InfoSource: [''],
        Time: ['', customValidators.validateTime()],
        Shift: ['', customValidators.noInvalidCacheCharacters()],
        Significance: null,
        Room: ['', customValidators.noInvalidCacheCharacters()],
        Quantity: ['', [Validators.pattern('\\d{0,3}'), customValidators.noInvalidCacheCharacters()]],
        PhysNotified: false,
        physiciannotified: false,
        NotifiedPhysician: null,
        Status: null,
        statusObject: null,
        Liability: false,
        potentialliability: false,
        DateClosed: [
          '',
          [
            customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date'),
            customValidators.dateSyntaxValidator(),
          ],
        ],
        PhysicianWitnesses: [fb.array([]), customValidators.noDuplicateValidator('PhysicianWitness')], // Validator requires the dict key field. (Name of Dict object)
        EmployeeWitnesses: [fb.array([]), customValidators.noDuplicateValidator('EmployeeWitness')], // Validator requires the dict key field. (Name of Dict object)
        OtherWitnesses: fb.array(['', customValidators.noInvalidCacheCharacters()]),
        Employees: [fb.array([]), customValidators.noDuplicateValidator('Employee')], // Validator requires the dict key field. (Name of Dict object)
        Departments: [fb.array([]), customValidators.noDuplicateValidator('AttrDepartment')], // Validator requires the dict key field. (Name of Dict object)
        AttributionPhysicians: [fb.array([]), customValidators.noDuplicateValidator('AttributionPhysician')], // Validator requires the dict key field. (Name of Dict object)
        outcome: '',
        outcomesComment: '',
        Comment: ['', customValidators.noInvalidCacheCharacters()],
        Outcomes: [fb.array([]), customValidators.noDuplicateValidator('Outcome')], // Validator requires the dict key field. (Name of Dict object)
        outcomesTreatment: '',
        Treatment: ['', customValidators.noInvalidCacheCharacters()],
        Interventions: fb.array([
          fb.group({
            Intervention: [component.emptyDictEntry, [customValidators.conditionallyRequired()]],
            InterventionDate: ['', [customValidators.dateSyntaxValidator()]],
          }),
        ]),
        Referrals: fb.array([
          fb.group({
            Comments: ['', customValidators.noInvalidCacheCharacters()],
            DateReferred: ['', [customValidators.dateSyntaxValidator()]],
            DateResponseExpected: ['', [customValidators.dateSyntaxValidator()]],
            DateResponseReceived: ['', [customValidators.dateSyntaxValidator()]],
            Disposition: component.emptyDictEntry,
            Person: ['', customValidators.noInvalidCacheCharacters()],
            Reason: ['', customValidators.noInvalidCacheCharacters()],
            RefToDepartment: component.emptyDictEntry,
            RefFromDepartment: component.emptyDictEntry,
            RefFromEmployee: component.emptyDictEntry,
            RefToEmployee: component.emptyDictEntry,
            Actions: [fb.array([]), customValidators.noDuplicateValidator('Action')],
            Files: fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
          }),
        ]),
        Abstract: ['', customValidators.noInvalidCacheCharacters()],
        Files: fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
      },
      { validator: component.validateTab() }
    );
    component.child = new UserFieldsComponent(null, null, null, null, null, null, null, null, null, null, null ,null);
    component.child.theForm = component.riskEventForm;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`getPatientFromDB`, () => {
    it(`should get Patient From DB`, () => {
      // Arrange
      spyOn(patientService, 'getPatDemo').and.callFake(() =>
        of({
          Info: { Name: 'test' },
        })
      );

      // Act
      component.getPatientFromDB();

      // Assert
      expect(component.patient.Info.Name).toEqual('test');
    });
  });

  describe(`getRiskEventFromDB`, () => {
    it(`should get Risk Event From DB`, () => {
      // Arrange
      spyOn(riskEventService, 'getRiskEvent').and.callFake(() => of({ Data: testData.riskEvent }));

      // Act
      component.getRiskEventFromDB();

      // Assert
      expect(component.riskEvent).toEqual(testData.riskEvent);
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
      component.isTabReadOnly(testData.midasUser, '', 'RETN', 'RITN');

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

  describe(`assignFields`, () => {
    it(`should assign Fields`, () => {
      // Arrange
      component.riskEvent = testData.riskEvent;
      spyOn(component, 'setInquiryMode').and.callFake(() => null);
      spyOn(component, 'setRiskEvent').and.callFake(() => null);
      spyOn(component, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'isEventNumberDuplicated').and.callFake(() => null);
      spyOn(component, 'setUserTabProfile').and.callFake(() => null);
      const handleNonPatientFieldsSpy = spyOn(component, 'handleNonPatientFields').and.callFake(() => null);

      // Act
      component.assignFields();

      // Assert
      expect(handleNonPatientFieldsSpy).toHaveBeenCalled();
    });
  });

  describe(`handleNonPatientFields`, () => {
    it(`should update the riskEventForm for non-patient data`, () => {
      // Arrange
      component.formTabs.tabs = [];
      component.patientOID = 1;
      spyOn(patientService, 'setNonPatient').and.callFake(() => null);
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      // Act
      component.handleNonPatientFields();

      // Assert
      expect(updateMyFooterSpy).not.toHaveBeenCalled();
    });

    it(`should update the riskEventForm for non-patient data`, () => {
      // Arrange
      component.nonPatientNameParam = 'test';
      component.riskEvent = testData.riskEvent;
      component.formTabs.tabs = [];
      component.patientOID = 0;
      spyOn(patientService, 'setNonPatient').and.callFake(() => null);
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      // Act
      component.handleNonPatientFields();

      // Assert
      expect(updateMyFooterSpy).toHaveBeenCalled();
    });
  });

  describe(`setFormStatus`, () => {
    it(`should set Form Status`, () => {
      // Arrange
      component.isDirty = true;
      const markAsTouchedSpy = spyOn(component.riskEventForm, 'markAsTouched').and.callFake(() => null);

      // Act
      component.setFormStatus();

      // Assert
      expect(markAsTouchedSpy).toHaveBeenCalled();
    });
  });

  describe(`setInquiryMode`, () => {
    it(`should enable the read only inquiry mode for risk events`, () => {
      // Arrange
      component.functionCode = 'RI';
      component.riskEvent = testData.riskEvent;
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      // Act
      component.setInquiryMode();

      // Assert
      expect(updateMyFooterSpy).toHaveBeenCalled();
    });
  });

  describe(`cleanupPage`, () => {
    it(`should clean up Page`, () => {
      // Arrange
      component.riskEvent = testData.riskEvent;
      spyOn(lockingService, 'removeLock').and.callFake(() => null);
      spyOn(component, 'purgeSelf').and.callFake(() => null);
      const clearPatientSpy = spyOn(patientService, 'clearPatient').and.callFake(() => null);

      // Act
      component.cleanupPage();

      // Assert
      expect(component.pageCleanup).toEqual(true);
    });
  });

  describe(`saveForm`, () => {
    it(`should save Form`, () => {
      // Arrange
      spyOn(component, 'buildRiskEvent').and.callFake(() => null);
      spyOn(component, 'updateFormValidity').and.callFake(() => null);
      spyOn(riskEventService, 'isRiskManagementIncidentUnique').and.callFake(() => of(true));
      spyOn(component, 'finishSave').and.callFake(() => null);
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      // Act
      component.saveForm(true,'save');

      // Assert
      expect(processInvalidSaveSpy).toHaveBeenCalled();
    });
  });

  describe(`checkReferrals`, () => {
    it(`should check Referrals`, () => {
      // Assert
      expect(component.checkReferrals()).toBeTruthy();
    });
  });

  describe(`buildRiskEvent`, () => {
    it(`should build Risk Event`, () => {
      // Arrange
      // spyOn(component, 'cleanUpForm').and.callFake(() => null);

      // Act

      // Assert
      expect(component.buildRiskEvent()).toBeTruthy();
    });
  });

  describe(`cleanUpForm`, () => {
    it(`should clean Up Form`, () => {
      // Arrange
      component.riskEvent = testData.riskEvent;
      spyOn(component, 'clearEmpty').and.callFake(() => null);
      const clearEmptyReferralSpy = spyOn(component, 'clearEmptyReferral').and.callFake(() => null);

      // Act
      // component.cleanUpForm();

      // Assert
      expect(clearEmptyReferralSpy).toHaveBeenCalled();
    });
  });

  describe(`hasDeletePermission`, () => {
    it(`should check Delete Permission`, () => {
      // Arrange
      component.riskEvent = testData.riskEvent;
      component.isInquiryMode = false;

      // Act

      // Assert
    });
  });

  describe(`test`, () => {
    it(`should description`, () => {
      // Arrange

      // Act

      // Assert
      expect(1).toEqual(1);
    });
  });
});
