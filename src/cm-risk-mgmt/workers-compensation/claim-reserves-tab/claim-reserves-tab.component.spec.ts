import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService as ApiCoreService, HomeService, QMService, NeonatalService } from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ClaimReservesTabComponent } from './claim-reserves-tab.component';

describe('ClaimReservesTabComponent', () => {
  let component: ClaimReservesTabComponent;
  let fixture: ComponentFixture<ClaimReservesTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ClaimReservesTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        FormBuilder,
        CMValidators,
        BsModalService,
        HomeService,
        CoreService,
        ApiCoreService,
        AuthService,
        QMService,
        NeonatalService,
        AuthenticationService,
        ApiDictionaryService,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(ClaimReservesTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = TestBed.inject(FormBuilder);

    component.theForm = fb.group({
      ClaimStatus: [{ OID: 0, Code: '', Name: '' }],
      OSHAReport: [false],
      InsuranceCompany: [{ OID: 0, Code: '', Name: '' }],
      Comments: [''],
      Tracer: [''],
      MedicalReserves: [''],
      Compensation: [''],
      TotalReserveAmount: [{ value: '', disabled: true }],
    });

    // Wires the totalReserves signal to theForm.valueChanges (without rendering the template,
    // whose custom form controls have no value accessor in the test env).
    component.ngOnInit();
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // verifies totalReserves signal = Medical + Compensation (SumTotalReserves, WorkersComp.vb:3296),
  // recomputed from theForm.valueChanges, including numeric-parsing edge cases
  describe('totalReserves', () => {
    it('should sum MedicalReserves and Compensation', () => {
      component.theForm.get('MedicalReserves').setValue('100.00');
      component.theForm.get('Compensation').setValue('50.00');

      expect(component.totalReserves()).toEqual(150);
    });

    it('should treat an empty MedicalReserves as 0', () => {
      component.theForm.get('MedicalReserves').setValue('');
      component.theForm.get('Compensation').setValue('25.00');

      expect(component.totalReserves()).toEqual(25);
    });

    it('should treat an empty Compensation as 0', () => {
      component.theForm.get('MedicalReserves').setValue('75.00');
      component.theForm.get('Compensation').setValue('');

      expect(component.totalReserves()).toEqual(75);
    });

    it('should return 0 when both reserve fields are empty', () => {
      component.theForm.get('MedicalReserves').setValue('');
      component.theForm.get('Compensation').setValue('');

      expect(component.totalReserves()).toEqual(0);
    });

    it('should strip currency formatting (commas) before summing', () => {
      component.theForm.get('MedicalReserves').setValue('1,000.00');
      component.theForm.get('Compensation').setValue('2,500.50');

      expect(component.totalReserves()).toEqual(3500.5);
    });

    it('should treat a non-numeric reserve value as 0', () => {
      component.theForm.get('MedicalReserves').setValue('not-a-number');
      component.theForm.get('Compensation').setValue('10.00');

      expect(component.totalReserves()).toEqual(10);
    });
  });

  describe('FORM / VALIDATION', () => {
    // OSHA Report drives the parent's save-time single-injury/illness rule; here we only verify the checkbox toggles both ways
    it('should allow OSHAReport to be checked', () => {
      component.theForm.get('OSHAReport').setValue(true);

      expect(component.theForm.get('OSHAReport').value).toBeTrue();
    });

    it('should allow OSHAReport to be unchecked', () => {
      component.theForm.get('OSHAReport').setValue(false);

      expect(component.theForm.get('OSHAReport').value).toBeFalse();
    });
  });
});
