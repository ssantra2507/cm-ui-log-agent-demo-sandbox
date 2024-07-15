import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { CMEncounterDiagnosisComponent } from './diagnosis.component';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { MultitextComponent } from 'src/app/cm-core/controls/multitext/multitext.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { UntypedFormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { EncounterModel } from '../../classes/encounter-model';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('CMEncounterDiagnosisComponent', () => {
  let component: CMEncounterDiagnosisComponent;
  let fixture: ComponentFixture<CMEncounterDiagnosisComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [CMEncounterDiagnosisComponent, DictionaryComponent, MultitextComponent, TextComponent],
      imports: [
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TypeaheadModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }, BsModalService],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CMEncounterDiagnosisComponent);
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
      DiagnosticOrders: formBuilder.array([]),
      Diagnoses: formBuilder.array([]),
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
