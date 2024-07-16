import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PayerDetailsTabComponent } from './payer-details-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder, FormControl, ReactiveFormsModule, RequiredValidator } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HCMService,
  PatientService,
  SecureCommentInfo,
} from 'projects/cm-midas-api';
import { CoreService } from 'src/cm-services/public-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { of, throwError } from 'rxjs';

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

  describe('secure comments', () => {
    it('should set comment as secure', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        of({ Secured: false } as SecureCommentInfo)
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
      expect(component.securePayerComments).toBeFalse();
    });

    it('should throw error ', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        throwError(() => new Error('No response'))
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
      expect(component.securePayerComments).toBeTrue();
    });
  });

  describe('validation error', () => {
    it('should throw validation error', () => {
      const validationSpy = spyOn(Utilities, 'validationError').and.returnValue(false);

      const hasError = component.validationError(
        new FormControl('')
      );

      expect(validationSpy).toHaveBeenCalled();
      expect(hasError).toBeFalsy();
    })

    it('SSN formatting', () => {
      const utilInject = fixture.debugElement.injector.get(Utilities)
      const SSNSpy = spyOn(utilInject, 'formatSSN').and.callThrough();
      component.theForm.get('SubscriberSSN').setValue('123456789')
      component.formatSSN(
        component.theForm,
        'SubscriberSSN'
      );

      expect(SSNSpy).toHaveBeenCalled();
      expect(component.theForm.get('SubscriberSSN').value).toBe('123-45-6789')
    })
  })
});
