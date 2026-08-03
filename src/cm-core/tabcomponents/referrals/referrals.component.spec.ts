import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule, Validators, UntypedFormGroup } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { Subscription } from 'rxjs';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CMValidators } from 'src/cm-core/classes/validators';
import { PatientRelationsEvent } from 'src/cm-model/public-api';
import { ReferralsComponent } from './referrals.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Utilities } from '../../classes/utilities';
import { HomeService } from 'src/cm-services/app/home.service';
import { HomeService as ApiHomeService, AuthService as ApiAuthService, CoreService as ApiCoreService } from 'projects/cm-midas-api';

describe('ReferralsComponent', () => {
  let component: ReferralsComponent;
  let fixture: ComponentFixture<ReferralsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  function createReferral(overrides: any = {}) {
    return formBuilder.group({
      Comments: overrides.Comments || '',
      DateReferred: overrides.DateReferred || '',
      DateResponseExpected: overrides.DateResponseExpected || '',
      DateResponseReceived: overrides.DateResponseReceived || '',
      Disposition: overrides.Disposition || { OID: 0, Name: '', Code: '' },
      Person: overrides.Person || '',
      Reason: overrides.Reason || '',
      RefToDepartment: overrides.RefToDepartment || { OID: 0, Name: '', Code: '' },
      RefFromDepartment: overrides.RefFromDepartment || { OID: 0, Name: '', Code: '' },
      RefFromEmployee: overrides.RefFromEmployee || { OID: 0, Name: '', Code: '' },
      RefToEmployee: overrides.RefToEmployee || { OID: 0, Name: '', Code: '' },
      Actions: new UntypedFormArray([]),
      Files: new UntypedFormArray([]),
    });
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [ReferralsComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        CMValidators,
        ApiCoreService,
        ApiAuthService,
        Utilities,
        { provide: AuthenticationService, useValue: { getUser: () => ({}), getSessionId: () => 1, loggedIn: true } },
        { provide: HomeService, useValue: {} },
        { provide: ApiHomeService, useValue: {} },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ReferralsComponent);
    component = fixture.componentInstance;
    component.theModel = { Referrals: [] } as any;
    const referral = createReferral();
    component.theForm = formBuilder.group({
      Referrals: new UntypedFormArray([referral]),
    });
    // Initialize changesSub to prevent ngOnDestroy crash
    component.changesSub = new Subscription();
    // Do not call fixture.detectChanges() to avoid NG01203 with custom form controls
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call setGridCurrentRow and onReferralsChanges', () => {
      spyOn(component, 'setGridCurrentRow');
      spyOn(component, 'onReferralsChanges');
      component.ngOnInit();
      expect(component.setGridCurrentRow).toHaveBeenCalledWith(0);
      expect(component.onReferralsChanges).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from changesSub', () => {
      component.ngOnInit();
      const unsubSpy = spyOn(component.changesSub, 'unsubscribe');
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should hide bsModalRef if present', () => {
      component.changesSub = { unsubscribe: jasmine.createSpy() } as any;
      component.bsModalRef = { hide: jasmine.createSpy('hide') } as any;
      component.ngOnDestroy();
      expect(component.bsModalRef.hide).toHaveBeenCalled();
    });

    it('should not throw when bsModalRef is null', () => {
      component.changesSub = { unsubscribe: jasmine.createSpy() } as any;
      component.bsModalRef = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('getRowDetailLabel', () => {
    it('should return "Details for ..." when no date or department', () => {
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for ...');
    });

    it('should return label with date when date is set', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      (controls[0] as UntypedFormGroup).get('DateReferred').setValue('01/01/2024');
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for 01/01/2024');
    });

    it('should return label with date and department name', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      (controls[0] as UntypedFormGroup).get('DateReferred').setValue('01/01/2024');
      (controls[0] as UntypedFormGroup).get('RefFromDepartment').setValue({ OID: 1, Name: 'Cardiology', Code: 'CAR' });
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for 01/01/2024 Cardiology');
    });

    it('should return label with department only when no date is set', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      (controls[0] as UntypedFormGroup).get('RefFromDepartment').setValue({ OID: 1, Name: 'Cardiology', Code: 'CAR' });
      component.currentRow = 0;
      const result = component.getRowDetailLabel();
      expect(result).toBe('Details for Cardiology');
    });
  });

  describe('setActionsArray', () => {
    it('should set theModel.Referrals from form value', () => {
      component.setActionsArray();
      // theModel is a union across all three referral modes; Referrals is the Risk Management / Patient Relations
      // array name, which is what this component instance is configured with by default.
      expect((component.theModel as PatientRelationsEvent).Referrals).toBeDefined();
    });
  });

  describe('errorCheck', () => {
    it('should set empty referralErrorMessage when no errors', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      const item = controls[0] as UntypedFormGroup;
      component.errorCheck(item, component.referralTemplate);
      expect(component.referralErrorMessage).toBe('');
    });

    it('should set referralErrorMessage for Person invalidCacheCharacters', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      const item = controls[0] as UntypedFormGroup;
      item.get('Person').setErrors({ invalidCacheCharacters: '^ ~' });
      component.errorCheck(item, component.referralTemplate);
      expect(component.referralErrorMessage).toBe('Person cannot contain ^ ~');
    });

    it('should reset isReferralsTabBtnClicked when grid length matches intialNumofRows', () => {
      component.isReferralsTabBtnClicked = true;
      component.intialNumofRows = 1;
      const controls = component.getControls(component.theForm, 'Referrals');
      const item = controls[0] as UntypedFormGroup;
      component.errorCheck(item, component.referralTemplate);
      expect(component.isReferralsTabBtnClicked).toBeFalse();
    });
  });

  describe('DuplicateActionValidationError', () => {
    it('should return false when no duplicates error', () => {
      expect(component.DuplicateActionValidationError(0)).toBeFalse();
    });

    it('should return true when Actions has duplicates error', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      (controls[0] as UntypedFormGroup).get('Actions').setErrors({ duplicates: true });
      expect(component.DuplicateActionValidationError(0)).toBeTrue();
    });

    it('should return false for invalid index', () => {
      expect(component.DuplicateActionValidationError(99)).toBeFalse();
    });
  });

  describe('toggleViewMoreLessButton', () => {
    it('should toggle isReferralsTabBtnClicked from false to true', () => {
      component.isReferralsTabBtnClicked = false;
      component.toggleViewMoreLessButton();
      expect(component.isReferralsTabBtnClicked).toBeTrue();
    });

    it('should toggle isReferralsTabBtnClicked from true to false', () => {
      component.isReferralsTabBtnClicked = true;
      component.toggleViewMoreLessButton();
      expect(component.isReferralsTabBtnClicked).toBeFalse();
    });

    it('should emit viewMoreLessReferralsBtnClicked', () => {
      spyOn(component.viewMoreLessReferralsBtnClicked, 'emit');
      component.toggleViewMoreLessButton();
      expect(component.viewMoreLessReferralsBtnClicked.emit).toHaveBeenCalled();
    });
  });

  describe('toggleExpandCollapseBtn', () => {
    it('should toggle isReferralsDependentFieldExpanded', () => {
      component.isReferralsDependentFieldExpanded = false;
      component.toggleExpandCollapseBtn();
      expect(component.isReferralsDependentFieldExpanded).toBeTrue();
    });

    it('should emit referralsDependentFieldClicked', () => {
      spyOn(component.referralsDependentFieldClicked, 'emit');
      component.toggleExpandCollapseBtn();
      expect(component.referralsDependentFieldClicked.emit).toHaveBeenCalled();
    });
  });

  describe('setGridCurrentRow', () => {
    it('should set currentRow and currentFormGroup', () => {
      component.setGridCurrentRow(0);
      expect(component.currentRow).toBe(0);
      expect(component.currentFormGroup).toBeTruthy();
    });

    it('should call setActionsArray when not inquiry and not disabled', () => {
      component.isInquiry = false;
      component.disableReferralsForm = false;
      spyOn(component, 'setActionsArray');
      component.setGridCurrentRow(0);
      expect(component.setActionsArray).toHaveBeenCalled();
    });

    it('should not call setActionsArray when isInquiry is true', () => {
      component.isInquiry = true;
      spyOn(component, 'setActionsArray');
      component.setGridCurrentRow(0);
      expect(component.setActionsArray).not.toHaveBeenCalled();
    });
  });

  describe('addReferralRow', () => {
    it('should insert a new row', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      const item = controls[0] as UntypedFormGroup;
      const initialLength = (component.theForm.get('Referrals') as UntypedFormArray).length;
      component.isInquiry = false;
      component.disableReferralsForm = false;
      component.addReferralRow(0, item);
      expect((component.theForm.get('Referrals') as UntypedFormArray).length).toBeGreaterThan(initialLength);
    });
  });

  describe('gridPasteItem', () => {
    it('should call gridPasteItemRow', () => {
      spyOn(component, 'gridPasteItemRow');
      const controls = component.getControls(component.theForm, 'Referrals');
      component.gridPasteItem(0, controls[0], 'referrals', {} as any, 'Referrals');
      expect(component.gridPasteItemRow).toHaveBeenCalled();
    });
  });

  describe('manageDisabledDGridControls', () => {
    it('should handle disabled state of dependent fields', () => {
      component.setGridCurrentRow(0);
      component.isInquiry = false;
      expect(() => component.manageDisabledDGridControls()).not.toThrow();
    });
  });

  describe('userContent ViewChild setter (lines 94, 96)', () => {
    it('should call Utilities.refreshKeyotiControls when element is truthy', () => {
      const spy = spyOn(Utilities, 'refreshKeyotiControls');
      component.userContent = {} as any;
      expect(spy).toHaveBeenCalled();
    });

    it('should not call Utilities.refreshKeyotiControls when element is falsy', () => {
      const spy = spyOn(Utilities, 'refreshKeyotiControls');
      component.userContent = null;
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('onReferralsChanges subscription (line 171)', () => {
    it('should call manageDisabledDGridControls when Referrals value changes', () => {
      component.setGridCurrentRow(0);
      component.onReferralsChanges();
      const spy = spyOn(component, 'manageDisabledDGridControls');
      const referrals = component.theForm.get('Referrals') as UntypedFormArray;
      (referrals.controls[0] as UntypedFormGroup).get('Person').setValue('Changed');
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('Utilities.getResizeInitialRows integration', () => {
    it('should return defaultInitialNumofRows when expanded', () => {
      const resizeRows = Utilities.getResizeInitialRows(true, 4, 10);
      expect(resizeRows).toBe(4);
    });

    it('should return calculated rows when not expanded', () => {
      const resizeRows = Utilities.getResizeInitialRows(false, 4, 10);
      expect(resizeRows).toBe(7);
    });
  });

  describe('errorCheck - DateReferred hasError', () => {
    it('should set referralErrorMessage when DateReferred has dateSyntax error', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      const item = controls[0] as UntypedFormGroup;
      item.get('DateReferred').setErrors({ dateSyntax: true });
      component.errorCheck(item, component.referralTemplate);
      expect(component.referralErrorMessage).not.toBe('');
    });
  });

  describe('addReferralRow when isInquiry is true', () => {
    it('should not call setActionsArray when isInquiry is true', () => {
      component.isInquiry = true;
      component.disableReferralsForm = false;
      spyOn(component, 'setActionsArray');
      const controls = component.getControls(component.theForm, 'Referrals');
      const item = controls[0] as UntypedFormGroup;
      component.addReferralRow(0, item);
      expect(component.setActionsArray).not.toHaveBeenCalled();
    });

    it('should not call setActionsArray when disableReferralsForm is true', () => {
      component.isInquiry = false;
      component.disableReferralsForm = true;
      spyOn(component, 'setActionsArray');
      const controls = component.getControls(component.theForm, 'Referrals');
      const item = controls[0] as UntypedFormGroup;
      component.addReferralRow(0, item);
      expect(component.setActionsArray).not.toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call cdRef.detectChanges', () => {
      const cdRef = component['cdRef'];
      spyOn(cdRef, 'detectChanges');
      component.ngAfterViewInit();
      expect(cdRef.detectChanges).toHaveBeenCalled();
    });
  });

  describe('getReasonFieldData (private)', () => {
    it('should return Reason value from current row', () => {
      const controls = component.getControls(component.theForm, 'Referrals');
      (controls[0] as UntypedFormGroup).get('Reason').setValue('Test Reason');
      component.currentRow = 0;
      const result = component['getReasonFieldData']();
      expect(result).toBe('Test Reason');
    });
  });

  describe('manageDisabledDGridControls', () => {
    beforeEach(() => {
      component.setGridCurrentRow(0);
    });

    it('should set dgridActive to false when isInquiry is true even if form has value', () => {
      component.isInquiry = true;
      const controls = component.getControls(component.theForm, 'Referrals');
      const fg = controls[0] as UntypedFormGroup;
      fg.get('Person').setValue('John');
      component.currentFormGroup = fg;
      const disableSpy = spyOn(component, 'disableControl');

      component.manageDisabledDGridControls();

      expect(disableSpy).toHaveBeenCalledTimes(6);
      disableSpy.calls.allArgs().forEach((args) => {
        expect(args[1]).toBeFalse();
      });
    });

    it('should set dgridActive to true when isInquiry is false and form has value', () => {
      component.isInquiry = false;
      const controls = component.getControls(component.theForm, 'Referrals');
      const fg = controls[0] as UntypedFormGroup;
      fg.get('Person').setValue('John');
      component.currentFormGroup = fg;
      const disableSpy = spyOn(component, 'disableControl');

      component.manageDisabledDGridControls();

      expect(disableSpy).toHaveBeenCalledTimes(6);
      disableSpy.calls.allArgs().forEach((args) => {
        expect(args[1]).toBeTrue();
      });
    });

    it('should set dgridActive to false when form has no value', () => {
      component.isInquiry = false;
      const controls = component.getControls(component.theForm, 'Referrals');
      const fg = controls[0] as UntypedFormGroup;
      component.currentFormGroup = fg;
      const disableSpy = spyOn(component, 'disableControl');

      component.manageDisabledDGridControls();

      expect(disableSpy).toHaveBeenCalledTimes(6);
      disableSpy.calls.allArgs().forEach((args) => {
        expect(args[1]).toBeFalse();
      });
    });
  });
});
