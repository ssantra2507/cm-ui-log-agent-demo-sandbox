import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { SeriesGeneralComponent } from './series-general.component';
import { AuthService, CoreService, HCMService, HomeService, PatientService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';
import { Subscription, of } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('SeriesGeneralComponent', () => {
  let component: SeriesGeneralComponent;
  let fixture: ComponentFixture<SeriesGeneralComponent>;
  let hcmService: HCMService;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, SeriesGeneralComponent, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot()],
      providers: [HCMService, CoreService, DictionaryService, AuthenticationService, AuthService, PatientService, HomeService],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(SeriesGeneralComponent);
    component = fixture.componentInstance;
    hcmService = TestBed.inject(HCMService);
    component.theForm = new FormGroup({
      Priority: new FormControl(''),
      Reasons: new FormControl(''),
      DRGHCM: new FormControl(''),
      LOSGeometric: new FormControl(''),
      LOS: new FormControl(''),
      CDIWorkingDRG: new FormControl(''),
      CDIGeometricLOS: new FormControl(''),
      CDIArithmeticLOS: new FormControl(''),
      AdmitReview: new FormControl(''),
      DiagnosticCategory: new FormControl(''),
      HCMDiagnosis: new FormControl(''),
      HCMProcedure: new FormControl(''),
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

  describe('INITIAL STATE', () => {
    it('should have maxlength of 600', () => {
      expect(component.maxlength).toBe(600);
    });

    it('should have isTabDevice defined', () => {
      expect(component.isTabDevice).toBeDefined();
    });
  });

  describe('onUIControlValueChange', () => {
    it('should call hcmService and set LOS values when event has OID', () => {
      const mockResponse = { GeometricLengthOfStay: 5.2, AverageLengthOfStay: 4.8 };
      spyOn(hcmService, 'getHCMEntryDRGLOS').and.returnValue(of(mockResponse as any));

      component['onUIControlValueChange']({ OID: 220 });

      expect(hcmService.getHCMEntryDRGLOS).toHaveBeenCalledWith(220);
      expect(component.theForm.get('LOSGeometric').value).toBe(5.2);
      expect(component.theForm.get('LOS').value).toBe(4.8);
    });

    it('should set LOS values to null when event has no OID (OID is 0)', () => {
      component.theForm.get('LOSGeometric').setValue(5);
      component.theForm.get('LOS').setValue(4);

      component['onUIControlValueChange']({ OID: 0 });

      expect(component.theForm.get('LOSGeometric').value).toBeNull();
      expect(component.theForm.get('LOS').value).toBeNull();
    });

    it('should set LOS values to null when event has no OID (OID is undefined)', () => {
      component['onUIControlValueChange']({});
      expect(component.theForm.get('LOSGeometric').value).toBeNull();
      expect(component.theForm.get('LOS').value).toBeNull();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe hcmSub when it exists', () => {
      component['hcmSub'] = new Subscription();
      const spy = spyOn(component['hcmSub'], 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when hcmSub is undefined', () => {
      component['hcmSub'] = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('validationError', () => {
    it('should call Utilities.validationError with the control', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue(false);
      const result = component.validationError(component.theForm.get('HCMProcedure'));
      expect(spy).toHaveBeenCalled();
      expect(result).toBeFalsy();
    });
  });

  describe('INPUTS', () => {
    it('should accept isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept disableFields input', () => {
      component.disableFields = true;
      expect(component.disableFields).toBeTrue();
    });
  });
});
