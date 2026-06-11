import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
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
  HomeService,
  PatientService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { of } from 'rxjs';

describe('PayerAttributionsTabComponent', () => {
  let component: PayerAttributionsTabComponent;
  let fixture: ComponentFixture<PayerAttributionsTabComponent>;
  let formBuilder: FormBuilder;
  let hcmService: HCMService;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PayerAttributionsTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
        HttpClientTestingModule,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        Utilities,
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        BsModalService,
        CMValidators,
        HCMService,
        HomeService,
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
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(PayerAttributionsTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    hcmService = TestBed.inject(HCMService);
    component.theForm = formBuilder.group({
      PayerADDays: new FormControl('15'),
      DateOfDenial: new FormControl('15/12/2024'),
      AuthorizationNo: new FormControl('15'),
      CaseIDNo: new FormControl('15'),
      InsuranceNo: new FormControl('15'),
      TotalPhysicianDays: new FormControl(''),
      Causes: new FormArray([]),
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
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set patientOID and encounterOID from route params', () => {
      component.payersDataCount = 3;
      component.ngOnInit();
      expect(component.patientOID).toBe(1);
      expect(component.encounterOID).toBe(1);
    });

    it('should set lookupID from authenticationService sessionId and encounterOID', () => {
      component.payersDataCount = 0;
      component.ngOnInit();
      expect(component.lookupID).toBeDefined();
    });

    it('should set isPayersDataExist to true when payersDataCount > 0', () => {
      component.payersDataCount = 5;
      component.ngOnInit();
      expect(component.isPayersDataExist).toBeTrue();
    });

    it('should set isPayersDataExist to false when payersDataCount is 0', () => {
      component.payersDataCount = 0;
      component.ngOnInit();
      expect(component.isPayersDataExist).toBeFalse();
    });
  });

  describe('ngOnChanges', () => {
    it('should disable form when isInquiry is true', () => {
      component.isInquiry = true;
      component.isNotEmptyForm = true;
      const disableSpy = spyOn(component.theForm, 'disable');
      component.ngOnChanges();
      expect(disableSpy).toHaveBeenCalled();
    });

    it('should disable form when isNotEmptyForm is false', () => {
      component.isInquiry = false;
      component.isNotEmptyForm = false;
      const disableSpy = spyOn(component.theForm, 'disable');
      component.ngOnChanges();
      expect(disableSpy).toHaveBeenCalled();
    });

    it('should enable form when not inquiry and isNotEmptyForm is true', () => {
      component.isInquiry = false;
      component.isNotEmptyForm = true;
      const enableSpy = spyOn(component.theForm, 'enable');
      component.ngOnChanges();
      expect(enableSpy).toHaveBeenCalled();
    });
  });

  describe('getPayerInfo', () => {
    it('should fetch payer info and update form fields', () => {
      const mockPayerData = {
        AuthorizationNo: 'AUTH123',
        InsuranceNo: 'INS456',
        PayerADDays: { OID: 1, Name: 'TestPayer', Code: 'TP' },
      };
      spyOn(hcmService, 'getHCMAvoidDenyDaysPayerInfo').and.returnValue(of(mockPayerData as any));

      component.encounterOID = 1;
      component.getPayerInfo(100);

      expect(hcmService.getHCMAvoidDenyDaysPayerInfo).toHaveBeenCalledWith(1, 100);
      expect(component.singlePayerData).toEqual(mockPayerData as any);
      expect(component.theForm.get('AuthorizationNo')?.value).toBe('AUTH123');
      expect(component.theForm.get('InsuranceNo')?.value).toBe('INS456');
    });
  });

  describe('payerDataChanged', () => {
    it('should call getPayerInfo when dictPayer has OID string and payersDataCount > 0', () => {
      const getPayerInfoSpy = spyOn(component, 'getPayerInfo');
      component.payersDataCount = 5;
      component.payerDataChanged({ OID: '100' });
      expect(getPayerInfoSpy).toHaveBeenCalledWith(100);
    });

    it('should not call getPayerInfo when dictPayer OID is not a string', () => {
      const getPayerInfoSpy = spyOn(component, 'getPayerInfo');
      component.payersDataCount = 5;
      component.payerDataChanged({ OID: 100 });
      expect(getPayerInfoSpy).not.toHaveBeenCalled();
    });

    it('should not call getPayerInfo when payersDataCount is 0', () => {
      const getPayerInfoSpy = spyOn(component, 'getPayerInfo');
      component.payersDataCount = 0;
      component.payerDataChanged({ OID: '100' });
      expect(getPayerInfoSpy).not.toHaveBeenCalled();
    });

    it('should not call getPayerInfo when dictPayer is null', () => {
      const getPayerInfoSpy = spyOn(component, 'getPayerInfo');
      component.payersDataCount = 5;
      component.payerDataChanged(null);
      expect(getPayerInfoSpy).not.toHaveBeenCalled();
    });

    it('should not call getPayerInfo when dictPayer OID is falsy', () => {
      const getPayerInfoSpy = spyOn(component, 'getPayerInfo');
      component.payersDataCount = 5;
      component.payerDataChanged({ OID: '' });
      expect(getPayerInfoSpy).not.toHaveBeenCalled();
    });
  });

  describe('getDaysValueCauses', () => {
    it('should set totalNumberOfDays and update TotalPhysicianDays form control', () => {
      component.getDaysValueCauses(10);
      expect(component.totalNumberOfDays).toBe(10);
      expect(component.theForm.get('TotalPhysicianDays')?.value).toBe(10);
    });

    it('should set totalNumberOfDays to 0', () => {
      component.getDaysValueCauses(0);
      expect(component.totalNumberOfDays).toBe(0);
      expect(component.theForm.get('TotalPhysicianDays')?.value).toBe(0);
    });
  });
});
