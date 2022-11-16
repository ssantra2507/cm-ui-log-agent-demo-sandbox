import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DateComponent } from 'src/cm-core/controls/date/date.component';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { TextComponent } from 'src/cm-core/controls/text/text.component';
import { TimeComponent } from 'src/cm-core/controls/time/time.component';
import { RGContactsComponent } from './contacts.component';

describe('RGContactsComponent', () => {
  let component: RGContactsComponent;
  let fixture: ComponentFixture<RGContactsComponent>;
  const formBuilder: FormBuilder = new FormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async() => {
   await TestBed.configureTestingModule({
      declarations: [RGContactsComponent, DictionaryComponent, DateComponent, TimeComponent, TextComponent],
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
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: FormBuilder, useValue: formBuilder }, BsModalService, DatePipe, Utilities],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RGContactsComponent);
    component = fixture.componentInstance;
    component.theModel = {};
    component.theForm = formBuilder.group({
      /** Demographic Tab */
      Name: ['', Validators.required],
      UNVID: ['', Validators.required],
      PatientIDNumbers: new FormArray([]),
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
      Races: new FormArray([]),
      /** PhysiciansDirectives Tab */
      Physicians: new FormArray([]),
      AdvanceDirective: new FormArray([]),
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
      Contacts: new FormArray([]),
      /** Insurance Tab */
      Payer: new FormArray([]),
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`onContactsChanges`, () => {
    it(`should runs a subscription event which subscribes to changes in the Contacts form Array `, () => {
      // Arrange
      component.theForm = new FormGroup({
        Contacts: new FormArray([
          new FormGroup({
            ContactAddress1: new FormControl(''),
            ContactAddress2: new FormControl(''),
            ContactCity: new FormControl(''),
            ContactState: new FormControl(''),
            ContactZIP: new FormControl(''),
            ContactType: new FormControl(''),
          }),
        ]),
      });

      // Act
      component.onContactsChanges();

      // Assert
    });
  });

  describe(`manageDisabledDGridControls`, () => {
    it(`should manage the dependent grid disabled state`, () => {
      // Arrange
      component.currentFormGroup = new FormGroup({
        ContactAddress1: new FormControl(''),
        ContactAddress2: new FormControl(''),
        ContactCity: new FormControl(''),
        ContactState: new FormControl(''),
        ContactZIP: new FormControl(''),
        ContactType: new FormControl(''),
      });
      component.isInquiry = false;
      const disableControlSpy = spyOn(component, 'disableControl').and.callThrough();

      // Act
      component.manageDisabledDGridControls();

      // Assert
      expect(disableControlSpy).toHaveBeenCalled();
    });
  });

  describe(`getRowDetailLabel`, () => {
    it(`should get the row detail label which is dependant on the values of the relevant form fields in the selected row.`, () => {
      // Arrange
      component.theForm = new FormGroup({
        Contacts: new FormArray([
          new FormGroup({
            ContactAddress1: new FormControl(''),
            ContactAddress2: new FormControl(''),
            ContactCity: new FormControl(''),
            ContactState: new FormControl(''),
            ContactZIP: new FormControl(''),
            ContactType: new FormControl(''),
          }),
        ]),
      });
      component.currentRow = 0;

      // Assert
      expect(component.getRowDetailLabel()).toEqual('Details for ...');
    });
  });

  describe(`checkForValidZip`, () => {
    it(`should check if zip code is valid`, () => {
      // Arrange
      component.theForm = new FormGroup({
        Contacts: new FormArray([
          new FormGroup({
            ContactAddress1: new FormControl(''),
            ContactAddress2: new FormControl(''),
            ContactCity: new FormControl(''),
            ContactState: new FormControl(''),
            ContactZIP: new FormControl(''),
            ContactType: new FormControl(''),
          }),
        ]),
      });
      component.currentRow = 0;

      // Act
      component.checkForValidZip();

      // Assert
      expect(component.invalidZip).toEqual(false);
    });
  });
});
