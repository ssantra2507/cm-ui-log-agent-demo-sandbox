import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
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
  PatientService as ApiPatientService,
  RegistrationService as ApiRegistrationService,
} from 'projects/cm-midas-api';
import { RGDemographicsComponent } from './demographics.component';

xdescribe('RGDemographicsComponent', () => {
  let component: RGDemographicsComponent;
  let fixture: ComponentFixture<RGDemographicsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [RGDemographicsComponent, DictionaryComponent, DateComponent, TimeComponent, TextComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        FormsModule,
        TypeaheadModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        DatePipe,
        Utilities,
        ApiCoreService,
        ApiAuthService,
        ApiRegistrationService,
        ApiPatientService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RGDemographicsComponent);
    component = fixture.componentInstance;
    component.theModel = {};
    component.theForm = formBuilder.group({
      /** Demographic Tab */
      Name: ['', Validators.required],
      UNVID: ['', Validators.required],
      PatientIDNumbers: new UntypedFormArray([]),
      DOB: [
        '',
        [Validators.required, , customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator()],
      ],
      Age: '',
      Sex: ['', Validators.required],
      DateOfDeath: [
        '',
        [
          customValidators.noFutureDateValidator(),
          customValidators.dateSyntaxValidator(),
          customValidators.notBeforeOtherDateValidator('DOB'),
        ],
      ],
      Hispanic: '',
      MaritalStatus: '',
      Language: '',
      Citizenship: '',
      Religion: '',
      Races: new UntypedFormArray([]),
      /** PhysiciansDirectives Tab */
      Physicians: new UntypedFormArray([]),
      AdvanceDirective: new UntypedFormArray([]),
      /** Home Tab */
      Address1: '',
      Address2: '',
      City: '',
      HomeCounty: '',
      State: '',
      ZIP: '',
      HomeCountry: '',
      HomePhoneNumber: '',
      HomeEmail: '',
      /** Work Tab */
      WorkAddress1: '',
      WorkAddress2: '',
      WorkCity: '',
      WorkCounty: '',
      WorkState: '',
      WorkZIP: '',
      WorkCountry: '',
      WorkPhoneNumber: '',
      WorkEmail: '',
      Organization: '',
      Occupation: '',
      VocationalEffort: '',
      /** Contacts Tab */
      Contacts: new UntypedFormArray([]),
      /** Insurance Tab */
      Payer: new UntypedFormArray([]),
      Facility: '',
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      // Arrange
      const changes = {};
      const nameValidationErrorSpy = spyOn(component, 'nameValidationError').and.callThrough();

      // Act
      component.ngOnChanges(changes);

      // Assert
      expect(nameValidationErrorSpy).not.toHaveBeenCalled();
    });
  });

  describe(`dateOfDeathValidationError`, () => {
    it(`should description`, () => {
      // Arrange
      // Act
      // Assert
      expect(component.dateOfDeathValidationError()).toEqual(false);
    });
  });

  describe(`onDateChange`, () => {
    it(`should description`, () => {
      // Arrange
      const calculateAgeSpy = spyOn(component.utils, 'calculateAge').and.callFake(() => null);

      // Act
      component.onDateChange();

      // Assert
      expect(calculateAgeSpy).not.toHaveBeenCalled();
    });
  });

  describe(`universalIDValidationErrorMoved`, () => {
    it(`should return whether UNVID is valid or not`, () => {
      // Arrange
      // Act
      // Assert
      expect(component.universalIDValidationErrorMoved()).toEqual(false);
    });
  });

  describe(`nameValidationError`, () => {
    it(`should return whether name is valid or not`, () => {
      // Arrange

      // Act

      // Assert
      expect(component.nameValidationError()).toEqual(false);
    });
  });

  describe(`isInvalidPatientID`, () => {
    it(`should determine if there is an error message for a Patient ID Number`, () => {
      // Arrange
      component.patientIdValidation = [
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
      expect(component.isInvalidPatientID(0)).toEqual(false);
      expect(component.isInvalidPatientID(1)).toEqual(true);
    });
  });
});
