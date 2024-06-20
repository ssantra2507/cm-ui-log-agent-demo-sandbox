import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PayerDetailsTabComponent } from './payer-details-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HCMService,
  PatientService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';

describe('PayerDetailsTabComponent', () => {
  let component: PayerDetailsTabComponent;
  let fixture: ComponentFixture<PayerDetailsTabComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  let emptyDictEntry = { OID: 0, Code: '', Name: '' };
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PayerDetailsTabComponent,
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
        FormBuilder,
        HCMService,
        PatientService
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PayerDetailsTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      AuthorizationNo: [''],
            CertificationRequired: [''],
            CoverageOption: [emptyDictEntry],
            DateOfProcessing: [''],
            DateOfServiceBegin: [''],
            DateOfServiceEnd: [''],
            GroupID: [''],
            Payer: [emptyDictEntry],
            PayerComments: [''],
            PayerStatus: [emptyDictEntry],
            PolicyNo: [''],
            ReimbursementType: [emptyDictEntry],
            RelationshipOfSubscriber: [emptyDictEntry],
            Subscriber: [''],
            SubscriberSSN: [''],
            HiddenSSN: [''],
            Files: [{ File: { OID: 0, Code: '', Name: '' } }],
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
