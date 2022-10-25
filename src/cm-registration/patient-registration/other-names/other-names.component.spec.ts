import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { RGOtherNamesComponent } from './other-names.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, FormArray, Validators, FormBuilder, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { DateComponent } from 'src/cm-core/controls/date/date.component';
import { TimeComponent } from 'src/cm-core/controls/time/time.component';
import { TextComponent } from 'src/cm-core/controls/text/text.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';

describe('RGOtherNamesComponent', () => {
  let component: RGOtherNamesComponent;
  let fixture: ComponentFixture<RGOtherNamesComponent>;
  const formBuilder: FormBuilder = new FormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RGOtherNamesComponent, DictionaryComponent, TextComponent],
      imports: [ReactiveFormsModule, HttpClientTestingModule, FormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: FormBuilder, useValue: formBuilder }],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RGOtherNamesComponent);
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
});
