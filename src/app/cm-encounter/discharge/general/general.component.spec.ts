import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { DischargeGeneralComponent } from './general.component';
import { UntypedFormBuilder, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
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
import { Utilities } from 'src/app/cm-core/classes/utilities';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
} from 'projects/cm-midas-api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

xdescribe('DischargeGeneralComponent', () => {
  let component: DischargeGeneralComponent;
  let fixture: ComponentFixture<DischargeGeneralComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        DischargeGeneralComponent,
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
        Utilities,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DischargeGeneralComponent);
    const customValidators = new CMValidators();
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    (component.theForm = formBuilder.group({
      EndDate: [
        '',
        [customValidators.notBeforeOtherDateValidator('StartDate'), customValidators.dateSyntaxValidator()],
      ],
      EndTime: '',
      LOS: '',
      DischPhysician: { OID: 0, Code: '', Name: '' },
      DischDisposition: { OID: 0, Code: '', Name: '' },
      Diagnoses: formBuilder.array([
        formBuilder.group({
          DateOfOnset: ['', customValidators.dateSyntaxValidator()],
          Dx: { OID: 0, Code: '', Name: '' },
          DxPrincipal: '',
          PresentOnAdmission: { OID: 0, Code: '', Name: '' },
          Status: { OID: 0, Code: '', Name: '' },
        }),
      ]),
      APC: formBuilder.array([
        formBuilder.group({
          APC: { OID: 0, Code: '', Name: '' },
        }),
      ]),
      DRG: { OID: 0, Code: '', Name: '' },
      StateDRG: { OID: 0, Code: '', Name: '' },
      PrincipalPayer: { OID: 0, Code: '', Name: '' },
    })),
      fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
