import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { DischargeSeverityComponent } from './severity.component';
import { UntypedFormBuilder, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { DictionaryLocalComponent } from 'src/app/cm-core/controls/dictionarylocal/dictionarylocal.component';
import { DateComponent } from 'src/app/cm-core/controls/date/date.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EncounterModel } from '../../classes/encounter-model';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Utilities } from 'src/app/cm-core/classes/utilities';

describe('DischargeSeverityComponent', () => {
  let component: DischargeSeverityComponent;
  let fixture: ComponentFixture<DischargeSeverityComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        DischargeSeverityComponent,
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
        ModalModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        DatePipe,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        Utilities,
      ],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DischargeSeverityComponent);
    const customValidators = new CMValidators();
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    (component.theForm = formBuilder.group({
      APRDRG: { OID: 0, Code: '', Name: '' },
      APRMDC: { OID: 0, Code: '', Name: '' },
      APRDRGSeverity: { OID: 0, Code: '', Name: '' },
      APRDRGRiskOfMortality: { OID: 0, Code: '', Name: '' },
      SeverityAdmission: '',
      SeverityOutcome: '',
      SeverityOther: '',
    })),
      fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
