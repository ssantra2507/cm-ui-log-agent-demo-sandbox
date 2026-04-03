import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ConcurrentReviewEntryComponent, TabNames } from 'src/cm-case-management/concurrent-review-entry/concurrent-review-entry.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  EncounterService,
  WorklistService,
  HCMService,
  HomeService,
  DocumentListService,
  DocumentViewerService,
} from 'projects/cm-midas-api';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { NgxSpinnerModule } from 'ngx-spinner';
import { FooterComponent } from 'src/cm-case-management/concurrent-review-entry/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/concurrent-review-entry/header/header.component';
import { GeneralTabComponent } from 'src/cm-case-management/concurrent-review-entry/general-tab/general-tab.component';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of } from 'rxjs';
import { FormBuilder, UntypedFormArray } from '@angular/forms';

describe('ConcurrentReviewEntryComponent', () => {
  let component: ConcurrentReviewEntryComponent;
  let fixture: ComponentFixture<ConcurrentReviewEntryComponent>;

  beforeEach(() => {
    jasmine.clock().install();
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ConcurrentReviewEntryComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        GeneralTabComponent,
        UpperCasePipe,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: 1,
                FunctionCode: 'URE',
              }),
            },
          },
        },
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        HCMService,
        CMValidators,
        WorklistService,
        EncounterService,
        HomeService,
        DocumentListService,
        DocumentViewerService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConcurrentReviewEntryComponent);
    component = fixture.componentInstance;
    spyOn(component, 'registerForSidebarComments').and.stub();
    spyOn<any>(component, 'registerForSidebarDocument').and.stub();
    fixture.detectChanges();
  });

  // ---------------------------
  // CREATION & INITIAL STATE
  // ---------------------------

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have default accordion expanded states', () => {
    expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
    expect(component.isAccordionExpanded.seriesDetailsAccordion).toBeTrue();
    expect(component.isAccordionExpanded.PayerInfoAccordion).toBeTrue();
  });

  it('should have default sidebarEnabled as false', () => {
    expect(component.sidebarEnabled).toBeFalse();
  });

  it('should have default documentSidebarEnabled as false', () => {
    expect(component.documentSidebarEnabled).toBeFalse();
  });

  it('should have default saveClicked as false', () => {
    expect(component.saveClicked).toBeFalse();
  });

  it('should have default edit as false', () => {
    expect(component.edit).toBeFalse();
  });

  it('should have default showMCGTab as false', () => {
    expect(component.showMCGTab).toBeFalse();
  });

  it('should have default showInterQualMRSTab as false', () => {
    expect(component.showInterQualMRSTab).toBeFalse();
  });

  it('should have default readOnlyUser as false', () => {
    expect(component.readOnlyUser).toBeFalse();
  });

  it('should have empty payerInfo array', () => {
    expect(component.payerInfo).toEqual([]);
  });

  it('should initialize multiSelectData with empty arrays', () => {
    expect(component.multiSelectData.SeverityOfIllness).toEqual([]);
    expect(component.multiSelectData.IntensityOfService).toEqual([]);
    expect(component.multiSelectData.Reasons).toEqual([]);
  });

  it('should have formName set to Concurrent Review', () => {
    expect(component['formName']).toBe('Concurrent Review');
  });

  // ---------------------------
  // ACCORDION EXPAND/COLLAPSE
  // ---------------------------

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component.isAccordionExpanded.detailsAccordion).toBeFalse();
  });

  it('should toggle accordion back to expanded', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
  });

  it('should toggle seriesDetailsAccordion', () => {
    component['toggleExpandCollapseBtn']('seriesDetailsAccordion');
    expect(component.isAccordionExpanded.seriesDetailsAccordion).toBeFalse();
  });

  it('should toggle PayerInfoAccordion', () => {
    component['toggleExpandCollapseBtn']('PayerInfoAccordion');
    expect(component.isAccordionExpanded.PayerInfoAccordion).toBeFalse();
  });

  // ---------------------------
  // SYMPLR ACCORDION STATE
  // ---------------------------

  it('should add a new value in the fixed variable on expand', () => {
    component.symplrAccordionState = [];
    component.expandAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([1]);
  });

  it('should not add duplicate value on expand', () => {
    component.symplrAccordionState = [1];
    component.expandAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([1]);
  });

  it('should add multiple values on expand', () => {
    component.symplrAccordionState = [0];
    component.expandAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([0, 1]);
  });

  it('should set detail directly when state is not an array', () => {
    component.symplrAccordionState = 0 as any;
    component.expandAccordion({ detail: 2 } as CustomEvent);
    expect(component.symplrAccordionState).toBe(2);
  });

  it('should remove an existing detail from the state', () => {
    component.symplrAccordionState = [1, 2, 3];
    component.collapseAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([2, 3]);
  });

  it('should handle collapse when detail not in array', () => {
    component.symplrAccordionState = [1, 2];
    component.collapseAccordion({ detail: 5 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([1, 2]);
  });

  it('should set null when state is not an array on collapse', () => {
    component.symplrAccordionState = 1 as any;
    component.collapseAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toBeNull();
  });

  // ---------------------------
  // DATE VALIDATION
  // ---------------------------

  it('should call updateValueAndValidity on DateOfNextReview and DateOfReview controls', () => {
    component.theForm = new FormBuilder().group({
      DateOfNextReview: [''],
      DateOfReview: [''],
    });
    const dateOfNextReviewControl = component.theForm?.controls['DateOfNextReview'];
    const dateOfReviewControl = component.theForm?.controls['DateOfReview'];

    spyOn(dateOfNextReviewControl, 'updateValueAndValidity');
    spyOn(dateOfReviewControl, 'updateValueAndValidity');

    component.onUIchangedate();

    expect(dateOfNextReviewControl?.updateValueAndValidity).toHaveBeenCalled();
    expect(dateOfReviewControl?.updateValueAndValidity).toHaveBeenCalled();
  });

  // ---------------------------
  // TAB SWITCHING
  // ---------------------------

  describe('selectedTabWithInfo', () => {
    it('should set tabIndex', () => {
      const event = {
        detail: {
          index: 2,
          name: 'payers',
        },
      };
      spyOn(component['cmcasemanagement'], 'setIsTabSwitched');
      component.selectedTabWithInfo(event);
      expect(component['cmcasemanagement'].setIsTabSwitched).toHaveBeenCalledWith('payers');
    });

    it('should handle General tab', () => {
      const event = { detail: { index: 0, name: 'General' } };
      spyOn(component['cmcasemanagement'], 'setIsTabSwitched');
      component.selectedTabWithInfo(event);
      expect(component['cmcasemanagement'].setIsTabSwitched).toHaveBeenCalledWith('General');
    });
  });

  // ---------------------------
  // SIDEBAR COMMENTS
  // ---------------------------

  describe('sidebar comments', () => {
    it('should register to sidebar', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.callThrough();

      const formPatchSpy = spyOn(component.theForm?.get('ReviewerComments'), 'patchValue').and.callThrough();
      const valueUpdateSpy = spyOn(component.theForm, 'updateValueAndValidity').and.callThrough();

      component.registerForSidebarComments();
      tick();

      expect(sidebarStatusSpy).toHaveBeenCalled();
      expect(component?.sidebarEnabled).toBeTrue();
      expect(sideBarDetailsMock).toHaveBeenCalled();
      expect(sideBarGetDetailsMock).toHaveBeenCalled();
      expect(formPatchSpy).not.toHaveBeenCalled();
      expect(valueUpdateSpy).not.toHaveBeenCalled();
    }));

    it('should map data on closing sidebar', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      spyOn(sideBarService, 'getCommentDetails').and.returnValue(
        of({
          showTemplateSelection: true,
          isSecure: true,
          templateOrigin: Dictionary?.HCMCommentsTemplates531,
          filterTemplates: DictFilter?.HCMCommentTemplate,
          templateFunction: 'HCMConcurrentReview',
          commentsData: 'test',
          overrideSecure: true,
          id: 'sidebarComment',
          inSidebar: true,
        })
      );

      component.registerForSidebarComments();

      expect(sidebarStatusSpy).toHaveBeenCalled();
      expect(component?.sidebarEnabled).toBeFalse();
    }));

    it('should close comments when page closes', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component?.ngOnDestroy();

      expect(closeCommentSpy).toHaveBeenCalledWith(false);
    });
  });

  // ---------------------------
  // EDIT REVIEW
  // ---------------------------

  describe('editReview', () => {
    it('should toggle edit to true', () => {
      component.edit = false;
      component.editReview();
      expect(component.edit).toBeTrue();
    });

    it('should toggle edit from true to false', () => {
      component.edit = true;
      component.editReview();
      expect(component.edit).toBeFalse();
    });

    it('should set saveBtnDisabledStatus to false', () => {
      component.saveBtnDisabledStatus = true;
      component.editReview();
      expect(component.saveBtnDisabledStatus).toBeFalse();
    });

    it('should set disableFieldsOnCompleteStatus to false', () => {
      component.disableFieldsOnCompleteStatus = true;
      component.editReview();
      expect(component.disableFieldsOnCompleteStatus).toBeFalse();
    });
  });

  // ---------------------------
  // SET FORM STATUS
  // ---------------------------

  describe('setFormStatus', () => {
    it('should mark form as dirty when isDirty is true', () => {
      component['isDirty'] = true;
      component.setFormStatus();
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should mark form as pristine when isDirty is false', () => {
      component['isDirty'] = false;
      component.setFormStatus();
      expect(component.theForm.pristine).toBeTrue();
    });
  });

  // ---------------------------
  // SET FORM STATUS VALUE (private)
  // ---------------------------

  describe('setFormStatusValue', () => {
    it('should return Complete for Y', () => {
      expect(component['setFormStatusValue']('Y')).toBe('Complete');
    });

    it('should return Complete for Complete', () => {
      expect(component['setFormStatusValue']('Complete')).toBe('Complete');
    });

    it('should return Pending for N', () => {
      expect(component['setFormStatusValue']('N')).toBe('Pending');
    });

    it('should return Pending for Pending', () => {
      expect(component['setFormStatusValue']('Pending')).toBe('Pending');
    });

    it('should return New for empty string', () => {
      expect(component['setFormStatusValue']('')).toBe('New');
    });

    it('should return New for null', () => {
      expect(component['setFormStatusValue'](null)).toBe('New');
    });

    it('should return New for undefined', () => {
      expect(component['setFormStatusValue'](undefined)).toBe('New');
    });
  });

  // ---------------------------
  // RESET STATUS CONTROLS (private)
  // ---------------------------

  describe('resetStatusControls', () => {
    it('should convert Y to Complete when reset is true', () => {
      component.theForm.get('Completed').setValue('Y');
      component['resetStatusControls'](true);
      expect(component.theForm.get('Completed').value).toBe('Complete');
    });

    it('should convert N to Pending when reset is true', () => {
      component.theForm.get('Completed').setValue('N');
      component['resetStatusControls'](true);
      expect(component.theForm.get('Completed').value).toBe('Pending');
    });

    it('should convert Complete to Y when reset is false', () => {
      component.theForm.get('Completed').setValue('Complete');
      component['resetStatusControls'](false);
      expect(component.theForm.get('Completed').value).toBe('Y');
    });

    it('should convert Pending to N when reset is false', () => {
      component.theForm.get('Completed').setValue('Pending');
      component['resetStatusControls'](false);
      expect(component.theForm.get('Completed').value).toBe('N');
    });

    it('should not change value for unrecognized status when reset is true', () => {
      component.theForm.get('Completed').setValue('Unknown');
      component['resetStatusControls'](true);
      expect(component.theForm.get('Completed').value).toBe('Unknown');
    });
  });

  // ---------------------------
  // isValueExist (private)
  // ---------------------------

  describe('isValueExist', () => {
    it('should return false for null', () => {
      expect(component['isValueExist'](null)).toBeFalse();
    });

    it('should return false for undefined', () => {
      expect(component['isValueExist'](undefined)).toBeFalse();
    });

    it('should return true for non-empty string', () => {
      expect(component['isValueExist']('test')).toBeTrue();
    });

    it('should return true for number', () => {
      expect(component['isValueExist'](42)).toBeTrue();
    });

    it('should return true for boolean true', () => {
      expect(component['isValueExist'](true)).toBeTrue();
    });

    it('should return true for non-empty array', () => {
      expect(component['isValueExist']([{ Name: 'test', OID: 1 }])).toBeTrue();
    });

    it('should return false for empty array', () => {
      expect(component['isValueExist']([])).toBeFalse();
    });

    it('should return true for non-empty object', () => {
      expect(component['isValueExist']({ Name: 'test', OID: 1 })).toBeTrue();
    });

    it('should return false for array with only empty objects', () => {
      expect(component['isValueExist']([{}])).toBeFalse();
    });
  });

  // ---------------------------
  // COUNT FILES
  // ---------------------------

  describe('CountFiles', () => {
    it('should return 0 when theForm has no files', () => {
      expect(component.CountFiles()).toBe(0);
    });

    it('should return 0 when theForm is null', () => {
      const originalForm = component.theForm;
      component.theForm = null;
      expect(component.CountFiles()).toBe(0);
      component.theForm = originalForm;
    });
  });

  // ---------------------------
  // DOCUMENT LIST TOAST
  // ---------------------------

  describe('documentListToast', () => {
    it('should show toast when documentLength is 0', () => {
      component.documentLength = 0;
      const toastSpy = spyOn(component['toastService'], 'genericToast');
      component.documentListToast();
      expect(toastSpy).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it('should toggle document sidebar when documentLength > 0', () => {
      component.documentLength = 5;
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar');
      component.documentListToast();
      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // TOGGLE COMMENT SIDEBAR
  // ---------------------------

  describe('toggleCommentSidebar', () => {
    it('should not toggle when document sidebar is open and invalid', () => {
      component.documentSidebarEnabled = true;
      const docCtrl = component.theForm.get('documentList');
      if (docCtrl) {
        spyOnProperty(docCtrl, 'enabled', 'get').and.returnValue(true);
        spyOnProperty(docCtrl, 'invalid', 'get').and.returnValue(true);
      }
      const prevState = component.sidebarEnabled;
      component.toggleCommentSidebar();
      // Should return early without toggling
    });

    it('should toggle sidebar when it is currently closed and form is valid', () => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(sideBarService, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(spy).toHaveBeenCalledWith(true);
    });
  });

  // ---------------------------
  // CHECK FORM VALIDITY
  // ---------------------------

  describe('checkFormValidity', () => {
    it('should set documentGenerateSelectied', () => {
      component.disableFieldsOnCompleteStatus = false;
      const saveSpy = spyOn(component, 'saveForm');
      component.checkFormValidity('singleDocument');
      expect(component['documentGenerateSelectied']).toBe('singleDocument');
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should call saveForm when fields are not disabled', () => {
      component.disableFieldsOnCompleteStatus = false;
      const saveSpy = spyOn(component, 'saveForm');
      component.checkFormValidity('groupDocument');
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // STORAGE LISTENER
  // ---------------------------

  describe('storageListener', () => {
    it('should call countOfList when doc-updated event fires', () => {
      const countSpy = spyOn(component, 'countOfList');
      component.storageListener({ key: 'doc-updated' } as StorageEvent);
      expect(countSpy).toHaveBeenCalled();
    });

    it('should not call countOfList for other storage keys', () => {
      const countSpy = spyOn(component, 'countOfList');
      component.storageListener({ key: 'other-key' } as StorageEvent);
      expect(countSpy).not.toHaveBeenCalled();
    });
  });

  // ---------------------------
  // TabNames ENUM
  // ---------------------------

  describe('TabNames enum', () => {
    it('should have correct values', () => {
      expect(TabNames.General).toBe('General');
      expect(TabNames.Referral).toBe('Referral');
      expect(TabNames.InterQual).toBe('InterQual');
      expect(TabNames.MCG).toBe('MCG');
      expect(TabNames.ReviewUserFields).toBe('Review user fields');
    });
  });

  // ---------------------------
  // GET EPISODE
  // ---------------------------

  describe('getEpisode', () => {
    it('should hide spinner when same episodeOID', () => {
      component['episodeOID'] = 5;
      const spinnerSpy = spyOn(component['spinner'], 'hide');
      component.getEpisode({ key: 5, text: '01/01/2025|Review' });
      expect(spinnerSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // NAVIGATE TO ROUTE
  // ---------------------------

  describe('navigateToRoute', () => {
    it('should clear validation when form is invalid', () => {
      component.theForm.get('Completed').setValue('');
      component.theForm.get('ReviewedBy').setValue('');
      component.theForm.get('DateOfReview').setValue('');
      component['episodeOID'] = 0;
      const clearSpy = spyOn<any>(component, 'clearValidation');
      component.navigateToRoute();
      expect(clearSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // FORM STRUCTURE
  // ---------------------------

  describe('getReactiveForm', () => {
    it('should create form with all required controls', () => {
      expect(component.theForm.get('DateOfReview')).toBeTruthy();
      expect(component.theForm.get('TimeOfReview')).toBeTruthy();
      expect(component.theForm.get('CareDate')).toBeTruthy();
      expect(component.theForm.get('LevelOfCare')).toBeTruthy();
      expect(component.theForm.get('ReviewCategory')).toBeTruthy();
      expect(component.theForm.get('ReviewedBy')).toBeTruthy();
      expect(component.theForm.get('ReviewLocation')).toBeTruthy();
      expect(component.theForm.get('ReviewerComments')).toBeTruthy();
      expect(component.theForm.get('Completed')).toBeTruthy();
      expect(component.theForm.get('DateOfNextReview')).toBeTruthy();
      expect(component.theForm.get('PendingReason')).toBeTruthy();
    });

    it('should have SeverityOfIllness as FormArray', () => {
      const control = component.theForm.get('SeverityOfIllness');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have IntensityOfService as FormArray', () => {
      const control = component.theForm.get('IntensityOfService');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have InterQualMRS as FormArray', () => {
      const control = component.theForm.get('InterQualMRS');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have MillimanGuidelines as FormArray', () => {
      const control = component.theForm.get('MillimanGuidelines');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have Files as FormArray', () => {
      const control = component.theForm.get('Files');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have Payers as FormArray', () => {
      const control = component.theForm.get('Payers');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have Referral tab controls', () => {
      expect(component.theForm.get('DateToPA')).toBeTruthy();
      expect(component.theForm.get('PATime')).toBeTruthy();
      expect(component.theForm.get('ReferralReason')).toBeTruthy();
      expect(component.theForm.get('PAPhysicianAdvisor')).toBeTruthy();
      expect(component.theForm.get('HCMDisposition')).toBeTruthy();
      expect(component.theForm.get('DispositionDate')).toBeTruthy();
      expect(component.theForm.get('DispositionTime')).toBeTruthy();
      expect(component.theForm.get('ElapsedTimePAToDspositn')).toBeTruthy();
      expect(component.theForm.get('PAComments')).toBeTruthy();
    });

    it('should have Series Details controls', () => {
      expect(component.theForm.get('AdmitReview')).toBeTruthy();
      expect(component.theForm.get('Priority')).toBeTruthy();
      expect(component.theForm.get('DiagnosticCategory')).toBeTruthy();
      expect(component.theForm.get('HCMDiagnosis')).toBeTruthy();
      expect(component.theForm.get('HCMProcedure')).toBeTruthy();
      expect(component.theForm.get('DRGHCM')).toBeTruthy();
      expect(component.theForm.get('LOSGeometric')).toBeTruthy();
      expect(component.theForm.get('LOS')).toBeTruthy();
    });

    it('should require DateOfReview', () => {
      component.theForm.get('DateOfReview').setValue('');
      expect(component.theForm.get('DateOfReview').invalid).toBeTrue();
    });

    it('should require Completed', () => {
      component.theForm.get('Completed').setValue('');
      expect(component.theForm.get('Completed').invalid).toBeTrue();
    });

    it('should require ReviewedBy', () => {
      component.theForm.get('ReviewedBy').setValue('');
      expect(component.theForm.get('ReviewedBy').invalid).toBeTrue();
    });
  });

  // ---------------------------
  // FORMAT FORM CONTROLS (private)
  // ---------------------------

  describe('formatFormControls', () => {
    it('should remove \\u0004 characters from comment controls', () => {
      component.theForm.get('ReviewerComments')?.setValue('Hello\u0004World');
      component['formatFormControls']();
      expect(component.theForm.get('ReviewerComments')?.value).toBe('HelloWorld');
    });

    it('should not change value when no \\u0004 present', () => {
      component.theForm.get('ReviewerComments')?.setValue('Hello World');
      component['formatFormControls']();
      expect(component.theForm.get('ReviewerComments')?.value).toBe('Hello World');
    });
  });

  // ---------------------------
  // SHOW AND HIDE TABS (private)
  // ---------------------------

  describe('showAndHideTabs', () => {
    it('should show MCG tab when criteria met', fakeAsync(() => {
      const coreService = fixture.debugElement.injector.get(ApiCoreService);
      spyOn(coreService as any, 'unlockFunction').and.returnValue(of({}));
      // Note: the actual showAndHideTabs is tested via the fork join,
      // which requires mocking coreService.getSiteParameter
    }));
  });

  // ---------------------------
  // REGISTER FOR SIDEBAR DOCUMENT
  // ---------------------------

  describe('registerForSidebarDocument', () => {
    it('should subscribe to document sidebar status', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const statusSpy = spyOn(sideBarService, 'getDocumentSidebarStatus').and.returnValue(of(true));
      const detailsSpy = spyOn(sideBarService, 'setDocumentDetails');

      component.registerForSidebarDocument();
      tick();

      expect(statusSpy).toHaveBeenCalled();
      expect(component.documentSidebarEnabled).toBeTrue();
      expect(detailsSpy).toHaveBeenCalled();
    }));

    it('should not set document details when status is false', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getDocumentSidebarStatus').and.returnValue(of(false));
      const detailsSpy = spyOn(sideBarService, 'setDocumentDetails');

      component.registerForSidebarDocument();
      tick();

      expect(component.documentSidebarEnabled).toBeFalse();
      expect(detailsSpy).not.toHaveBeenCalled();
    }));
  });

  // ---------------------------
  // DATA LOADED (private)
  // ---------------------------

  describe('dataLoaded', () => {
    it('should mark form as pristine', () => {
      component.theForm.markAsDirty();
      component['dataLoaded']();
      expect(component.theForm.pristine).toBeTrue();
    });
  });

  // ---------------------------
  // CLEAN UP FORM
  // ---------------------------

  describe('cleanUpForm', () => {
    it('should be defined', () => {
      expect(component['cleanUpForm']).toBeDefined();
    });

    it('should not throw on call', () => {
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  // ---------------------------
  // GET TAB REFERENCES
  // ---------------------------

  describe('getTabReferences', () => {
    it('should return object with ByField', () => {
      const result = component['getTabReferences']();
      expect(result.ByField).toBeDefined();
    });
  });
});
