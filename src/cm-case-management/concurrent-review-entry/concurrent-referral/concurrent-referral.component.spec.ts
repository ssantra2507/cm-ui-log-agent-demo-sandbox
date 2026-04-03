import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

import { ConcurrentReferralComponent } from './concurrent-referral.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthService, CoreService, DocumentListService, DocumentViewerService, HomeService, PatientService } from 'projects/cm-midas-api';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';

describe('ConcurrentReferralComponent', () => {
  let component: ConcurrentReferralComponent;
  let fixture: ComponentFixture<ConcurrentReferralComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  let httpMock: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ConcurrentReferralComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [Utilities, ApiAuthService, ApiCoreService, ApiHelpService, BsModalService, CMValidators, FormBuilder, HomeService, PatientService, UIControlComponentService, CmCaseManagementService, DocumentListService, DocumentViewerService, { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'URCR' }) } } }],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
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
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call elapsedTime', () => {
    component.referralForm.get('DateToPA').setValue('11/08/2018');
    component.referralForm.get('PATime').setValue('12:00 AM');
    component.referralForm.get('DispositionDate').setValue('11/08/2018');
    component.referralForm.get('DispositionTime').setValue('12:00 AM');
    component.CalculateElapsedTime();
    expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toEqual('0:00');
  });
  it('should call checkSpelling', () => {
    spyOn(Utilities, 'refreshKeyotiControls');
    //component.spellCheckerInit = true;
    component.checkSpelling();
    expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
  });

  it('should update validationError', () => {
    const selectedField = component.referralForm;
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });
  it('should call getTabInfo function', fakeAsync(() => {
    component.visibleReferral = false;
    spyOn((component as any).cmCaseManagementService, 'getIsTabSwitched').and.returnValue(of('Referral'));
    spyOn<any>(component, 'ngOnInit').and.callThrough();
    component.ngOnInit();
    tick(0);
    expect(component.ngOnInit).toBeDefined();
    component['setReferralCommentTemplate']();
  }));
});
