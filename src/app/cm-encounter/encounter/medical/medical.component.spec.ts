import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { MedicalComponent } from './medical.component';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('MedicalComponent', () => {
  let component: MedicalComponent;
  let fixture: ComponentFixture<MedicalComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MedicalComponent, DictionaryComponent],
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
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MedicalComponent);
    const emptyDictEntry = { OID: 0, Code: '', Name: '' };
    component = fixture.componentInstance;

    component.theForm = formBuilder.group({
      AdmittingSource: emptyDictEntry,
      ReferralSource: emptyDictEntry,
      MedicalGroup: emptyDictEntry,
      AdmittingSpecialty: emptyDictEntry,
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
