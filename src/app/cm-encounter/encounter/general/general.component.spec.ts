import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { DictionaryLocalComponent } from 'src/app/cm-core/controls/dictionarylocal/dictionarylocal.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  RegistrationService as ApiRegistrationService,
} from 'projects/cm-midas-api';
import { PatientService } from 'src/app/cm-services/public-api';
import { EncounterModel } from '../../classes/encounter-model';
import { EncounterGeneralComponent } from './general.component';

xdescribe('EncounterGeneralComponent', () => {
  let component: EncounterGeneralComponent;
  let fixture: ComponentFixture<EncounterGeneralComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [
        EncounterGeneralComponent,
        DictionaryComponent,
        DictionaryLocalComponent,
        DateComponent,
        TimeComponent,
        TextComponent,
      ],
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
        PatientService,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        Utilities,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EncounterGeneralComponent);
    const customValidators = new CMValidators();
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    const emptyDictEntry = { OID: 0, Code: '', Name: '' };
    component.theForm = formBuilder.group({
      AccountNo: ['', [Validators.required, customValidators.noInvalidCacheCharacters()]],
      Facility: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      EncounterTypeCurrent: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      StartDate: [
        '',
        [Validators.required, customValidators.dateSyntaxValidator(), customValidators.noFutureDateValidator()],
      ],
      PrincipalPayer: emptyDictEntry,
      SecondaryPayer: emptyDictEntry,
      AdmittingStatus: emptyDictEntry,
      AdmittingService: emptyDictEntry,
      PrimaryCarePhysician: emptyDictEntry,
      StartTime: '',
      EndTime: '',
      EncounterIDNumbers: formBuilder.array([]),
      Providers: formBuilder.array([]),
    });
    component.encounterIdValidation = [];

    fixture.detectChanges();
  });

  // one of the validators has to be passed in as an input parameter, and so the unit test needs to create the Encounter Component before the General Component can be created.
  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
