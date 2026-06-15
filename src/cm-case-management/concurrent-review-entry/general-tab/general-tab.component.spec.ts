import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA, NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { GeneralTabComponent } from './general-tab.component';
import { PatientService, WorklistService } from 'src/cm-services/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  const currentDate = formatDate(new Date(), 'MM/dd/yyyy', 'en');

  let patientServiceMock: any;
  let worklistServiceMock: any;

  function createForm(): FormGroup {
    return new FormGroup({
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
  }

  beforeEach(async () => {
    patientServiceMock = {
      getPatient: jasmine.createSpy('getPatient').and.returnValue({
        Info: {
          EncStartDate: '01/01/2024',
          EncEndDate: '12/31/2099',
        },
      }),
    };

    worklistServiceMock = {
      loadHCMFromWorklist: false,
    };

    await TestBed.configureTestingModule({
      imports: [GeneralTabComponent],
      providers: [
        { provide: PatientService, useValue: patientServiceMock },
        { provide: WorklistService, useValue: worklistServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(GeneralTabComponent, {
        remove: { imports: [CmCoreModule] },
        add: { imports: [CommonModule, ReactiveFormsModule] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
    component.theForm = createForm();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have submittedInvalid default to false', () => {
      expect(component.submittedInvalid).toBeFalse();
    });

    it('should have reviewDateBeforeEncStartDate default to false', () => {
      expect(component['reviewDateBeforeEncStartDate']).toBeFalse();
    });

    it('should have careDateBeforeEncStartDate default to false', () => {
      expect(component['careDateBeforeEncStartDate']).toBeFalse();
    });

    it('should have reviewDateBeforeCareDate default to false', () => {
      expect(component['reviewDateBeforeCareDate']).toBeFalse();
    });

    it('should have disableDateOfReview default to false', () => {
      expect(component['disableDateOfReview']).toBeFalse();
    });

    it('should have validateDate as EventEmitter', () => {
      expect(component.validateDate).toBeTruthy();
    });

    it('should call patientService.getPatient in constructor', () => {
      expect(patientServiceMock.getPatient).toHaveBeenCalled();
    });

    it('should set asterisksMessage from constantRDE', () => {
      expect(component.asterisksMessage).toBeDefined();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call all four update/check methods', () => {
      const spy1 = spyOn<any>(component, 'updateReviewDateForNewForm');
      const spy2 = spyOn<any>(component, 'updateCareDateForWorklist');
      const spy3 = spyOn<any>(component, 'checkReviewDate');
      const spy4 = spyOn<any>(component, 'checkCareDate');

      component.ngAfterViewInit();

      expect(spy1).toHaveBeenCalled();
      expect(spy2).toHaveBeenCalled();
      expect(spy3).toHaveBeenCalled();
      expect(spy4).toHaveBeenCalled();
    });
  });

  describe('ngOnChanges', () => {
    beforeEach(() => {
      spyOn<any>(component, 'updateReviewDateForNewForm');
      spyOn<any>(component, 'updateCareDateForWorklist');
      spyOn<any>(component, 'checkReviewDate');
      spyOn<any>(component, 'checkCareDate');
    });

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

    it('should disable form when both disableFields and isInquiry are true', () => {
      component.disableFields = true;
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

    it('should not throw when theForm is undefined', () => {
      component.theForm = undefined;
      component.disableFields = true;

      expect(() => component.ngOnChanges()).not.toThrow();
    });

    it('should call all four update/check methods', () => {
      component.ngOnChanges();

      expect(component['updateReviewDateForNewForm']).toHaveBeenCalled();
      expect(component['updateCareDateForWorklist']).toHaveBeenCalled();
      expect(component['checkReviewDate']).toHaveBeenCalled();
      expect(component['checkCareDate']).toHaveBeenCalled();
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Required');
      const field = component.theForm.get('CareDate');
      const result = component.validationError(field);

      expect(spy).toHaveBeenCalledWith(field);
      expect(result).toBe('Required');
    });

    it('should return false when Utilities returns false', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      const result = component.validationError(component.theForm.get('CareDate'));

      expect(result).toBeFalse();
    });
  });

  describe('updateReviewDateForNewForm', () => {
    it('should set DateOfReview and TimeOfReview when formStatus is New and both fields are empty', () => {
      component.formStatus = 'New';
      component.theForm.get('DateOfReview').setValue('');
      component.theForm.get('TimeOfReview').setValue('');

      component['updateReviewDateForNewForm']();

      expect(component.theForm.get('DateOfReview').value).toBe(component['currentDate']);
      expect(component.theForm.get('TimeOfReview').value).toBe(component['currentTime']);
    });

    it('should set disableDateOfReview to true when reviewDate matches currentDate', () => {
      component.formStatus = 'New';
      component.reviewDate = currentDate;
      component.theForm.get('DateOfReview').setValue('');
      component.theForm.get('TimeOfReview').setValue('');

      component['updateReviewDateForNewForm']();

      expect(component['disableDateOfReview']).toBeTrue();
    });

    it('should set disableDateOfReview to false when reviewDate does not match currentDate', () => {
      component.formStatus = 'New';
      component.reviewDate = '01/01/2020';
      component.theForm.get('DateOfReview').setValue('');
      component.theForm.get('TimeOfReview').setValue('');

      component['updateReviewDateForNewForm']();

      expect(component['disableDateOfReview']).toBeFalse();
    });

    it('should set disableDateOfReview to false when reviewDate is falsy', () => {
      component.formStatus = 'New';
      component.reviewDate = undefined;
      component.theForm.get('DateOfReview').setValue('');
      component.theForm.get('TimeOfReview').setValue('');

      component['updateReviewDateForNewForm']();

      // latestCurrentDate = '' which !== currentDate → false
      expect(component['disableDateOfReview']).toBeFalse();
    });

    it('should not set date/time when formStatus is New but DateOfReview has value', () => {
      component.formStatus = 'New';
      component.theForm.get('DateOfReview').setValue('05/05/2024');
      component.theForm.get('TimeOfReview').setValue('');

      component['updateReviewDateForNewForm']();

      // Falls into else-if: formStatus 'New' and DateOfReview !== currentDate
      expect(component.theForm.get('DateOfReview').value).toBe('05/05/2024');
      expect(component['disableDateOfReview']).toBeTrue();
    });

    it('should not set date/time when formStatus is New but TimeOfReview has value', () => {
      component.formStatus = 'New';
      component.theForm.get('DateOfReview').setValue('');
      component.theForm.get('TimeOfReview').setValue('10:30 AM');

      component['updateReviewDateForNewForm']();

      // First if fails (TimeOfReview has value). else-if: New + DateOfReview '' !== currentDate → true
      expect(component['disableDateOfReview']).toBeTrue();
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

    it('should set disableDateOfReview to true when formStatus is New and DateOfReview differs from currentDate with TimeOfReview set', () => {
      component.formStatus = 'New';
      component.theForm.get('DateOfReview').setValue('01/01/2020');
      component.theForm.get('TimeOfReview').setValue('10:00 AM');

      component['updateReviewDateForNewForm']();

      expect(component['disableDateOfReview']).toBeTrue();
    });

    it('should not change disableDateOfReview when formStatus does not match any condition', () => {
      component.formStatus = 'Draft';
      component['disableDateOfReview'] = false;

      component['updateReviewDateForNewForm']();

      expect(component['disableDateOfReview']).toBeFalse();
    });

    it('should not change disableDateOfReview when formStatus is New, DateOfReview equals currentDate, and TimeOfReview has value', () => {
      component.formStatus = 'New';
      component.theForm.get('DateOfReview').setValue(component['currentDate']);
      component.theForm.get('TimeOfReview').setValue('10:00 AM');
      component['disableDateOfReview'] = false;

      component['updateReviewDateForNewForm']();

      // First if fails (TimeOfReview has value), else-if fails (DateOfReview === currentDate)
      expect(component['disableDateOfReview']).toBeFalse();
    });

    it('should not throw when theForm is null', () => {
      component.formStatus = 'New';
      component.theForm = null;

      expect(() => component['updateReviewDateForNewForm']()).not.toThrow();
    });
  });

  describe('updateCareDateForWorklist', () => {
    it('should not update when loadHCMFromWorklist is false', () => {
      worklistServiceMock.loadHCMFromWorklist = false;
      component.theForm.get('CareDate').setValue('');

      component['updateCareDateForWorklist']();

      expect(component.theForm.get('CareDate').value).toBe('');
    });

    it('should not update when CareDate already has a value', () => {
      worklistServiceMock.loadHCMFromWorklist = true;
      component.theForm.get('CareDate').setValue('05/05/2024');

      component['updateCareDateForWorklist']();

      expect(component.theForm.get('CareDate').value).toBe('05/05/2024');
      expect(worklistServiceMock.loadHCMFromWorklist).toBeTrue();
    });

    it('should set CareDate when loadHCMFromWorklist is true and EncEndDate is empty string', () => {
      worklistServiceMock.loadHCMFromWorklist = true;
      component.theForm.get('CareDate').setValue('');
      component['patientData'] = { Info: { EncStartDate: '01/01/2024', EncEndDate: '' } };

      component['updateCareDateForWorklist']();

      expect(worklistServiceMock.loadHCMFromWorklist).toBeFalse();
      expect(component.theForm.get('CareDate').value).toBe(component['currentDate']);
    });

    it('should set CareDate when EncEndDate is in the future', () => {
      worklistServiceMock.loadHCMFromWorklist = true;
      component.theForm.get('CareDate').setValue('');
      component['patientData'] = { Info: { EncStartDate: '01/01/2024', EncEndDate: '12/31/2099' } };

      component['updateCareDateForWorklist']();

      expect(worklistServiceMock.loadHCMFromWorklist).toBeFalse();
      expect(component.theForm.get('CareDate').value).toBe(component['currentDate']);
    });

    it('should not set CareDate when EncEndDate is in the past', () => {
      worklistServiceMock.loadHCMFromWorklist = true;
      component.theForm.get('CareDate').setValue('');
      component['patientData'] = { Info: { EncStartDate: '01/01/2020', EncEndDate: '01/01/2020' } };

      component['updateCareDateForWorklist']();

      expect(worklistServiceMock.loadHCMFromWorklist).toBeFalse();
      expect(component.theForm.get('CareDate').value).toBe('');
    });

    it('should not set CareDate when EncEndDate is null (falsy but not empty string)', () => {
      worklistServiceMock.loadHCMFromWorklist = true;
      component.theForm.get('CareDate').setValue('');
      component['patientData'] = { Info: { EncStartDate: '01/01/2024', EncEndDate: null } };

      component['updateCareDateForWorklist']();

      expect(worklistServiceMock.loadHCMFromWorklist).toBeFalse();
      expect(component.theForm.get('CareDate').value).toBe('');
    });

    it('should not set CareDate when patientData is null', () => {
      worklistServiceMock.loadHCMFromWorklist = true;
      component.theForm.get('CareDate').setValue('');
      component['patientData'] = null;

      component['updateCareDateForWorklist']();

      expect(worklistServiceMock.loadHCMFromWorklist).toBeFalse();
      expect(component.theForm.get('CareDate').value).toBe('');
    });

    it('should not throw when theForm is null and loadHCMFromWorklist is true', () => {
      worklistServiceMock.loadHCMFromWorklist = true;
      component.theForm = null;

      expect(() => component['updateCareDateForWorklist']()).not.toThrow();
    });
  });

  describe('checkReviewDate', () => {
    it('should set reviewDateBeforeEncStartDate to true when DateOfReview is before EncStartDate', () => {
      component['patientData'] = { Info: { EncStartDate: '06/01/2024' } };

      component['checkReviewDate']();
      component.theForm.get('DateOfReview').setValue('01/01/2024');

      expect(component['reviewDateBeforeEncStartDate']).toBeTrue();
    });

    it('should set reviewDateBeforeEncStartDate to false when DateOfReview is after EncStartDate', () => {
      component['patientData'] = { Info: { EncStartDate: '01/01/2024' } };

      component['checkReviewDate']();
      component.theForm.get('DateOfReview').setValue('06/01/2024');

      expect(component['reviewDateBeforeEncStartDate']).toBeFalse();
    });

    it('should set reviewDateBeforeEncStartDate to false when DateOfReview value is empty', () => {
      component['patientData'] = { Info: { EncStartDate: '06/01/2024' } };

      component['checkReviewDate']();
      component.theForm.get('DateOfReview').setValue('');

      expect(component['reviewDateBeforeEncStartDate']).toBeFalse();
    });

    it('should not subscribe when EncStartDate is falsy', () => {
      component['patientData'] = { Info: { EncStartDate: '' } };
      const subscribeSpy = spyOn(component.theForm.get('DateOfReview').valueChanges, 'subscribe');

      component['checkReviewDate']();

      expect(subscribeSpy).not.toHaveBeenCalled();
    });

    it('should not throw when patientData.Info is undefined', () => {
      component['patientData'] = {};

      expect(() => component['checkReviewDate']()).not.toThrow();
    });

    it('should not throw when patientData is null', () => {
      component['patientData'] = null;

      expect(() => component['checkReviewDate']()).not.toThrow();
    });

    it('should not throw when theForm is null but EncStartDate exists', () => {
      component['patientData'] = { Info: { EncStartDate: '01/01/2024' } };
      component.theForm = null;

      expect(() => component['checkReviewDate']()).not.toThrow();
    });
  });

  describe('checkCareDate', () => {
    it('should set reviewDateBeforeCareDate to true when CareDate is after DateOfReview', () => {
      component.theForm.get('DateOfReview').setValue('01/01/2024');
      component['patientData'] = { Info: { EncStartDate: '01/01/2020' } };

      component['checkCareDate']();
      component.theForm.get('CareDate').setValue('06/01/2024');

      expect(component['reviewDateBeforeCareDate']).toBeTrue();
    });

    it('should set reviewDateBeforeCareDate to false when CareDate is before DateOfReview', () => {
      component.theForm.get('DateOfReview').setValue('06/01/2024');
      component['patientData'] = { Info: { EncStartDate: '01/01/2020' } };

      component['checkCareDate']();
      component.theForm.get('CareDate').setValue('01/01/2024');

      expect(component['reviewDateBeforeCareDate']).toBeFalse();
    });

    it('should set careDateBeforeEncStartDate to true when CareDate is before EncStartDate', () => {
      component['patientData'] = { Info: { EncStartDate: '06/01/2024' } };
      component.theForm.get('DateOfReview').setValue('07/01/2024');

      component['checkCareDate']();
      component.theForm.get('CareDate').setValue('01/01/2024');

      expect(component['careDateBeforeEncStartDate']).toBeTrue();
    });

    it('should set careDateBeforeEncStartDate to false when CareDate is after EncStartDate', () => {
      component['patientData'] = { Info: { EncStartDate: '01/01/2024' } };
      component.theForm.get('DateOfReview').setValue('12/01/2024');

      component['checkCareDate']();
      component.theForm.get('CareDate').setValue('06/01/2024');

      expect(component['careDateBeforeEncStartDate']).toBeFalse();
    });

    it('should set both flags to false when CareDate value is empty', () => {
      component['patientData'] = { Info: { EncStartDate: '06/01/2024' } };
      component.theForm.get('DateOfReview').setValue('01/01/2024');

      component['checkCareDate']();
      component.theForm.get('CareDate').setValue('');

      expect(component['reviewDateBeforeCareDate']).toBeFalse();
      expect(component['careDateBeforeEncStartDate']).toBeFalse();
    });

    it('should not throw when theForm is null', () => {
      component.theForm = null;

      expect(() => component['checkCareDate']()).not.toThrow();
    });
  });

  describe('onUichange', () => {
    it('should emit validateDate event', () => {
      const emitSpy = spyOn(component.validateDate, 'emit');

      component.onUichange();

      expect(emitSpy).toHaveBeenCalled();
    });
  });
});
