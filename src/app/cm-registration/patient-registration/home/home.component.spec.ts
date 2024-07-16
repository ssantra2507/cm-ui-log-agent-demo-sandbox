import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { RGHomeComponent } from './home.component';
import { ReactiveFormsModule, UntypedFormArray, Validators, UntypedFormBuilder, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { DateComponent } from 'src/app/cm-core/controls/date/date.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('RGHomeComponent', () => {
  let component: RGHomeComponent;
  let fixture: ComponentFixture<RGHomeComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RGHomeComponent, DictionaryComponent, TextComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        FormsModule,
        TypeaheadModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        ApiCoreService,
        ApiAuthService,
        ApiHomeService,
        ApiPatientService,
        Utilities,
      ],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RGHomeComponent);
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
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`checkForValidEmail`, () => {
    it(`should check if email address is valid`, () => {
      // Act
      component.checkForValidEmail();

      // Assert
      expect(component.invalidEmail).toEqual(false);
    });
  });

  describe(`checkForValidZip`, () => {
    it(`should check if zip code is valid`, () => {
      // Act
      component.checkForValidZip();

      // Assert
      expect(component.invalidZip).toEqual(false);
    });
  });

  describe(`stateChanged`, () => {
    it(`should change the state name value to the abbreviated state name to match .net`, () => {
      // Arrange('
      const stateControl = component.theForm.get('State');
      const setValueSpy = spyOn(stateControl, 'setValue').and.callThrough();

      // Act
      component.stateChanged();

      // Assert
      expect(setValueSpy).not.toHaveBeenCalled();
    });
  });
});
