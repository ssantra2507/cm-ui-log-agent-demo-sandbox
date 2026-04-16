import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { SeriesGeneralComponent} from './series-general.component';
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
      imports: [SeriesGeneralComponent, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), HttpClientTestingModule],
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

  describe('default values', () => {
    it('should have maxlength set to 600', () => {
      expect(component.maxlength).toBe(600);
    });

    it('should have tooltipVar as undefined initially', () => {
      expect(component.tooltipVar).toBeUndefined();
    });
  });

  describe('onUIControlValueChange', () => {
    it('should call getHCMEntryDRGLOS and set form values when OID is truthy', () => {
      const mockResponse = { GeometricLengthOfStay: 5.2, AverageLengthOfStay: 4.8 };
      const hcmSpy = spyOn(hcmService, 'getHCMEntryDRGLOS').and.returnValue(of(mockResponse) as any);

      component['onUIControlValueChange']({ OID: 220 });

      expect(hcmSpy).toHaveBeenCalledWith(220);
      expect(component.theForm.get('LOSGeometric').value).toBe(5.2);
      expect(component.theForm.get('LOS').value).toBe(4.8);
    });

    it('should set LOSGeometric and LOS to null when OID is falsy (0)', () => {
      component.theForm.get('LOSGeometric').setValue(10);
      component.theForm.get('LOS').setValue(8);

      component['onUIControlValueChange']({ OID: 0 });

      expect(component.theForm.get('LOSGeometric').value).toBeNull();
      expect(component.theForm.get('LOS').value).toBeNull();
    });

    it('should set LOSGeometric and LOS to null when OID is undefined', () => {
      component.theForm.get('LOSGeometric').setValue(10);
      component.theForm.get('LOS').setValue(8);

      component['onUIControlValueChange']({});

      expect(component.theForm.get('LOSGeometric').value).toBeNull();
      expect(component.theForm.get('LOS').value).toBeNull();
    });

    it('should set LOSGeometric and LOS to null when event is null', () => {
      component.theForm.get('LOSGeometric').setValue(10);
      component.theForm.get('LOS').setValue(8);

      component['onUIControlValueChange'](null);

      expect(component.theForm.get('LOSGeometric').value).toBeNull();
      expect(component.theForm.get('LOS').value).toBeNull();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe hcmSub if it exists', () => {
      const mockSub = new Subscription();
      const unsubSpy = spyOn(mockSub, 'unsubscribe');
      component['hcmSub'] = mockSub;

      component.ngOnDestroy();

      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should not throw when hcmSub is undefined', () => {
      component['hcmSub'] = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should not throw when hcmSub is null', () => {
      component['hcmSub'] = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Required field');
      const control = component.theForm.get('HCMProcedure');
      const result = component.validationError(control);
      expect(spy).toHaveBeenCalledWith(control);
      expect(result).toBe('Required field');
    });

    it('should return false when no validation error', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = component.theForm.get('Priority');
      const result = component.validationError(control);
      expect(result).toBeFalse();
    });
  });
});
