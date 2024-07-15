import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { CMEncounterOtherComponent } from './other.component';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, Validators } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MultitextComponent } from 'src/app/cm-core/controls/multitext/multitext.component';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { EncounterModel } from '../../classes/encounter-model';
import { ToastrModule } from 'ngx-toastr';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('OtherComponent', () => {
  let component: CMEncounterOtherComponent;
  let fixture: ComponentFixture<CMEncounterOtherComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [CMEncounterOtherComponent, DictionaryComponent, MultitextComponent, TextComponent],
      imports: [
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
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
    fixture = TestBed.createComponent(CMEncounterOtherComponent);
    const emptyDictEntry = { OID: 0, Code: '', Name: '' };
    component = fixture.componentInstance;
    const customValidators = new CMValidators();

    component.theModel = new EncounterModel();

    component.theForm = formBuilder.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      EncounterOID: ['', Validators.required],
      Facility: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      EncounterTypeCurrent: ['', Validators.required],
      AdmittingSource: emptyDictEntry,
      ReferralSource: emptyDictEntry,
      MedicalGroup: emptyDictEntry,
      AdmittingSpecialty: emptyDictEntry,
      Location: emptyDictEntry,
      PrincipalPayer: emptyDictEntry,
      SecondaryPayer: emptyDictEntry,
      Room: ['', customValidators.noInvalidCacheCharacters()],
      AccommodationType: emptyDictEntry,
      Complaints: formBuilder.array(['', customValidators.noInvalidCacheCharacters()]),
      EncounterComments: ['', customValidators.noInvalidCacheCharacters()],
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
