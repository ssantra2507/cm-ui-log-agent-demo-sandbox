import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { GeneralTabComponent } from './general-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, HomeService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  let worklistService: WorklistService;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        GeneralTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [PatientService, CoreService, AuthenticationService, AuthService, WorklistService, HomeService],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();
    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
    worklistService = TestBed.inject(WorklistService);
    httpMock = TestBed.inject(HttpTestingController);
    component.theForm = new FormGroup({
      DateOfReview: new FormControl(''),
      TimeOfReview: new FormControl(''),
      CareDate: new FormControl(''),
      LevelOfCare: new FormControl(''),
      ReviewCategory: new FormControl(''),
      ReviewedBy: new FormControl(''),
      ReviewLocation: new FormControl(''),
      SeverityOfIllness: new FormControl(''),
      IntensityOfService: new FormControl(''),
      Completed: new FormControl(''),
    });
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnChanges', () => {
    it('should disable form when disableFields is true', () => {
      component.disableFields = true;
      component.isInquiry = false;
      const disableSpy = spyOn(component.theForm, 'disable');
      component.ngOnChanges();
      expect(disableSpy).toHaveBeenCalled();
    });

    it('should disable form when isInquiry is true', () => {
      component.disableFields = false;
      component.isInquiry = true;
      const disableSpy = spyOn(component.theForm, 'disable');
      component.ngOnChanges();
      expect(disableSpy).toHaveBeenCalled();
    });

    it('should enable form when both disableFields and isInquiry are false', () => {
      component.disableFields = false;
      component.isInquiry = false;
      const enableSpy = spyOn(component.theForm, 'enable');
      component.ngOnChanges();
      expect(enableSpy).toHaveBeenCalled();
    });
  });

  describe('updateReviewDateForNewForm', () => {
    it('should set DateOfReview and TimeOfReview when formStatus is New and fields are empty', () => {
      component.formStatus = 'New';
      component.theForm.get('DateOfReview').setValue('');
      component.theForm.get('TimeOfReview').setValue('');
      component['updateReviewDateForNewForm']();
      expect(component.theForm.get('DateOfReview').value).toBeTruthy();
      expect(component.theForm.get('TimeOfReview').value).toBeTruthy();
    });

    it('should set disableDateOfReview to true when formStatus is Pending', () => {
      component.formStatus = 'Pending';
      component['updateReviewDateForNewForm']();
      expect(component['disableDateOfReview']).toBeTrue();
    });

    it('should set disableDateOfReview to true when formStatus is Complete', () => {
      component.formStatus = 'Complete';
      component['updateReviewDateForNewForm']();
      expect(component['disableDateOfReview']).toBeTrue();
    });
  });

  describe('updateCareDateForWorklist', () => {
    it('should not set CareDate when loadHCMFromWorklist is false', () => {
      (worklistService as any).loadHCMFromWorklist = false;
      component.theForm.get('CareDate').setValue('');
      component['updateCareDateForWorklist']();
      expect(component.theForm.get('CareDate').value).toBe('');
    });
  });

  describe('validationError', () => {
    it('should call Utilities.validationError with the field', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('');
      const result = component.validationError(component.theForm.get('CareDate'));
      expect(spy).toHaveBeenCalled();
      expect(result).toBe('');
    });
  });

  describe('onUichange', () => {
    it('should emit validateDate', () => {
      const emitSpy = spyOn(component.validateDate, 'emit');
      component.onUichange();
      expect(emitSpy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call update methods', () => {
      const updateReviewSpy = spyOn<any>(component, 'updateReviewDateForNewForm');
      const updateCareSpy = spyOn<any>(component, 'updateCareDateForWorklist');
      const checkReviewSpy = spyOn<any>(component, 'checkReviewDate');
      const checkCareSpy = spyOn<any>(component, 'checkCareDate');
      component.ngAfterViewInit();
      expect(updateReviewSpy).toHaveBeenCalled();
      expect(updateCareSpy).toHaveBeenCalled();
      expect(checkReviewSpy).toHaveBeenCalled();
      expect(checkCareSpy).toHaveBeenCalled();
    });
  });

  describe('checkCareDate', () => {
    it('should update reviewDateBeforeCareDate when CareDate value changes', () => {
      component.theForm.get('DateOfReview').setValue('01/01/2024');
      component['checkCareDate']();
      component.theForm.get('CareDate').setValue('01/15/2024');
      expect(component['reviewDateBeforeCareDate']).toBeTrue();
    });

    it('should set reviewDateBeforeCareDate to false when CareDate is before DateOfReview', () => {
      component.theForm.get('DateOfReview').setValue('01/15/2024');
      component['checkCareDate']();
      component.theForm.get('CareDate').setValue('01/01/2024');
      expect(component['reviewDateBeforeCareDate']).toBeFalse();
    });
  });
});
