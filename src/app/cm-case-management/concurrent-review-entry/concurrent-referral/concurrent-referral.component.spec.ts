import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConcurrentReferralComponent } from './concurrent-referral.component';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { AuthService, CoreService } from 'projects/cm-midas-api';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';

xdescribe('ConcurrentReferralComponent', () => {
  let component: ConcurrentReferralComponent;
  let fixture: ComponentFixture<ConcurrentReferralComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ConcurrentReferralComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [Utilities, ApiAuthService, ApiCoreService, ApiHelpService, BsModalService, CMValidators, FormBuilder],
    }).compileComponents();

    fixture = TestBed.createComponent(ConcurrentReferralComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.referralForm = formBuilder.group({
      DateToPA: [''],
      PATime: [''],
      ReferralReason: [],
      PAPhysicianAdvisor: [],
      HCMDisposition: [],
      DispositionDate: [''],
      DispositionTime: [''],
      ElapsedTimePAToDspositn: [''],
      PAComments: [''],
    });
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
  xit('should call elapsedTime', () => {
    component.referralForm.get('DateToPA').setValue('11/08/2018');
    component.referralForm.get('PATime').setValue('12:00 AM');
    component.referralForm.get('DispositionDate').setValue('11/08/2018');
    component.CalculateElapsedTime();
    //
    expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toEqual('00:00');
  });
  xit('should call checkSpelling', () => {
    spyOn(Utilities, 'refreshKeyotiControls');
    //component.spellCheckerInit = true;
    component.checkSpelling();
    expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
  });

  xit('should update validationError', () => {
    const selectedField = component.referralForm;
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });
});
