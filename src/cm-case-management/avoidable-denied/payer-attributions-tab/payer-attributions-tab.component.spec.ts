import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PayerAttributionsTabComponent } from './payer-attributions-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';

import { ActivatedRoute, convertToParamMap } from '@angular/router';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HCMService,
  PatientService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';

describe('PayerAttributionsTabComponent', () => {
  let component: PayerAttributionsTabComponent;
  let fixture: ComponentFixture<PayerAttributionsTabComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PayerAttributionsTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [
        Utilities,
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        BsModalService,
        CMValidators,
        HCMService,
        PatientService,
        FormBuilder,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'URAD',
              }),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PayerAttributionsTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      PayerADDays: new FormControl('15'),
      DateOfDenial: new FormControl('15/12/2024'),
      AuthorizationNo: new FormControl('15'),
      CaseIDNo: new FormControl('15'),
      InsuranceNo: new FormControl('15'),
      NonAttributedCauses: new FormArray([
        new FormGroup({
          NonAttributedCause: new FormControl('10'),
          NonAttributedCauseDays: new FormControl('10'),
          FieldID: new FormControl('15'),
        }),
      ]),
      DepartmentAttribution: new FormArray([
        new FormGroup({
          Department: new FormControl('10'),
          DepartmentDays: new FormControl('12'),
          FieldID: new FormControl('15'),
        }),
      ]),
      PhysicianAttribution: new FormArray([
        new FormGroup({
          Physician: new FormControl(''),
          FieldID: new FormControl(''),
        }),
      ]),
    });
    // fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
