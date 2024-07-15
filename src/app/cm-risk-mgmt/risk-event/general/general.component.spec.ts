import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ChangeDetectorRef, Directive, NO_ERRORS_SCHEMA } from '@angular/core';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DateComponent } from 'src/app/cm-core/controls/date/date.component';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  RegistrationService as ApiRegistrationService,
  RiskService as ApiRiskService,
} from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import * as testData from 'src/app/cm-app/test-data/variables';
import { GeneralComponent } from './general.component';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }

  hasFunctionOrWorklistFunctionSecurity(functionCode: string, checkAuth = true, checkWorklist = true): boolean {
    return true;
  }
}

xdescribe('GeneralComponent', () => {
  let component: GeneralComponent;
  let cd: ChangeDetectorRef;
  let fixture: ComponentFixture<GeneralComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [GeneralComponent, DictionaryComponent, DateComponent, TimeComponent, TextComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TooltipModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        FormsModule,
        TypeaheadModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        DatePipe,
        ChangeDetectorRef,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiRiskService,
        Utilities,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(GeneralComponent);
    component = fixture.componentInstance;
    cd = TestBed.get(ChangeDetectorRef);
    component.theModel = {};
    component.theForm = formBuilder.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      EncounterOID: ['', Validators.required],
      Facility: [''],
      DateReceived: [
        '',
        [
          Validators.required,
          customValidators.noFutureDateValidator(),
          customValidators.notBeforeOtherDateValidator('DateOfEvent'),
          customValidators.dateSyntaxValidator(),
        ],
      ],
      DateOfEvent: [
        '',
        [Validators.required, customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator()],
      ],
      EventNo: ['', Validators.required],
      Location: ['', Validators.required],
      Type: ['', Validators.required],
      EnteredBy: ['', Validators.required],
      RiskParameters: new UntypedFormArray([]),
      riskParameterName: '',
      InfoSource: '',
      Time: '',
      Shift: '',
      Significance: null,
      Room: '',
      Quantity: '',
      PhysNotified: false,
      physiciannotified: false,
      NotifiedPhysician: null,
      Status: null,
      statusName: '',
      statusObject: null,
      Liability: false,
      potentialliability: false,
      DateClosed: [
        '',
        [customValidators.notBeforeOtherDateValidator('DateOfEvent'), customValidators.dateSyntaxValidator()],
      ],
      witnessPhysician: '',
      witnessEmployee: '',
      witnessOther: '',
      outcome: '',
      outcomesTreatment: '',
      outcomesComment: '',
      Comment: '',
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should initialize the General tab`, () => {
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
    });
  });

  describe(`updateEventNumber`, () => {
    it(`should update the Event number field when it is empty and the event date is entered`, () => {
      // Arrange
      component.isLoading = false;
      const logSpy = spyOn(console, 'log').and.callFake(() => null);

      // Act
      component.updateEventNumber();

      // Assert
      expect(logSpy).not.toHaveBeenCalled();
    });
  });

  describe(`onEventDateChange`, () => {
    it(`should set the value of the age of the event when the event date changes`, () => {
      // Arrange
      const updateEventNumberSpy = spyOn(component, 'updateEventNumber').and.callFake(() => null);

      // Act
      component.onEventDateChange();

      // Assert
      expect(updateEventNumberSpy).toHaveBeenCalled();
    });
  });
});
