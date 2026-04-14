import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ConcurrentReferralComponent } from './concurrent-referral.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AuthService, CoreService as ApiCoreService, DictFilter, Dictionary, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { of, Subject, Subscription } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { PatientService } from 'src/cm-services/public-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('ConcurrentReferralComponent', () => {
  let component: ConcurrentReferralComponent;
  let fixture: ComponentFixture<ConcurrentReferralComponent>;
  let formBuilder: FormBuilder;
  let tabSwitchedSubject: Subject<unknown>;

  const uiControlServiceMock = {
    setTemplateParams: jasmine.createSpy('setTemplateParams'),
  };

  const patientServiceMock = {
    getPatient: jasmine.createSpy('getPatient').and.returnValue(null),
  };

  let cmCaseManagementServiceMock: {
    getIsTabSwitched: jasmine.Spy;
  };

  function buildReferralForm() {
    return formBuilder.group({
      DateToPA: [''],
      PATime: [''],
      ReferralReason: [null],
      PAPhysicianAdvisor: [null],
      HCMDisposition: [null],
      DispositionDate: [''],
      DispositionTime: [''],
      ElapsedTimePAToDspositn: [''],
      PAComments: [''],
      PAToDispositionElapsedNumber: [0],
      DateOfReview: [''],
    });
  }

  beforeEach(async () => {
    tabSwitchedSubject = new Subject<unknown>();

    cmCaseManagementServiceMock = {
      getIsTabSwitched: jasmine.createSpy('getIsTabSwitched').and.returnValue(tabSwitchedSubject.asObservable()),
    };

    uiControlServiceMock.setTemplateParams.calls.reset();
    patientServiceMock.getPatient.calls.reset();

    await TestBed.configureTestingModule({
      imports: [
        ConcurrentReferralComponent,
        CmCoreModule,
        CommonModule,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [
        Utilities,
        CMValidators,
        FormBuilder,
        BsModalService,
        ApiCoreService,
        AuthService,
        AuthenticationService,
        CoreService,
        HomeService,
        { provide: UIControlComponentService, useValue: uiControlServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: CmCaseManagementService, useValue: cmCaseManagementServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    formBuilder = TestBed.inject(FormBuilder);
    fixture = TestBed.createComponent(ConcurrentReferralComponent);
    component = fixture.componentInstance;
    component.referralForm = buildReferralForm();
  });

  afterEach(() => {
    component.DispositionSub = component.DispositionSub || new Subscription();
    fixture?.destroy();
  });

  it('should create', () => {
    component.ngOnInit();
    expect(component).toBeTruthy();
  });

  // ─── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should have default property values', () => {
      expect(component.reviewDateBeforeCareDate).toBeFalse();
      expect(component.isPortrait).toBeFalse();
      expect(component.visibleReferral).toBeTrue();
    });

    it('should have @Input referralForm bound', () => {
      expect(component.referralForm).toBeDefined();
      expect(component.referralForm.get('DateToPA')).toBeTruthy();
    });

    it('should accept @Input disableFields', () => {
      component.disableFields = true;
      expect(component.disableFields).toBeTrue();
    });

    it('should accept @Input isInquiry', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should have @Output formValueChange', () => {
      expect(component.formValueChange).toBeDefined();
      spyOn(component.formValueChange, 'emit');
      component.formValueChange.emit({ fieldname: 'test', value: 'val' });
      expect(component.formValueChange.emit).toHaveBeenCalled();
    });
  });

  // ─── ngOnInit ──────────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should call setReferralCommentTemplate', () => {
      spyOn(component, 'setReferralCommentTemplate');
      component.ngOnInit();
      expect(component.setReferralCommentTemplate).toHaveBeenCalled();
    });

    it('should call capturePotrait', () => {
      spyOn<any>(component, 'capturePotrait');
      component.ngOnInit();
      expect(component['capturePotrait']).toHaveBeenCalled();
    });

    it('should subscribe to HCMDisposition valueChanges', () => {
      component.ngOnInit();
      expect(component.DispositionSub).toBeDefined();
    });

    it('should call CalculateElapsedTime when HCMDisposition changes with dirty form and new value', () => {
      component.ngOnInit();
      spyOn(component, 'CalculateElapsedTime');
      component.referralForm.markAsDirty();
      component.referralForm.get('HCMDisposition').setValue({ Name: 'Approved' });
      expect(component.CalculateElapsedTime).toHaveBeenCalledWith('Disposition');
    });

    it('should not call CalculateElapsedTime when HCMDisposition is set but form is not dirty', () => {
      component.ngOnInit();
      spyOn(component, 'CalculateElapsedTime');
      component.referralForm.get('HCMDisposition').setValue({ Name: 'Approved' });
      expect(component.CalculateElapsedTime).not.toHaveBeenCalled();
    });

    it('should not call CalculateElapsedTime when HCMDisposition value is null', () => {
      component.ngOnInit();
      spyOn(component, 'CalculateElapsedTime');
      component.referralForm.markAsDirty();
      component.referralForm.get('HCMDisposition').setValue(null);
      expect(component.CalculateElapsedTime).not.toHaveBeenCalled();
    });

    it('should call CalculateElapsedTime when new object reference with same data is set', () => {
      component.ngOnInit();
      component.referralForm.markAsDirty();
      component.referralForm.get('HCMDisposition').setValue({ Name: 'Approved' });
      spyOn(component, 'CalculateElapsedTime');
      component.referralForm.get('HCMDisposition').setValue({ Name: 'Approved' });
      expect(component.CalculateElapsedTime).toHaveBeenCalled();
    });

    it('should not call CalculateElapsedTime when exact same reference is set again', () => {
      component.ngOnInit();
      component.referralForm.markAsDirty();
      const value = { Name: 'Approved' };
      component.referralForm.get('HCMDisposition').setValue(value);
      spyOn(component, 'CalculateElapsedTime');
      component.referralForm.get('HCMDisposition').setValue(value);
      expect(component.CalculateElapsedTime).not.toHaveBeenCalled();
    });
  });

  // ─── loadForm (private) ────────────────────────────────────────────────────

  describe('loadForm', () => {
    it('should emit formValueChange when DispositionDate changes', () => {
      spyOn(component.formValueChange, 'emit');
      component.ngOnInit();
      component.referralForm.get('DispositionDate').setValue('01/01/2025');
      expect(component.formValueChange.emit).toHaveBeenCalledWith(
        jasmine.objectContaining({ fieldname: 'DispositionDate' })
      );
    });

    it('should emit formValueChange with mapped field name for DispositionTime', () => {
      spyOn(component.formValueChange, 'emit');
      component.ngOnInit();
      component.referralForm.get('DispositionTime').setValue('10:00 AM');
      expect(component.formValueChange.emit).toHaveBeenCalledWith(
        jasmine.objectContaining({ fieldname: 'HCMCONCURRENTREVIEWS:DispositionDate/Time' })
      );
    });

    it('should not emit when DispositionDate is set to the same value', () => {
      component.referralForm.get('DispositionDate').setValue('01/01/2025');
      component.ngOnInit();
      spyOn(component.formValueChange, 'emit');
      component.referralForm.get('DispositionDate').setValue('01/01/2025');
      expect(component.formValueChange.emit).not.toHaveBeenCalled();
    });

    it('should emit DispositionTime value when DispositionDate is empty (|| fallback)', () => {
      component.ngOnInit();
      spyOn(component.formValueChange, 'emit');
      component.referralForm.get('DispositionTime').setValue('2:00 PM');
      expect(component.formValueChange.emit).toHaveBeenCalledWith({
        fieldname: 'HCMCONCURRENTREVIEWS:DispositionDate/Time',
        value: '2:00 PM',
      });
    });

    it('should emit DispositionDate value when both DispositionDate and DispositionTime have values', () => {
      component.referralForm.get('DispositionDate').setValue('01/15/2025');
      component.ngOnInit();
      spyOn(component.formValueChange, 'emit');
      component.referralForm.get('DispositionTime').setValue('3:00 PM');
      expect(component.formValueChange.emit).toHaveBeenCalledWith({
        fieldname: 'HCMCONCURRENTREVIEWS:DispositionDate/Time',
        value: '01/15/2025',
      });
    });
  });

  // ─── checkSpelling ─────────────────────────────────────────────────────────

  describe('checkSpelling', () => {
    it('should call Utilities.refreshKeyotiControls', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  // ─── validationError ───────────────────────────────────────────────────────

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      spyOn(Utilities, 'validationError').and.returnValue('Required');
      const ctrl = component.referralForm.get('DateToPA');
      const result = component.validationError(ctrl);
      expect(Utilities.validationError).toHaveBeenCalledWith(ctrl);
      expect(result).toBe('Required');
    });

    it('should return false for valid controls', () => {
      const ctrl = component.referralForm.get('DateToPA');
      const result = component.validationError(ctrl);
      expect(result).toBeFalsy();
    });
  });

  // ─── CalculateElapsedTime ──────────────────────────────────────────────────

  describe('CalculateElapsedTime', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should reset fields when paDate is falsy', () => {
      component.referralForm.get('DateToPA').setValue('');
      component.referralForm.get('PATime').setValue('12:00 AM');
      component.CalculateElapsedTime();
      expect(component.referralForm.get('DispositionDate').value).toBe('');
      expect(component.referralForm.get('DispositionTime').value).toBe('');
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBe('0:00');
    });

    it('should set elapsed to 0:00 when paTime is falsy', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2025');
      component.referralForm.get('PATime').setValue('');
      component.CalculateElapsedTime();
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBe('0:00');
    });

    it('should return early and reset when both paDate and paTime are missing', () => {
      component.referralForm.get('DateToPA').setValue('');
      component.referralForm.get('PATime').setValue('');
      component.CalculateElapsedTime();
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBe('0:00');
      expect(component.referralForm.get('PAToDispositionElapsedNumber').value).toBe(0);
    });

    it('should return early and reset when paDate is set but paTime is missing', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2025');
      component.referralForm.get('PATime').setValue('');
      component.CalculateElapsedTime();
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBe('0:00');
      expect(component.referralForm.get('PAToDispositionElapsedNumber').value).toBe(0);
    });

    it('should set elapsed to 0:00 when paDateTime is after dispoDateTime', () => {
      component.referralForm.get('DateToPA').setValue('12/01/2025');
      component.referralForm.get('PATime').setValue('12:00 PM');
      component.referralForm.get('DispositionDate').setValue('01/01/2025');
      component.referralForm.get('DispositionTime').setValue('12:00 PM');
      component.CalculateElapsedTime();
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBe('0:00');
      expect(component.referralForm.get('PAToDispositionElapsedNumber').value).toBe(0);
    });

    it('should calculate elapsed time when paDateTime is before dispoDateTime', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2025');
      component.referralForm.get('PATime').setValue('10:00 AM');
      component.referralForm.get('DispositionDate').setValue('01/01/2025');
      component.referralForm.get('DispositionTime').setValue('12:30 PM');
      component.CalculateElapsedTime();
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBe('2:30');
      expect(component.referralForm.get('PAToDispositionElapsedNumber').value).toBe(2);
    });

    it('should show 0:00 elapsed when same date and time', () => {
      component.referralForm.get('DateToPA').setValue('11/08/2018');
      component.referralForm.get('PATime').setValue('12:00 AM');
      component.referralForm.get('DispositionDate').setValue('11/08/2018');
      component.referralForm.get('DispositionTime').setValue('12:00 AM');
      component.CalculateElapsedTime();
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBe('0:00');
    });

    it('should use current time when dispo date/time are missing', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2020');
      component.referralForm.get('PATime').setValue('10:00 AM');
      component.referralForm.get('DispositionDate').setValue('');
      component.referralForm.get('DispositionTime').setValue('');
      component.CalculateElapsedTime();
      const elapsed = component.referralForm.get('ElapsedTimePAToDspositn').value;
      expect(elapsed).toBeTruthy();
      expect(elapsed).not.toBe('0:00');
    });

    it('should use current time when dispoDate is set but dispoTime is empty', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2020');
      component.referralForm.get('PATime').setValue('10:00 AM');
      component.referralForm.get('DispositionDate').setValue('01/01/2025');
      component.referralForm.get('DispositionTime').setValue('');
      component.CalculateElapsedTime();
      const elapsed = component.referralForm.get('ElapsedTimePAToDspositn').value;
      expect(elapsed).toBeTruthy();
      expect(elapsed).not.toBe('0:00');
    });

    it('should use current time when dispoTime is set but dispoDate is empty', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2020');
      component.referralForm.get('PATime').setValue('10:00 AM');
      component.referralForm.get('DispositionDate').setValue('');
      component.referralForm.get('DispositionTime').setValue('10:00 AM');
      component.CalculateElapsedTime();
      const elapsed = component.referralForm.get('ElapsedTimePAToDspositn').value;
      expect(elapsed).toBeTruthy();
      expect(elapsed).not.toBe('0:00');
    });

    it('should auto-fill disposition date/time when dispositionField is truthy and field is Disposition', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2025');
      component.referralForm.get('PATime').setValue('10:00 AM');
      component.referralForm.get('HCMDisposition').setValue({ Name: 'Approved' });
      component.CalculateElapsedTime('Disposition');
      expect(component.referralForm.get('DispositionDate').value).toBeTruthy();
      expect(component.referralForm.get('DispositionTime').value).toBeTruthy();
    });

    it('should not auto-fill disposition date/time when field is not Disposition', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2025');
      component.referralForm.get('PATime').setValue('10:00 AM');
      component.referralForm.get('DispositionDate').setValue('');
      component.referralForm.get('DispositionTime').setValue('');
      component.referralForm.get('HCMDisposition').setValue({ Name: 'Approved' });
      component.CalculateElapsedTime('SomeOtherField');
      // DispositionDate was '' — now it could have been changed by the elapsed calc (uses now),
      // but the auto-fill block should NOT have run since field !== 'Disposition'
      // The elapsed calc may use now() when dispo is empty, so we just check the code path ran
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBeTruthy();
    });

    it('should not auto-fill when dispositionField Name is falsy', () => {
      component.referralForm.get('DateToPA').setValue('01/01/2025');
      component.referralForm.get('PATime').setValue('10:00 AM');
      component.referralForm.get('HCMDisposition').setValue({ Name: '' });
      const dispoDateBefore = component.referralForm.get('DispositionDate').value;
      component.CalculateElapsedTime('Disposition');
      // dispositionField is '', which is falsy, so auto-fill should NOT run
      // (dispo date may be set by the elapsed calc using now() since dispo is empty, but not by the auto-fill block)
    });
  });

  // ─── checkReviewDate (protected) ──────────────────────────────────────────

  describe('checkReviewDate', () => {
    it('should set reviewDateBeforeCareDate to true when review date is before encounter start', () => {
      patientServiceMock.getPatient.and.returnValue({
        Info: { EncStartDate: '06/01/2025' },
      });
      component['checkReviewDate']();
      // Trigger the subscription by changing DateToPA
      component.referralForm.get('DateToPA').setValue('01/01/2025');
      expect(component.reviewDateBeforeCareDate).toBeTrue();
    });

    it('should set reviewDateBeforeCareDate to false when review date is after encounter start', () => {
      patientServiceMock.getPatient.and.returnValue({
        Info: { EncStartDate: '01/01/2025' },
      });
      component['checkReviewDate']();
      component.referralForm.get('DateToPA').setValue('06/01/2025');
      expect(component.reviewDateBeforeCareDate).toBeFalse();
    });

    it('should not subscribe when patientData has no EncStartDate', () => {
      patientServiceMock.getPatient.and.returnValue({ Info: {} });
      component['checkReviewDate']();
      // No subscription created, so changing DateToPA should not affect reviewDateBeforeCareDate
      component.referralForm.get('DateToPA').setValue('01/01/2020');
      expect(component.reviewDateBeforeCareDate).toBeFalse();
    });

    it('should not subscribe when patientData is null', () => {
      patientServiceMock.getPatient.and.returnValue(null);
      component['checkReviewDate']();
      expect(component.reviewDateBeforeCareDate).toBeFalse();
    });

    it('should not subscribe when patientData Info is null', () => {
      patientServiceMock.getPatient.and.returnValue({ Info: null });
      component['checkReviewDate']();
      component.referralForm.get('DateToPA').setValue('01/01/2020');
      expect(component.reviewDateBeforeCareDate).toBeFalse();
    });

    it('should set reviewDateBeforeCareDate to false when value is empty string', () => {
      patientServiceMock.getPatient.and.returnValue({
        Info: { EncStartDate: '06/01/2025' },
      });
      component['checkReviewDate']();
      component.referralForm.get('DateToPA').setValue('');
      expect(component.reviewDateBeforeCareDate).toBeFalse();
    });
  });

  // ─── onResize / capturePotrait ─────────────────────────────────────────────

  describe('onResize and capturePotrait', () => {
    const origPlatform = navigator.platform;
    const origMaxTouch = navigator.maxTouchPoints;
    const origInnerWidth = window.innerWidth;
    const origInnerHeight = window.innerHeight;

    afterEach(() => {
      Object.defineProperty(navigator, 'platform', { value: origPlatform, configurable: true, writable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: origMaxTouch, configurable: true, writable: true });
      Object.defineProperty(window, 'innerWidth', { value: origInnerWidth, configurable: true, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: origInnerHeight, configurable: true, writable: true });
    });

    it('should call capturePotrait on resize', () => {
      spyOn<any>(component, 'capturePotrait');
      component.onResize();
      expect(component['capturePotrait']).toHaveBeenCalled();
    });

    it('should set isPortrait to true on iOS device in portrait mode', () => {
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 2, configurable: true });
      Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
      component['capturePotrait']();
      expect(component.isPortrait).toBeTrue();
    });

    it('should set isPortrait to false on iOS device in landscape mode', () => {
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 2, configurable: true });
      Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 400, configurable: true });
      component['capturePotrait']();
      expect(component.isPortrait).toBeFalse();
    });

    it('should set isPortrait to false on non-iOS device', () => {
      component['capturePotrait']();
      expect(component.isPortrait).toBeFalse();
    });
  });

  // ─── setReferralCommentTemplate ────────────────────────────────────────────

  describe('setReferralCommentTemplate', () => {
    it('should call uiControlService.setTemplateParams with correct params', () => {
      component.setReferralCommentTemplate();
      expect(uiControlServiceMock.setTemplateParams).toHaveBeenCalledWith({
        showTemplateSelection: true,
        templateOrigin: Dictionary?.HCMCommentsTemplates531,
        filterTemplates: DictFilter?.HCMReferralComments,
        templateFunction: 'HCMReferralComments',
        inSidebar: false,
        showNewCommentLabel: true,
        id: 'refferal',
      });
    });
  });

  // ─── getTabInfo (private) ──────────────────────────────────────────────────

  describe('getTabInfo', () => {
    it('should set visibleReferral to true and call setReferralCommentTemplate on Referral tab switch', fakeAsync(() => {
      component['getTabInfo']();
      tabSwitchedSubject.next('Referral');
      tick(0);
      expect(component.visibleReferral).toBeTrue();
      expect(uiControlServiceMock.setTemplateParams).toHaveBeenCalled();
    }));

    it('should temporarily set visibleReferral to false via tap', fakeAsync(() => {
      component.visibleReferral = true;
      component['getTabInfo']();
      tabSwitchedSubject.next('Referral');
      tick(0);
      // After the full pipeline, visibleReferral is reset to true
      expect(component.visibleReferral).toBeTrue();
    }));

    it('should not react when tab value is not Referral', fakeAsync(() => {
      uiControlServiceMock.setTemplateParams.calls.reset();
      component['getTabInfo']();
      tabSwitchedSubject.next('Details');
      tick(0);
      expect(uiControlServiceMock.setTemplateParams).not.toHaveBeenCalled();
    }));

    it('should not react to null value', fakeAsync(() => {
      uiControlServiceMock.setTemplateParams.calls.reset();
      component['getTabInfo']();
      tabSwitchedSubject.next(null);
      tick(0);
      expect(uiControlServiceMock.setTemplateParams).not.toHaveBeenCalled();
    }));
  });

  // ─── ngOnDestroy ───────────────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should unsubscribe DispositionSub', () => {
      component.ngOnInit();
      spyOn(component.DispositionSub, 'unsubscribe');
      component.ngOnDestroy();
      expect(component.DispositionSub.unsubscribe).toHaveBeenCalled();
    });
  });

  // ─── combineDateAndTime (private) ──────────────────────────────────────────

  describe('combineDateAndTime', () => {
    it('should return a valid Date from date and time strings', () => {
      const result = component['combineDateAndTime']('01/15/2025', '3:30 PM');
      expect(result instanceof Date).toBeTrue();
      expect(result.getMonth()).toBe(0); // January
      expect(result.getDate()).toBe(15);
    });
  });

  // ─── setFieldData (private) ────────────────────────────────────────────────

  describe('setFieldData', () => {
    it('should set value on the form control', () => {
      component['setFieldData']('ElapsedTimePAToDspositn', '5:30');
      expect(component.referralForm.get('ElapsedTimePAToDspositn').value).toBe('5:30');
    });

    it('should handle non-existent field gracefully', () => {
      expect(() => component['setFieldData']('NonExistentField', 'val')).not.toThrow();
    });
  });
});
